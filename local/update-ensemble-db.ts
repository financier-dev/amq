/*
 * Sends every library song to the ensemble server (`ws://127.0.0.1:8765`), as
 * `~/repos/scripts/amq/update-ensemble-db-from-file.ts` did, but without
 * `make-song-db.ts`: the file IDs come from the song database
 * (`local/lib/songDb.ts`), not from one AMQ request per song.
 *
 *   npm run update-ensemble-db                    # send to the server
 *   npm run update-ensemble-db -- --out db.json   # write the records instead
 *
 * The names and artists come from the master list of the last
 * `npm run scan-library`, downloaded once without a login. Run
 * `scan-library` first to get new songs and their files.
 */

import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { ENSEMBLE_SERVER_URL, storeSongDataMessage } from '@shared/ensemble'
import { openSongDb, savedMasterListId } from './lib/songDb'

const MAX_BUFFERED_BYTES = 1024 * 1024
const REPORT_EVERY = 5000

/** A song as `make-song-db.ts` wrote it. */
interface EnsembleSong {
  annId: number
  songId: number
  annSongId: number
  fileNames: string[]
  enName: string | null
  jpName: string | null
  songName: string
  /** Every artist of the song, with the members of its group. */
  artist: string[]
  group: string | null
}

interface MasterList {
  animeMap: Record<
    string,
    {
      annId: number
      mainNames: { EN?: string | null; JA?: string | null }
      songLinks: Partial<
        Record<'OP' | 'ED' | 'INS', { annSongId: number; songId: number }[]>
      >
    }
  >
  songMap: Record<
    string,
    { name: string; songArtistId: number | null; songGroupId: number | null }
  >
  artistMap: Record<string, { name: string }>
  groupMap: Record<
    string,
    { name: string; artistMembers: number[]; groupMembers: number[] }
  >
}

const { values: flags } = parseArgs({
  options: {
    out: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

if (flags.help) {
  console.log(`Usage: npm run update-ensemble-db [-- options]

Sends the file IDs and names of every library song to ${ENSEMBLE_SERVER_URL}.

  --out <file>  write the songs to a JSON file and send nothing`)
  process.exit(0)
}

async function fetchMasterList(masterListId: string): Promise<MasterList> {
  const url = `https://animemusicquiz.com/libraryMasterList?masterId=${masterListId}`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`The master list download failed: HTTP ${response.status}`)
  }
  return response.json()
}

function artistNames(list: MasterList, songId: number): string[] {
  const song = list.songMap[songId]
  const names = new Set<string>()
  const seenGroups = new Set<number>()
  const addGroup = (groupId: number) => {
    seenGroups.add(groupId)
    const group = list.groupMap[groupId]
    for (const artistId of group.artistMembers) {
      names.add(list.artistMap[artistId].name)
    }
    for (const memberId of group.groupMembers) {
      if (!seenGroups.has(memberId)) addGroup(memberId)
    }
  }
  if (song.songGroupId !== null) addGroup(song.songGroupId)
  if (song.songArtistId !== null) {
    names.add(list.artistMap[song.songArtistId].name)
  }
  return [...names]
}

async function ensembleSongs(): Promise<EnsembleSong[]> {
  const { client, songs, meta } = await openSongDb()
  try {
    const masterListId = await savedMasterListId(meta)
    if (!masterListId) {
      throw new Error('No master list ID. Run `npm run scan-library` first.')
    }
    console.error(`downloading master list ${masterListId}`)
    const list = await fetchMasterList(masterListId)

    const docs = await songs
      .find({ 'files.0': { $exists: true } })
      .project<{ annSongId: number; files: { fileId: string }[] }>({
        annSongId: 1,
        files: 1,
      })
      .toArray()
    const filesById = new Map(
      docs.map((doc) => [doc.annSongId, doc.files.map((f) => f.fileId)])
    )

    const result: EnsembleSong[] = []
    let missing = 0
    for (const anime of Object.values(list.animeMap)) {
      const links = [
        ...(anime.songLinks.OP ?? []),
        ...(anime.songLinks.ED ?? []),
        ...(anime.songLinks.INS ?? []),
      ]
      for (const { annSongId, songId } of links) {
        const fileNames = filesById.get(annSongId)
        if (!fileNames) {
          missing++
          continue
        }
        const song = list.songMap[songId]
        result.push({
          annId: anime.annId,
          songId,
          annSongId,
          fileNames,
          enName: anime.mainNames.EN ?? null,
          jpName: anime.mainNames.JA ?? null,
          songName: song.name,
          artist: artistNames(list, songId),
          group:
            song.songGroupId === null
              ? null
              : list.groupMap[song.songGroupId].name,
        })
      }
    }
    console.error(
      `${result.length} songs with files, ${missing} without (not uploaded, ` +
        'or not asked yet by scan-library)'
    )
    return result
  } finally {
    await client.close()
  }
}

async function send(songs: EnsembleSong[]) {
  const websocket = new WebSocket(ENSEMBLE_SERVER_URL)
  await new Promise((resolve, reject) => {
    websocket.onopen = resolve
    websocket.onerror = () =>
      reject(new Error(`Cannot connect to ${ENSEMBLE_SERVER_URL}.`))
  })

  const total = songs.reduce((sum, song) => sum + song.fileNames.length, 0)
  let sent = 0
  for (const song of songs) {
    for (const fileName of song.fileNames) {
      websocket.send(
        storeSongDataMessage({
          fileName,
          songName: song.songName,
          animeEnglish: song.enName,
          animeRomaji: song.jpName,
          group: song.group,
          artists: song.artist,
        })
      )
      while (websocket.bufferedAmount > MAX_BUFFERED_BYTES) {
        await new Promise((r) => setTimeout(r, 100))
      }
      if (++sent % REPORT_EVERY === 0) console.error(`sent ${sent}/${total}`)
    }
  }
  while (websocket.bufferedAmount > 0) {
    await new Promise((r) => setTimeout(r, 100))
  }
  websocket.close()
  console.error(`sent ${sent} files`)
}

const songs = await ensembleSongs()
if (flags.out) {
  await writeFile(flags.out, JSON.stringify(songs, null, 2))
  console.error(`wrote ${flags.out}`)
} else {
  await send(songs)
}
