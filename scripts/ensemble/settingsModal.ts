import type { Alt, AltEntry, AltType } from './server'
import type { Settings } from './settings'

const MODAL_ID = 'amq-ensemble-settings'

export const settingsModalCss = `
#${MODAL_ID} .modal-body {
  max-height: calc(100vh - 150px);
  overflow-y: auto;
  padding: 14px;
}

#${MODAL_ID} [hidden] {
  display: none;
}

#${MODAL_ID} input:not([type='checkbox']),
#${MODAL_ID} select {
  padding: 3px 6px;
  border: 1px solid #6d6d6d;
  border-radius: 4px;
  color: #f8f9fa;
  background-color: #1b1b1b;
}

#${MODAL_ID} .amqEnsembleSetting {
  display: grid;
  grid-template-columns: 1fr 200px;
  gap: 2px 14px;
  align-items: center;
  margin-bottom: 12px;
  font-weight: normal;
}

#${MODAL_ID} .amqEnsembleSetting > input[type='checkbox'] {
  justify-self: start;
  margin: 0;
}

#${MODAL_ID} .amqEnsembleSetting > small {
  grid-column: 1 / -1;
  color: #b0b0b0;
}

#${MODAL_ID} .amqEnsembleAltForm {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

#${MODAL_ID} .amqEnsembleAltForm input {
  flex: 1;
  min-width: 0;
}

#${MODAL_ID} table {
  width: 100%;
}

#${MODAL_ID} :is(th, td) {
  padding: 2px 6px;
  overflow-wrap: anywhere;
}

#${MODAL_ID} tbody tr:nth-child(odd) {
  background-color: rgba(0, 0, 0, 0.25);
}
`

const html = `
<div class="modal fade tab-modal" id="${MODAL_ID}" tabindex="-1" role="dialog">
  <div class="modal-dialog" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
        <h4 class="modal-title">Ensemble S/A Settings</h4>
        <div class="tabContainer">
          <div class="tab clickAble selected" data-tab="main"><h5>Main</h5></div>
          <div class="tab clickAble" data-tab="alts"><h5>Alts</h5></div>
        </div>
      </div>
      <div class="modal-body">
        <form data-panel="main">
          <label class="amqEnsembleSetting">
            Matching mode
            <select name="matching_mode">
              <option value="doomed">Doomed</option>
              <option value="strict">Strict</option>
              <option value="cumulative">Cumulative</option>
            </select>
            <small>
              Doomed: one player types the full name. Case, symbols and spaces
              must be exact.<br>
              Strict: one player types the full name without typos. Put commas
              between names.<br>
              Cumulative: each correct word counts, from any player. You do not
              need commas.
            </small>
          </label>
          <label class="amqEnsembleSetting">
            Anime title language
            <select name="anime_title_language">
              <option value="en">English</option>
              <option value="jp">Romaji</option>
            </select>
          </label>
          <label class="amqEnsembleSetting">
            Guess reveal threshold (%)
            <input name="partial_match_threshold" type="number" min="0" max="100" step="5" required>
            <small>
              A partial match shows when its score reaches this value. Dots
              replace the missing characters.
            </small>
          </label>
          <label class="amqEnsembleSetting">
            Cumulative threshold (characters)
            <input name="cumulative_threshold" type="number" min="3" max="10" required>
            <small>
              The number of correct characters in a row that a guess needs.
              Only cumulative mode uses it.
            </small>
          </label>
          <label class="amqEnsembleSetting">
            Delay before the anime title (ms)
            <input name="delay_after_match" type="number" min="0" max="1000" step="100" required>
          </label>
          <label class="amqEnsembleSetting">
            Undefined message
            <input name="undefined_message" type="text">
            <small>Shows when the server does not know the song.</small>
          </label>
          <label class="amqEnsembleSetting">
            Show the S/A message when a quiz starts
            <input name="auto_show" type="checkbox">
          </label>
          <label class="amqEnsembleSetting">
            Show the S/A message again for each new song
            <input name="auto_message" type="checkbox">
          </label>
          <label class="amqEnsembleSetting">
            Vote to skip when the S/A is complete
            <input name="auto_skip" type="checkbox">
          </label>
          <label class="amqEnsembleSetting">
            Check players for the S/A integration script
            <input name="auto_check_integration" type="checkbox">
            <small>
              In ensemble mode, each player and spectator gets direct messages
              from you.
            </small>
          </label>
          <button type="submit" class="btn btn-primary">Apply</button>
        </form>
        <div data-panel="alts" hidden>
          <div class="amqEnsembleAltForm">
            <input type="search" placeholder="Search alts">
          </div>
          <form class="amqEnsembleAltForm">
            <select name="type">
              <option value="artist">Artist</option>
              <option value="song">Song</option>
            </select>
            <input name="name" placeholder="Original name (exact)" required>
            <input name="alt" placeholder="Alternative name" required>
            <button type="submit" class="btn btn-primary">Add</button>
          </form>
          <p data-empty>No alts to show. Alts load when Ensemble S/A connects.</p>
          <table>
            <thead>
              <tr>
                <th class="clickAble" data-sort="type">Type</th>
                <th class="clickAble" data-sort="name">Name</th>
                <th class="clickAble" data-sort="alt">Alt</th>
                <th></th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</div>
`

interface ModalHandlers {
  onApply: () => void
  /** Returns false when the change was not sent. */
  onChangeAlt: (operation: 'add' | 'remove', alt: Alt) => boolean
}

const isSameAlt = (a: Alt, b: Alt) =>
  a.type === b.type && a.name === b.name && a.alt === b.alt

/** Writes the applied values to `settings`. */
export function createSettingsModal(
  settings: Settings,
  { onApply, onChangeAlt }: ModalHandlers
) {
  document
    .getElementById('gameContainer')
    ?.insertAdjacentHTML('beforeend', html)
  const modal = document.getElementById(MODAL_ID)!
  const find = <T extends HTMLElement>(selector: string) =>
    modal.querySelector<T>(selector)!

  const settingsForm = find<HTMLFormElement>('form[data-panel="main"]')
  const altForm = find<HTMLFormElement>('[data-panel="alts"] form')
  const search = find<HTMLInputElement>('input[type="search"]')
  const tableBody = find('tbody')
  const emptyText = find('[data-empty]')

  const fields = [
    ...settingsForm.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      '[name]'
    ),
  ]
  const isCheckbox = (
    field: HTMLInputElement | HTMLSelectElement
  ): field is HTMLInputElement & { type: 'checkbox' } =>
    field.type === 'checkbox'

  const fillForm = () => {
    for (const field of fields) {
      const value = settings[field.name as keyof Settings]
      if (isCheckbox(field)) field.checked = Boolean(value)
      else field.value = String(value)
    }
  }

  const readForm = () =>
    Object.fromEntries(
      fields.map((field) => {
        if (isCheckbox(field)) return [field.name, field.checked]
        if (field.type === 'number') return [field.name, Number(field.value)]
        return [field.name, field.value]
      })
    ) as unknown as Settings

  const selectTab = (name: string) => {
    for (const tab of modal.querySelectorAll<HTMLElement>('[data-tab]')) {
      tab.classList.toggle('selected', tab.dataset.tab === name)
    }
    for (const panel of modal.querySelectorAll<HTMLElement>('[data-panel]')) {
      panel.hidden = panel.dataset.panel !== name
    }
  }

  let alts: Alt[] = []
  let sortKey: keyof Alt = 'name'
  let sortDirection = 1

  const makeRow = (entry: Alt) => {
    const row = document.createElement('tr')
    row.className = 'clickAble'
    for (const text of [
      entry.type === 'song' ? 'Song' : 'Artist',
      entry.name,
      entry.alt,
    ]) {
      row.insertCell().textContent = text
    }
    row.addEventListener('click', () => {
      for (const key of ['type', 'name', 'alt'] as const) {
        const field = altForm.elements.namedItem(key) as HTMLInputElement
        field.value = entry[key]
      }
    })

    const removeIcon = document.createElement('i')
    removeIcon.className = 'fa fa-trash clickAble'
    removeIcon.title = 'Remove this alt'
    removeIcon.addEventListener('click', (event) => {
      event.stopPropagation()
      if (!onChangeAlt('remove', entry)) return
      alts = alts.filter((alt) => !isSameAlt(alt, entry))
      renderAlts()
    })
    row.insertCell().append(removeIcon)
    return row
  }

  const renderAlts = () => {
    const query = search.value.trim().toLowerCase()
    const shown = alts
      .filter(({ name, alt }) =>
        [name, alt].some((text) => text.toLowerCase().includes(query))
      )
      .sort((a, b) => sortDirection * a[sortKey].localeCompare(b[sortKey]))
    tableBody.replaceChildren(...shown.map(makeRow))
    emptyText.hidden = shown.length > 0
  }

  settingsForm.addEventListener('submit', (event) => {
    event.preventDefault()
    Object.assign(settings, readForm())
    onApply()
    $(modal).modal('hide')
  })

  altForm.addEventListener('submit', (event) => {
    event.preventDefault()
    const data = new FormData(altForm)
    const entry: Alt = {
      type: data.get('type') as AltType,
      name: String(data.get('name')).trim(),
      alt: String(data.get('alt')).trim(),
    }
    if (!entry.name || !entry.alt) return
    if (alts.some((alt) => isSameAlt(alt, entry))) return
    if (!onChangeAlt('add', entry)) return
    alts.push(entry)
    altForm.reset()
    renderAlts()
  })

  search.addEventListener('input', renderAlts)

  for (const header of modal.querySelectorAll<HTMLElement>('[data-sort]')) {
    header.addEventListener('click', () => {
      const key = header.dataset.sort as keyof Alt
      sortDirection = key === sortKey ? -sortDirection : 1
      sortKey = key
      renderAlts()
    })
  }

  for (const tab of modal.querySelectorAll<HTMLElement>('[data-tab]')) {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab!))
  }

  renderAlts()

  return {
    open() {
      fillForm()
      selectTab('main')
      $(modal).modal('show')
    },
    setAlts(entries: AltEntry[]) {
      alts = entries.flatMap(([name, type, names]) =>
        names.map((alt) => ({ name, type, alt }))
      )
      renderAlts()
    },
  }
}
