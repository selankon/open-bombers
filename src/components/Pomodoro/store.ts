import { useEffect, useState, useSyncExternalStore } from 'react'
import { pomodoroSlice } from '~src/services/api'
import { readSlice } from '~src/services/storage'
import { STORAGE_KEYS } from '~utils/constants'
import { estatOf, migrateTimer, restantOf } from './logic'
import { publishTab } from './presence'
import { FocusState, Material, TimerState } from './types'

/**
 * The timer of this device lives in localStorage (not a slice: never synced nor in backups), so every tab shows the
 * same timer and a reload doesn't stop it. Times are timestamps, so it keeps counting with the app closed.
 */

const listeners = new Set<() => void>()
let cached: TimerState | null = null

const emit = () => listeners.forEach((l) => l())

const parse = (key: string) => {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

export const readTimer = (): TimerState => {
  if (!cached) cached = migrateTimer(parse(STORAGE_KEYS.POMODORO_TIMER), readSlice(pomodoroSlice))
  return cached
}

const writeTimer = (s: TimerState) => {
  cached = s
  try {
    localStorage.setItem(STORAGE_KEYS.POMODORO_TIMER, JSON.stringify(s))
  } catch {
    // Storage unavailable: the timer only lasts for this tab
  }
  emit()
}

/**
 * Changes the timer from its latest stored value (another tab may have just changed it).
 * Returns the value before and after.
 */
export const updateTimer = (fn: (prev: TimerState) => TimerState) => {
  cached = null
  const prev = readTimer()
  const next = fn(prev)
  if (next !== prev) writeTimer(next)
  return { prev, next }
}

export const subscribeTimer = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Another tab started, paused or moved the timer
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEYS.POMODORO_TIMER || e.key === null) {
    cached = null
    emit()
  }
})

export const useTimer = () => useSyncExternalStore(subscribeTimer, readTimer)

/**
 * The timer and the current time, ticking every second while it runs (aligned with the seconds left, so the
 * clock never skips one)
 */
export const useTimerClock = () => {
  const timer = useTimer()
  const [now, setNow] = useState(() => Date.now())
  const running = estatOf(timer) === 'enMarxa'

  // Tick on every second of the time left while running; take the current time when it stops or changes
  useEffect(() => {
    setNow(Date.now())
    if (!running) return
    let id: ReturnType<typeof setTimeout>
    const tick = () => {
      const t = Date.now()
      setNow(t)
      const left = restantOf(timer, t)
      if (left <= 0) return
      id = setTimeout(tick, (left % 1000 || 1000) + 15)
    }
    tick()
    return () => clearTimeout(id)
  }, [timer, running])

  return { timer, now, restant: restantOf(timer, now) }
}

// ---------- Where the current pomodoro goes (device only) ----------

export const readFocus = (): FocusState | null => {
  const raw = parse(STORAGE_KEYS.POMODORO_FOCUS)
  return raw && typeof raw === 'object' && raw.materials ? (raw as FocusState) : null
}

/** Adds seconds with a material on screen to the pomodoro `sessio` */
export const addFocus = (sessio: string, material: Material, segons: number) => {
  const prev = readFocus()
  const base: FocusState = prev?.sessio === sessio ? prev : { sessio, materials: {} }
  const had = base.materials[material.clau]?.segons ?? 0
  const next: FocusState = {
    sessio,
    materials: { ...base.materials, [material.clau]: { ...material, segons: had + segons } },
  }
  try {
    localStorage.setItem(STORAGE_KEYS.POMODORO_FOCUS, JSON.stringify(next))
  } catch {
    // Storage full: this sample is lost
  }
}

export const clearFocus = () => {
  try {
    localStorage.removeItem(STORAGE_KEYS.POMODORO_FOCUS)
  } catch {
    // Nothing to clear
  }
}

// ---------- The material on screen in this tab ----------

let material: Material | null = null
const materialListeners = new Set<() => void>()

export const setCurrentMaterial = (m: Material | null) => {
  if (m?.clau === material?.clau && m?.titol === material?.titol && m?.temes.join() === material?.temes.join()) return
  material = m
  materialListeners.forEach((l) => l())
  publishTab(m)
}

export const getCurrentMaterial = () => material

export const useCurrentMaterial = () =>
  useSyncExternalStore(
    (l) => {
      materialListeners.add(l)
      return () => materialListeners.delete(l)
    },
    () => material
  )
