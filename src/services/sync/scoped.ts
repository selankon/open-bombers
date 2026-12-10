import { SYNC } from '~utils/constants'
import { DEFAULT_PROFILE_ID } from '~utils/profiles'
import { SyncProvider } from './types'

/**
 * Keeps every profile in its own cloud folder of the same provider (the same Dropbox app folder can hold several
 * profiles): the default profile keeps the root, as before profiles existed, and the others live in
 * `perfils/<id>/`. The engine and the rest of the sync see paths relative to their folder, so nothing else changes.
 */

const PROFILE_FOLDER_RE = new RegExp(`^${SYNC.PROFILES_DIR}/[a-z0-9]{1,32}$`)

export const isProfileFolder = (v: unknown): v is string => typeof v === 'string' && PROFILE_FOLDER_RE.test(v)

/** Cloud folder of a profile of this device, when it connects to a provider ('' = the root) */
export const cloudFolderOf = (profileId: string) =>
  profileId === DEFAULT_PROFILE_ID ? '' : `${SYNC.PROFILES_DIR}/${profileId}`

// Paths compare without case: some providers (Dropbox) may report them with another case
const isUnder = (path: string, folder: string) => path.toLowerCase().startsWith(`${folder.toLowerCase()}/`)

export const scopeProvider = (inner: SyncProvider, carpeta: string | undefined): SyncProvider => {
  if (!carpeta) {
    // The root: everything except the folders of the other profiles (so listing, and deleting every file, never
    // touches them)
    return {
      id: inner.id,
      list: async (cursor) => {
        const result = await inner.list(cursor)
        return { ...result, entries: result.entries.filter((e) => !isUnder(e.path, SYNC.PROFILES_DIR)) }
      },
      get: (path) => inner.get(path),
      put: (path, bytes, expectedRev) => inner.put(path, bytes, expectedRev),
      remove: (path, expectedRev) => inner.remove(path, expectedRev),
      publish: inner.publish && ((path, bytes) => inner.publish!(path, bytes)),
      unpublish: inner.unpublish && ((path) => inner.unpublish!(path)),
      disconnect: (everywhere) => inner.disconnect(everywhere),
    }
  }
  const prefix = `${carpeta}/`
  return {
    id: inner.id,
    list: async (cursor) => {
      const result = await inner.list(cursor)
      return {
        ...result,
        entries: result.entries
          .filter((e) => isUnder(e.path, carpeta))
          .map((e) => ({ ...e, path: e.path.slice(prefix.length) })),
      }
    },
    get: (path) => inner.get(prefix + path),
    put: (path, bytes, expectedRev) => inner.put(prefix + path, bytes, expectedRev),
    remove: (path, expectedRev) => inner.remove(prefix + path, expectedRev),
    publish: inner.publish && ((path, bytes) => inner.publish!(prefix + path, bytes)),
    unpublish: inner.unpublish && ((path) => inner.unpublish!(prefix + path)),
    disconnect: (everywhere) => inner.disconnect(everywhere),
  }
}
