import { arbreExamens, pestanyaNode, pestanyesExamens, PreguntaExamen, preguntable } from '../examens'
import { ConsultaPreguntes, Pregunta, preguntaKey, TestProvider } from '../types'

/**
 * «Exàmens anteriors»: questions of past access exams, from a file the user imports (see ../examens.ts). Its nodes
 * are the tabs of the source sheet, mapped to our syllabus like Òptim's sections. It works offline.
 */

const sample = <T>(list: T[], n: number) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, n)
}

const toPregunta = (p: PreguntaExamen, node: string): Pregunta => ({
  id: preguntaKey('examens', p.id),
  proveidor: 'examens',
  enunciat: p.enunciat,
  opcions: p.opcions,
  correcta: p.correcta as string,
  // Which exam it was: shown where the provider's explanation goes (the questions are in Catalan, like the UI)
  explicacio: `Examen ${p.examen}, pregunta ${p.num}.`,
  node,
})

export const examensProvider: TestProvider = {
  id: 'examens',
  auth: 'none',
  capacitats: {
    explicacions: false,
    dificultat: false,
    enviarResultats: false,
    repasErrors: false,
    offline: true,
    propi: false,
    noOficial: false,
    importable: true,
  },
  arbre: async () => arbreExamens(await pestanyesExamens()),
  preguntes: async (_c, q: ConsultaPreguntes) => {
    const nodes = new Set(q.nodes)
    const fora = new Set(q.excloure ?? [])
    // A question in several chosen tabs is asked once, as part of the first one
    const candidates = new Map<string, Pregunta>()
    for (const t of await pestanyesExamens()) {
      const node = pestanyaNode(t.id)
      if (nodes.size && !nodes.has(node)) continue
      for (const p of t.preguntes) {
        const id = preguntaKey('examens', p.id)
        if (preguntable(p) && !fora.has(id) && !candidates.has(id)) candidates.set(id, toPregunta(p, node))
      }
    }
    return sample([...candidates.values()], q.nombre)
  },
}
