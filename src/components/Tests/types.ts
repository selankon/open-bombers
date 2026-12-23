import { Pregunta, ProveidorId } from '~src/services/tests/types'

export type { Pregunta, ProveidorId }

export type ModeTest = 'test' | 'practica'

// Where the questions of a test come from: the providers (absent), the questions failed, or the saved ones
export type OrigenTest = 'errors' | 'desades'

// What goes into a test, always in our syllabus
export type AbastTipus = 'general' | 'temes' | 'apartats'

export interface Abast {
  tipus: AbastTipus
  // Tema ids or apartat row ids (empty with `general`)
  ids: string[]
}

export interface Puntuacio {
  encert: number
  error: number
  blanc: number
}

// Where a node of a provider goes in our syllabus (null: not used)
export interface Correspondencia {
  tema_id: string
  row_id?: string
  // Chosen by the user: a new automatic proposal doesn't overwrite it
  manual?: true
}

export interface ProveidorConfig {
  actiu: boolean
  enviar_resultats: boolean
}

export interface TestSetup {
  abast: Abast
  nombre: number
  mode: ModeTest
  // Time limit of the whole test (s); null = no limit
  temps_s: number | null
  proveidors: ProveidorId[]
  origen?: OrigenTest
  // Review of every failed question, due or not: the ones answered right are consolidated at once
  repas_tot?: true
}

// Slice `tests` (synced, in backups)
export interface TestsConfig {
  proveidors: Partial<Record<ProveidorId, ProveidorConfig>>
  correspondencia: Partial<Record<ProveidorId, Record<string, Correspondencia | null>>>
  puntuacio: Puntuacio
  ultima_config: TestSetup | null
  // Questions of a tema a test needs to count as a result of that tema in the paquet
  min_preguntes_tema: number
  // Spaced reviews answered right that consolidate a failed question (see `estatErrors`)
  errors_passos: number
}

export interface Resposta {
  pregunta: string
  // Fixed when the test is created, with the mapping of that moment
  tema_id: string | null
  row_id?: string
  // null = blank
  triada: string | null
  // Copy: the test makes sense without the question
  correcta: string
  // Time spent on the question (ms)
  ms: number
}

export type EnviamentEstat = 'pendent' | 'fet' | 'error'

// One test done (store `test_intents`). Closed tests never change, except their delivery to the providers.
export interface Intent {
  id: string
  inici: string
  // null = unfinished (it can be resumed)
  fi: string | null
  modificat: string
  mode: ModeTest
  temps_s: number | null
  abast: Abast
  origen?: OrigenTest
  repas_tot?: true
  proveidors: ProveidorId[]
  respostes: Resposta[]
  // Question shown when the test was left (to resume it there)
  actual: number
  enviament?: Partial<Record<ProveidorId, { estat: EnviamentEstat; intentat_el: string; error?: string }>>
}

// A question stored on this device (store `test_preguntes`): the user's own ones (the source) and copies of the
// ones of the tests done (to review them without connection)
export interface PreguntaDesada extends Pregunta {
  // Our syllabus, for the user's own questions (their node is the apartat or the tema)
  tema_id?: string
  row_id?: string
  creat: string
  modificat: string
  // Saved by the user to go over it again (when)
  desada?: string
}

export interface SavePreguntaParams {
  id?: string
  tema_id: string
  row_id?: string
  enunciat: string
  opcions: string[]
  correcta: string
  explicacio?: string
}

export interface CsvImportResult {
  importades: number
  errors: { fila: number; motiu: string }[]
}

// What the user answers in a running test
export interface RespondreParams {
  id: string
  index: number
  triada: string | null
  ms: number
}

// Score of a set of answers
export interface Nota {
  total: number
  encerts: number
  errors: number
  blancs: number
  punts: number
  // 0-10, with the penalty of the scoring rule
  nota: number
  // Right answers / questions · 100 (blanks count as not right)
  percent: number
}
