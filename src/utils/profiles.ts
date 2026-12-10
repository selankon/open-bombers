/**
 * Profiles: every profile is a separate storage space on this device (its own localStorage keys and its own
 * IndexedDB database), with its own sync settings. The active profile is read once when the app loads, and
 * switching profiles reloads the page, so the storage keys built from it can stay plain constants.
 *
 * This module has no imports: constants.ts builds the storage keys of the active profile from it, so it can't
 * import constants.ts back. That's why the few values it needs live here.
 */

// App slug used to namespace storage keys and custom events
export const APP_SLUG = 'bombers'

// Registry of the profiles of this device. Global (never prefixed): it is how the app finds the active profile.
export const PROFILES_KEY = `${APP_SLUG}_perfils`

// The first profile. It keeps the unprefixed keys, so the data from before profiles existed is its data.
export const DEFAULT_PROFILE_ID = 'principal'

export interface ProfileEntry {
  id: string
  creat_el: string
}

export interface ProfilesRegistry {
  actiu: string
  perfils: ProfileEntry[]
}

const PROFILE_ID_RE = /^[a-z0-9]{1,32}$/

export const isProfileId = (v: unknown): v is string => typeof v === 'string' && PROFILE_ID_RE.test(v)

const defaultRegistry = (): ProfilesRegistry => ({
  actiu: DEFAULT_PROFILE_ID,
  perfils: [{ id: DEFAULT_PROFILE_ID, creat_el: new Date(0).toISOString() }],
})

/** The registry, repaired if broken: the default profile always exists and the active one is listed */
export const readProfilesRegistry = (): ProfilesRegistry => {
  let raw: any = null
  try {
    raw = JSON.parse(localStorage.getItem(PROFILES_KEY) || 'null')
  } catch {
    raw = null
  }
  const fallback = defaultRegistry()
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.perfils)) return fallback
  const seen = new Set<string>()
  const perfils: ProfileEntry[] = []
  for (const p of raw.perfils) {
    if (!p || !isProfileId(p.id) || seen.has(p.id)) continue
    seen.add(p.id)
    perfils.push({ id: p.id, creat_el: typeof p.creat_el === 'string' ? p.creat_el : fallback.perfils[0].creat_el })
  }
  if (!seen.has(DEFAULT_PROFILE_ID)) perfils.unshift(fallback.perfils[0])
  const actiu = isProfileId(raw.actiu) && perfils.some((p) => p.id === raw.actiu) ? raw.actiu : DEFAULT_PROFILE_ID
  return { actiu, perfils }
}

export const writeProfilesRegistry = (registry: ProfilesRegistry) => {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(registry))
}

const readActiveProfileId = (): string => {
  try {
    return readProfilesRegistry().actiu
  } catch {
    // Storage unavailable: the default profile
    return DEFAULT_PROFILE_ID
  }
}

// Profile of this page load. Changing it means reloading the page (see services/profiles.ts).
export const ACTIVE_PROFILE_ID = readActiveProfileId()

/**
 * Prefix of the storage keys and the database of a profile: `bombers` for the default one (the keys from before
 * profiles existed), `bombers__<id>` for the others.
 */
export const profileScope = (id: string = ACTIVE_PROFILE_ID) =>
  id === DEFAULT_PROFILE_ID ? APP_SLUG : `${APP_SLUG}__${id}`
