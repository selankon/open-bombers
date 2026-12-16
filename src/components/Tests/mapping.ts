import { Structure, Tema } from '~components/Planificacio/types'
import { Node } from '~src/services/tests/types'
import { Correspondencia } from './types'

/**
 * Automatic mapping of a provider's sections to our syllabus (see ../ESPECIFICACION-tests.md §5.4):
 * - tema: the number of the provider's tema code = the number of our `codi` (`TEMA 10.` → 10)
 * - apartat: the first number of the section code (`2.1` → 2) = the number of the apartat (`2.`), and if that
 *   fails, the apartat with the most similar title
 * Sections with no matching apartat, or that cover their whole tema (`tema_sencer`), go to the tema only; sections of
 * no tema of ours stay out. Choices made by the user (`manual`, or null for "don't use it") are never touched, and the
 * rest is worked out again every time.
 */

const firstNumber = (s: string) => s.match(/\d+/)?.[0] ?? null

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3)
  )

// Share of the words of `a` found in `b`
const similarity = (a: string, b: string) => {
  const wa = words(a)
  const wb = words(b)
  if (!wa.size) return 0
  let n = 0
  wa.forEach((w) => wb.has(w) && n++)
  return n / wa.size
}

const SIMILARITY_MIN = 0.5

const apartatOf = (tema: Tema, node: Node) => {
  if (node.tema_sencer) return undefined
  const n = firstNumber(node.codi)
  const byNumber = n !== null ? tema.apartats.find((a) => firstNumber(a.num) === n) : undefined
  if (byNumber) return byNumber
  let best: { row_id: string; score: number } | null = null
  for (const a of tema.apartats) {
    const score = similarity(node.nom, a.titol)
    if (score >= SIMILARITY_MIN && (!best || score > best.score)) best = { row_id: a.row_id, score }
  }
  return best ? tema.apartats.find((a) => a.row_id === best?.row_id) : undefined
}

/** The mapping of every section of the tree, keeping the user's own choices */
export const proposaCorrespondencia = (
  nodes: Node[],
  structure: Structure,
  actual: Record<string, Correspondencia | null>
): Record<string, Correspondencia | null> => {
  const temaByNumber = Object.fromEntries(
    structure.temes.map((tm) => [firstNumber(tm.codi), tm] as const).filter(([n]) => n !== null)
  ) as Record<string, Tema>
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const out: Record<string, Correspondencia | null> = {}
  for (const node of nodes) {
    if (node.nivell !== 'apartat') continue
    const prev = actual[node.id]
    if (prev === null || prev?.manual) {
      out[node.id] = prev
      continue
    }
    const pare = node.pare ? byId[node.pare] : undefined
    const n = pare ? firstNumber(pare.codi) : null
    const tema = n !== null ? temaByNumber[n] : undefined
    if (!tema) continue
    const apartat = apartatOf(tema, node)
    out[node.id] = { tema_id: tema.id, ...(apartat ? { row_id: apartat.row_id } : {}) }
  }
  return out
}
