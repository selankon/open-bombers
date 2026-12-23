import { DayString } from '~utils/dates'

// The three periods of the timer: a pomodoro (focus), a short break and a long break
export const FASES = ['pomodoro', 'curt', 'llarg'] as const
export type Fase = (typeof FASES)[number]

// Alarm sounds (synthesized, see sounds.ts)
export const SONS = ['campana', 'xilofon', 'digital', 'gong', 'ocell'] as const
export type So = (typeof SONS)[number]

/** Settings (a slice: synced and saved in backups) */
export interface PomodoroConfig {
  // Minutes of each period
  pomodoro_min: number
  curt_min: number
  llarg_min: number
  // Pomodoros until the long break
  llarga_cada: number
  // Start the next period on its own: the break after a pomodoro, the pomodoro after a short break and the
  // pomodoro after a long break
  auto_pauses: boolean
  auto_pomodoros: boolean
  auto_pomodoros_llarga: boolean
  // Alarm at the end of every period
  alarma: boolean
  so: So
  // 0–100
  volum: number
  // Times the sound plays
  repeticions: number
  // System notification when the app is in the background
  notificacions: boolean
  // The whole app takes the colors of the period while the timer runs
  colors: boolean
  // Pomodoros a day you aim for (reports)
  objectiu_diari: number
}

/**
 * The timer of this device (not synced). Times are epoch ms.
 * Running: `fi` is set. Paused: `restant` is set. Stopped: both null (the whole period is left).
 */
export interface TimerState {
  fase: Fase
  fi: number | null
  restant: number | null
  // Length of the current period (ms), fixed when it starts so changing the settings doesn't move it
  durada: number
  // Pomodoros done since the last long break
  fets: number
  // The pomodoro being done: its id and when it first started (ISO)
  sessio: string | null
  inici: string | null
  // Temes you said you are studying (ids). Kept from one pomodoro to the next.
  temes: string[]
}

export type TimerEstat = 'aturat' | 'enMarxa' | 'pausa'

// What can be open while you study
// A test counts by the tema of the question on screen
export type MaterialTipus = 'pdf' | 'mapa' | 'nota' | 'test'

/** The material on screen, resolved by the tab that shows it */
export interface Material {
  // `<tipus>:<id>`
  clau: string
  tipus: MaterialTipus
  titol: string
  // Temes it belongs to (ids), maybe none
  temes: string[]
}

/** Where the current pomodoro went, filled by the tab you are looking at (device only) */
export interface FocusState {
  sessio: string | null
  // Seconds with each material on screen
  materials: Record<string, Material & { segons: number }>
}

/** One pomodoro done (or stopped after a while) */
export interface PomodoroSessio {
  id: string
  inici: string
  fi: string
  // Seconds of focus, without the pauses
  segons: number
  // Seconds it was set to last
  planificat: number
  complet: boolean
  // Seconds given to each tema (ids), and those that went to no tema
  temes: Record<string, number>
  sense_tema: number
  // Materials that were open, with their seconds
  materials: (Material & { segons: number })[]
  // Temes you chose by hand
  triats: string[]
}

/** IndexedDB record: the pomodoros of one day (one sync unit per day, merged session by session) */
export interface PomodoroDia {
  id: DayString
  sessions: Record<string, PomodoroSessio>
}
