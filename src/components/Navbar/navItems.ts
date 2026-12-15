import { IconType } from 'react-icons'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'

export interface NavItem {
  path: string
  // paths that also mark the item as selected
  match: string[]
  icon: IconType
  labelKey: string
  defaultLabel: string
  // Left out of the mobile bottom nav (reached from the top bar instead)
  notInBottomNav?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: ROUTES.PLANIFICACIO,
    match: [ROUTES.PLANIFICACIO],
    icon: icons.planificacio,
    labelKey: 'nav.planificacio',
    defaultLabel: 'Planificació',
  },
  {
    path: ROUTES.REPASSOS.TODAY,
    match: [ROUTES.REPASSOS.TODAY, ROUTES.REPASSOS.CALENDAR],
    icon: icons.repassos,
    labelKey: 'nav.repassos',
    defaultLabel: 'Repassos',
  },
  {
    path: ROUTES.TESTS.NOU,
    match: [
      ROUTES.TESTS.NOU,
      ROUTES.TESTS.ESTADISTIQUES,
      ROUTES.TESTS.PREGUNTES,
      ROUTES.TESTS.REPAS,
      ROUTES.TESTS.FER,
      ROUTES.TESTS.RESULTAT,
    ],
    icon: icons.tests,
    labelKey: 'nav.tests',
    defaultLabel: 'Tests',
  },
  {
    path: ROUTES.TEMARI,
    match: [ROUTES.TEMARI, ROUTES.TEMARI_PDF],
    icon: icons.temari,
    labelKey: 'nav.temari',
    defaultLabel: 'Temari',
  },
  {
    path: ROUTES.MAPES.LIST,
    match: [ROUTES.MAPES.LIST, ROUTES.MAPES.EDITOR],
    icon: icons.mapes,
    labelKey: 'nav.mapes',
    defaultLabel: 'Mapes',
  },
  {
    path: ROUTES.MEMORIA.CODI,
    match: [ROUTES.MEMORIA.ROOT, ROUTES.MEMORIA.CODI, ROUTES.MEMORIA.FITXER, ROUTES.MEMORIA.CLICHES],
    icon: icons.memoria,
    labelKey: 'nav.memoria',
    defaultLabel: 'Memòria',
  },
  {
    path: ROUTES.SETTINGS,
    match: [ROUTES.SETTINGS],
    icon: icons.settings,
    labelKey: 'nav.settings',
    defaultLabel: 'Ajustos',
    notInBottomNav: true,
  },
]

// Pages reached from the profile menu (the avatar of the top bar) instead of the navs
export const PROFILE_MENU_ITEMS: NavItem[] = [
  {
    path: ROUTES.NOTES.LIST,
    match: [ROUTES.NOTES.LIST, ROUTES.NOTES.EDITOR],
    icon: icons.notes,
    labelKey: 'nav.notes',
    defaultLabel: 'Notes',
  },
]

export const BOTTOM_NAV_ITEMS = NAV_ITEMS.filter((item) => !item.notInBottomNav)
