import { PaletteScale } from './palettes'

/**
 * Colors the whole app takes while the pomodoro timer runs, one set per period. They are not the accent palettes
 * of Ajustos, so a period is recognizable whatever palette you picked. 600 stays above WCAG AA with white text.
 */
export type PomodoroAmbient = 'pomodoro' | 'curt' | 'llarg' | 'pausa'

export const POMODORO_PALETTES: Record<PomodoroAmbient, PaletteScale> = {
  // Tomato: focus
  pomodoro: {
    50: '#FFF2F0',
    100: '#FFE1DC',
    200: '#FFC2B8',
    300: '#F78F80',
    400: '#EE6A5B',
    500: '#E04A3D',
    600: '#C13A2F',
    700: '#9C2F26',
    800: '#74241E',
    900: '#4A1713',
  },
  // Sage: short break
  curt: {
    50: '#EEF8F2',
    100: '#D6F0E0',
    200: '#AEDFC3',
    300: '#72C49A',
    400: '#43A877',
    500: '#2A8D60',
    600: '#1F744E',
    700: '#1A5D40',
    800: '#154631',
    900: '#0D2D20',
  },
  // Dusk blue: long break
  llarg: {
    50: '#F0F2FD',
    100: '#DFE3FA',
    200: '#C0C7F4',
    300: '#94A0EA',
    400: '#6F7EDD',
    500: '#5263CC',
    600: '#4250AE',
    700: '#36418C',
    800: '#2A326A',
    900: '#1B2045',
  },
  // Amber: the timer is paused, whatever the period, so you notice it
  pausa: {
    50: '#FFF8EB',
    100: '#FEEDC7',
    200: '#FDD98A',
    300: '#FBBF4D',
    400: '#F5A524',
    500: '#D9870C',
    600: '#A86207',
    700: '#874C0A',
    800: '#6B3C0E',
    900: '#45270B',
  },
}

// Page background tinted with the period (light / dark), and the backgrounds of the PDF reader and the mind map
// editor (the PDF one a bit darker, so the white pages stand out)
type Pair = [string, string]
export const POMODORO_SURFACES: Record<
  PomodoroAmbient,
  { pageBg: Pair; surfaceMuted: Pair; pdfCanvas: Pair; mapaCanvas: Pair }
> = {
  pomodoro: {
    pageBg: ['#FBF1EE', '#150D0D'],
    surfaceMuted: ['#FDF6F4', '#1C1212'],
    pdfCanvas: ['#F2E1DC', '#150D0D'],
    mapaCanvas: ['#FBF1EE', '#150D0D'],
  },
  curt: {
    pageBg: ['#EEF6F1', '#0A1410'],
    surfaceMuted: ['#F5FAF7', '#0F1A15'],
    pdfCanvas: ['#DCEBE2', '#0A1410'],
    mapaCanvas: ['#EEF6F1', '#0A1410'],
  },
  llarg: {
    pageBg: ['#EFF1FA', '#0B0F1E'],
    surfaceMuted: ['#F6F7FC', '#111628'],
    pdfCanvas: ['#DFE3F3', '#0B0F1E'],
    mapaCanvas: ['#EFF1FA', '#0B0F1E'],
  },
  pausa: {
    pageBg: ['#FBF4E4', '#16110A'],
    surfaceMuted: ['#FDF9EF', '#1D170E'],
    pdfCanvas: ['#F0E3C6', '#16110A'],
    mapaCanvas: ['#FBF4E4', '#16110A'],
  },
}
