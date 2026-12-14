import { lazy } from 'react'
import { Navigate } from 'react-router-dom'
import { Layout } from '~src/pages/Layout'
import { ROUTES } from '~src/router/routes/index'
import { SuspenseLoader } from '~src/router/SuspenseLoader'

const PlanificacioPage = lazy(() => import('~src/pages/planificacio/view').then((m) => ({ default: m.View })))
const RepassosLayout = lazy(() =>
  import('~src/pages/repassos/RepassosLayout').then((m) => ({ default: m.RepassosLayout }))
)
const RepassosTodayPage = lazy(() => import('~src/pages/repassos/today').then((m) => ({ default: m.Today })))
const RepassosCalendarPage = lazy(() => import('~src/pages/repassos/calendar').then((m) => ({ default: m.Calendar })))
const RepassosPaquetPage = lazy(() => import('~src/pages/repassos/paquet').then((m) => ({ default: m.Paquet })))
const TemariPage = lazy(() => import('~src/pages/temari/view').then((m) => ({ default: m.View })))
const TemariPdfPage = lazy(() => import('~src/pages/temari/pdf').then((m) => ({ default: m.Pdf })))
const MapesPage = lazy(() => import('~src/pages/mapes/list').then((m) => ({ default: m.List })))
const MapaEditorPage = lazy(() => import('~src/pages/mapes/editor').then((m) => ({ default: m.Editor })))
const MemoriaLayout = lazy(() => import('~src/pages/memoria/MemoriaLayout').then((m) => ({ default: m.MemoriaLayout })))
const MemoriaCodiPage = lazy(() => import('~src/pages/memoria/codi').then((m) => ({ default: m.Codi })))
const MemoriaFitxerPage = lazy(() => import('~src/pages/memoria/fitxer').then((m) => ({ default: m.Fitxer })))
const MemoriaClichesPage = lazy(() => import('~src/pages/memoria/cliches').then((m) => ({ default: m.Cliches })))
const NotesPage = lazy(() => import('~src/pages/notes/view').then((m) => ({ default: m.View })))
const NotaEditorPage = lazy(() => import('~src/pages/notes/editor').then((m) => ({ default: m.Editor })))
const PomodoroLayout = lazy(() =>
  import('~src/pages/pomodoro/PomodoroLayout').then((m) => ({ default: m.PomodoroLayout }))
)
const PomodoroTimerPage = lazy(() => import('~src/pages/pomodoro/timer').then((m) => ({ default: m.Timer })))
const PomodoroInformesPage = lazy(() => import('~src/pages/pomodoro/informes').then((m) => ({ default: m.Informes })))
const PomodoroAjustosPage = lazy(() => import('~src/pages/pomodoro/ajustos').then((m) => ({ default: m.Ajustos })))
const TestsLayout = lazy(() => import('~src/pages/tests/TestsLayout').then((m) => ({ default: m.TestsLayout })))
const TestsNouPage = lazy(() => import('~src/pages/tests/nou').then((m) => ({ default: m.Nou })))
const TestsEstadistiquesPage = lazy(() =>
  import('~src/pages/tests/estadistiques').then((m) => ({ default: m.Estadistiques }))
)
const TestsRepasPage = lazy(() => import('~src/pages/tests/repas').then((m) => ({ default: m.Repas })))
const TestsPreguntesPage = lazy(() => import('~src/pages/tests/preguntes').then((m) => ({ default: m.Preguntes })))
const TestsFerPage = lazy(() => import('~src/pages/tests/fer').then((m) => ({ default: m.Fer })))
const TestsResultatPage = lazy(() => import('~src/pages/tests/resultat').then((m) => ({ default: m.Resultat })))
const SettingsPage = lazy(() => import('~src/pages/settings/view').then((m) => ({ default: m.View })))
const DropboxCallbackPage = lazy(() =>
  import('~src/pages/sync/DropboxCallback').then((m) => ({ default: m.DropboxCallback }))
)
const NotFoundPage = lazy(() => import('~src/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))

const RootRoutesElements = [
  {
    index: true,
    element: <Navigate to={ROUTES.PLANIFICACIO} replace />,
  },
  {
    path: ROUTES.PLANIFICACIO,
    element: (
      <SuspenseLoader>
        <PlanificacioPage />
      </SuspenseLoader>
    ),
  },
  {
    element: (
      <SuspenseLoader>
        <RepassosLayout />
      </SuspenseLoader>
    ),
    children: [
      {
        path: ROUTES.REPASSOS.TODAY,
        element: (
          <SuspenseLoader>
            <RepassosTodayPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.REPASSOS.CALENDAR,
        element: (
          <SuspenseLoader>
            <RepassosCalendarPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.REPASSOS.PAQUET,
        element: (
          <SuspenseLoader>
            <RepassosPaquetPage />
          </SuspenseLoader>
        ),
      },
    ],
  },
  {
    element: (
      <SuspenseLoader>
        <TestsLayout />
      </SuspenseLoader>
    ),
    children: [
      {
        path: ROUTES.TESTS.NOU,
        element: (
          <SuspenseLoader>
            <TestsNouPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.TESTS.ESTADISTIQUES,
        element: (
          <SuspenseLoader>
            <TestsEstadistiquesPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.TESTS.REPAS,
        element: (
          <SuspenseLoader>
            <TestsRepasPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.TESTS.PREGUNTES,
        element: (
          <SuspenseLoader>
            <TestsPreguntesPage />
          </SuspenseLoader>
        ),
      },
    ],
  },
  {
    path: ROUTES.TESTS.FER,
    element: (
      <SuspenseLoader>
        <TestsFerPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.TESTS.RESULTAT,
    element: (
      <SuspenseLoader>
        <TestsResultatPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.TEMARI,
    element: (
      <SuspenseLoader>
        <TemariPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.TEMARI_PDF,
    element: (
      <SuspenseLoader>
        <TemariPdfPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.MAPES.LIST,
    element: (
      <SuspenseLoader>
        <MapesPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.MAPES.EDITOR,
    element: (
      <SuspenseLoader>
        <MapaEditorPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.MEMORIA.ROOT,
    element: <Navigate to={ROUTES.MEMORIA.CODI} replace />,
  },
  {
    element: (
      <SuspenseLoader>
        <MemoriaLayout />
      </SuspenseLoader>
    ),
    children: [
      {
        path: ROUTES.MEMORIA.CODI,
        element: (
          <SuspenseLoader>
            <MemoriaCodiPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.MEMORIA.FITXER,
        element: (
          <SuspenseLoader>
            <MemoriaFitxerPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.MEMORIA.CLICHES,
        element: (
          <SuspenseLoader>
            <MemoriaClichesPage />
          </SuspenseLoader>
        ),
      },
    ],
  },
  {
    path: ROUTES.NOTES.LIST,
    element: (
      <SuspenseLoader>
        <NotesPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.NOTES.EDITOR,
    element: (
      <SuspenseLoader>
        <NotaEditorPage />
      </SuspenseLoader>
    ),
  },
  {
    element: (
      <SuspenseLoader>
        <PomodoroLayout />
      </SuspenseLoader>
    ),
    children: [
      {
        path: ROUTES.POMODORO.TIMER,
        element: (
          <SuspenseLoader>
            <PomodoroTimerPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.POMODORO.INFORMES,
        element: (
          <SuspenseLoader>
            <PomodoroInformesPage />
          </SuspenseLoader>
        ),
      },
      {
        path: ROUTES.POMODORO.AJUSTOS,
        element: (
          <SuspenseLoader>
            <PomodoroAjustosPage />
          </SuspenseLoader>
        ),
      },
    ],
  },
  {
    path: ROUTES.SETTINGS,
    element: (
      <SuspenseLoader>
        <SettingsPage />
      </SuspenseLoader>
    ),
  },
  {
    path: ROUTES.SYNC.DROPBOX_CALLBACK,
    element: (
      <SuspenseLoader>
        <DropboxCallbackPage />
      </SuspenseLoader>
    ),
  },
  {
    path: '*',
    element: (
      <SuspenseLoader>
        <NotFoundPage />
      </SuspenseLoader>
    ),
  },
]

export const useRootRoutes = () => ({
  path: ROUTES.HOME,
  element: <Layout />,
  children: RootRoutesElements,
})
