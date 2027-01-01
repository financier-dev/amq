import type { Guess, Stats } from './server'

const INFO_ID = 'amq-ensemble-song-info'
const SPACER_ID = 'amq-ensemble-spacer'
/** AMQ's own text in `#qpInfoHider`. */
const AMQ_HIDER_TEXT = '?'
const FULL_MATCH_SCORE = 99.9

const UNKNOWN_SONG: Stats = {
  songName: { bestGuess: 'Undefined', bestScore: 100 },
  artists: [],
}

export const songInfoCss = `
#${INFO_ID} {
  max-height: 100%;
  overflow-y: auto;
  font-size: 14px;
}

#${INFO_ID} .amqEnsembleHeader {
  padding: 6px 12px;
  font-weight: bold;
}

#${INFO_ID} .amqEnsembleMatch {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 14px;
}

#${INFO_ID} .amqEnsembleName {
  max-width: 70%;
  overflow-wrap: break-word;
  text-align: left;
  font-family: Menlo, Monaco, Consolas, 'Courier New', monospace;
}

#${INFO_ID} .amqEnsembleScore {
  min-width: 36px;
  padding: 4px 8px;
  border-radius: 12px;
  color: #2e2c2c;
  background-color: #ffc107;
  font-size: 11px;
  font-weight: bold;
  text-align: center;
}

#${INFO_ID} .amqEnsembleScore.none {
  color: #fff;
  background-color: #f44336;
}

#${INFO_ID} .amqEnsembleScore.full {
  background-color: #4caf50;
}
`

const isFullMatch = (guess: Guess) => guess.bestScore > FULL_MATCH_SCORE

function makeDiv(className: string, ...content: (string | Node)[]) {
  const div = document.createElement('div')
  div.className = className
  div.append(...content)
  return div
}

function makeMatch(guess: Guess) {
  const score = makeDiv('amqEnsembleScore', `${Math.round(guess.bestScore)}%`)
  if (!guess.bestGuess) score.classList.add('none')
  else if (isFullMatch(guess)) score.classList.add('full')
  return makeDiv(
    'amqEnsembleMatch',
    makeDiv('amqEnsembleName', guess.bestGuess || '???'),
    score
  )
}

const makeSection = (title: string, guesses: Guess[]) =>
  makeDiv('', makeDiv('amqEnsembleHeader', title), ...guesses.map(makeMatch))

/** The matches so far, in the box that hides AMQ's song info. */
export function createSongInfo() {
  const hider = document.getElementById('qpInfoHider')
  const linkRow = document.getElementById('qpSongInfoLinkRow')

  const spacer = document.createElement('div')
  spacer.id = SPACER_ID
  spacer.hidden = true
  linkRow?.before(spacer)

  /** Complete artists, in the order that players completed them. */
  let completed: string[] = []

  const sortArtists = (artists: Guess[]) => {
    const full = artists.filter(isFullMatch)
    if (!full.length) completed = []
    for (const { bestGuess } of full) {
      if (!completed.includes(bestGuess)) completed.push(bestGuess)
    }
    full.sort(
      (a, b) => completed.indexOf(a.bestGuess) - completed.indexOf(b.bestGuess)
    )
    const partial = artists
      .filter((artist) => !isFullMatch(artist))
      .sort((a, b) => b.bestScore - a.bestScore)
    return { sorted: [...full, ...partial], fullCount: full.length }
  }

  /** Makes the box reach down to the answer input. */
  const fitHeight = () => {
    const box = document.getElementById('qpSongInfoContainer')
    const answer = document.getElementById('qpAnswerInputContainer')
    if (!box || !answer) return
    const gap = Math.ceil(
      answer.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom
    )
    if (gap <= 0) return
    spacer.style.height = `${gap}px`
    spacer.hidden = false
  }

  return {
    show(stats: Stats | null) {
      const { songName, group, artists } = stats ?? UNKNOWN_SONG
      const { sorted, fullCount } = sortArtists(artists)

      const title = document.createElement('h3')
      title.textContent = 'S/A Info'
      const info = makeDiv(
        '',
        title,
        makeSection('Song Name', [songName]),
        ...(group ? [makeSection('Group', [group])] : []),
        makeSection(`Artists (${fullCount}/${artists.length})`, sorted)
      )
      info.id = INFO_ID
      hider?.replaceChildren(info)
      fitHeight()
    },
    collapse() {
      spacer.hidden = true
    },
    clear() {
      completed = []
      spacer.hidden = true
      hider?.replaceChildren(AMQ_HIDER_TEXT)
    },
  }
}
