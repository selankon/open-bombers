import { addDaysTo, DayString } from '~utils/dates'
import { Material, PomodoroDia, PomodoroSessio } from './types'

/**
 * Reports of the pomodoros (pure): totals, time per day, per tema and per material
 */

export interface Totals {
  segons: number
  // Pomodoros done whole
  pomodoros: number
  // Days with some pomodoro
  dies: number
}

export const sessionsOf = (dies: PomodoroDia[], from?: DayString, to?: DayString): PomodoroSessio[] =>
  dies
    .filter((d) => (!from || d.id >= from) && (!to || d.id <= to))
    .flatMap((d) => Object.values(d.sessions))
    .sort((a, b) => b.inici.localeCompare(a.inici))

export const totalsOf = (dies: PomodoroDia[], from?: DayString, to?: DayString): Totals => {
  const inRange = dies.filter((d) => (!from || d.id >= from) && (!to || d.id <= to))
  let segons = 0
  let pomodoros = 0
  let actius = 0
  for (const d of inRange) {
    const list = Object.values(d.sessions)
    if (list.length) actius++
    for (const s of list) {
      segons += s.segons
      if (s.complet) pomodoros++
    }
  }
  return { segons, pomodoros, dies: actius }
}

export interface Barra {
  // Day (YYYY-MM-DD) or month (YYYY-MM)
  clau: string
  segons: number
  pomodoros: number
}

/** Time of every day of the list (days with nothing included) */
export const perDia = (dies: PomodoroDia[], days: DayString[]): Barra[] => {
  const byId = new Map(dies.map((d) => [d.id, d]))
  return days.map((dia) => {
    const list = Object.values(byId.get(dia)?.sessions ?? {})
    return {
      clau: dia,
      segons: list.reduce((a, s) => a + s.segons, 0),
      pomodoros: list.filter((s) => s.complet).length,
    }
  })
}

/** Time of every month (YYYY-MM) of the list */
export const perMes = (dies: PomodoroDia[], mesos: string[]): Barra[] => {
  const out = new Map(mesos.map((m) => [m, { clau: m, segons: 0, pomodoros: 0 }]))
  for (const d of dies) {
    const bar = out.get(d.id.slice(0, 7))
    if (!bar) continue
    for (const s of Object.values(d.sessions)) {
      bar.segons += s.segons
      if (s.complet) bar.pomodoros++
    }
  }
  return mesos.map((m) => out.get(m)!)
}

/** The last `n` months up to the one of `to`, oldest first (YYYY-MM) */
export const lastMonths = (to: DayString, n: number) => {
  const [y, m] = to.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const total = y * 12 + (m - 1) - (n - 1 - i)
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
  })
}

/** Seconds of every tema (ids), and those that went to no tema */
export const perTema = (sessions: PomodoroSessio[]) => {
  const temes = new Map<string, number>()
  let sense = 0
  for (const s of sessions) {
    for (const [id, v] of Object.entries(s.temes)) temes.set(id, (temes.get(id) ?? 0) + v)
    sense += s.sense_tema
  }
  return { temes, sense }
}

/** The materials studied, the most time first */
export const perMaterial = (sessions: PomodoroSessio[]): (Material & { segons: number })[] => {
  const out = new Map<string, Material & { segons: number }>()
  for (const s of sessions)
    for (const m of s.materials) {
      const prev = out.get(m.clau)
      // The newest title wins (sessions come newest first)
      out.set(m.clau, prev ? { ...prev, segons: prev.segons + m.segons } : { ...m })
    }
  return Array.from(out.values()).sort((a, b) => b.segons - a.segons)
}

/** Days in a row with some pomodoro, up to today (or up to yesterday, if today has none yet) */
export const ratxaOf = (dies: PomodoroDia[], avui: DayString) => {
  const actius = new Set(dies.filter((d) => Object.keys(d.sessions).length).map((d) => d.id))
  let dia = actius.has(avui) ? avui : addDaysTo(avui, -1)
  let n = 0
  while (actius.has(dia)) {
    n++
    dia = addDaysTo(dia, -1)
  }
  return n
}
