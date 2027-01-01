/**
 * Ensemble S/A: the host side of a song/artist game for one team. Players
 * guess the song name and the artists. When these are complete, the script
 * submits the anime name.
 *
 * This is a rewrite of "AMQ 🎺Ensemble🎺 Song/Artist gamemode" v2.42 by
 * Einlar (https://github.com/Einlar/AMQScripts). The game mode, its server
 * and its S/A integration userscript are Einlar's work. The server does the
 * matching and must run on this computer.
 */

import { GM_addStyle } from 'vite-plugin-monkey/dist/client'
import { getAllAnimeNames } from '@shared/anime'
import {
  type AnswerResultsData,
  addListener,
  addListeners,
  sendCommand,
} from '@shared/events'
import { sendChatMessage } from '@shared/game'
import { registerCommand } from './commands'
import {
  RULES_URL,
  createIntegrationChecks,
  isIntegrationScriptOn,
} from './ensemble/integration'
import { registerNicknames } from './ensemble/nicknames'
import { type Stats, createServer } from './ensemble/server'
import { loadSettings, saveSettings, toServerConfig } from './ensemble/settings'
import { createSettingsModal, settingsModalCss } from './ensemble/settingsModal'
import { createSongField, songFieldCss } from './ensemble/songField'
import { createSongInfo, songInfoCss } from './ensemble/songInfo'

const ORIGINAL_URL = 'https://github.com/Einlar/AMQScripts'

const isRanked = () =>
  (lobby.inLobby && lobby.settings.gameMode === 'Ranked') ||
  (quiz.inQuiz && quiz.gameMode === 'Ranked')

const currentFileNames = () =>
  Object.values(quizVideoController.getCurrentPlayer()?.videoMap ?? {})
    .flatMap((files) => Object.values(files ?? {}))
    .filter(Boolean)
    .map((file) => file.split('/').pop()!)

const lastSubmittedAnswer = (): string | null =>
  quiz.answerInput.typingInput.quizAnswerState.currentAnswer ?? null

const submitAnswer = (answer: string) => {
  if (!quiz.inQuiz || quiz.isSpectator) return
  $('#qpAnswerInput').val(answer)
  quiz.answerInput.submitAnswer(true)
}

const shuffle = (text: string) =>
  [...text]
    .map((char) => ({ char, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ char }) => char)

function requestGroupMembers(
  groupId: number,
  callback: (names: string[]) => void
) {
  const unbind = addListener('artist hover information', ({ hoverInfo }) => {
    if (hoverInfo.groupId !== groupId) return
    unbind()
    callback(
      [
        ...(hoverInfo.memberArtists ?? []),
        ...(hoverInfo.memberGroups ?? []),
      ].map(({ name }) => name)
    )
  })
  sendCommand('library', 'artist hover information', { groupId })
}

export default async function setup() {
  GM_addStyle(songFieldCss + songInfoCss + settingsModalCss)
  registerNicknames()

  const settings = loadSettings()
  const animeNames = getAllAnimeNames({ lowercase: true })
  const isValidAnime = (name: string) =>
    animeNames.current.includes(name.toLocaleLowerCase())

  let active = false
  /** Ensemble mode: the server shares the game with the other players. */
  let ensembleMode = false
  /** The S/A message replaces the player's own answer. */
  let showMessage = false
  let showInfo = true
  let focusTarget: 'song' | 'answer' = 'song'
  /** True while this script, not AMQ, keeps the answer input disabled. */
  let answerLocked = false
  let stats: Stats | null = null
  /**
   * The server's last answer for this song, also while the message is hidden.
   * The server sends the anime name only once per song.
   */
  let serverAnswer: string | null = null
  /** The last answer that this script submitted for this song. */
  let sentAnswer: string | null = null

  const checks = createIntegrationChecks()
  const songInfo = createSongInfo()

  const sendGuess = (guess: string) => {
    if (active && !isRanked()) server.score(guess)
  }
  const songField = createSongField(sendGuess)

  const server = createServer({
    onOpen() {
      gameChat.systemMessage('Ensemble S/A: ✅')
      sendConfig()
      server.requestAlts()
      if (quiz.inQuiz) sendCurrentSong()
      if (ensembleMode) checkEveryone()
    },
    onLost() {
      turnOff()
      gameChat.systemMessage(
        'Ensemble S/A: ❌',
        'There is no connection to the server.'
      )
    },
    onAnswer(answer) {
      serverAnswer = answer
      if (showMessage) submitServerAnswer()
    },
    onStats(newStats) {
      showSpecialCharacters(newStats)
      stats = newStats
      if (showInfo) songInfo.show(stats)
      if (!showMessage) return
      if (!stats) focusAnswer()
      else if (focusTarget === 'answer') focusSong()
    },
    onSkip() {
      if (showMessage && quiz.inQuiz) quiz.skipController.voteSkip()
    },
    onChat: sendChatMessage,
    onAlts: (alts) => modal.setAlts(alts),
  })

  const sendConfig = () =>
    server.setConfig({
      ...toServerConfig(settings),
      integration_enabled: ensembleMode,
    })

  const modal = createSettingsModal(settings, {
    onApply() {
      saveSettings(settings)
      sendConfig()
      gameChat.systemMessage('Ensemble S/A settings saved.')
    },
    onChangeAlt(operation, alt) {
      if (!server.isOpen()) {
        gameChat.systemMessage(
          'Turn on Ensemble S/A before you change the alts.'
        )
        return false
      }
      server.changeAlt(operation, alt)
      return true
    },
  })

  const sendCurrentSong = () =>
    server.setSong(
      quiz.quizDescription?.quizId ?? '',
      quiz.infoContainer.currentSongNumber,
      currentFileNames()
    )

  const showSpecialCharacters = (newStats: Stats | null) => {
    const characters = newStats?.specialCharacters
    if (!showMessage || !characters) return
    if (characters === stats?.specialCharacters) return
    sendChatMessage(`💀: ${shuffle(characters).join(' ')}`)
  }

  const lockAnswer = () => {
    if ($('#qpAnswerInput').prop('disabled')) return
    answerLocked = true
    quiz.answerInput.disable()
  }

  const submitServerAnswer = () => {
    if (serverAnswer === null || !quiz.inQuiz) return
    // Keep the player's own answer to a song that the server does not know.
    if (
      serverAnswer === settings.undefined_message &&
      lastSubmittedAnswer() !== null
    )
      return
    lockAnswer()
    sentAnswer = serverAnswer
    submitAnswer(serverAnswer)
  }

  /** Removes the submitted answer if this script submitted it. */
  const withdrawAnswer = () => {
    if (!quiz.inQuiz || quiz.isSpectator) return
    if (sentAnswer === null || lastSubmittedAnswer() !== sentAnswer) return
    sentAnswer = null
    $('#qpAnswerInput').val('')
    quiz.answerInput.typingInput.quizAnswerState.reset()
    // AMQ's own input does not submit an empty answer.
    sendCommand('quiz', 'quiz answer', { answer: ' ' })
  }

  /** Gives the answer input back to the player, without the S/A message. */
  const releaseAnswer = () => {
    if (!quiz.inQuiz) {
      answerLocked = false
      return
    }
    if (answerLocked) {
      answerLocked = false
      quiz.answerInput.enable()
    }
    const answer = lastSubmittedAnswer()
    if (answer && !isValidAnime(answer)) submitAnswer('')
  }

  const focusSong = () => {
    focusTarget = 'song'
    if (showMessage) songField.focus()
  }

  const focusAnswer = () => {
    focusTarget = 'answer'
    releaseAnswer()
    $('#qpAnswerInput').trigger('focus')
  }

  const setShowMessage = (show: boolean) => {
    showMessage = show
    gameChat.systemMessage(`S/A message: ${show ? '🎺' : '❌'}`)
    if (!show) {
      withdrawAnswer()
      focusAnswer()
      return
    }
    submitServerAnswer()
    sendGuess('')
    if (serverAnswer === settings.undefined_message) focusAnswer()
    else focusSong()
  }

  const checkEveryone = () => {
    if (!settings.auto_check_integration) return
    const players: { name: string }[] = Object.values(
      (quiz.inQuiz ? quiz.players : lobby.players) ?? {}
    )
    for (const { name } of [...players, ...gameChat.spectators]) {
      checks.check(name)
    }
  }

  const checkNewPlayer = ({ name }: { name: string }) => {
    if (ensembleMode && settings.auto_check_integration) checks.check(name)
  }

  /** Returns false in Ranked, where the script must not run. */
  const turnOn = () => {
    if (isRanked()) {
      gameChat.systemMessage(
        'You cannot use Ensemble S/A in Ranked. Use it in a different room.'
      )
      return false
    }
    active = true
    showMessage = false
    songField.setVisible(true)
    server.connect()
    return true
  }

  const turnOff = () => {
    ensembleMode = false
    checks.cancelAll()
    // The server keeps its settings after a disconnect. Without this, it stays
    // connected to the integration service.
    sendConfig()
    server.close()

    active = false
    showMessage = false
    focusTarget = 'song'
    stats = null
    serverAnswer = null
    if (sentAnswer !== null && !isValidAnime(sentAnswer)) withdrawAnswer()
    sentAnswer = null
    releaseAnswer()
    songField.clear()
    songField.setVisible(false)
    songInfo.clear()
    modal.setAlts([])
  }

  const start = () => {
    if (isIntegrationScriptOn()) {
      gameChat.systemMessage(
        'Turn off the S/A integration script (ALT+B) before you start Ensemble S/A.'
      )
      return
    }
    if (active) {
      ensembleMode = true
      sendConfig()
      if (server.isOpen()) checkEveryone()
      return
    }
    if (!turnOn()) return
    ensembleMode = true
    showMessage = true
  }

  const stop = () => {
    if (!ensembleMode) {
      gameChat.systemMessage('Ensemble mode is not on.')
      return
    }
    ensembleMode = false
    checks.cancelAll()
    sendConfig()
    gameChat.systemMessage(
      'Ensemble mode stopped.',
      'Ensemble S/A is still on for you. Use /ensemble end to turn it off.'
    )
  }

  const end = () => {
    if (!active) {
      gameChat.systemMessage('Ensemble S/A is not on.')
      return
    }
    turnOff()
    gameChat.systemMessage('Ensemble S/A is off.')
  }

  const toggle = () => {
    if (active) end()
    else turnOn()
  }

  const toggleMessage = () => {
    if (!active || !quiz.inQuiz) {
      gameChat.systemMessage(
        'You can change the S/A message only in a quiz, while Ensemble S/A is on.'
      )
      return
    }
    setShowMessage(!showMessage)
  }

  const toggleInfo = () => {
    showInfo = !showInfo
    if (!showInfo) songInfo.clear()
    else if (active && stats) songInfo.show(stats)
  }

  const subcommands: Record<string, { help: string; run: () => void }> = {
    start: {
      help: 'Turn on Ensemble S/A and share it with the players in the room',
      run: start,
    },
    stop: {
      help: 'Stop sharing, but keep Ensemble S/A on for you',
      run: stop,
    },
    end: { help: 'Turn off all Ensemble S/A features', run: end },
    toggle: {
      help: 'Turn Ensemble S/A on or off, without sharing (ALT+G)',
      run: toggle,
    },
    guess: { help: 'Show or hide the S/A message (ALT+H)', run: toggleMessage },
    infobox: {
      help: 'Show or hide the S/A info box (ALT+SHIFT+H)',
      run: toggleInfo,
    },
    config: {
      help: 'Open the settings (ALT+SHIFT+G)',
      run: () => modal.open(),
    },
    rules: {
      help: 'Send the link to the rules in chat',
      run: () => sendChatMessage(`🎺 Ensemble S/A rules: ${RULES_URL}`),
    },
  }

  registerCommand(
    'ensemble',
    () => ({
      shortHelp: 'Host a song/artist game',
      longHelp: [
        `Usage: /ensemble [${Object.keys(subcommands).join('|')}]`,
        ...Object.entries(subcommands).map(
          ([name, { help }]) => `${name}: ${help}`
        ),
        `Ensemble S/A: ${active ? 'on' : 'off'}. Ensemble mode: ${ensembleMode ? 'on' : 'off'}.`,
        `Original userscript and server by Einlar: ${ORIGINAL_URL}`,
      ].join('</br>'),
    }),
    (args) => {
      const name = args.trim().toLowerCase()
      if (Object.hasOwn(subcommands, name)) subcommands[name].run()
      else {
        gameChat.systemMessage(
          `Usage: /ensemble [${Object.keys(subcommands).join('|')}]`
        )
      }
    }
  )

  document.addEventListener('keydown', (event) => {
    if (!event.altKey && !event.metaKey) return
    let run: (() => void) | undefined
    if (event.code === 'KeyG') {
      if (event.shiftKey) run = active ? () => modal.open() : undefined
      else if (lobby.inLobby || quiz.inQuiz) run = toggle
    } else if (event.code === 'KeyH') {
      if (event.shiftKey) run = toggleInfo
      else if (active && quiz.inQuiz) run = toggleMessage
    }
    if (!run) return
    // On macOS, Option with a letter types a symbol.
    event.preventDefault()
    if (!event.repeat) run()
  })

  $('#qpAnswerInput').on('focus', () => {
    if (active && showMessage && focusTarget === 'song') focusSong()
  })

  const playNextVideo = quizVideoController.playNextVideo
  quizVideoController.playNextVideo = function () {
    playNextVideo.call(this)
    if (active) sendCurrentSong()
  }

  const storeSong = ({ songInfo: song }: AnswerResultsData) => {
    const fileName = currentFileNames()[0]
    const { artistInfo } = song
    if (!fileName || !artistInfo) return
    const names = {
      fileName,
      songName: song.songName,
      animeEnglish: song.animeNames.english,
      animeRomaji: song.animeNames.romaji,
    }
    if (artistInfo.groupId === undefined) {
      server.storeSong({ ...names, group: null, artists: [artistInfo.name] })
      return
    }
    requestGroupMembers(artistInfo.groupId, (artists) =>
      server.storeSong({ ...names, group: artistInfo.name, artists })
    )
  }

  const turnOffInNewRoom = ({ error }: { error?: boolean }) => {
    if (active && !error) end()
  }

  addListeners({
    'answer results': (data) => {
      songInfo.collapse()
      if (active) storeSong(data)
    },
    'game chat update': ({ messages }) => {
      messages.forEach(({ message }) => sendGuess(message))
    },
    'Game Chat Message': ({ message, teamMessage }) => {
      if (teamMessage) sendGuess(message)
    },
    'team member answer': ({ gamePlayerId, answer }) => {
      if (!active) return
      // While the S/A message shows, the player's own answer is that message.
      if (!showMessage || !quiz.players[gamePlayerId]?.isSelf) sendGuess(answer)
      server.setAnswers({
        ...Object.fromEntries(
          Object.entries(quiz.players).map(([id, player]) => [
            id,
            player.avatarSlot._answer,
          ])
        ),
        [gamePlayerId]: answer,
      })
    },
    'play next song': ({ songNumber }) => {
      // AMQ enables the answer input for each song.
      answerLocked = false
      serverAnswer = null
      sentAnswer = null
      songField.clear()
      if (!active) return
      server.setAnswers({})
      if (songNumber > 1 && settings.auto_message && !showMessage) {
        setShowMessage(true)
      }
    },
    'guess phase over': () => {
      // AMQ disables the answer input until the next song.
      answerLocked = false
      if (!active || !showMessage || !stats?.anime) return
      const answer = lastSubmittedAnswer()
      if ((!answer || !isValidAnime(answer)) && isValidAnime(stats.anime)) {
        sentAnswer = stats.anime
        submitAnswer(stats.anime)
      }
    },
    'Game Starting': () => {
      if (!active) return
      stats = null
      songInfo.clear()
      showMessage = settings.auto_show
      if (!showMessage) {
        gameChat.systemMessage(
          'The S/A message is off. Press ALT+H to show it.'
        )
      }
    },
    'New Player': checkNewPlayer,
    'New Spectator': checkNewPlayer,
    'Rejoining Player': checkNewPlayer,
    'Join Game': turnOffInNewRoom,
    'Spectate Game': turnOffInNewRoom,
  })
}
