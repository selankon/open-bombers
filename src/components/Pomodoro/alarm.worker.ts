export {}

/**
 * Wakes the page when the period ends. Timers of a dedicated worker keep their time while the tab is in the
 * background, where the browser delays the page's own timers by up to a minute.
 */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<number | null>) => void) | null
  postMessage: (msg: 'fi') => void
}

let id: ReturnType<typeof setTimeout> | undefined

scope.onmessage = (e) => {
  clearTimeout(id)
  const at = e.data
  if (typeof at !== 'number') return
  id = setTimeout(() => scope.postMessage('fi'), Math.max(0, at - Date.now()))
}
