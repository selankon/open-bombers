import { IDB_STORES, STORAGE_KEYS } from '~utils/constants'
import { db } from '../db'
import { SyncLocalConfig, UnitName } from './types'

/**
 * Sync settings and bookkeeping of this device. Kept out of the registered slices on purpose: they hold
 * credentials and the encryption key, so they never go into backups, transfer codes or the cloud.
 */

export const loadConfig = (): SyncLocalConfig | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SYNC)
    return raw ? (JSON.parse(raw) as SyncLocalConfig) : null
  } catch {
    return null
  }
}

export const saveConfig = (config: SyncLocalConfig | null) => {
  if (config) localStorage.setItem(STORAGE_KEYS.SYNC, JSON.stringify(config))
  else localStorage.removeItem(STORAGE_KEYS.SYNC)
}

export interface SyncBookkeeping {
  // Provider cursor for the next delta listing
  cursor: string | null
  last_sync: string | null
  // When this device last refreshed its entry in the list of devices
  presencia_el: string | null
  // Kinds of units this version of the app syncs (see knownUnitsSignature) when the cursor was saved
  unitats: string | null
}

export const loadBookkeeping = (): SyncBookkeeping => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SYNC_STATE)
    if (raw) return { cursor: null, last_sync: null, presencia_el: null, unitats: null, ...JSON.parse(raw) }
  } catch {
    // Broken value: start again
  }
  return { cursor: null, last_sync: null, presencia_el: null, unitats: null }
}

export const saveBookkeeping = (value: SyncBookkeeping | null) => {
  if (value) localStorage.setItem(STORAGE_KEYS.SYNC_STATE, JSON.stringify(value))
  else localStorage.removeItem(STORAGE_KEYS.SYNC_STATE)
}

/**
 * Version of one unit agreed on the last sync: the "base" of the three-way merge.
 * `data` is only kept for slices (merged key by key); records and blobs are compared by hash.
 */
export interface BaseRecord {
  id: UnitName
  path: string
  rev: string
  hash: string
  modificat: string
  data?: unknown
}

export const base = {
  all: () => db.getAll<BaseRecord>(IDB_STORES.SYNC_BASE),
  put: (record: BaseRecord) => db.put(IDB_STORES.SYNC_BASE, record),
  remove: (unit: UnitName) => db.delete(IDB_STORES.SYNC_BASE, unit),
  clear: () => db.clear(IDB_STORES.SYNC_BASE),
}

// Forgets everything this device knows about the cloud (disconnect, or cloud data deleted)
export const resetSyncState = async () => {
  saveBookkeeping(null)
  await base.clear()
}
