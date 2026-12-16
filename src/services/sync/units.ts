import { COL } from '~components/Planificacio/columns'
import { Cells } from '~components/Planificacio/types'
import { IDB_STORES } from '~utils/constants'
import { cellsSlice, repassosSlice } from '../api'
import { db, StoreName } from '../db'
import { getSlices, readSlice, removeSlice, StorageSlice, writeSlice } from '../storage'
import { canonicalJson } from './merge'
import { UnitKind, UnitName, UnitValue } from './types'

/**
 * The local data seen as sync units:
 * - `slice:<name>`: one registered storage slice (localStorage)
 * - `<store>:<id>`: one JSON record of IndexedDB
 * - `blob:<store>:<id>`: one binary file of IndexedDB (records `{ id, blob }`)
 * The sync base store is never a unit.
 */

// IndexedDB stores synced as JSON records
export const SYNCED_STORES: StoreName[] = [
  IDB_STORES.MAPES,
  IDB_STORES.ANOTACIONS,
  IDB_STORES.RECURSOS,
  IDB_STORES.MEMORIA,
  IDB_STORES.LLISTES,
  IDB_STORES.CLICHES,
  IDB_STORES.NOTES,
  IDB_STORES.POMODOROS,
  IDB_STORES.TEST_INTENTS,
  IDB_STORES.TEST_PREGUNTES,
  IDB_STORES.TEST_EXAMENS,
]

// IndexedDB stores synced as binary files
export const BLOB_STORES: StoreName[] = [IDB_STORES.RECURSOS_FITXERS]

type BlobRecord = { id: string; blob: Blob }

/**
 * The kinds of units this version of the app syncs. An older version skips the units it doesn't know (a new slice,
 * like `perfil`) while its cursor moves on, so once the app learns new kinds the next sync must list everything
 * again instead of only the changes since the cursor.
 */
export const knownUnitsSignature = () =>
  [
    ...getSlices().map((s) => `slice:${s.name}`),
    ...SYNCED_STORES.map((s) => `${s}:*`),
    ...BLOB_STORES.map((s) => `blob:${s}:*`),
  ]
    .sort()
    .join(',')

type Parsed =
  | { kind: 'slice'; slice: StorageSlice<any> }
  | { kind: 'record'; store: StoreName; id: string }
  | { kind: 'blob'; store: StoreName; id: string }

const sliceByName = (name: string) => getSlices().find((s) => s.name === name)

const parse = (name: UnitName): Parsed | null => {
  if (name.startsWith('slice:')) {
    const slice = sliceByName(name.slice('slice:'.length))
    return slice ? { kind: 'slice', slice } : null
  }
  if (name.startsWith('blob:')) {
    const rest = name.slice('blob:'.length)
    const i = rest.indexOf(':')
    const store = rest.slice(0, i) as StoreName
    return i > 0 && BLOB_STORES.includes(store) ? { kind: 'blob', store, id: rest.slice(i + 1) } : null
  }
  const i = name.indexOf(':')
  const store = name.slice(0, i) as StoreName
  return i > 0 && SYNCED_STORES.includes(store) ? { kind: 'record', store, id: name.slice(i + 1) } : null
}

export const isSyncedUnit = (name: string) => {
  const parsed = parse(name)
  return !!parsed && (parsed.kind === 'slice' || parsed.id !== '*')
}

export const unitKind = (name: UnitName): UnitKind => {
  const parsed = parse(name)
  if (!parsed) throw new Error(`unknown sync unit ${name}`)
  return parsed.kind
}

const recordUnit = (store: StoreName, id: string) => `${store}:${id}`
const blobUnit = (store: StoreName, id: string) => `blob:${store}:${id}`

const idsOf = async (store: StoreName) => (await db.getAll<{ id: string }>(store)).map((r) => r.id)

// A slice that was never written counts as absent, so its defaults never overwrite another device's data
const sliceStored = (slice: StorageSlice<any>) => localStorage.getItem(slice.key) !== null

/** Every unit that exists on this device */
export const allLocalUnits = async (): Promise<UnitName[]> => {
  const units: UnitName[] = getSlices()
    .filter(sliceStored)
    .map((s) => `slice:${s.name}`)
  for (const store of SYNCED_STORES) units.push(...(await idsOf(store)).map((id) => recordUnit(store, id)))
  for (const store of BLOB_STORES) units.push(...(await idsOf(store)).map((id) => blobUnit(store, id)))
  return units
}

/**
 * Turns the units of local change events into concrete units: `<store>:*` and `blob:<store>:*` become every
 * current id of that store (the deleted ones are found by the engine through the base). Unknown names are dropped.
 */
export const expandUnits = async (names: string[]): Promise<UnitName[]> => {
  const out = new Set<UnitName>()
  for (const name of names) {
    const parsed = parse(name)
    if (!parsed) continue
    if (parsed.kind !== 'slice' && parsed.id === '*') {
      const make = parsed.kind === 'blob' ? blobUnit : recordUnit
      ;(await idsOf(parsed.store)).forEach((id) => out.add(make(parsed.store, id)))
    } else out.add(name)
  }
  return Array.from(out)
}

export const readUnit = async (name: UnitName): Promise<UnitValue | null> => {
  const parsed = parse(name)
  if (!parsed) return null
  if (parsed.kind === 'slice') {
    return sliceStored(parsed.slice) ? { kind: 'json', data: readSlice(parsed.slice) } : null
  }
  if (parsed.kind === 'record') {
    const data = await db.get<unknown>(parsed.store, parsed.id)
    return data === null ? null : { kind: 'json', data }
  }
  const record = await db.get<BlobRecord>(parsed.store, parsed.id)
  return record?.blob ? { kind: 'blob', blob: record.blob, meta: { type: record.blob.type } } : null
}

/**
 * Writes (or deletes, with null) a unit. `slice:cells` keeps the local derived cells (see restoreLocalOnly).
 * The caller wraps it in suppressLocalChanges so it doesn't count as a local edit.
 */
export const writeUnit = async (name: UnitName, value: UnitValue | null): Promise<void> => {
  const parsed = parse(name)
  if (!parsed) throw new Error(`unknown sync unit ${name}`)
  if (parsed.kind === 'slice') {
    const { slice } = parsed
    if (value === null) return removeSlice(slice)
    if (value.kind !== 'json') throw new Error(`unit ${name} is not JSON`)
    const local = sliceStored(slice) ? readSlice(slice) : undefined
    const data = restoreLocalOnly(name, value.data, local)
    return writeSlice(slice, slice.migrate ? slice.migrate(data) : data)
  }
  if (value === null) return db.delete(parsed.store, parsed.id)
  if (parsed.kind === 'record') {
    if (value.kind !== 'json') throw new Error(`unit ${name} is not JSON`)
    await db.put(parsed.store, { ...(value.data as object), id: parsed.id })
    return
  }
  if (value.kind !== 'blob') throw new Error(`unit ${name} is not a file`)
  const type = typeof value.meta.type === 'string' ? value.meta.type : ''
  const blob = type && value.blob.type !== type ? new Blob([value.blob], { type }) : value.blob
  await db.put<BlobRecord>(parsed.store, { id: parsed.id, blob })
}

// The `repas_seguent` column is derived from the reviews when the option is on: never synced
const derivesRepasSeguent = () => !!readSlice(repassosSlice).config.sync_repas_seguent

/** What is compared and uploaded of a unit: the data without its derived parts */
export const syncView = (name: UnitName, data: unknown): unknown => {
  if (name !== `slice:${cellsSlice.name}` || !data || !derivesRepasSeguent()) return data
  const out: Cells = {}
  for (const [rowId, row] of Object.entries(data as Cells)) {
    const { [COL.REPAS_SEGUENT]: _derived, ...rest } = row
    if (Object.keys(rest).length) out[rowId] = rest
  }
  return out
}

/** Inverse of syncView for writing: puts the local derived cells back into the incoming cells */
export const restoreLocalOnly = (name: UnitName, incoming: unknown, local: unknown): unknown => {
  if (name !== `slice:${cellsSlice.name}` || !incoming || !local || !derivesRepasSeguent()) return incoming
  const out: Cells = { ...(incoming as Cells) }
  for (const [rowId, row] of Object.entries(local as Cells)) {
    const derived = row[COL.REPAS_SEGUENT]
    if (derived) out[rowId] = { ...(out[rowId] || {}), [COL.REPAS_SEGUENT]: derived }
  }
  return out
}

const toHex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

/** sha256 (hex) of the unit as it is synced, or null when absent */
export const hashUnit = async (name: UnitName, value: UnitValue | null): Promise<string | null> => {
  if (value === null) return null
  if (value.kind === 'json') {
    const text = canonicalJson(syncView(name, value.data))
    return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  }
  const meta = new TextEncoder().encode(canonicalJson(value.meta))
  const bytes = new Uint8Array(await value.blob.arrayBuffer())
  const all = new Uint8Array(meta.length + bytes.length)
  all.set(meta)
  all.set(bytes, meta.length)
  return toHex(await crypto.subtle.digest('SHA-256', all))
}

/** When a record last changed, from its own fields (null for slices and blobs) */
export const unitTimestamp = (value: UnitValue | null): string | null => {
  if (!value || value.kind !== 'json' || !value.data || typeof value.data !== 'object') return null
  const { modificat, creat } = value.data as { modificat?: unknown; creat?: unknown }
  if (typeof modificat === 'string' && modificat) return modificat
  return typeof creat === 'string' && creat ? creat : null
}
