/**
 * Direct messages between the host and players who have the S/A integration
 * userscript ("May The Melody Reach You"). The command texts and the version
 * must match that script.
 */

import { addListener, sendCommand } from '@shared/events'

const COMMAND_PREFIX = '[MayTheMelodyReachYou]'
const INTEGRATION_VERSION = '0.60'
export const RULES_URL = 'https://pastebin.com/0ke6krzM'

const MESSAGE_INTERVAL_MS = 300
const REPLY_TIMEOUT_MS = 5_000

interface DirectMessage {
  target: string
  message: string
  onSent?: () => void
}

function createMessageQueue() {
  let queue: DirectMessage[] = []
  let sending = false

  const sendNext = () => {
    const next = queue.shift()
    sending = next !== undefined
    if (!next) return
    const { target, message, onSent } = next
    sendCommand('social', 'chat message', { target, message })
    onSent?.()
    setTimeout(sendNext, MESSAGE_INTERVAL_MS)
  }

  return {
    add(...messages: DirectMessage[]) {
      queue.push(...messages)
      if (!sending) sendNext()
    },
    clear() {
      queue = []
    },
  }
}

/** Keeps the scripts' command messages out of the direct message boxes. */
function hideCommandMessages() {
  const handleMessage = ChatBar.prototype.handleMessage
  ChatBar.prototype.handleMessage = function (
    name: string,
    message: string,
    ...rest: unknown[]
  ) {
    if (message?.startsWith(COMMAND_PREFIX)) return
    return handleMessage.call(this, name, message, ...rest)
  }
}

/** True when the player's own integration userscript is on. */
export const isIntegrationScriptOn = () =>
  document.getElementById('esaIntegration')?.textContent?.trim() === 'on'

/**
 * Finds out which players have the integration userscript, and activates it
 * for them.
 */
export function createIntegrationChecks() {
  hideCommandMessages()

  const queue = createMessageQueue()
  /** Players who did not reply yet. The timer starts with the request. */
  const pending = new Map<string, ReturnType<typeof setTimeout> | undefined>()

  const reportMissing = (target: string) => {
    pending.delete(target)
    queue.add({
      target,
      message:
        "It appears you don't have the integration script installed (or it's not up-to-date). If you want, you can find the link in the pastebin above.",
    })
    gameChat.systemMessage(
      `${target} does not have the current S/A integration script.`
    )
  }

  addListener('chat message', ({ sender, message }) => {
    if (!pending.has(sender)) return
    if (message !== `${COMMAND_PREFIX}V:${INTEGRATION_VERSION}`) return
    clearTimeout(pending.get(sender))
    pending.delete(sender)
    queue.add(
      { target: sender, message: `${COMMAND_PREFIX}activate` },
      { target: sender, message: 'Your s/a integration is active! 🎺' }
    )
    gameChat.systemMessage(`${sender} has the S/A integration script.`)
  })

  return {
    check(target: string) {
      if (target === selfName || pending.has(target)) return
      pending.set(target, undefined)
      queue.add(
        {
          target,
          message: `o/ Welcome to the Ensemble S/A game! 🎺 Rules here: ${RULES_URL}`,
        },
        {
          target,
          message:
            'Lemme quickly check if you have the (optional) s/a integration script...',
        },
        {
          target,
          message: `${COMMAND_PREFIX}version`,
          onSent: () =>
            pending.set(
              target,
              setTimeout(() => reportMissing(target), REPLY_TIMEOUT_MS)
            ),
        }
      )
    },
    cancelAll() {
      queue.clear()
      pending.forEach((timer) => clearTimeout(timer))
      pending.clear()
    },
  }
}
