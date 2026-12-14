import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { matchPath, useLocation } from 'react-router-dom'
import { useFaseName } from '~components/Pomodoro/fases'
import { estatOf, formatClock } from '~components/Pomodoro/logic'
import { useTimerClock } from '~components/Pomodoro/store'
import { ROUTES } from '~src/router/routes'

type TitleContextType = {
  setCustomTitle: (title: string | null) => void
}

const TitleContext = createContext<TitleContextType | undefined>(undefined)

export const useTitle = () => {
  const context = useContext(TitleContext)
  if (!context) {
    throw new Error('useTitle must be used within a TitleProvider')
  }
  return context
}

/**
 * Sets a custom document title while the calling component is mounted
 */
export const useCustomPageTitle = (title?: string | null) => {
  const { setCustomTitle } = useTitle()
  // Set and clear the custom title
  useEffect(() => {
    setCustomTitle(title || null)
    return () => setCustomTitle(null)
  }, [title, setCustomTitle])
}

export const TitleProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation()
  const location = useLocation()
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  const [title, setTitle] = useState<string>(import.meta.env.title)

  // Update document.title from the current route
  useEffect(() => {
    const titles: [string, string][] = [
      [ROUTES.PLANIFICACIO, t('pages.planificacio', { defaultValue: 'Planificació' })],
      [ROUTES.REPASSOS.TODAY, t('pages.repassos', { defaultValue: 'Repassos' })],
      [ROUTES.REPASSOS.CALENDAR, t('pages.calendari', { defaultValue: 'Calendari de repassos' })],
      [ROUTES.SETTINGS, t('pages.settings', { defaultValue: 'Ajustos' })],
      [ROUTES.TESTS.NOU, t('pages.tests', { defaultValue: 'Tests' })],
      [ROUTES.TESTS.ESTADISTIQUES, t('pages.tests_estadistiques', { defaultValue: 'Estadístiques dels tests' })],
      [ROUTES.TESTS.PREGUNTES, t('pages.tests_preguntes', { defaultValue: 'Les meves preguntes' })],
      [ROUTES.TESTS.REPAS, t('pages.tests_repas', { defaultValue: 'Errors i desades' })],
      [ROUTES.TESTS.FER, t('pages.tests_fer', { defaultValue: 'Test' })],
      [ROUTES.TESTS.RESULTAT, t('pages.tests_resultat', { defaultValue: 'Resultat del test' })],
      [ROUTES.POMODORO.TIMER, t('pages.pomodoro', { defaultValue: 'Pomodoro' })],
      [ROUTES.POMODORO.INFORMES, t('pages.pomodoro_informes', { defaultValue: 'Informes del pomodoro' })],
      [ROUTES.POMODORO.AJUSTOS, t('pages.pomodoro_ajustos', { defaultValue: 'Ajustos del pomodoro' })],
    ]
    const match = titles.find(([path]) => matchPath(path, location.pathname))
    const page = customTitle || match?.[1]
    setTitle(page ? `${page} · ${import.meta.env.title}` : import.meta.env.title)
  }, [location.pathname, customTitle, t])

  const value = useMemo(() => ({ setCustomTitle }), [])

  return (
    <TitleContext.Provider value={value}>
      <DocumentTitle title={title} />
      {children}
    </TitleContext.Provider>
  )
}

/**
 * Writes the title of the tab, with the time left of the pomodoro timer in front while it runs (so it can be
 * followed from another tab). Its own component, so the ticking clock re-renders nothing else.
 */
const DocumentTitle = ({ title }: { title: string }) => {
  const { timer, restant } = useTimerClock()
  const faseName = useFaseName()
  const running = estatOf(timer) === 'enMarxa'
  const text = running ? `${formatClock(restant)} ${faseName(timer.fase)} · ${title}` : title
  // Show the title (and the clock) in the browser tab
  useEffect(() => {
    document.title = text
  }, [text])
  return null
}
