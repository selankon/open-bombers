import { useSyncExternalStore } from 'react'
import { BrancaCopiada } from './content'

/**
 * Branch copied in the editor. It lives in memory for the whole session, so it can be pasted in
 * another map too (switching profiles reloads the page, so it never crosses profiles).
 */
let current: BrancaCopiada | null = null
const listeners = new Set<() => void>()

export const getBrancaCopiada = () => current

export const setBrancaCopiada = (clip: BrancaCopiada | null) => {
  current = clip
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const useBrancaCopiada = () => useSyncExternalStore(subscribe, getBrancaCopiada)
