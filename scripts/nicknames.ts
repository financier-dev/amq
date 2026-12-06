/**
 * `/nicknames <artist>` lists the artist alts that the Ensemble S/A server
 * has loaded from its `customization.yaml`. The server's built-in alts are
 * not included, because the server does not send them.
 */

import { registerCommand } from './commands'

const ENSEMBLE_SERVER_URL = 'ws://localhost:8765'
const TIMEOUT_MS = 5_000

type AltEntry = [name: string, type: 'song' | 'artist', alts: string[]]

/** Asks the server for every alt, on a connection of its own. */
function fetchAlts(): Promise<AltEntry[]> {
  return new Promise((resolve, reject) => {
    const websocket = new WebSocket(ENSEMBLE_SERVER_URL)
    const timer = setTimeout(() => {
      websocket.close()
      reject(new Error('the Ensemble server did not answer'))
    }, TIMEOUT_MS)
    websocket.onopen = () => websocket.send('getAllAlts')
    websocket.onerror = () => {
      clearTimeout(timer)
      reject(new Error(`cannot connect to ${ENSEMBLE_SERVER_URL}`))
    }
    websocket.onmessage = (event) => {
      const message = String(event.data)
      if (!message.startsWith('allAlts:')) return
      clearTimeout(timer)
      websocket.close()
      resolve(JSON.parse(message.slice('allAlts:'.length)))
    }
  })
}

const normalize = (name: string) =>
  name.trim().toLowerCase().split(/\s+/).join(' ')

/** "Rie Murakawa" also matches "murakawa rie". */
const nameMatches = (name: string, query: string) => {
  const target = normalize(name)
  return target === query || target.split(' ').reverse().join(' ') === query
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default async function setup() {
  registerCommand(
    'nicknames',
    () => ({
      shortHelp: 'Show the nicknames of an artist',
      longHelp:
        'Usage: /nicknames &lt;artist&gt;</br>Shows the artist nicknames that the Ensemble S/A server uses. Case does not matter, and the family name can come first.',
    }),
    (args) => {
      const query = normalize(args)
      if (!query) {
        gameChat.systemMessage('Usage: /nicknames &lt;artist&gt;')
        return
      }
      fetchAlts().then(
        (alts) => {
          const matches = alts.filter(
            ([name, type]) => type === 'artist' && nameMatches(name, query)
          )
          if (!matches.length) {
            gameChat.systemMessage(
              `No nicknames for ${escapeHtml(args.trim())}.`
            )
            return
          }
          for (const [name, , nicknames] of matches) {
            gameChat.systemMessage(
              `${escapeHtml(name)}: ${nicknames.map(escapeHtml).join(', ')}`
            )
          }
        },
        (error: Error) =>
          gameChat.systemMessage(`/nicknames failed: ${error.message}`)
      )
    }
  )
}
