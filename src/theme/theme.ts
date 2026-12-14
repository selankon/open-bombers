import { extendTheme, type ThemeConfig } from '@chakra-ui/react'
import { colors } from '~theme/colors'
import { DEFAULT_PALETTE, PALETTES, PaletteId } from '~theme/palettes'
import { POMODORO_PALETTES, POMODORO_SURFACES, PomodoroAmbient } from '~theme/pomodoro'
import { duration } from '~theme/motion'
import { semanticColors } from '~theme/semantic'
import { radii, shadows } from '~theme/tokens'
import { Button } from './components/button'

const config: ThemeConfig = {
  initialColorMode: 'system',
  useSystemColorMode: false,
}

const fontStack =
  "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"

// The page background and muted surfaces tinted with a pomodoro period
const ambientColors = (ambient: PomodoroAmbient | null) => {
  if (!ambient) return semanticColors
  const { pageBg, surfaceMuted, pdfCanvas, mapaCanvas } = POMODORO_SURFACES[ambient]
  return {
    ...semanticColors,
    pageBg: { default: pageBg[0], _dark: pageBg[1] },
    surfaceMuted: { default: surfaceMuted[0], _dark: surfaceMuted[1] },
    // The PDF reader and the map editor fill the screen with their own background: tint it too
    'pdf.canvas': { default: pdfCanvas[0], _dark: pdfCanvas[1] },
    'mapa.canvas': { default: mapaCanvas[0], _dark: mapaCanvas[1] },
  }
}

/** The `primary` scale: the chosen palette, or the colors of the running pomodoro period */
export const primaryScale = (palette: PaletteId, ambient: PomodoroAmbient | null = null) =>
  ambient ? POMODORO_PALETTES[ambient] : PALETTES[palette]

/**
 * Builds the theme with the chosen accent palette as `primary`, or with the colors of a pomodoro period
 */
export const makeTheme = (palette: PaletteId, ambient: PomodoroAmbient | null = null) =>
  extendTheme({
    config,
    colors: { ...colors, primary: primaryScale(palette, ambient) },
    fonts: {
      heading: fontStack,
      body: fontStack,
    },
    radii: {
      card: radii.md,
      sheet: radii.lg,
    },
    shadows: {
      e1: shadows.e1,
      e2: shadows.e2,
      e3: shadows.e3,
    },
    semanticTokens: {
      colors: ambientColors(ambient),
      shadows: {
        card: { default: shadows.e1, _dark: shadows.e1Dark },
        raised: { default: shadows.e2, _dark: shadows.e2Dark },
        floating: { default: shadows.e3, _dark: shadows.e3Dark },
      },
    },
    styles: {
      global: {
        body: {
          bg: 'pageBg',
          color: 'textPrimary',
          // The page fades into the colors of a pomodoro period
          transition: `background-color ${duration.slow}s ease`,
        },
        '::selection': { bg: 'primary.200' },
      },
    },
    components: {
      Button,
      Heading: { baseStyle: { letterSpacing: '-0.02em' } },
      Tooltip: { baseStyle: { borderRadius: 'md', bg: 'slate.900', color: 'white', px: 3, py: 2, fontSize: 'xs' } },
    },
  })

const theme = makeTheme(DEFAULT_PALETTE)

export default theme
