/** Messages of the Ensemble S/A server that more than one project uses. */

export const ENSEMBLE_SERVER_URL = 'ws://127.0.0.1:8765'

const FIELD_SEPARATOR = '\x1d'

export const joinFields = (fields: (string | null)[]) =>
  fields.map((field) => field ?? '').join(FIELD_SEPARATOR)

export interface EnsembleSongData {
  /** A file ID of the song, with its extension. */
  fileName: string
  songName: string
  animeEnglish: string | null
  animeRomaji: string | null
  group: string | null
  /** The artists, or the members of the group. */
  artists: string[]
}

export const storeSongDataMessage = (song: EnsembleSongData) =>
  `storeSongData ${joinFields([
    song.fileName,
    song.songName,
    song.animeEnglish,
    song.animeRomaji,
    song.group,
    ...song.artists,
  ])}`
