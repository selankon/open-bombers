import { TESTS } from '~utils/constants'
import {
  Compte,
  ConsultaPreguntes,
  Credencial,
  idOriginal,
  Node,
  Pregunta,
  preguntaKey,
  ResultatEnviat,
  TestProvider,
  TestProviderError,
} from '../types'

/**
 * Òptim (bombers.optimacademia.cat). Unofficial: its private JSON API, as its own app uses it (see
 * ../ESPECIFICACION-tests.md §5.2). The session token goes as a Bearer header; the API answers CORS `*`.
 * Everything it returns is checked here, so a change of its API fails with `format` and nowhere else.
 */

type Json = Record<string, unknown>

const isObject = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

// Text of a fragment that may hold HTML or entities, without running anything
const textOf = (raw: unknown) => {
  const s = str(raw)
  if (!/[<&]/.test(s)) return s.trim()
  const doc = new DOMParser().parseFromString(`<body>${s.replace(/<br\s*\/?>/gi, '\n')}</body>`, 'text/html')
  return (doc.body.textContent ?? '').trim()
}

const call = async (path: string, token: string | null, init?: { method?: string; body?: unknown }) => {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), TESTS.OPTIM_TIMEOUT_MS)
  let res: Response
  try {
    res = await fetch(TESTS.OPTIM_API + path, {
      method: init?.method ?? 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: ctrl.signal,
      cache: 'no-store',
    })
  } catch {
    throw new TestProviderError('network')
  } finally {
    window.clearTimeout(timer)
  }
  if (res.status === 401 || res.status === 403) throw new TestProviderError('auth')
  if (res.status === 429) throw new TestProviderError('rate_limit')
  if (!res.ok) throw new TestProviderError(res.status >= 500 ? 'network' : 'unknown', `optim ${res.status}`)
  let data: unknown
  try {
    data = await res.json()
  } catch {
    throw new TestProviderError('format', 'optim: not JSON')
  }
  // A missing or expired session comes as HTTP 200 with {"error": "No autoritzat"}
  if (isObject(data) && typeof data.error === 'string' && /autorit|login|sessi/i.test(data.error)) {
    throw new TestProviderError('auth', data.error)
  }
  return data
}

// ---------- Content tree ----------

interface Seccio {
  section_id: number
  section_code: string
  section_name: string
  theme_id: number
  theme_code: string
  theme_name: string
  block_id: number
  block_code: string
  block_name: string
  question_count: number
}

const isSeccio = (s: unknown): s is Seccio =>
  isObject(s) && typeof s.section_id === 'number' && typeof s.theme_id === 'number' && typeof s.block_id === 'number'

const nodeId = { bloc: (id: number) => `b:${id}`, tema: (id: number) => `t:${id}`, apartat: (id: number) => `s:${id}` }

let arbreCache: { token: string; at: number; seccions: Seccio[]; nodes: Node[] } | null = null

const seccionsOf = async (token: string) => {
  if (arbreCache && arbreCache.token === token && Date.now() - arbreCache.at < TESTS.OPTIM_ARBRE_TTL_MS) {
    return arbreCache
  }
  const data = await call('questions.php?action=get_content_tree', token)
  if (!isObject(data) || !Array.isArray(data.tree)) {
    if (isObject(data) && data.success === false) throw new TestProviderError('auth')
    throw new TestProviderError('format', 'optim: content tree')
  }
  const seccions = data.tree.filter(isSeccio)
  if (!seccions.length && data.tree.length) throw new TestProviderError('format', 'optim: content tree items')
  const nodes: Record<string, Node> = {}
  const add = (id: string, node: Omit<Node, 'id' | 'preguntes'>, n: number) => {
    nodes[id] ??= { id, ...node, preguntes: 0 }
    nodes[id].preguntes += n
  }
  for (const s of seccions) {
    const n = Number(s.question_count) || 0
    add(nodeId.bloc(s.block_id), { codi: str(s.block_code), nom: textOf(s.block_name), nivell: 'bloc' }, n)
    add(
      nodeId.tema(s.theme_id),
      { pare: nodeId.bloc(s.block_id), codi: str(s.theme_code), nom: textOf(s.theme_name), nivell: 'tema' },
      n
    )
    add(
      nodeId.apartat(s.section_id),
      { pare: nodeId.tema(s.theme_id), codi: str(s.section_code), nom: textOf(s.section_name), nivell: 'apartat' },
      n
    )
  }
  arbreCache = { token, at: Date.now(), seccions, nodes: Object.values(nodes) }
  return arbreCache
}

// ---------- Questions ----------

const norm = (s: string) => textOf(s).toLowerCase()

/** The section of a question: the API gives only the names of its tema and section */
const seccioOf = (q: Json, seccions: Seccio[], demanades: Set<number>) => {
  const tema = norm(str(q.theme))
  const seccio = norm(str(q.section))
  const candidates = seccions.filter((s) => norm(s.theme_name) === tema && norm(s.section_name) === seccio)
  const best = candidates.find((s) => demanades.has(s.section_id)) ?? candidates[0]
  if (best) return nodeId.apartat(best.section_id)
  const temaOnly = seccions.find((s) => norm(s.theme_name) === tema)
  return temaOnly ? nodeId.tema(temaOnly.theme_id) : ''
}

const preguntaOf = (q: unknown, seccions: Seccio[], demanades: Set<number>): Pregunta => {
  if (!isObject(q) || (typeof q.id !== 'number' && typeof q.id !== 'string') || !isObject(q.options)) {
    throw new TestProviderError('format', 'optim: question')
  }
  const opcions = Object.keys(q.options)
    .sort()
    .map((clau) => ({ clau, text: textOf((q.options as Json)[clau]) }))
    .filter((o) => o.text)
  const correcta = str(q.correct).trim().toUpperCase()
  if (!str(q.statement) || opcions.length < 2 || !opcions.some((o) => o.clau === correcta)) {
    throw new TestProviderError('format', 'optim: question fields')
  }
  const explicacio = textOf(q.explanation)
  return {
    id: preguntaKey('optim', str(q.id)),
    proveidor: 'optim',
    enunciat: textOf(q.statement),
    opcions,
    correcta,
    ...(explicacio ? { explicacio } : {}),
    ...(str(q.difficulty) ? { dificultat: str(q.difficulty) } : {}),
    node: seccioOf(q, seccions, demanades),
  }
}

const sectionIds = (nodes: string[]) =>
  nodes
    .filter((n) => n.startsWith('s:'))
    .map((n) => Number(n.slice(2)))
    .filter(Number.isFinite)

// ---------- Session ----------

const compteOf = (data: unknown): Compte => {
  if (!isObject(data)) throw new TestProviderError('format', 'optim: auth check')
  if (!data.logged) throw new TestProviderError('auth')
  if (data.has_access === false) throw new TestProviderError('access')
  const user = isObject(data.user) ? data.user : {}
  return {
    nom: str(user.name).trim() || str(user.email) || 'Òptim',
    ...(str(user.email) ? { email: str(user.email) } : {}),
    ...(str(user.plan_name) ? { pla: str(user.plan_name) } : {}),
  }
}

const required = (c: Credencial | null) => {
  if (!c?.token) throw new TestProviderError('auth')
  return c.token
}

const sessio = (token: string, compte: Compte): Credencial => {
  const t = new Date().toISOString()
  return { token, compte, connectat_el: t, modificat: t }
}

const checkOk = (data: unknown) => {
  if (isObject(data) && data.success === false) throw new TestProviderError('unknown', str(data.message))
  if (isObject(data) && typeof data.error === 'string') throw new TestProviderError('unknown', data.error)
}

export const optimProvider: TestProvider = {
  id: 'optim',
  auth: 'password',
  capacitats: {
    explicacions: true,
    dificultat: true,
    enviarResultats: true,
    repasErrors: true,
    offline: false,
    propi: false,
    importable: false,
    noOficial: true,
  },
  login: async (email, password) => {
    const data = await call('auth.php?action=login', null, { method: 'POST', body: { email, password } })
    if (!isObject(data)) throw new TestProviderError('format', 'optim: login')
    if (data.success === false) throw new TestProviderError('credentials', str(data.message))
    const token = str(data.token) || str(data.session_token)
    if (!token) throw new TestProviderError('format', 'optim: login without token')
    const compte = compteOf(await call('auth.php?action=check', token))
    return sessio(token, compte)
  },
  check: async (c) => compteOf(await call('auth.php?action=check', required(c))),
  connectaAmbToken: async (token) => sessio(token, compteOf(await call('auth.php?action=check', token))),
  arbre: async (c) => (await seccionsOf(required(c))).nodes,
  preguntes: async (c, q: ConsultaPreguntes) => {
    const token = required(c)
    const { seccions } = await seccionsOf(token)
    const ids = sectionIds(q.nodes)
    const params = new URLSearchParams({ action: 'fetch', count: String(q.nombre) })
    if (ids.length) {
      params.set('content_type', 'Apartat')
      params.set('content_ids', ids.join(','))
    } else params.set('content_type', 'General')
    const data = await call(`questions.php?${params}`, token)
    if (isObject(data) && data.success === false) throw new TestProviderError('auth')
    if (!Array.isArray(data)) throw new TestProviderError('format', 'optim: questions')
    const demanades = new Set(ids)
    const fora = new Set(q.excloure ?? [])
    return data
      .map((d) => preguntaOf(d, seccions, demanades))
      .filter((p) => !fora.has(p.id))
      .slice(0, q.nombre)
  },
  enviarResultat: async (c, r: ResultatEnviat) => {
    let correct = 0
    let incorrect = 0
    let blank = 0
    const details = r.preguntes.map((p) => {
      const triada = r.triades[p.id] ?? null
      const isCorrect = triada !== null && triada === p.correcta
      if (triada === null) blank++
      else if (isCorrect) correct++
      else incorrect++
      return {
        question: {
          id: Number(idOriginal(p.id)) || idOriginal(p.id),
          statement: p.enunciat,
          options: Object.fromEntries(p.opcions.map((o) => [o.clau, o.text])),
          correct: p.correcta,
          explanation: p.explicacio ?? '',
        },
        userAnswer: triada,
        isCorrect,
      }
    })
    const total = details.length
    // Òptim's own rule: right − wrong / 4, over 10
    const score = total ? Math.max(0, ((correct - incorrect * 0.25) / total) * 10).toFixed(2) : '0.00'
    const body = {
      correctCount: correct,
      incorrectCount: incorrect,
      blankCount: blank,
      totalCount: total,
      score,
      details,
      timeUsed: r.segons,
      mode: r.mode === 'practica' ? 'pràctica' : 'test',
      isConsolidatedReview: false,
      isErrorReview: r.origen === 'errors',
      isSavedReview: r.origen === 'desades',
    }
    checkOk(await call('tests.php?action=save', required(c), { method: 'POST', body }))
  },
  marcarRepas: async (c, preguntaId, correcta) => {
    const body = { question_id: Number(idOriginal(preguntaId)), is_correct: correcta }
    checkOk(await call('errors.php?action=update_review', required(c), { method: 'POST', body }))
  },
  desar: async (c, preguntaId, desada) => {
    // The API only toggles: toggle again if it ended the other way
    const body = { question_id: Number(idOriginal(preguntaId)) }
    for (let i = 0; i < 2; i++) {
      const data = await call('questions.php?action=toggle_saved', required(c), { method: 'POST', body })
      checkOk(data)
      if (!isObject(data) || typeof data.isSaved === 'undefined' || !!data.isSaved === desada) return
    }
  },
  avisarError: async (c, preguntaId, comentari) => {
    const body = { question_id: Number(idOriginal(preguntaId)), comment: comentari }
    checkOk(await call('questions.php?action=report_error', required(c), { method: 'POST', body }))
  },
  logout: async (c) => {
    await call('auth.php?action=logout', required(c))
  },
}
