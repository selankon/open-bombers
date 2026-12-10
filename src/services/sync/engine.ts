import { DATA_CHANGED_EVENT, SYNC } from '~utils/constants'
import { resyncRepasSeguent } from '../api'
import { getSlices, readSlice } from '../storage'
import { checkMeta, makeMeta, openUnit, remotePathOf, sealUnit, SyncKeys } from './crypto'
import { suppressLocalChanges } from './events'
import { mergeJson } from './merge'
import { base, BaseRecord, loadBookkeeping, resetSyncState, saveBookkeeping } from './state'
import { FirstSyncChoice, RemoteEnvelope, SyncError, SyncProvider, UnitName, UnitValue } from './types'
import {
  allLocalUnits,
  expandUnits,
  hashUnit,
  isSyncedUnit,
  knownUnitsSignature,
  readUnit,
  syncView,
  unitKind,
  unitTimestamp,
  writeUnit,
} from './units'

/**
 * The sync cycle (spec §4.3): list remote changes, download them, three-way merge every changed unit
 * against the base agreed on the last sync, write the result locally, upload what changed with
 * conditional writes, and keep the new base.
 */

// Units written locally since the last sync, with when they changed (from LOCAL_CHANGE_EVENT)
const dirty = new Map<string, string>()
// The first cycle of a session looks at every unit, later ones only at the dirty ones
let fullScan = true

export const markDirty = (units: string[]) => {
  const now = new Date().toISOString()
  units.forEach((u) => dirty.set(u, now))
}

export const hasDirty = () => dirty.size > 0

export const requestFullScan = () => {
  fullScan = true
}

export interface RunSyncArgs {
  provider: SyncProvider
  keys: SyncKeys
  dispositiu: string
  // First sync of this device: full listing and, if both sides have data, the user's choice
  firstSync: boolean
  choice?: FirstSyncChoice
}

export type SyncOutcome =
  // again: some units must be synced once more (conflicting write or edited during the sync)
  { kind: 'done'; skipped: number; changedLocal: boolean; again: boolean } | { kind: 'needs_choice' }

interface RemoteUnit {
  path: string
  // null when the file was deleted
  rev: string | null
  value: UnitValue | null
  modificat: string | null
}

const toValue = (envelope: RemoteEnvelope, blob?: Uint8Array): UnitValue => {
  if (!blob) return { kind: 'json', data: envelope.dades }
  const meta = (envelope.dades || {}) as Record<string, unknown>
  return {
    kind: 'blob',
    blob: new Blob([new Uint8Array(blob)], { type: typeof meta.type === 'string' ? meta.type : '' }),
    meta,
  }
}

const jsonOf = (value: UnitValue | null) => (value?.kind === 'json' ? value.data : null)

// True when this device has nothing of its own yet (every slice at its default, no records)
const isLocalEmpty = async () => {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  if (getSlices().some((s) => !same(readSlice(s), s.defaults()))) return false
  return (await allLocalUnits()).every((u) => unitKind(u) === 'slice')
}

const newer = (a: string | null, b: string | null) => (a ?? '') >= (b ?? '')

/**
 * Picks the result of a unit changed on both sides
 */
const resolveBoth = (
  unit: UnitName,
  b: BaseRecord | undefined,
  local: UnitValue | null,
  localT: string,
  remote: RemoteUnit
): UnitValue | null => {
  if (unitKind(unit) === 'blob' || local?.kind === 'blob' || remote.value?.kind === 'blob') {
    // Deleted on one side, changed on the other: the change wins
    if (!local) return remote.value
    if (!remote.value) return local
    return newer(localT, remote.modificat) ? local : remote.value
  }
  const merged = mergeJson({
    name: unit,
    // Records keep no data in the base: whole-value merge by timestamp
    base: b ? (b.data === undefined ? undefined : b.data) : undefined,
    local: local ? syncView(unit, jsonOf(local)) : null,
    remote: jsonOf(remote.value),
    localT,
    remoteT: remote.modificat,
  })
  return merged.value === null ? null : { kind: 'json', data: merged.value }
}

export const runSync = async ({ provider, keys, dispositiu, firstSync, choice }: RunSyncArgs): Promise<SyncOutcome> => {
  const book = loadBookkeeping()
  const now = new Date().toISOString()

  // 1. The key must match the cloud data
  let remoteEmpty = false
  try {
    const { bytes } = await provider.get(SYNC.META_FILE)
    await checkMeta(keys, bytes)
  } catch (e) {
    if (e instanceof SyncError && e.code === 'not_found') remoteEmpty = true
    else throw e
  }

  // 2. Remote changes since the last cursor (or everything: also when this version syncs kinds of units the cursor
  // was saved without, since those were skipped back then)
  const unitats = knownUnitsSignature()
  const useCursor = !firstSync && !remoteEmpty && !!book.cursor && book.unitats === unitats
  const listing = await provider.list(useCursor ? book.cursor : null)
  const isFull = !useCursor || listing.full

  const baseRecords = remoteEmpty ? [] : await base.all()
  if (remoteEmpty) await resetSyncState()
  const baseByUnit = new Map(baseRecords.map((r) => [r.id, r]))
  const baseByPath = new Map(baseRecords.map((r) => [r.path, r]))

  const remote = new Map<UnitName, RemoteUnit>()
  const seen = new Set<string>()
  let skipped = 0
  for (const entry of listing.entries) {
    if (!entry.path.startsWith(`${SYNC.DATA_DIR}/`)) continue
    const known = baseByPath.get(entry.path)
    if (entry.deleted) {
      if (known) remote.set(known.id, { path: entry.path, rev: null, value: null, modificat: null })
      continue
    }
    seen.add(entry.path)
    if (known && known.rev === entry.rev) continue
    try {
      const { bytes, rev } = await provider.get(entry.path)
      const { envelope, blob } = await openUnit(keys, bytes)
      if (!isSyncedUnit(envelope.unitat)) continue
      remote.set(envelope.unitat, {
        path: entry.path,
        // The listing revision is the reliable one (the download header may lack it)
        rev: entry.rev || rev,
        value: toValue(envelope, blob),
        modificat: envelope.modificat,
      })
    } catch (e) {
      if (e instanceof SyncError && e.code === 'not_found') continue
      if (e instanceof SyncError && e.code === 'corrupt') {
        skipped++
        continue
      }
      throw e
    }
  }
  // A full listing tells deletions by absence
  if (isFull) {
    for (const r of baseRecords) {
      if (!seen.has(r.path) && !remote.has(r.id))
        remote.set(r.id, { path: r.path, rev: null, value: null, modificat: null })
    }
  }

  // 3. Units to look at: remote changes plus local changes
  const taken = new Map(dirty)
  dirty.clear()
  const candidates = new Set<UnitName>(remote.keys())
  if (fullScan || isFull || firstSync) {
    ;(await allLocalUnits()).forEach((u) => candidates.add(u))
    baseRecords.forEach((r) => candidates.add(r.id))
  } else {
    const names = Array.from(taken.keys())
    ;(await expandUnits(names)).forEach((u) => candidates.add(u))
    for (const name of names) {
      if (!name.endsWith(':*')) candidates.add(name)
      // A whole store changed: its deleted records are only known by the base
      else baseRecords.filter((r) => r.id.startsWith(name.slice(0, -1))).forEach((r) => candidates.add(r.id))
    }
  }

  // 4. First sync with data on both sides: the user chooses
  if (firstSync && !choice && !remoteEmpty) {
    const remoteHasData = Array.from(remote.values()).some((r) => r.value)
    if (remoteHasData && !(await isLocalEmpty())) {
      taken.forEach((t, u) => dirty.set(u, t))
      return { kind: 'needs_choice' }
    }
  }

  if (remoteEmpty) {
    try {
      await provider.put(SYNC.META_FILE, await makeMeta(keys), null)
    } catch (e) {
      // Another device created it meanwhile: it must be ours too
      if (!(e instanceof SyncError && e.code === 'conflict')) throw e
      await checkMeta(keys, (await provider.get(SYNC.META_FILE)).bytes)
    }
  }

  // 5. Merge, apply and upload unit by unit
  let changedLocal = false
  let again = false
  for (const unit of Array.from(candidates)) {
    if (!isSyncedUnit(unit) || unit.endsWith(':*')) continue
    try {
      const b = baseByUnit.get(unit)
      const r = remote.get(unit)
      const local = await readUnit(unit)
      const localHash = await hashUnit(unit, local)
      const remoteHash = r ? await hashUnit(unit, r.value) : (b?.hash ?? null)
      const baseHash = b?.hash ?? null
      const localChanged = localHash !== baseHash
      const remoteChanged = remoteHash !== baseHash
      const localT = taken.get(unit) ?? unitTimestamp(local) ?? now

      let result: UnitValue | null
      if (choice === 'local') result = local
      else if (choice === 'remote') result = r ? r.value : null
      else if (!localChanged && !remoteChanged) {
        // Same content (another device re-uploaded it): just remember the new revision
        if (b && r?.rev && r.rev !== b.rev) await base.put({ ...b, rev: r.rev })
        continue
      } else if (!remoteChanged) result = local
      else if (!localChanged) result = r ? r.value : null
      else result = resolveBoth(unit, b, local, localT, r!)

      const resultHash = await hashUnit(unit, result)

      // Apply locally, unless the user edited the unit while we were syncing
      if (resultHash !== localHash) {
        const current = await hashUnit(unit, await readUnit(unit))
        if (current !== localHash) {
          dirty.set(unit, new Date().toISOString())
          again = true
          continue
        }
        // writeUnit keeps the local-only parts (derived cells)
        await suppressLocalChanges(() => writeUnit(unit, result))
        changedLocal = true
      }

      // Upload when the cloud doesn't have the result yet
      const path = r?.path ?? b?.path ?? (await remotePathOf(keys, unit))
      let rev: string | null = r ? r.rev : (b?.rev ?? null)
      const modificat = result === local ? localT : (r?.modificat ?? localT)
      if (resultHash !== remoteHash) {
        if (result === null) {
          if (rev) await provider.remove(path, rev)
          rev = null
        } else {
          const envelope: RemoteEnvelope = {
            v: 1,
            unitat: unit,
            modificat,
            dispositiu,
            dades: result.kind === 'json' ? syncView(unit, result.data) : result.meta,
          }
          const blob = result.kind === 'blob' ? new Uint8Array(await result.blob.arrayBuffer()) : undefined
          rev = (await provider.put(path, await sealUnit(keys, envelope, blob), rev)).rev
        }
      }

      // New base
      if (result === null || !rev || !resultHash) await base.remove(unit)
      else {
        await base.put({
          id: unit,
          path,
          rev,
          hash: resultHash,
          modificat,
          data: unitKind(unit) === 'slice' && result.kind === 'json' ? syncView(unit, result.data) : undefined,
        })
      }
    } catch (e) {
      if (e instanceof SyncError && e.code === 'conflict') {
        // Someone wrote the same file meanwhile: the next cycle sees it in the listing and merges again
        dirty.set(unit, taken.get(unit) ?? now)
        again = true
        continue
      }
      if (e instanceof SyncError && e.code === 'corrupt') {
        skipped++
        continue
      }
      // Keep every pending local change for the next try
      taken.forEach((t, u) => dirty.has(u) || dirty.set(u, t))
      throw e
    }
  }

  saveBookkeeping({ ...loadBookkeeping(), cursor: listing.cursor, last_sync: now, unitats })
  fullScan = false

  if (changedLocal) {
    await suppressLocalChanges(() => resyncRepasSeguent())
    window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT))
  }
  return { kind: 'done', skipped, changedLocal, again }
}

/**
 * Deletes every file of the app in the cloud. The local data stays; the next sync uploads it again.
 */
export const deleteCloudData = async (provider: SyncProvider) => {
  const listing = await provider.list(null)
  for (const entry of listing.entries) {
    if (!entry.deleted && entry.path !== SYNC.META_FILE) await provider.remove(entry.path)
  }
  await provider.remove(SYNC.META_FILE)
  await resetSyncState()
  requestFullScan()
}
