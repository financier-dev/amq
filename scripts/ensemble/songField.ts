const FIELD_ID = 'amq-ensemble-song-field'

export const songFieldCss = `
#${FIELD_ID} {
  width: 80%;
  margin: 8px auto 5px;
  padding: 5px;
}

#${FIELD_ID}[hidden] {
  display: none;
}
`

/** The song and artist input under AMQ's answer input. */
export function createSongField(onInput: (guess: string) => void) {
  const container = document.createElement('div')
  container.id = FIELD_ID
  container.className = 'floatingContainer'
  container.hidden = true

  const input = document.createElement('input')
  input.type = 'text'
  input.className = 'flatTextInput'
  input.placeholder = 'Song Name / Group / Artists'
  input.maxLength = 150
  container.append(input)
  document.getElementById('qpAnimeCenterContainer')?.append(container)

  const history: string[] = []

  input.addEventListener('input', () => onInput(input.value))
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      const guess = input.value.trim()
      if (guess && history.at(-1) !== guess) history.push(guess)
      input.value = ''
    } else if (event.key === 'z' && event.ctrlKey) {
      const guess = history.pop()
      if (guess === undefined) return
      event.preventDefault()
      input.value = guess
    }
  })

  const setVisible = (visible: boolean) => {
    container.hidden = !visible
    // AMQ sizes the quiz page to its content on `resize`.
    window.dispatchEvent(new Event('resize'))
  }

  return {
    setVisible,
    focus: () => input.focus(),
    clear() {
      input.value = ''
    },
  }
}
