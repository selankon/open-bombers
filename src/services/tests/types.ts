/**
 * Shared contracts of the test providers (see ../ESPECIFICACION-tests.md §3).
 *
 * A provider only brings questions (and, optionally, takes results back). The answers and every statistic live in
 * this app, in the same shape for every provider.
 */

export type ProveidorId = 'local' | 'optim' | 'examens'

// How the user connects: email and password (we keep only the session), a pasted token, OAuth or nothing
export type AuthKind = 'password' | 'token' | 'oauth' | 'none'

export interface Capacitats {
  explicacions: boolean
  dificultat: boolean
  // enviarResultat is available
  enviarResultats: boolean
  // The provider keeps its own queue of wrong answers (marcarRepas is available)
  repasErrors: boolean
  // Works with no connection
  offline: boolean
  // The questions are written by the user (the provider is this app)
  propi: boolean
  // Unofficial integration: the UI says it may break
  noOficial: boolean
  // The questions come from a file the user imports (no session)
  importable: boolean
}

// What a provider keeps of a session. Only the token is secret.
export interface Credencial {
  token: string
  compte: Compte
  connectat_el: string
  // When it last changed (sync conflicts: the newest session wins)
  modificat: string
}

export interface Compte {
  nom: string
  email?: string
  pla?: string
}

export type NodeNivell = 'bloc' | 'tema' | 'apartat'

// One element of the provider's content tree
export interface Node {
  id: string
  pare?: string
  codi: string
  nom: string
  nivell: NodeNivell
  // Questions the provider has under this node
  preguntes: number
  // Covers its whole tema: the automatic mapping sends it to the tema, never to one apartat
  tema_sencer?: true
}

// A question in the shape shared by every provider
export interface Pregunta {
  // `${proveidor}:${original id}`
  id: string
  proveidor: ProveidorId
  // Plain text: provider HTML is never injected
  enunciat: string
  // In the provider's order (A, B, C, D…)
  opcions: { clau: string; text: string }[]
  correcta: string
  explicacio?: string
  dificultat?: string
  // The most specific node of the provider
  node: string
}

export interface ConsultaPreguntes {
  // Nodes of the provider (empty: the whole syllabus)
  nodes: string[]
  nombre: number
  // Questions to leave out (e.g. already in the test from another call)
  excloure?: string[]
}

export interface TestProvider {
  id: ProveidorId
  auth: AuthKind
  capacitats: Capacitats
  // auth 'password': sends the password once and returns the session
  login?(email: string, password: string): Promise<Credencial>
  // A session pasted by the user (when the login doesn't work)
  connectaAmbToken?(token: string): Promise<Credencial>
  // The account of a session; throws `auth` when it is no longer valid
  check?(c: Credencial | null): Promise<Compte>
  arbre(c: Credencial | null): Promise<Node[]>
  preguntes(c: Credencial | null, q: ConsultaPreguntes): Promise<Pregunta[]>
  enviarResultat?(c: Credencial, resultat: ResultatEnviat): Promise<void>
  marcarRepas?(c: Credencial, preguntaId: string, correcta: boolean): Promise<void>
  // Saved (bookmarked) on the provider too
  desar?(c: Credencial, preguntaId: string, desada: boolean): Promise<void>
  avisarError?(c: Credencial, preguntaId: string, comentari: string): Promise<void>
  logout?(c: Credencial): Promise<void>
}

// A finished test as a provider receives it: only its own questions
export interface ResultatEnviat {
  preguntes: Pregunta[]
  // Chosen key per question id (null = blank)
  triades: Record<string, string | null>
  segons: number
  mode: string
  // A review of the questions failed or of the saved ones
  origen?: 'errors' | 'desades'
}

// Errors every provider throws, so the UI doesn't depend on one provider
export type TestProviderErrorCode =
  | 'auth' // the session is not valid: connect again
  | 'credentials' // wrong email or password
  | 'access' // the account has no access to the tests
  | 'network'
  | 'format' // the provider answered something we don't understand (its API changed)
  | 'rate_limit'
  | 'unknown'

export class TestProviderError extends Error {
  code: TestProviderErrorCode
  constructor(code: TestProviderErrorCode, message?: string) {
    super(message || code)
    this.name = 'TestProviderError'
    this.code = code
  }
}

// Key of a question inside its provider ("optim:14906" → "14906")
export const idOriginal = (preguntaId: string) => preguntaId.slice(preguntaId.indexOf(':') + 1)

export const preguntaKey = (proveidor: ProveidorId, id: string | number) => `${proveidor}:${id}`
