import { useToast } from '@chakra-ui/react'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { PROFILE_SCOPE, POMODORO } from '~utils/constants'
import {
  advance,
  buildSessio,
  defaultPomodoroConfig,
  estatOf,
  isComplet,
  pause,
  reset,
  restartCycle,
  start,
  switchFase,
  transcorregutOf,
  withConfig,
} from './logic'
import { useFaseName } from './fases'
import { recordPomodoro, usePomodoroConfig } from './queries'
import { playSound, unlockAudio } from './sounds'
import { clearFocus, readFocus, updateTimer, useTimer } from './store'
import { Fase, PomodoroConfig, TimerState } from './types'

type PomodoroActions = {
  config: PomodoroConfig
  start: () => void
  pause: () => void
  // Starts the period over, stopped
  reset: () => void
  // Starts the whole cycle over: the first pomodoro, stopped, none counted
  restartCycle: () => void
  // Ends the period now and moves to the next one
  skip: () => void
  setFase: (fase: Fase) => void
  setTemes: (temes: string[]) => void
}

const PomodoroContext = createContext<PomodoroActions | undefined>(undefined)

// Tells every tab that a period ended, so the one you are looking at shows it
const CHANNEL = `${PROFILE_SCOPE}:pomodoro`
type EndMessage = { type: 'fi'; acabada: Fase; seguent: Fase; enMarxa: boolean; tard: boolean }

const showNotification = async (title: string, body: string) => {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const icon = `${import.meta.env.BASE_URL}assets/pwa/manifest-icon-192.maskable.png`
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, { body, icon, tag: 'pomodoro' })
    else new Notification(title, { body, icon, tag: 'pomodoro' })
  } catch {
    // Notifications not available here: the alarm and the toast are enough
  }
}

/**
 * Runs the pomodoro timer of this device: actions for the UI and, in a single tab (the one holding the Web Lock,
 * taken by the last tab where you touched the timer), the end of every period: it records the pomodoro, rings the
 * alarm and moves on to the next period.
 */
export const PomodoroProvider = ({ children }: PropsWithChildren<{}>) => {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data } = usePomodoroConfig()
  const config = data ?? defaultPomodoroConfig()
  const configRef = useRef(config)
  configRef.current = config
  const timer = useTimer()
  const leaderRef = useRef(false)
  const takeLeadRef = useRef<() => void>(() => undefined)
  const channelRef = useRef<BroadcastChannel | null>(null)

  const faseName = useFaseName()

  const saveError = useCallback(
    () =>
      toast({
        title: t('pomodoro.save_error', { defaultValue: 'No hem pogut desar el pomodoro' }),
        description: t('pomodoro.save_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
    [t, toast]
  )

  // Records a pomodoro stopped or ended at `now`, when it ran long enough
  const record = useCallback(
    (s: TimerState, now: number, complet: boolean) => {
      if (s.fase !== 'pomodoro' || !s.sessio) return
      if (transcorregutOf(s, now) < POMODORO.MIN_SAVE_S * 1000) {
        clearFocus()
        return
      }
      const sessio = buildSessio(s, readFocus(), now, complet)
      clearFocus()
      recordPomodoro(queryClient, sessio).catch(saveError)
    },
    [queryClient, saveError]
  )

  // ---------- The end of a period (leader tab) ----------

  const finish = useCallback(() => {
    const now = Date.now()
    const cfg = configRef.current
    let tard = false
    const { prev, next } = updateTimer((p) => {
      if (p.fi === null || now < p.fi) return p
      tard = now - p.fi > POMODORO.LATE_MS
      return advance(p, cfg, now, { comptaPomodoro: p.fase === 'pomodoro', autostart: !tard })
    })
    if (next === prev || prev.fi === null) return
    record(prev, prev.fi, true)
    if (cfg.alarma && !tard) playSound(cfg.so, cfg.volum, cfg.repeticions)
    const msg: EndMessage = {
      type: 'fi',
      acabada: prev.fase,
      seguent: next.fase,
      enMarxa: estatOf(next) === 'enMarxa',
      tard,
    }
    channelRef.current?.postMessage(msg)
    onEndRef.current(msg)
    if (cfg.notificacions && !tard && document.visibilityState !== 'visible') {
      const title =
        prev.fase === 'pomodoro'
          ? t('pomodoro.notif.pomodoro', { defaultValue: 'Pomodoro acabat' })
          : t('pomodoro.notif.pausa', { defaultValue: 'S’ha acabat la pausa' })
      const body =
        next.fase === 'pomodoro'
          ? t('pomodoro.notif.toca_pomodoro', { defaultValue: 'Torna a l’estudi.' })
          : t('pomodoro.notif.toca_pausa', {
              defaultValue: 'Toca {{pausa}}.',
              pausa: faseName(next.fase).toLowerCase(),
            })
      void showNotification(title, body)
    }
  }, [faseName, record, t])

  // Shows the end of a period in the tab you are looking at
  const onEnd = useCallback(
    (msg: EndMessage) => {
      if (document.visibilityState !== 'visible') return
      const title = msg.tard
        ? msg.acabada === 'pomodoro'
          ? t('pomodoro.toast.tard_pomodoro', { defaultValue: 'El pomodoro va acabar mentre no hi eres' })
          : t('pomodoro.toast.tard_pausa', { defaultValue: 'La pausa va acabar mentre no hi eres' })
        : msg.acabada === 'pomodoro'
          ? t('pomodoro.toast.pomodoro', { defaultValue: 'Pomodoro acabat' })
          : t('pomodoro.toast.pausa', { defaultValue: 'Pausa acabada' })
      const description = msg.enMarxa
        ? t('pomodoro.toast.comença', { defaultValue: 'Comença: {{fase}}.', fase: faseName(msg.seguent) })
        : t('pomodoro.toast.seguent', {
            defaultValue: 'Quan vulguis, comença: {{fase}}.',
            fase: faseName(msg.seguent),
          })
      toast({ id: 'pomodoro-fi', title, description, status: 'success', duration: 5000, isClosable: true })
    },
    [faseName, t, toast]
  )
  const onEndRef = useRef(onEnd)
  onEndRef.current = onEnd

  // Listen to the ends announced by the tab that rings the alarm
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel(CHANNEL)
    ch.onmessage = (e: MessageEvent<EndMessage>) => {
      if (e.data?.type === 'fi') onEndRef.current(e.data)
    }
    channelRef.current = ch
    return () => {
      ch.close()
      channelRef.current = null
    }
  }, [])

  // Hold the leadership while this tab is open: wait in line, and take it over when you touch the timer here
  useEffect(() => {
    let closed = false
    let waiting: AbortController | null = null
    let release: (() => void) | null = null
    const request = (steal: boolean) => {
      if (!navigator.locks) {
        leaderRef.current = true
        return
      }
      if (leaderRef.current) return
      waiting?.abort()
      waiting = null
      const ctrl = new AbortController()
      if (!steal) waiting = ctrl
      let held = false
      navigator.locks
        .request(POMODORO.LOCK_NAME, steal ? { steal: true } : { signal: ctrl.signal }, () => {
          if (closed) return
          if (waiting === ctrl) waiting = null
          held = true
          leaderRef.current = true
          return new Promise<void>((resolve) => (release = resolve))
        })
        .catch(() => undefined)
        .finally(() => {
          if (!held) return
          leaderRef.current = false
          release = null
          // Lost it to another tab: wait in line again
          if (!closed) request(false)
        })
    }
    takeLeadRef.current = () => request(true)
    request(false)
    return () => {
      closed = true
      waiting?.abort()
      release?.()
      leaderRef.current = false
    }
  }, [])

  // Wake the leader at the end of the period, with a worker (on time in the background) and a fallback timeout
  useEffect(() => {
    if (timer.fi === null) return
    const at = timer.fi
    const check = () => {
      if (leaderRef.current && Date.now() >= at) finish()
    }
    let worker: Worker | null = null
    try {
      worker = new Worker(new URL('./alarm.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = check
      worker.postMessage(at)
    } catch {
      worker = null
    }
    const id = setTimeout(check, Math.max(0, at - Date.now()) + 250)
    // A tab that becomes the leader late (the previous one closed) catches up when it is shown
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    const poll = setInterval(check, 5000)
    return () => {
      worker?.terminate()
      clearTimeout(id)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [timer.fi, finish])

  // A stopped period takes the new length when the settings change
  useEffect(() => {
    if (!data) return
    updateTimer((p) => {
      const n = withConfig(p, data)
      return n.durada === p.durada && n.fets === p.fets ? p : n
    })
  }, [data])

  // Browsers only play sound after a tap: get the audio ready on the first one
  useEffect(() => {
    const unlock = () => unlockAudio()
    document.addEventListener('pointerdown', unlock, { once: true })
    document.addEventListener('keydown', unlock, { once: true })
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [])

  // ---------- Actions ----------

  const touch = useCallback(() => {
    unlockAudio()
    takeLeadRef.current()
  }, [])

  const actions = useMemo<PomodoroActions>(
    () => ({
      config,
      start: () => {
        touch()
        updateTimer((p) => start(p, Date.now()))
      },
      pause: () => {
        touch()
        updateTimer((p) => pause(p, Date.now()))
      },
      reset: () => {
        touch()
        const now = Date.now()
        const { prev } = updateTimer((p) => reset(p, configRef.current))
        record(prev, now, isComplet(prev, now))
      },
      restartCycle: () => {
        touch()
        const now = Date.now()
        const { prev } = updateTimer((p) => restartCycle(p, configRef.current))
        record(prev, now, isComplet(prev, now))
      },
      skip: () => {
        touch()
        const now = Date.now()
        // A skipped pomodoro still moves the cycle on (its record says whether it was complete)
        const { prev } = updateTimer((p) =>
          advance(p, configRef.current, now, { comptaPomodoro: true, autostart: true })
        )
        if (estatOf(prev) !== 'aturat') record(prev, now, isComplet(prev, now))
      },
      setFase: (fase: Fase) => {
        touch()
        const now = Date.now()
        const { prev } = updateTimer((p) => (p.fase === fase ? p : switchFase(p, fase, configRef.current)))
        if (prev.fase !== fase) record(prev, now, isComplet(prev, now))
      },
      setTemes: (temes: string[]) => updateTimer((p) => ({ ...p, temes })),
    }),
    [config, record, touch]
  )

  return <PomodoroContext.Provider value={actions}>{children}</PomodoroContext.Provider>
}

export const usePomodoro = () => {
  const ctx = useContext(PomodoroContext)
  if (!ctx) throw new Error('usePomodoro must be used within PomodoroProvider')
  return ctx
}
