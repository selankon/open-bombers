import { IDB_STORES, TESTS } from '~utils/constants'
import { db } from '../db'
import { Node } from './types'

/**
 * «Exàmens anteriors»: the questions of past Bombers access exams, from a file the user imports (made by
 * integracions/examenes-pasados/banc.mjs; see ../ESPECIFICACION-tests.md §5.5). The file is never in the repo: it is
 * imported on one device and reaches the others through the sync, one record per tab of the source sheet.
 */

export interface PreguntaExamen {
  // `${exam}-${number}`, e.g. `81-25-4` (stable between imports)
  id: string
  // «81/25», «2009»…
  examen: string
  num: number
  enunciat: string
  opcions: { clau: string; text: string }[]
  // Absent: annulled or with no known answer (never asked in a test)
  correcta?: string
  anullada?: true
  // Where the answer comes from: the official answer key or the sheet
  font?: 'oficial' | 'full'
  // Out of the current syllabus (never asked in a test)
  fora_temari?: true
}

// One tab of the sheet (store `test_examens`): its questions, which go to one tema of our syllabus
export interface PestanyaExamens {
  id: string
  nom: string
  // Number of the tema of the syllabus («9»), or null when the tab has none
  tema: string | null
  preguntes: PreguntaExamen[]
  // When it was imported (every tab of one import has the same)
  importat: string
}

export class BancError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BancError'
  }
}

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && !!v.trim()

/** A question can be asked: it has a right answer among its options, is not annulled and is in the syllabus */
export const preguntable = (p: PreguntaExamen) =>
  !!p.correcta && !p.anullada && !p.fora_temari && p.opcions.some((o) => o.clau === p.correcta)

const parsePregunta = (raw: unknown): PreguntaExamen | null => {
  if (!isObject(raw) || !isText(raw.id) || !isText(raw.examen) || !isText(raw.enunciat)) return null
  if (!Array.isArray(raw.opcions)) return null
  const opcions = raw.opcions
    .filter((o: unknown) => isObject(o) && isText(o.clau) && typeof o.text === 'string')
    .map((o: Record<string, string>) => ({ clau: o.clau.trim().toUpperCase(), text: o.text.trim() }))
  if (opcions.length < 2) return null
  return {
    id: raw.id.trim(),
    examen: raw.examen.trim(),
    num: typeof raw.num === 'number' ? raw.num : 0,
    enunciat: raw.enunciat.trim(),
    opcions,
    ...(isText(raw.correcta) ? { correcta: raw.correcta.trim().toUpperCase() } : {}),
    ...(raw.anullada === true ? { anullada: true as const } : {}),
    ...(raw.font === 'oficial' || raw.font === 'full' ? { font: raw.font } : {}),
    ...(raw.fora_temari === true ? { fora_temari: true as const } : {}),
  }
}

/**
 * The tabs of an imported file (pure). Throws BancError when it is not a file of banc.mjs; questions with a broken
 * shape are left out and counted.
 */
export const parseBanc = (text: string, importat: string): { pestanyes: PestanyaExamens[]; descartades: number } => {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BancError('not json')
  }
  if (!isObject(raw) || raw.format !== TESTS.EXAMENS_FORMAT || !Array.isArray(raw.pestanyes)) {
    throw new BancError('not an exams file')
  }
  if (typeof raw.version !== 'number' || raw.version > TESTS.EXAMENS_VERSION) throw new BancError('newer version')
  let descartades = 0
  const pestanyes: PestanyaExamens[] = []
  for (const t of raw.pestanyes) {
    if (!isObject(t) || !isText(t.id) || !isText(t.nom) || !Array.isArray(t.preguntes)) continue
    const preguntes: PreguntaExamen[] = []
    for (const q of t.preguntes) {
      const p = parsePregunta(q)
      if (p) preguntes.push(p)
      else descartades++
    }
    pestanyes.push({ id: t.id, nom: t.nom.trim(), tema: isText(t.tema) ? t.tema.trim() : null, preguntes, importat })
  }
  if (!pestanyes.some((t) => t.preguntes.length)) throw new BancError('no questions')
  return { pestanyes, descartades }
}

export const pestanyesExamens = () => db.getAll<PestanyaExamens>(IDB_STORES.TEST_EXAMENS)

const temaNode = (tema: string) => `tema:${tema}`
export const pestanyaNode = (id: string) => `pestanya:${id}`

/**
 * The provider's tree (pure): one tema node per tema number and one node per tab below it, with the questions that
 * can be asked. A question in several tabs counts once per tema.
 */
export const arbreExamens = (pestanyes: PestanyaExamens[]): Node[] => {
  const perTema = new Map<string, Set<string>>()
  const noms = new Map<string, string[]>()
  const nodes: Node[] = []
  for (const t of pestanyes) {
    const ids = t.preguntes.filter(preguntable).map((p) => p.id)
    nodes.push({
      id: pestanyaNode(t.id),
      ...(t.tema ? { pare: temaNode(t.tema) } : {}),
      codi: '',
      nom: t.nom,
      nivell: 'apartat',
      preguntes: ids.length,
      tema_sencer: true,
    })
    if (t.tema) {
      const set = perTema.get(t.tema) ?? new Set<string>()
      ids.forEach((id) => set.add(id))
      perTema.set(t.tema, set)
      // «T9: FÍSICA» → «FÍSICA»: the tema node is named after its tabs
      noms.set(t.tema, [...(noms.get(t.tema) ?? []), t.nom.replace(/^T?\s*\d+\s*:\s*/i, '').trim() || t.nom])
    }
  }
  for (const [tema, ids] of perTema) {
    const nom = (noms.get(tema) ?? []).join(' · ')
    nodes.push({ id: temaNode(tema), codi: tema, nom, nivell: 'tema', preguntes: ids.size })
  }
  return nodes
}

export interface ResumExamens {
  pestanyes: number
  // Different questions in the bank, and the ones that can be asked
  preguntes: number
  preguntables: number
  importat: string
}

export const resumExamens = (pestanyes: PestanyaExamens[]): ResumExamens | null => {
  if (!pestanyes.length) return null
  // A question may be in several tabs, in the syllabus in one and out of it in another: it counts if it can be asked
  const ids = new Set(pestanyes.flatMap((t) => t.preguntes.map((p) => p.id)))
  const preguntables = new Set(pestanyes.flatMap((t) => t.preguntes.filter(preguntable).map((p) => p.id)))
  return {
    pestanyes: pestanyes.length,
    preguntes: ids.size,
    preguntables: preguntables.size,
    importat: pestanyes.map((t) => t.importat).sort()[pestanyes.length - 1],
  }
}
