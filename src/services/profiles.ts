import { defaultPerfil, migratePerfil, PerfilState } from '~components/Profile/types'
import { DEFAULT_PALETTE, isPaletteId, PALETTE_IDS, PaletteId } from '~theme/palettes'
import { PERFIL, profileDbName, profileStorageKeys } from '~utils/constants'
import {
  ACTIVE_PROFILE_ID,
  DEFAULT_PROFILE_ID,
  PROFILES_KEY,
  profileScope,
  readProfilesRegistry,
  writeProfilesRegistry,
} from '~utils/profiles'

/**
 * The profiles of this device (see utils/profiles.ts). The registry and the profiles' storage are device data,
 * like the sync settings: they are never in backups nor synced. Only each profile's own `perfil` slice (name and
 * picture) travels with its data.
 */

export interface ProfileSummary {
  id: string
  perfil: PerfilState
  palette: PaletteId
  actiu: boolean
  principal: boolean
}

export interface NewProfileParams {
  nom: string
  foto: PerfilState['foto']
  palette: PaletteId
}

export class ProfileError extends Error {
  constructor(message?: string) {
    super(message ? message : 'profile error')
    this.name = 'ProfileError'
  }
}

const keysOf = (id: string) => profileStorageKeys(profileScope(id))

const readJson = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

const summaryOf = (id: string): ProfileSummary => {
  const keys = keysOf(id)
  const raw = readJson(keys.PERFIL)
  const palette = localStorage.getItem(keys.PALETTE)
  return {
    id,
    perfil: raw ? migratePerfil(raw) : defaultPerfil(),
    palette: isPaletteId(palette) ? palette : DEFAULT_PALETTE,
    actiu: id === ACTIVE_PROFILE_ID,
    principal: id === DEFAULT_PROFILE_ID,
  }
}

const newProfileId = (taken: Set<string>) => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(PERFIL.ID_LENGTH))
    const id = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
    if (!taken.has(id)) return id
  }
}

const deleteDatabase = (name: string) =>
  new Promise<void>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve()
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(new ProfileError(req.error?.message))
    // Only a tab still on that profile would hold it open: it finishes when that tab reloads
    req.onblocked = () => resolve()
  })

export const profiles = {
  /** Every profile of this device, the default one first */
  list: async (): Promise<ProfileSummary[]> => readProfilesRegistry().perfils.map((p) => summaryOf(p.id)),

  /** A palette no other profile uses yet, so each one is easy to tell apart */
  suggestedPalette: async (): Promise<PaletteId> => {
    const used = new Set(readProfilesRegistry().perfils.map((p) => summaryOf(p.id).palette))
    return PALETTE_IDS.find((id) => !used.has(id)) ?? DEFAULT_PALETTE
  },

  /** Creates an empty profile with its name, picture and palette. It doesn't switch to it. */
  create: async ({ nom, foto, palette }: NewProfileParams): Promise<string> => {
    const registry = readProfilesRegistry()
    const id = newProfileId(new Set(registry.perfils.map((p) => p.id)))
    const keys = keysOf(id)
    try {
      localStorage.setItem(keys.PERFIL, JSON.stringify(migratePerfil({ nom, foto })))
      localStorage.setItem(keys.PALETTE, palette)
      writeProfilesRegistry({ ...registry, perfils: [...registry.perfils, { id, creat_el: new Date().toISOString() }] })
    } catch (e) {
      localStorage.removeItem(keys.PERFIL)
      localStorage.removeItem(keys.PALETTE)
      throw new ProfileError((e as Error)?.message)
    }
    return id
  },

  /**
   * Deletes a profile and all its data from this device (never the default nor the active one).
   * What it had uploaded to a sync provider stays there.
   */
  remove: async (id: string): Promise<string> => {
    if (id === DEFAULT_PROFILE_ID || id === ACTIVE_PROFILE_ID) throw new ProfileError('profile in use')
    const registry = readProfilesRegistry()
    writeProfilesRegistry({ ...registry, perfils: registry.perfils.filter((p) => p.id !== id) })
    // Every key of a non-default profile starts with its scope (the default one has no prefix of its own)
    const prefix = `${profileScope(id)}_`
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix)) localStorage.removeItem(key)
    }
    await deleteDatabase(profileDbName(profileScope(id)))
    return id
  },
}

/**
 * Makes `id` the active profile and reloads the app on its home page (a page of the old profile, like a map, may not
 * exist in the new one). Callers let pending saves finish first (see useSwitchProfile).
 */
export const activateProfile = (id: string) => {
  const registry = readProfilesRegistry()
  if (!registry.perfils.some((p) => p.id === id)) throw new ProfileError('unknown profile')
  writeProfilesRegistry({ ...registry, actiu: id })
  window.location.replace(import.meta.env.BASE_URL || '/')
}

// Another tab switched profiles: follow it, so two tabs never write to different profiles
window.addEventListener('storage', (e) => {
  if (e.key !== PROFILES_KEY && e.key !== null) return
  if (readProfilesRegistry().actiu !== ACTIVE_PROFILE_ID) window.location.replace(import.meta.env.BASE_URL || '/')
})
