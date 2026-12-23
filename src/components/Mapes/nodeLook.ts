import { MAPA } from '~utils/constants'
import { colorLook } from './colors'
import { MapaNode, NodeColor, NodeEmplenat, NodeForma, NodeMida } from './types'

/**
 * Resolved look of an idea, shared by the editor (Chakra) and the export (canvas) so both match
 */

const FONT_PX: Record<'root' | 'child', Record<NodeMida, number>> = {
  root: { s: 14, m: 16, l: 20 },
  child: { s: 12, m: 14, l: 18 },
}

export const LINE_HEIGHT = 1.35

export interface NodeLook {
  forma: NodeForma
  emplenat: NodeEmplenat
  mida: NodeMida
  fontPx: number
  fontWeight: number
  padX: number
  padY: number
  borderPx: number
  // Max text width before wrapping (px)
  maxW: number
  minW: number
  // Tokens or CSS colors
  fill: string | null
  stroke: string | null
  text: string
}

/** Border width (px) of an idea that doesn't set its own */
export const defaultBorderPx = (forma: NodeForma, isRoot: boolean) => (forma === 'text' ? 0 : isRoot ? 2 : 1.5)

export const nodeLook = (node: MapaNode, isRootNode: boolean, color: NodeColor): NodeLook => {
  // Floating text is a free idea, but reads like a branch: no bold title type
  const isRoot = isRootNode && !node.flotant
  const c = colorLook(color)
  const forma = node.forma ?? 'rectangle'
  const emplenat = node.emplenat ?? (isRoot ? 'suau' : 'buit')
  const mida = node.mida ?? 'm'
  const round = forma === 'cercle'
  const borderPx = node.vora?.gruix ?? defaultBorderPx(forma, isRoot)
  return {
    forma,
    emplenat,
    mida,
    fontPx: FONT_PX[isRoot ? 'root' : 'child'][mida],
    fontWeight: isRoot ? 700 : 500,
    padX: round ? 18 : isRoot ? 20 : 16,
    padY: round ? 18 : isRoot ? 12 : 8,
    borderPx,
    maxW: round ? 140 : isRoot ? 280 : 240,
    minW: round ? 72 : isRoot ? 96 : 64,
    fill: emplenat === 'ple' ? c.solid : emplenat === 'suau' ? c.bg : forma === 'text' ? null : 'surface',
    stroke: borderPx ? colorLook(node.vora?.color ?? color).line : null,
    text: emplenat === 'ple' ? c.onSolid : 'textPrimary',
  }
}

/** Corner radius (px) of an idea of height h */
export const nodeRadius = (look: NodeLook, isRoot: boolean, h: number) =>
  look.forma === 'pindola' ? h / 2 : look.forma === 'rectangle' ? (isRoot ? 16 : 10) : look.forma === 'text' ? 8 : 0

/** Look of a picture idea: its background (tokens), padding and the colors of its caption */
export const pictureLook = (node: MapaNode, color: NodeColor) => {
  const fons = node.fons ?? null
  return {
    pad: fons ? MAPA.PICTURE_PAD : 0,
    fill: fons === 'blanc' ? 'mapa.paper' : fons === 'suau' ? colorLook(color).bg : null,
    // On white the caption keeps dark ink, also in dark mode
    titol: fons === 'blanc' ? 'mapa.onLight' : 'textPrimary',
    nota: fons === 'blanc' ? 'mapa.onLightMuted' : 'textMuted',
  }
}
