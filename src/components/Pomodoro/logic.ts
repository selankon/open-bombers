import { POMODORO } from '~utils/constants'
import { dayOfTimestamp } from '~utils/dates'
import {
  Fase,
  FASES,
  FocusState,
  PomodoroConfig,
  PomodoroDia,
  PomodoroSessio,
  So,
  SONS,
  TimerEstat,
  TimerState,
} from './types'

const MIN = 60_000

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const defaultPomodoroConfig = (): PomodoroConfig => ({
  pomodoro_min: 25,
  curt_min: 5,
  llarg_min: 30,
  llarga_cada: 4,
  auto_pauses: false,
  auto_pomodoros: false,
  auto_pomodoros_llarga: false,
  alarma: true,
  so: 'campana',
  volum: 70,
  repeticions: 2,
  notificacions: false,
  colors: true,
  objectiu_diari: 8,
})

const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export const migratePomodoroConfig = (raw: any): PomodoroConfig => {
  const d = defaultPomodoroConfig()
  const r = raw && typeof raw === 'object' ? raw : {}
  const bool = (k: keyof PomodoroConfig) => (typeof r[k] === 'boolean' ? r[k] : d[k]) as boolean
  return {
    pomodoro_min: clampInt(r.pomodoro_min, POMODORO.DURADA_MIN, POMODORO.DURADA_MAX, d.pomodoro_min),
    curt_min: clampInt(r.curt_min, POMODORO.DURADA_MIN, POMODORO.DURADA_MAX, d.curt_min),
    llarg_min: clampInt(r.llarg_min, POMODORO.DURADA_MIN, POMODORO.DURADA_MAX, d.llarg_min),
    llarga_cada: clampInt(r.llarga_cada, POMODORO.CADA_MIN, POMODORO.CADA_MAX, d.llarga_cada),
    auto_pauses: bool('auto_pauses'),
    auto_pomodoros: bool('auto_pomodoros'),
    // Before it had its own setting, the pomodoro after a long break followed the one after a short break
    auto_pomodoros_llarga:
      typeof r.auto_pomodoros_llarga === 'boolean' ? r.auto_pomodoros_llarga : bool('auto_pomodoros'),
    alarma: bool('alarma'),
    so: SONS.includes(r.so) ? (r.so as So) : d.so,
    volum: clampInt(r.volum, 0, 100, d.volum),
    repeticions: clampInt(r.repeticions, 1, 3, d.repeticions),
    notificacions: bool('notificacions'),
    colors: bool('colors'),
    objectiu_diari: clampInt(r.objectiu_diari, 1, POMODORO.OBJECTIU_MAX, d.objectiu_diari),
  }
}

// ---------- Timer (pure) ----------

export const duradaOf = (fase: Fase, config: PomodoroConfig) =>
  (fase === 'pomodoro' ? config.pomodoro_min : fase === 'curt' ? config.curt_min : config.llarg_min) * MIN

export const defaultTimer = (config: PomodoroConfig): TimerState => ({
  fase: 'pomodoro',
  fi: null,
  restant: null,
  durada: duradaOf('pomodoro', config),
  fets: 0,
  sessio: null,
  inici: null,
  temes: [],
})

export const migrateTimer = (raw: any, config: PomodoroConfig): TimerState => {
  const d = defaultTimer(config)
  if (!raw || typeof raw !== 'object' || !FASES.includes(raw.fase)) return d
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    fase: raw.fase,
    fi: num(raw.fi),
    restant: num(raw.restant),
    durada: num(raw.durada) ?? duradaOf(raw.fase, config),
    fets: Math.max(0, Math.round(num(raw.fets) ?? 0)),
    sessio: typeof raw.sessio === 'string' ? raw.sessio : null,
    inici: typeof raw.inici === 'string' ? raw.inici : null,
    temes: Array.isArray(raw.temes) ? raw.temes.filter((t: unknown) => typeof t === 'string') : [],
  }
}

export const estatOf = (s: TimerState): TimerEstat =>
  s.fi !== null ? 'enMarxa' : s.restant !== null ? 'pausa' : 'aturat'

/** Ms left of the current period */
export const restantOf = (s: TimerState, now: number) =>
  s.fi !== null ? Math.max(0, s.fi - now) : (s.restant ?? s.durada)

/** Ms run of the current period */
export const transcorregutOf = (s: TimerState, now: number) => Math.max(0, s.durada - restantOf(s, now))

export const start = (s: TimerState, now: number): TimerState => {
  if (s.fi !== null) return s
  const isPomodoro = s.fase === 'pomodoro'
  return {
    ...s,
    fi: now + (s.restant ?? s.durada),
    restant: null,
    sessio: isPomodoro ? (s.sessio ?? newId()) : null,
    inici: isPomodoro ? (s.inici ?? new Date(now).toISOString()) : null,
  }
}

export const pause = (s: TimerState, now: number): TimerState =>
  s.fi === null ? s : { ...s, fi: null, restant: Math.max(0, s.fi - now) }

/** The period starts over, stopped (a pomodoro run for a while is recorded by the caller) */
export const reset = (s: TimerState, config: PomodoroConfig): TimerState => ({
  ...s,
  fi: null,
  restant: null,
  durada: duradaOf(s.fase, config),
  sessio: null,
  inici: null,
})

/** The whole cycle starts over: the first pomodoro, stopped, with no pomodoros counted (the temes stay) */
export const restartCycle = (s: TimerState, config: PomodoroConfig): TimerState => ({
  ...defaultTimer(config),
  temes: s.temes,
})

/** Already at the start of the cycle: nothing to start over */
export const isCycleStart = (s: TimerState) => s.fase === 'pomodoro' && s.fets === 0 && estatOf(s) === 'aturat'

/** Stopped in the middle of the cycle: paused, or a period ended and the next one waits for you to start it */
export const isEsperant = (s: TimerState) => estatOf(s) === 'pausa' || (estatOf(s) === 'aturat' && !isCycleStart(s))

/** Moves to another period by hand, stopped */
export const switchFase = (s: TimerState, fase: Fase, config: PomodoroConfig): TimerState => ({
  ...reset(s, config),
  fase,
})

/** The settings changed: a stopped period takes its new length */
export const withConfig = (s: TimerState, config: PomodoroConfig): TimerState =>
  estatOf(s) === 'aturat' ? { ...s, durada: duradaOf(s.fase, config), fets: Math.min(s.fets, config.llarga_cada) } : s

/** A pomodoro that ran long enough to count as done */
export const isComplet = (s: TimerState, now: number) =>
  s.fase === 'pomodoro' && transcorregutOf(s, now) >= s.durada * POMODORO.COMPLET_RATIO

/**
 * The period ended (on its own, or skipped). Returns the next one, running when the settings say so.
 * `comptaPomodoro`: the pomodoro counts towards the long break.
 */
export const advance = (
  s: TimerState,
  config: PomodoroConfig,
  now: number,
  { comptaPomodoro, autostart }: { comptaPomodoro: boolean; autostart: boolean }
): TimerState => {
  let fets = s.fets
  let fase: Fase
  if (s.fase === 'pomodoro') {
    if (comptaPomodoro) fets += 1
    fase = comptaPomodoro && fets >= config.llarga_cada ? 'llarg' : 'curt'
  } else {
    if (s.fase === 'llarg') fets = 0
    fase = 'pomodoro'
  }
  const next: TimerState = {
    ...s,
    fase,
    fets,
    fi: null,
    restant: null,
    durada: duradaOf(fase, config),
    sessio: null,
    inici: null,
  }
  const auto =
    fase === 'pomodoro'
      ? s.fase === 'llarg'
        ? config.auto_pomodoros_llarga
        : config.auto_pomodoros
      : config.auto_pauses
  return autostart && auto ? start(next, now) : next
}

// ---------- Where the time went (pure) ----------

const round = (n: number) => Math.round(n)

/**
 * Builds the record of a pomodoro from the timer and from what was on screen.
 * Time with a material of some temes goes to those temes; the rest (other screens, other apps, paper)
 * goes to the temes you chose, or to no tema.
 */
export const buildSessio = (s: TimerState, focus: FocusState | null, now: number, complet: boolean): PomodoroSessio => {
  const segons = transcorregutOf(s, now) / 1000
  const mats = focus && focus.sessio === s.sessio ? Object.values(focus.materials) : []
  const total = mats.reduce((a, m) => a + m.segons, 0)
  // Several tabs or clock jumps can't give more time than the pomodoro had
  const factor = total > segons && total > 0 ? segons / total : 1
  const temes: Record<string, number> = {}
  const add = (id: string, v: number) => (temes[id] = (temes[id] ?? 0) + v)
  let assignat = 0
  for (const m of mats) {
    if (!m.temes.length) continue
    const v = m.segons * factor
    assignat += v
    for (const id of m.temes) add(id, v / m.temes.length)
  }
  const resta = Math.max(0, segons - assignat)
  let sense = 0
  if (s.temes.length) for (const id of s.temes) add(id, resta / s.temes.length)
  else sense = resta
  return {
    id: s.sessio ?? newId(),
    inici: s.inici ?? new Date(now - segons * 1000).toISOString(),
    fi: new Date(now).toISOString(),
    segons: round(segons),
    planificat: round(s.durada / 1000),
    complet,
    temes: Object.fromEntries(Object.entries(temes).map(([k, v]) => [k, round(v)])),
    sense_tema: round(sense),
    materials: mats
      .map((m) => ({ ...m, segons: round(m.segons * factor) }))
      .filter((m) => m.segons > 0)
      .sort((a, b) => b.segons - a.segons),
    triats: [...s.temes],
  }
}

export const diaOfSessio = (sessio: PomodoroSessio) => dayOfTimestamp(sessio.inici)

export const migrateDia = (raw: any): PomodoroDia | null => {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null
  const sessions: Record<string, PomodoroSessio> = {}
  for (const [id, v] of Object.entries(raw.sessions ?? {})) {
    const x = v as Partial<PomodoroSessio>
    if (!x || typeof x.segons !== 'number' || typeof x.inici !== 'string') continue
    sessions[id] = {
      id,
      inici: x.inici,
      fi: typeof x.fi === 'string' ? x.fi : x.inici,
      segons: x.segons,
      planificat: typeof x.planificat === 'number' ? x.planificat : x.segons,
      complet: !!x.complet,
      temes: x.temes && typeof x.temes === 'object' ? x.temes : {},
      sense_tema: typeof x.sense_tema === 'number' ? x.sense_tema : 0,
      materials: Array.isArray(x.materials) ? x.materials : [],
      triats: Array.isArray(x.triats) ? x.triats : [],
    }
  }
  return { id: raw.id, sessions }
}

/** mm:ss (or h:mm:ss) of a time left */
export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(sec).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}
