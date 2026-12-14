import { STORAGE_KEYS } from '~utils/constants'
import { readSlice, registerSlice, removeSlice, writeSlice } from '../storage'
import { Credencial, ProveidorId } from './types'

/**
 * Sessions of the test providers (see ../ESPECIFICACION-tests.md §3.3).
 *
 * They are a slice so they sync (encrypted) to every device of the profile, but they never go into backups
 * (plain JSON files). The password is never stored: only the session the provider returns.
 * Disconnecting "only this device" is a device setting: the synced session stays for the other devices.
 */

export type Comptes = Partial<Record<ProveidorId, Credencial>>

export const comptesSlice = registerSlice<Comptes>({
  name: 'tests_comptes',
  key: STORAGE_KEYS.TESTS_COMPTES,
  defaults: () => ({}),
  backup: false,
})

interface LocalState {
  // Providers disconnected on this device only
  ignorats: ProveidorId[]
}

const readLocal = (): LocalState => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.TESTS_LOCAL) || 'null')
    return { ignorats: Array.isArray(raw?.ignorats) ? raw.ignorats : [] }
  } catch {
    return { ignorats: [] }
  }
}

const writeLocal = (state: LocalState) => localStorage.setItem(STORAGE_KEYS.TESTS_LOCAL, JSON.stringify(state))

/** The session of a provider on this device (null when not connected or disconnected here) */
export const credencialOf = (id: ProveidorId): Credencial | null => {
  if (readLocal().ignorats.includes(id)) return null
  return readSlice(comptesSlice)[id] ?? null
}

export const comptesConnectats = (): Comptes => {
  const { ignorats } = readLocal()
  const all = readSlice(comptesSlice)
  return Object.fromEntries(Object.entries(all).filter(([id]) => !ignorats.includes(id as ProveidorId))) as Comptes
}

/** Keeps a new session (shared with every device) and connects this device again */
export const desaCredencial = (id: ProveidorId, credencial: Credencial) => {
  writeSlice(comptesSlice, { ...readSlice(comptesSlice), [id]: credencial })
  const local = readLocal()
  if (local.ignorats.includes(id)) writeLocal({ ignorats: local.ignorats.filter((p) => p !== id) })
}

/** Forgets a session on this device only, or on every device */
export const oblidaCredencial = (id: ProveidorId, arreu: boolean) => {
  if (!arreu) {
    const local = readLocal()
    if (!local.ignorats.includes(id)) writeLocal({ ignorats: [...local.ignorats, id] })
    return
  }
  const { [id]: _gone, ...rest } = readSlice(comptesSlice)
  if (Object.keys(rest).length) writeSlice(comptesSlice, rest)
  else removeSlice(comptesSlice)
}
