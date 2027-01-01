/** The original userscript's key and format, so its settings carry over. */
const STORAGE_KEY = 'esaConfig'

export const MATCHING_MODES = ['doomed', 'strict', 'cumulative'] as const

/** The settings that the server uses. */
export interface ServerConfig {
  matching_mode: (typeof MATCHING_MODES)[number]
  anime_title_language: 'en' | 'jp'
  /** In percent. */
  partial_match_threshold: number
  /** In milliseconds. */
  delay_after_match: number
  undefined_message: string
  auto_skip: boolean
  /** In characters. */
  cumulative_threshold: number
}

export interface Settings extends ServerConfig {
  auto_show: boolean
  auto_message: boolean
  auto_check_integration: boolean
}

const DEFAULTS: Settings = {
  matching_mode: 'cumulative',
  anime_title_language: 'en',
  partial_match_threshold: 45,
  delay_after_match: 0,
  undefined_message: 'Nandesuka, kore? 🎺',
  auto_skip: true,
  cumulative_threshold: 5,
  auto_show: false,
  auto_message: false,
  auto_check_integration: true,
}

export function loadSettings(): Settings {
  let stored: Partial<Settings> = {}
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch (error) {
    console.error('[amq] Cannot read the Ensemble S/A settings', error)
  }
  const settings = { ...DEFAULTS, ...stored }
  if (!MATCHING_MODES.includes(settings.matching_mode)) {
    settings.matching_mode = DEFAULTS.matching_mode
  }
  return settings
}

export const saveSettings = (settings: Settings) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))

export const toServerConfig = (settings: Settings): ServerConfig => ({
  matching_mode: settings.matching_mode,
  anime_title_language: settings.anime_title_language,
  partial_match_threshold: settings.partial_match_threshold,
  delay_after_match: settings.delay_after_match,
  undefined_message: settings.undefined_message,
  auto_skip: settings.auto_skip,
  cumulative_threshold: settings.cumulative_threshold,
})
