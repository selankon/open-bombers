import { SYNC } from '~utils/constants'
import { devicePathOf, openUnit, sealUnit, SyncKeys } from './crypto'
import { loadBookkeeping, saveBookkeeping } from './state'
import { RemoteEnvelope, SyncError, SyncLocalConfig, SyncProvider } from './types'

/**
 * List of connected devices: every device keeps one small encrypted file in the cloud with its name and its
 * last sync. It's informative only: all the devices share the same credentials, so one can't be kicked out
 * alone (only "disconnect every device" revokes them).
 */

export interface DeviceInfo {
  id: string
  nom: string
  connectat_el: string
  darrera_sync: string
}

export interface DeviceEntry extends DeviceInfo {
  path: string
  // This device
  actual: boolean
}

// First match wins (Edge and Opera also say Chrome, Chrome also says Safari, an iPad may say Macintosh)
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS/, 'Firefox'],
  [/Chrome\/|CriOS/, 'Chrome'],
  [/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/CrOS/, 'ChromeOS'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/Linux/, 'Linux'],
]

/** "Chrome · Linux", "Safari · iPhone"… from the browser's user agent */
export const defaultDeviceName = () => {
  const ua = navigator.userAgent
  const find = (list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1]
  // iPadOS reports a Mac: a touch screen gives it away
  const system = find(SYSTEMS) === 'Mac' && navigator.maxTouchPoints > 1 ? 'iPad' : find(SYSTEMS)
  return [find(BROWSERS), system].filter(Boolean).join(' · ') || 'Dispositiu'
}

export const deviceNameOf = (config: SyncLocalConfig) => config.nom_dispositiu?.trim() || defaultDeviceName()

/**
 * Refreshes this device's entry (at most every SYNC.DEVICE_HEARTBEAT_MS, unless forced)
 */
export const sendHeartbeat = async (provider: SyncProvider, keys: SyncKeys, config: SyncLocalConfig, force = false) => {
  const book = loadBookkeeping()
  const now = new Date().toISOString()
  if (!force && book.presencia_el && Date.now() - Date.parse(book.presencia_el) < SYNC.DEVICE_HEARTBEAT_MS) return
  const info: DeviceInfo = {
    id: config.dispositiu,
    nom: deviceNameOf(config),
    connectat_el: config.connectat_el,
    darrera_sync: book.last_sync ?? now,
  }
  const envelope: RemoteEnvelope = {
    v: 1,
    unitat: `dispositiu:${info.id}`,
    modificat: now,
    dispositiu: info.id,
    dades: info,
  }
  // Overwrite: only this device writes its own entry
  await provider.put(await devicePathOf(keys, info.id), await sealUnit(keys, envelope))
  saveBookkeeping({ ...loadBookkeeping(), presencia_el: now })
}

const isDeviceInfo = (value: unknown): value is DeviceInfo => {
  const v = value as DeviceInfo
  return !!v && typeof v.id === 'string' && typeof v.nom === 'string' && typeof v.darrera_sync === 'string'
}

/**
 * Every device with an entry, this one first, then the most recently synced
 */
export const listDevices = async (provider: SyncProvider, keys: SyncKeys, currentId: string) => {
  const { entries } = await provider.list(null)
  const devices: DeviceEntry[] = []
  for (const entry of entries) {
    if (entry.deleted || !entry.path.startsWith(`${SYNC.DEVICES_DIR}/`)) continue
    try {
      const { envelope } = await openUnit(keys, (await provider.get(entry.path)).bytes)
      if (isDeviceInfo(envelope.dades)) {
        devices.push({ ...envelope.dades, path: entry.path, actual: envelope.dades.id === currentId })
      }
    } catch (e) {
      // A broken or vanished entry is just left out of the list
      if (!(e instanceof SyncError) || !['corrupt', 'not_found'].includes(e.code)) throw e
    }
  }
  return devices.sort((a, b) =>
    a.actual !== b.actual ? (a.actual ? -1 : 1) : a.darrera_sync < b.darrera_sync ? 1 : -1
  )
}

/** Removes this device's entry (when it disconnects) */
export const removeOwnEntry = async (provider: SyncProvider, keys: SyncKeys, id: string) =>
  provider.remove(await devicePathOf(keys, id))
