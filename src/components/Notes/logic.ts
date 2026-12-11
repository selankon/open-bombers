import { DayString } from '~utils/dates'
import { Nota, NotaTipus } from './types'

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const nowIso = () => new Date().toISOString()
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

// A stored or imported record as a valid note, or null when it isn't one
export const migrateNota = (raw: any): Nota | null => {
  if (!raw || typeof raw.id !== 'string') return null
  const tipus: NotaTipus = raw.tipus === 'tasca' ? 'tasca' : 'nota'
  const fet = tipus === 'tasca' && !!raw.fet
  return {
    id: raw.id,
    tipus,
    titol: str(raw.titol),
    text: str(raw.text),
    temes: Array.isArray(raw.temes) ? Array.from(new Set(raw.temes.filter((x: unknown) => typeof x === 'string'))) : [],
    fet,
    fet_el: fet ? str(raw.fet_el) || null : null,
    data: tipus === 'tasca' && typeof raw.data === 'string' && DAY_RE.test(raw.data) ? raw.data : null,
    fixada: !!raw.fixada,
    creat: str(raw.creat) || nowIso(),
    modificat: str(raw.modificat) || nowIso(),
  }
}

// Pending tasks: pinned first, then by due day (the ones without a day last), then the newest
export const sortPendents = (a: Nota, b: Nota) => {
  if (a.fixada !== b.fixada) return a.fixada ? -1 : 1
  if (a.data !== b.data) {
    if (!a.data) return 1
    if (!b.data) return -1
    return a.data < b.data ? -1 : 1
  }
  return a.creat < b.creat ? 1 : -1
}

// Done tasks: the last one done first
export const sortFetes = (a: Nota, b: Nota) => ((a.fet_el ?? '') < (b.fet_el ?? '') ? 1 : -1)

// Notes: pinned first, then the last edited
export const sortNotes = (a: Nota, b: Nota) => {
  if (a.fixada !== b.fixada) return a.fixada ? -1 : 1
  return a.modificat < b.modificat ? 1 : -1
}

export type Venciment = 'passat' | 'avui' | 'futur'

export const vencimentOf = (nota: Nota, avui: DayString): Venciment | null => {
  if (!nota.data || nota.fet) return null
  if (nota.data < avui) return 'passat'
  if (nota.data === avui) return 'avui'
  return 'futur'
}

// Search over the title and the text, ignoring case and accents
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const matchesCerca = (nota: Nota, cerca: string) => {
  const q = fold(cerca.trim())
  return !q || fold(`${nota.titol}\n${nota.text}`).includes(q)
}

// Filter values for the tema: '' everything, SENSE_TEMA the ones without tema, otherwise a tema id
export const SENSE_TEMA = '_sense'

export const matchesTema = (nota: Nota, filter: string) =>
  !filter ? true : filter === SENSE_TEMA ? !nota.temes.length : nota.temes.includes(filter)
