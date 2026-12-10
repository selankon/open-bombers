import { LOCAL_CHANGE_EVENT } from '~utils/constants'

/**
 * Local change notifications for the sync engine.
 *
 * storage.ts and db.ts call `emitLocalChange` on every write with the sync units they touched, so the
 * engine knows what to upload without hashing everything. While the engine applies remote changes it
 * wraps the writes in `suppressLocalChanges`, so they don't count as local edits.
 */

// Units: `slice:<name>`, `<store>:<id>`, `<store>:*` (a whole store changed: clear or replaceAll)
export type LocalChangeDetail = { units: string[] }

let suppressed = 0

export const emitLocalChange = (units: string[]) => {
  if (suppressed > 0 || !units.length) return
  window.dispatchEvent(new CustomEvent<LocalChangeDetail>(LOCAL_CHANGE_EVENT, { detail: { units } }))
}

export const suppressLocalChanges = async <T>(fn: () => Promise<T>): Promise<T> => {
  suppressed++
  try {
    return await fn()
  } finally {
    suppressed--
  }
}

export const onLocalChange = (listener: (units: string[]) => void) => {
  const handler = (e: Event) => listener((e as CustomEvent<LocalChangeDetail>).detail.units)
  window.addEventListener(LOCAL_CHANGE_EVENT, handler)
  return () => window.removeEventListener(LOCAL_CHANGE_EVENT, handler)
}
