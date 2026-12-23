import { Node } from '~src/services/tests/types'
import { TESTS } from '~utils/constants'
import { addDaysTo, DayString, dayOfTimestamp } from '~utils/dates'
import {
  Abast,
  Correspondencia,
  Intent,
  ModeTest,
  Nota,
  Pregunta,
  PreguntaDesada,
  ProveidorId,
  Puntuacio,
  Resposta,
  TestsConfig,
} from './types'

/**
 * Pure logic of the tests (see ../ESPECIFICACION-tests.md): scoring, statistics and how a test is split between
 * the providers. The answers are the source of everything: marks and statistics are never stored.
 */

export const defaultTestsConfig = (): TestsConfig => ({
  proveidors: { local: { actiu: true, enviar_resultats: false } },
  correspondencia: {},
  puntuacio: { ...TESTS.PUNTUACIO_DEFAULT },
  ultima_config: null,
  min_preguntes_tema: TESTS.MIN_PREGUNTES_TEMA,
  errors_passos: TESTS.ERRORS_PASSOS,
})

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

export const migrateTestsConfig = (raw: unknown): TestsConfig => {
  const def = defaultTestsConfig()
  if (!isObject(raw)) return def
  const p = isObject(raw.puntuacio) ? raw.puntuacio : {}
  return {
    proveidors: isObject(raw.proveidors) ? { ...def.proveidors, ...raw.proveidors } : def.proveidors,
    correspondencia: isObject(raw.correspondencia) ? raw.correspondencia : {},
    puntuacio: {
      encert: num(p.encert, def.puntuacio.encert),
      error: num(p.error, def.puntuacio.error),
      blanc: num(p.blanc, def.puntuacio.blanc),
    },
    ultima_config: isObject(raw.ultima_config) ? (raw.ultima_config as TestsConfig['ultima_config']) : null,
    min_preguntes_tema: Math.max(1, Math.round(num(raw.min_preguntes_tema, def.min_preguntes_tema))),
    errors_passos: Math.max(
      1,
      Math.min(TESTS.ERRORS_PASSOS_MAX, Math.round(num(raw.errors_passos, def.errors_passos)))
    ),
  }
}

// ---------- Scoring ----------

export const isEncert = (r: Resposta) => r.triada !== null && r.triada === r.correcta

/** Mark of some answers: right / wrong / blank, points and the 0-10 mark with the penalty */
export const notaOf = (respostes: Resposta[], puntuacio: Puntuacio): Nota => {
  let encerts = 0
  let errors = 0
  let blancs = 0
  for (const r of respostes) {
    if (r.triada === null) blancs++
    else if (r.triada === r.correcta) encerts++
    else errors++
  }
  const total = respostes.length
  const punts = encerts * puntuacio.encert + errors * puntuacio.error + blancs * puntuacio.blanc
  const max = total * puntuacio.encert
  return {
    total,
    encerts,
    errors,
    blancs,
    punts,
    nota: max > 0 ? Math.max(0, Math.min(10, (punts / max) * 10)) : 0,
    percent: total ? (encerts / total) * 100 : 0,
  }
}

export const formatNota = (n: number) => n.toLocaleString('ca', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const formatPercent = (n: number) => `${Math.round(n)} %`

// ---------- Statistics ----------

export interface Estadistica {
  respostes: Resposta[]
  // Latest test (ISO) with answers here
  darrer: string | null
}

export interface Estadistiques {
  total: Estadistica
  perTema: Record<string, Estadistica>
  perRow: Record<string, Estadistica>
  tests: number
}

const empty = (): Estadistica => ({ respostes: [], darrer: null })

const add = (map: Record<string, Estadistica>, key: string, r: Resposta, data: string) => {
  const e = (map[key] ??= empty())
  e.respostes.push(r)
  if (!e.darrer || data > e.darrer) e.darrer = data
}

/** Statistics of the finished tests, per tema and per apartat */
export const estadistiquesOf = (intents: Intent[]): Estadistiques => {
  const out: Estadistiques = { total: empty(), perTema: {}, perRow: {}, tests: 0 }
  for (const intent of intents) {
    if (!intent.fi) continue
    out.tests++
    for (const r of intent.respostes) {
      out.total.respostes.push(r)
      if (!out.total.darrer || intent.fi > out.total.darrer) out.total.darrer = intent.fi
      if (r.tema_id) add(out.perTema, r.tema_id, r, intent.fi)
      if (r.row_id) add(out.perRow, r.row_id, r, intent.fi)
    }
  }
  return out
}

/** The answers of a test grouped by tema, in the order of the syllabus */
export const respostesPerTema = (respostes: Resposta[], temaOrder: Record<string, number>) => {
  const groups: Record<string, Resposta[]> = {}
  for (const r of respostes) (groups[r.tema_id ?? ''] ??= []).push(r)
  return Object.entries(groups).sort(([a], [b]) => (temaOrder[a] ?? 1e9) - (temaOrder[b] ?? 1e9))
}

// The finished tests first by date (newest first), the unfinished ones out
export const testsFets = (intents: Intent[]) =>
  intents.filter((i) => i.fi).sort((a, b) => (b.fi as string).localeCompare(a.fi as string))

export const testObert = (intents: Intent[]) =>
  intents.filter((i) => !i.fi).sort((a, b) => b.modificat.localeCompare(a.modificat))[0] ?? null

// ---------- Splitting a test between providers ----------

/**
 * The provider nodes that cover a scope. `corr` null means the provider's nodes are our own syllabus (tema ids
 * and row ids, the user's own questions). An empty list means the whole syllabus.
 */
export const nodesOfAbast = (
  abast: Abast,
  nodes: Node[],
  corr: Record<string, Correspondencia | null> | null
): string[] => {
  if (abast.tipus === 'general') return []
  const ids = new Set(abast.ids)
  if (!corr) {
    const nivell = abast.tipus === 'temes' ? 'tema' : 'apartat'
    return nodes.filter((n) => n.nivell === nivell && ids.has(n.id)).map((n) => n.id)
  }
  // Mapped providers: the most specific nodes (apartats) that land in the scope
  return nodes
    .filter((n) => n.nivell === 'apartat')
    .filter((n) => {
      const c = corr[n.id]
      if (!c) return false
      return abast.tipus === 'temes' ? ids.has(c.tema_id) : !!c.row_id && ids.has(c.row_id)
    })
    .map((n) => n.id)
}

/** Questions a provider has for a scope */
export const disponiblesOf = (nodes: Node[], seleccio: string[]) => {
  if (!seleccio.length) {
    const top = nodes.filter((n) => !n.pare)
    return top.reduce((s, n) => s + n.preguntes, 0)
  }
  const chosen = new Set(seleccio)
  return nodes.filter((n) => chosen.has(n.id)).reduce((s, n) => s + n.preguntes, 0)
}

/**
 * Splits `total` questions between providers in proportion to what each one has (largest remainder), never
 * asking a provider for more than it has
 */
export const repartir = (disponibles: Partial<Record<ProveidorId, number>>, total: number) => {
  const entries = Object.entries(disponibles).filter(([, n]) => (n ?? 0) > 0) as [ProveidorId, number][]
  const sum = entries.reduce((s, [, n]) => s + n, 0)
  const out: Partial<Record<ProveidorId, number>> = {}
  if (!sum) return out
  const target = Math.min(total, sum)
  const raw = entries.map(([p, n]) => ({ p, n, exact: (target * n) / sum }))
  raw.forEach(({ p, exact, n }) => (out[p] = Math.min(n, Math.floor(exact))))
  let left = target - raw.reduce((s, { p }) => s + (out[p] ?? 0), 0)
  const order = [...raw].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)))
  while (left > 0) {
    const next = order.find(({ p, n }) => (out[p] ?? 0) < n)
    if (!next) break
    out[next.p] = (out[next.p] ?? 0) + 1
    left--
    order.push(order.splice(order.indexOf(next), 1)[0])
  }
  return out
}

/**
 * The same share for every key (capped by what each one has; the rest goes to the others), e.g. the questions of
 * each tema of a test, so every tema gets enough of them to count
 */
export const repartirIgual = (disponibles: Record<string, number>, total: number): Record<string, number> => {
  const out: Record<string, number> = Object.fromEntries(Object.keys(disponibles).map((k) => [k, 0]))
  let left = Math.min(
    total,
    Object.values(disponibles).reduce((s, n) => s + Math.max(0, n), 0)
  )
  while (left > 0) {
    const open = Object.keys(disponibles).filter((k) => out[k] < disponibles[k])
    if (!open.length) break
    const each = Math.max(1, Math.floor(left / open.length))
    for (const k of open) {
      if (!left) break
      const add = Math.min(each, disponibles[k] - out[k], left)
      out[k] += add
      left -= add
    }
  }
  return out
}

/** Random order (Fisher-Yates), without touching the input */
export const barrejar = <T>(list: T[]): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Where a question lands in our syllabus: its own fields (own questions) or the provider mapping */
export const ubicacioOf = (
  pregunta: Pregunta | PreguntaDesada,
  corr: Record<string, Correspondencia | null> | undefined
): { tema_id: string | null; row_id?: string } => {
  const own = pregunta as PreguntaDesada
  if (own.tema_id) return { tema_id: own.tema_id, row_id: own.row_id }
  const c = corr?.[pregunta.node]
  return c ? { tema_id: c.tema_id, row_id: c.row_id } : { tema_id: null }
}

// ---------- Stored records ----------

const str = (v: unknown): v is string => typeof v === 'string'

const migrateResposta = (raw: unknown): Resposta | null => {
  if (!isObject(raw) || !str(raw.pregunta) || !str(raw.correcta)) return null
  return {
    pregunta: raw.pregunta,
    tema_id: str(raw.tema_id) ? raw.tema_id : null,
    ...(str(raw.row_id) ? { row_id: raw.row_id } : {}),
    triada: str(raw.triada) ? raw.triada : null,
    correcta: raw.correcta,
    ms: num(raw.ms, 0),
  }
}

/** A stored test, or null when it is broken */
export const migrateIntent = (raw: unknown): Intent | null => {
  if (!isObject(raw) || !str(raw.id) || !str(raw.inici) || !Array.isArray(raw.respostes)) return null
  const respostes = raw.respostes.map(migrateResposta)
  if (respostes.some((r) => r === null)) return null
  const abast = isObject(raw.abast) ? raw.abast : {}
  return {
    id: raw.id,
    inici: raw.inici,
    fi: str(raw.fi) ? raw.fi : null,
    modificat: str(raw.modificat) ? raw.modificat : raw.inici,
    mode: raw.mode === 'practica' ? 'practica' : 'test',
    temps_s: typeof raw.temps_s === 'number' ? raw.temps_s : null,
    abast: {
      tipus: abast.tipus === 'temes' || abast.tipus === 'apartats' ? abast.tipus : 'general',
      ids: Array.isArray(abast.ids) ? abast.ids.filter(str) : [],
    },
    proveidors: Array.isArray(raw.proveidors) ? (raw.proveidors.filter(str) as ProveidorId[]) : [],
    respostes: respostes as Resposta[],
    actual: Math.max(0, Math.min(respostes.length - 1, num(raw.actual, 0))),
    ...(isObject(raw.enviament) ? { enviament: raw.enviament } : {}),
    ...(raw.origen === 'errors' || raw.origen === 'desades' ? { origen: raw.origen } : {}),
    ...(raw.origen === 'errors' && raw.repas_tot === true ? { repas_tot: true as const } : {}),
  }
}

/** A stored question, or null when it is broken */
export const migratePreguntaDesada = (raw: unknown): PreguntaDesada | null => {
  if (!isObject(raw) || !str(raw.id) || !str(raw.proveidor) || !str(raw.enunciat) || !str(raw.correcta)) return null
  if (!Array.isArray(raw.opcions)) return null
  const opcions = raw.opcions.filter((o: unknown) => isObject(o) && str(o.clau) && str(o.text))
  if (opcions.length < TESTS.OPCIONS_MIN) return null
  const t = str(raw.modificat) ? raw.modificat : str(raw.creat) ? raw.creat : new Date(0).toISOString()
  return {
    id: raw.id,
    proveidor: raw.proveidor as ProveidorId,
    enunciat: raw.enunciat,
    opcions: opcions.map((o: { clau: string; text: string }) => ({ clau: o.clau, text: o.text })),
    correcta: raw.correcta,
    ...(str(raw.explicacio) && raw.explicacio ? { explicacio: raw.explicacio } : {}),
    ...(str(raw.dificultat) ? { dificultat: raw.dificultat } : {}),
    node: str(raw.node) ? raw.node : '',
    ...(str(raw.tema_id) ? { tema_id: raw.tema_id } : {}),
    ...(str(raw.row_id) ? { row_id: raw.row_id } : {}),
    creat: str(raw.creat) ? raw.creat : t,
    modificat: t,
    ...(str(raw.desada) ? { desada: raw.desada } : {}),
  }
}

// Modes whose tests count for the paquet (a test of your errors is not a fair sample of the tema)
const MODES_PAQUET: ModeTest[] = ['test', 'practica']

/** A paquet result that comes from the tests done (one per tema and day) */
export interface ResultatDerivat {
  data: DayString
  percent: number
  // answers of the tema that day
  preguntes: number
  encerts: number
}

/**
 * Results of the tests done for the paquet: per tema and day, the % of its questions answered right (blank ones
 * count as not right). A tema counts only with enough questions; tests of errors or saved questions don't count,
 * as they are not a fair sample.
 */
export const resultatsDeTests = (intents: Intent[], minPreguntes: number): Record<string, ResultatDerivat[]> => {
  const acc = new Map<string, Map<DayString, { preguntes: number; encerts: number }>>()
  for (const intent of intents) {
    if (!intent.fi || intent.origen || !MODES_PAQUET.includes(intent.mode)) continue
    const day = dayOfTimestamp(intent.fi)
    for (const r of intent.respostes) {
      if (!r.tema_id) continue
      const perDay = acc.get(r.tema_id) ?? new Map()
      acc.set(r.tema_id, perDay)
      const cur = perDay.get(day) ?? { preguntes: 0, encerts: 0 }
      cur.preguntes++
      if (r.triada !== null && r.triada === r.correcta) cur.encerts++
      perDay.set(day, cur)
    }
  }
  const out: Record<string, ResultatDerivat[]> = {}
  for (const [temaId, perDay] of acc) {
    const list = [...perDay.entries()]
      .filter(([, v]) => v.preguntes >= minPreguntes)
      .map(([data, v]) => ({ data, ...v, percent: Math.round((v.encerts * 100) / v.preguntes) }))
      .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
    if (list.length) out[temaId] = list
  }
  return out
}

/**
 * Apartats of a tema that went worst in a test, worst first: the ones to review when the tema's result is weak
 */
export const apartatsFluixos = (intent: Intent, temaId: string, llindar: number): string[] => {
  const perRow = new Map<string, { n: number; ok: number }>()
  for (const r of intent.respostes) {
    if (r.tema_id !== temaId || !r.row_id) continue
    const cur = perRow.get(r.row_id) ?? { n: 0, ok: 0 }
    cur.n++
    if (r.triada !== null && r.triada === r.correcta) cur.ok++
    perRow.set(r.row_id, cur)
  }
  return [...perRow.entries()]
    .map(([row, v]) => ({ row, percent: (v.ok * 100) / v.n }))
    .filter((x) => x.percent < llindar)
    .sort((a, b) => a.percent - b.percent)
    .map((x) => x.row)
}

/** A question failed (or left blank) that is still to be learned */
export interface PreguntaFallada {
  pregunta: string
  tema_id: string | null
  row_id?: string
  // times failed or left blank
  errors: number
  // spaced reviews answered right since the last error
  pas: number
  // day it comes back to be reviewed (due when it is today or before)
  proper: DayString
  // when it was last answered
  darrera: string
}

export interface EstatErrors {
  // Sorted by the day they come back, the most failed first
  pendents: PreguntaFallada[]
  // Questions failed once and learned since
  consolidades: number
}

// Days until the review that follows the n-th right answer (n from 1)
const intervalDe = (pas: number) => {
  const dies = TESTS.ERRORS_INTERVALS_DIES
  return dies[Math.min(pas, dies.length) - 1]
}

/** What a right or wrong answer does to a failed question: it comes back on a day, or it is consolidated */
export const seguentPas = (
  f: Pick<PreguntaFallada, 'pas' | 'proper'> | undefined,
  ok: boolean,
  dia: DayString,
  passos: number,
  tot = false
): { pas: number; proper: DayString } | 'consolidada' | null => {
  if (!ok) return { pas: 0, proper: dia }
  // A right answer to a question never failed, or one answered before it is due, changes nothing
  if (!f) return null
  if (tot) return 'consolidada'
  if (dia < f.proper) return null
  const pas = f.pas + 1
  return pas >= passos ? 'consolidada' : { pas, proper: addDaysTo(dia, intervalDe(pas)) }
}

/**
 * The errors to review, from every test done (spaced repetition): a question failed or left blank is due the same
 * day; each time it is answered right when due it comes back after a longer interval (`TESTS.ERRORS_INTERVALS_DIES`),
 * and after `passos` right answers it is consolidated. A new error starts it again. A review of every error
 * (`repas_tot`) consolidates the ones answered right at once.
 */
export const estatErrors = (intents: Intent[], passos: number): EstatErrors => {
  const estat = new Map<string, PreguntaFallada>()
  const consolidades = new Set<string>()
  for (const intent of testsFets(intents).reverse()) {
    const dia = dayOfTimestamp(intent.fi as string)
    for (const r of intent.respostes) {
      const prev = estat.get(r.pregunta)
      const seg = seguentPas(prev, isEncert(r), dia, passos, !!intent.repas_tot)
      if (seg === null) continue
      if (seg === 'consolidada') {
        estat.delete(r.pregunta)
        consolidades.add(r.pregunta)
        continue
      }
      consolidades.delete(r.pregunta)
      estat.set(r.pregunta, {
        pregunta: r.pregunta,
        tema_id: r.tema_id,
        ...(r.row_id ? { row_id: r.row_id } : {}),
        errors: (prev?.errors ?? 0) + (seg.pas === 0 ? 1 : 0),
        ...seg,
        darrera: intent.fi as string,
      })
    }
  }
  return {
    pendents: [...estat.values()].sort(
      (a, b) => a.proper.localeCompare(b.proper) || b.errors - a.errors || b.darrera.localeCompare(a.darrera)
    ),
    consolidades: consolidades.size,
  }
}

/** Whether a question placed in our syllabus falls in a scope */
export const dinsAbast = (abast: Abast, lloc: { tema_id: string | null; row_id?: string }) =>
  abast.tipus === 'general' ||
  (abast.tipus === 'temes'
    ? !!lloc.tema_id && abast.ids.includes(lloc.tema_id)
    : !!lloc.row_id && abast.ids.includes(lloc.row_id))
