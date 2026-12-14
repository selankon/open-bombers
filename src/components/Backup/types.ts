import { PdfAnotacions } from '~components/Anotacions/types'
import { MapaMental } from '~components/Mapes/types'
import { Cliche, Llista, MemoriaRecord } from '~components/Memoria/types'
import { Nota } from '~components/Notes/types'
import { PomodoroDia } from '~components/Pomodoro/types'
import { Recurs } from '~components/Temari/types'
import { Intent, PreguntaDesada } from '~components/Tests/types'

/**
 * Backup file. Besides these fields it holds one property per registered storage slice
 * (structure, cells, repassos, ics…), see services/storage.ts
 */
export interface BackupFile {
  version: number
  app: string
  exported_at: string
  // Mind maps (since v3)
  mapes?: MapaMental[]
  // Annotations of the syllabus PDFs (since v4). Transfer codes leave them out.
  anotacions?: PdfAnotacions[]
  // Phonetic code and mental file of the numbers (since v6). Transfer codes leave them out.
  memoria?: MemoriaRecord[]
  // Clichés and their lists (since v7). Transfer codes leave them out.
  llistes?: Llista[]
  cliches?: Cliche[]
  // Own temes and resources, and their files as data URLs (since v8). Transfer codes leave them out.
  recursos?: Recurs[]
  recursos_fitxers?: { id: string; data: string }[]
  // Notes and tasks (since v9)
  notes?: Nota[]
  // Pomodoros done, one record per day (since v10). Transfer codes leave them out.
  pomodoros?: PomodoroDia[]
  // Tests done and the questions they used, plus the user's own questions (since v11)
  test_intents?: Intent[]
  test_preguntes?: PreguntaDesada[]
  [slice: string]: any
}
