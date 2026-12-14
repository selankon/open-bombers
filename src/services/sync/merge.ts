import { IDB_STORES } from '~utils/constants'
import { UnitName } from './types'

/**
 * Three-way merge of one JSON sync unit (pure). See ../ESPECIFICACION-sincronitzacio.md §4.1–4.2.
 *
 * Every strategy gets the base (version agreed on the last sync), the local and the remote value of one
 * node. `undefined` means "absent" (never existed, or deleted). With no base at all (first sync) every
 * base is undefined, which turns the merge into a union where conflicts are broken by timestamps.
 */

export interface MergeInput {
  name: UnitName
  // undefined = no base (first sync); null = the unit didn't exist on the last sync
  base: unknown | null | undefined
  // null = absent on that side
  local: unknown | null
  remote: unknown | null
  // When each side last changed (ISO), for conflicts with no finer timestamp
  localT: string | null
  remoteT: string | null
}

interface Ctx {
  localT: string | null
  remoteT: string | null
}

type Strategy = (base: unknown, local: unknown, remote: unknown, ctx: Ctx) => unknown

// Who wins a real conflict (both sides changed, differently, both present)
type Picker = (local: unknown, remote: unknown, ctx: Ctx) => 'local' | 'remote'

/** JSON with sorted object keys, so equal data always gives the same text */
export const canonicalJson = (value: unknown): string => JSON.stringify(sortKeys(value))

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(value as object).sort()) {
      const v = (value as Record<string, unknown>)[k]
      if (v !== undefined) out[k] = sortKeys(v)
    }
    return out
  }
  return value
}

export const deepEqual = (a: unknown, b: unknown) => {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  return canonicalJson(a) === canonicalJson(b)
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

// Newer ISO timestamp wins; ties and unknown times keep the local value
const newer = (lt: string | null | undefined, rt: string | null | undefined): 'local' | 'remote' =>
  rt && (!lt || rt > lt) ? 'remote' : 'local'

const byUnitTime: Picker = (_l, _r, ctx) => newer(ctx.localT, ctx.remoteT)

// Picker by a timestamp inside the value, falling back to the unit times
const byField =
  (field: string): Picker =>
  (l, r, ctx) => {
    const lt = isObject(l) ? (l[field] as string | undefined) : undefined
    const rt = isObject(r) ? (r[field] as string | undefined) : undefined
    return lt || rt ? newer(lt, rt) : byUnitTime(l, r, ctx)
  }

/** The node is one value: whoever changed it wins; if both did, the picker decides */
const whole =
  (pick: Picker = byUnitTime): Strategy =>
  (b, l, r, ctx) => {
    if (deepEqual(l, r)) return l
    if (deepEqual(l, b)) return r
    if (deepEqual(r, b)) return l
    // Deleted on one side and modified on the other: the modification wins (nothing is lost)
    if (l === undefined) return r
    if (r === undefined) return l
    return pick(l, r, ctx) === 'remote' ? r : l
  }

/** An object whose keys are merged one by one, with `child` (or the per-key strategy of `fields`) */
const keyedWith =
  (childOf: (key: string) => Strategy): Strategy =>
  (b, l, r, ctx) => {
    const bo = isObject(b) ? b : {}
    const lo = isObject(l) ? l : {}
    const ro = isObject(r) ? r : {}
    const out: Record<string, unknown> = {}
    const keys = new Set([...Object.keys(bo), ...Object.keys(lo), ...Object.keys(ro)])
    for (const k of keys) {
      const v = childOf(k)(bo[k], lo[k], ro[k], ctx)
      if (v !== undefined) out[k] = v
    }
    return out
  }

const keyed = (child: Strategy = whole()) => keyedWith(() => child)

/** A nested object left without keys disappears (a planificació row with no cells) */
const dropEmpty =
  (strategy: Strategy): Strategy =>
  (b, l, r, ctx) => {
    const v = strategy(b, l, r, ctx)
    return isObject(v) && !Object.keys(v).length ? undefined : v
  }

const fields = (spec: Record<string, Strategy>, rest: Strategy = whole()) => keyedWith((k) => spec[k] ?? rest)

/** An array of primitives used as a set: additions and removals of both sides are kept */
const set = (): Strategy => (b, l, r) => {
  const bs = new Set(Array.isArray(b) ? b : [])
  const la = Array.isArray(l) ? l : []
  const ra = Array.isArray(r) ? r : []
  const ls = new Set(la)
  const rs = new Set(ra)
  const keep = (x: unknown, other: Set<unknown>) => other.has(x) || !bs.has(x)
  const out: unknown[] = []
  for (const x of la) if (keep(x, rs) && !out.includes(x)) out.push(x)
  for (const x of ra) if (keep(x, ls) && !out.includes(x)) out.push(x)
  return out
}

/** An array of objects with a unique `key` field: merged item by item, sorted by that key */
const listBy = (key: string, child: Strategy = whole()): Strategy => {
  const toMap = (v: unknown) =>
    Array.isArray(v) ? Object.fromEntries(v.filter(isObject).map((x) => [String(x[key]), x])) : undefined
  const merge = keyed(child)
  return (b, l, r, ctx) => {
    const merged = merge(toMap(b), toMap(l), toMap(r), ctx) as Record<string, unknown>
    const items = Object.keys(merged)
      .sort()
      .map((k) => merged[k])
    // An empty list is the same as no list
    return items.length ? items : undefined
  }
}

// ---------- Strategies of each unit ----------

// Planificació cells: rowId → colId → { v, t, m? }, conflicts by the cell time
const cellsStrategy = keyed(dropEmpty(keyed(whole(byField('t')))))

const repassosStrategy = fields({
  estudis: keyed(),
  overrides: keyed(),
  fets: keyed(),
  fet_dates: keyed(),
  puntuals: keyed(),
  setmanes: keyed(),
  config: keyed(),
  paquet: fields({
    // tema id → results, one per day
    resultats: keyed(listBy('data')),
    manuals: keyed(),
    exclosos: set(),
    a_app: set(),
  }),
})

// The higher SEQUENCE is the later version of a calendar event
const bySequence: Picker = (l, r, ctx) => {
  const ls = isObject(l) ? Number(l.sequence) : NaN
  const rs = isObject(r) ? Number(r.sequence) : NaN
  if (ls !== rs && !Number.isNaN(ls) && !Number.isNaN(rs)) return rs > ls ? 'remote' : 'local'
  return byField('modificat_el')(l, r, ctx)
}

const icsStrategy = fields({
  entries: keyed(whole(bySequence)),
  exported: keyed(),
})

// The pomodoros of one day: two devices add their own sessions
const pomodoroDiaStrategy = fields({ sessions: keyed() })

// Tests: each provider and each mapped node on its own
const testsStrategy = fields({
  proveidors: keyed(),
  correspondencia: keyed(keyed()),
})

// Sessions of the test providers: the newest session of each provider wins (logging in again renews it everywhere)
const testsComptesStrategy = keyed(whole(byField('modificat')))

const STRATEGIES: Record<string, Strategy> = {
  'slice:cells': cellsStrategy,
  'slice:repassos': repassosStrategy,
  'slice:ics': icsStrategy,
  'slice:tests': testsStrategy,
  'slice:tests_comptes': testsComptesStrategy,
}

// Strategies shared by every record of a store, by the prefix of the unit name
const PREFIX_STRATEGIES: [string, Strategy][] = [[`${IDB_STORES.POMODOROS}:`, pomodoroDiaStrategy]]

const strategyOf = (name: UnitName) =>
  STRATEGIES[name] ?? PREFIX_STRATEGIES.find(([prefix]) => name.startsWith(prefix))?.[1]

/**
 * Merges the three versions of a JSON unit. Returns null when the unit ends up deleted.
 */
export const mergeJson = ({ name, base, local, remote, localT, remoteT }: MergeInput): { value: unknown | null } => {
  const abs = (v: unknown) => (v === null ? undefined : v)
  const l = abs(local)
  const r = abs(remote)
  const b = abs(base)
  const ctx: Ctx = { localT, remoteT }
  // A keyed unit deleted on one side is merged like a whole value, so deleting it is possible
  const own = strategyOf(name)
  const strategy = own && l !== undefined && r !== undefined ? own : whole()
  const value = strategy(b, l, r, ctx)
  return { value: value === undefined ? null : value }
}
