import { TEMARI_CACHE_NAME } from '~utils/constants'

/**
 * Force a page refresh with a fresh copy of the app.
 * Online, it first deletes the app caches (service worker precache) so nothing stale is served. It keeps the
 * syllabus PDFs saved for offline use. Offline, it only reloads: deleting the precache would leave nothing to load.
 */
export const forceRefresh = async () => {
  if ('caches' in window && navigator.onLine) {
    try {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name !== TEMARI_CACHE_NAME).map((name) => caches.delete(name)))
    } catch {
      // Cache Storage unavailable (e.g. private mode): a plain reload is still better than nothing
    }
  }
  window.location.replace(location.pathname + '?nocache=' + Date.now())
}
