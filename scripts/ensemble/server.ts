import {
  ENSEMBLE_SERVER_URL,
  type EnsembleSongData,
  joinFields,
  storeSongDataMessage,
} from '@shared/ensemble'
import type { ServerConfig } from './settings'

export interface Guess {
  /** Empty when nothing matched yet. */
  bestGuess: string
  /** 0 to 100. */
  bestScore: number
}

export interface Stats {
  songName: Guess
  group?: Guess
  artists: Guess[]
  /** The anime name. Present once the song and artists are complete. */
  anime?: string
  /** Doomed mode only. */
  specialCharacters?: string
}

export type AltType = 'song' | 'artist'

export interface Alt {
  name: string
  type: AltType
  alt: string
}

export type AltEntry = [name: string, type: AltType, alts: string[]]

interface ServerHandlers {
  onOpen: () => void
  /** The connection failed or the server closed it. `close()` skips this. */
  onLost: () => void
  onAnswer: (answer: string) => void
  /** Null when the server does not know the song. */
  onStats: (stats: Stats | null) => void
  onSkip: () => void
  onChat: (message: string) => void
  onAlts: (alts: AltEntry[]) => void
}

function parseStats(payload: string): Stats | null {
  const stats = JSON.parse(payload)
  return stats.songName ? stats : null
}

/** The connection to the Ensemble S/A server on this computer. */
export function createServer(handlers: ServerHandlers) {
  let websocket: WebSocket | null = null

  const isOpen = () => websocket?.readyState === WebSocket.OPEN

  const send = (message: string) => {
    if (isOpen()) websocket?.send(message)
  }

  const handleMessage = (message: string) => {
    const separator = message.indexOf(':')
    const payload = message.slice(separator + 1)
    switch (message.slice(0, separator)) {
      case 'answer':
        return handlers.onAnswer(payload)
      case 'stats':
        return handlers.onStats(parseStats(payload))
      case 'skip':
        return handlers.onSkip()
      case 'chat':
        return handlers.onChat(payload)
      case 'allAlts':
        return handlers.onAlts(JSON.parse(payload))
    }
  }

  return {
    isOpen,
    connect() {
      const current = new WebSocket(ENSEMBLE_SERVER_URL)
      websocket = current
      // A replaced or closed connection must not change the current state.
      current.onopen = () => {
        if (websocket === current) handlers.onOpen()
      }
      current.onmessage = (event) => {
        if (websocket === current) handleMessage(String(event.data))
      }
      current.onclose = () => {
        if (websocket !== current) return
        websocket = null
        handlers.onLost()
      }
    },
    /** Messages already sent still reach the server. */
    close() {
      const current = websocket
      websocket = null
      current?.close()
    },
    setSong(quizId: string, songNumber: number, fileNames: string[]) {
      if (!fileNames.length) return
      send(`setSongUrls ${[quizId, songNumber, ...fileNames].join(',')}`)
    },
    storeSong: (song: EnsembleSongData) => send(storeSongDataMessage(song)),
    score: (guess: string) => send(`score ${guess}`),
    setAnswers: (answers: Record<number, string | null>) =>
      send(`answers ${JSON.stringify(answers)}`),
    setConfig: (config: ServerConfig & { integration_enabled: boolean }) =>
      send(`updateConfig ${JSON.stringify(config)}`),
    requestAlts: () => send('getAllAlts'),
    changeAlt: (operation: 'add' | 'remove', { type, name, alt }: Alt) =>
      send(`configureAlt ${joinFields([operation, type, name, alt])}`),
  }
}
