import { PomodoroAmbient } from '~theme/pomodoro'
import { estatOf } from './logic'
import { usePomodoroConfig } from './queries'
import { useTimer } from './store'

/**
 * The colors the app takes when the setting is on: those of the running period, or amber while it's paused.
 * Null otherwise.
 */
export const usePomodoroAmbient = (): PomodoroAmbient | null => {
  const timer = useTimer()
  const { data: config } = usePomodoroConfig()
  const estat = estatOf(timer)
  if (!config?.colors || estat === 'aturat') return null
  return estat === 'pausa' ? 'pausa' : timer.fase
}
