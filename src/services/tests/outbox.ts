import { STORAGE_KEYS } from '~utils/constants'

/**
 * Tests finished on this device whose results still have to be sent to a provider. Device data (not synced): only
 * the device where a test was done sends it, so two devices never send the same test twice.
 */

const read = (): string[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.TESTS_OUTBOX) || '[]')
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

const write = (ids: string[]) => {
  if (ids.length) localStorage.setItem(STORAGE_KEYS.TESTS_OUTBOX, JSON.stringify(ids))
  else localStorage.removeItem(STORAGE_KEYS.TESTS_OUTBOX)
}

export const outboxIds = read

export const afegeixOutbox = (id: string) => {
  const ids = read()
  if (!ids.includes(id)) write([...ids, id])
}

export const treuOutbox = (id: string) => write(read().filter((x) => x !== id))
