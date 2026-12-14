import { useSyncExternalStore } from 'react'
import { PROFILE_SCOPE, POMODORO } from '~utils/constants'
import { Material } from './types'

/**
 * What every open tab of the app has on screen, so the timer can list the materials open in other tabs too.
 * Each tab announces itself on a BroadcastChannel when it changes and every few seconds; a tab that stops
 * announcing (closed, frozen in the background) drops from the list.
 */

export interface TabInfo {
  id: string
  material: Material | null
  // The tab in front of you: visible and with the focus (the one whose material counts)
  davant: boolean
  // This tab
  aquesta: boolean
}

type Msg =
  | { type: 'estat'; id: string; material: Material | null; davant: boolean }
  | { type: 'hola' }
  | { type: 'adeu'; id: string }

const CHANNEL = `${PROFILE_SCOPE}:pomodoro-pestanyes`
const TAB_ID = Math.random().toString(36).slice(2, 10)

const others = new Map<string, { material: Material | null; davant: boolean; vist: number }>()
let mine: { material: Material | null; davant: boolean } = { material: null, davant: false }
let snapshot: TabInfo[] = []
const listeners = new Set<() => void>()

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null

const rebuild = () => {
  const now = Date.now()
  for (const [id, t] of others) if (now - t.vist > POMODORO.PRESENCE_TTL_MS) others.delete(id)
  snapshot = [
    { id: TAB_ID, ...mine, aquesta: true },
    ...Array.from(others, ([id, t]) => ({ id, material: t.material, davant: t.davant, aquesta: false })),
  ]
  listeners.forEach((l) => l())
}

const announce = () => channel?.postMessage({ type: 'estat', id: TAB_ID, ...mine } satisfies Msg)

const isDavant = () => document.visibilityState === 'visible' && document.hasFocus()

if (channel) {
  channel.onmessage = (e: MessageEvent<Msg>) => {
    const msg = e.data
    if (msg?.type === 'estat') others.set(msg.id, { material: msg.material, davant: msg.davant, vist: Date.now() })
    else if (msg?.type === 'adeu') others.delete(msg.id)
    else if (msg?.type === 'hola') announce()
    rebuild()
  }
  // Ask the tabs already open what they have
  channel.postMessage({ type: 'hola' } satisfies Msg)
  window.addEventListener('pagehide', () => channel.postMessage({ type: 'adeu', id: TAB_ID } satisfies Msg))
}

/** Tells the other tabs what this one has open, and whether it is the one in front */
export const publishTab = (material: Material | null) => {
  mine = { material, davant: isDavant() }
  announce()
  rebuild()
}

const refresh = () => publishTab(mine.material)
window.addEventListener('focus', refresh)
window.addEventListener('blur', refresh)
document.addEventListener('visibilitychange', refresh)
// Heartbeat: keeps this tab in the lists of the others, and drops the ones that went quiet
setInterval(refresh, POMODORO.PRESENCE_MS)

export const useOpenTabs = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => snapshot
  )
