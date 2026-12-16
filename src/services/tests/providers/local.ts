import { PreguntaDesada } from '~components/Tests/types'
import { IDB_STORES } from '~utils/constants'
import { db } from '../../db'
import { ConsultaPreguntes, Node, Pregunta, TestProvider } from '../types'

/**
 * «Les meves preguntes»: questions written or imported by the user, stored in this app. Its nodes are our own
 * syllabus (tema ids and apartat row ids), so it needs no mapping and works offline.
 */

const propies = async () =>
  (await db.getAll<PreguntaDesada>(IDB_STORES.TEST_PREGUNTES)).filter((p) => p.proveidor === 'local')

const sense = ({ tema_id: _t, row_id: _r, creat: _c, modificat: _m, ...p }: PreguntaDesada): Pregunta => p

const sample = <T>(list: T[], n: number) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, n)
}

export const localProvider: TestProvider = {
  id: 'local',
  auth: 'none',
  capacitats: {
    explicacions: true,
    dificultat: false,
    enviarResultats: false,
    repasErrors: false,
    offline: true,
    propi: true,
    importable: false,
    noOficial: false,
  },
  arbre: async () => {
    const temes: Record<string, number> = {}
    const rows: Record<string, { tema: string; n: number }> = {}
    for (const p of await propies()) {
      if (!p.tema_id) continue
      temes[p.tema_id] = (temes[p.tema_id] ?? 0) + 1
      if (p.row_id) rows[p.row_id] = { tema: p.tema_id, n: (rows[p.row_id]?.n ?? 0) + 1 }
    }
    const nodes: Node[] = Object.entries(temes).map(([id, n]) => ({
      id,
      codi: '',
      nom: id,
      nivell: 'tema',
      preguntes: n,
    }))
    for (const [id, { tema, n }] of Object.entries(rows)) {
      nodes.push({ id, pare: tema, codi: '', nom: id, nivell: 'apartat', preguntes: n })
    }
    return nodes
  },
  preguntes: async (_c, q: ConsultaPreguntes) => {
    const nodes = new Set(q.nodes)
    const fora = new Set(q.excloure ?? [])
    const candidates = (await propies()).filter(
      (p) =>
        !fora.has(p.id) && (!nodes.size || (p.tema_id && nodes.has(p.tema_id)) || (p.row_id && nodes.has(p.row_id)))
    )
    return sample(candidates, q.nombre).map(sense)
  },
}
