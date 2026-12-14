import { PomodoroAmbient } from '~theme/pomodoro'
import { estatOf } from './logic'
import { usePomodoroConfig } from './queries'
import { useTimer } from './store'

/**
 * The period whose colors the app takes: the running (or paused) one, when the setting is on. Null otherwise.
 */
export const usePomodoroAmbient = (): PomodoroAmbient | null => {
  const timer = useTimer()
  const { data: config } = usePomodoroConfig()
  if (!config?.colors || estatOf(timer) === 'aturat') return null
  return timer.fase
}
