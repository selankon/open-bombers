import { canvasBlob } from '~components/Mapes/export/render'
import { MEMORIA } from '~utils/constants'
import { ImatgeLlegida } from '../cliches'

/**
 * A read phrase as one picture: its pictures in a row on a white card, with the text underneath when
 * asked, and a description (of a cliché) under it. It's inserted in a map or a PDF like any pasted picture.
 */

// Printed on white, like the exports: fixed colors, not theme tokens
const BG = '#FFFFFF'
const INK = '#0F172A'
const MUTED = '#475569'
const FONT = `600 ${MEMORIA.TIRA_TEXT}px Inter, system-ui, sans-serif`
const NOTA_FONT = `400 ${MEMORIA.TIRA_NOTA}px Inter, system-ui, sans-serif`
const NOTA_LINE = MEMORIA.TIRA_NOTA * 1.4

// Splits a text in lines no wider than `max` (its own line breaks are kept)
const wrap = (ctx: CanvasRenderingContext2D, text: string, max: number) =>
  text.split('\n').flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > max) {
        lines.push(line)
        line = word
      } else line = next
    }
    if (line) lines.push(line)
    return lines
  })

const load = async (src: string) => {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export const renderTira = async (
  imatges: ImatgeLlegida[],
  caption: string | null,
  descripcio: string | null = null,
  // Just the pictures on a see-through background, edge to edge (a mind map writes the text itself)
  transparent = false
): Promise<Blob> => {
  const H = MEMORIA.TIRA_ALT
  const GAP = MEMORIA.TIRA_GAP
  const PAD = transparent ? 0 : MEMORIA.TIRA_PADDING
  const loaded = (await Promise.all(imatges.map((i) => load(i.imatge.src).catch(() => null)))).filter(
    (i): i is HTMLImageElement => !!i && i.naturalWidth > 0
  )
  // Each picture keeps its shape at the same height (very wide ones are capped)
  const sizes = loaded.map((img) => {
    const w = Math.min((img.naturalWidth / img.naturalHeight) * H, H * 2)
    return { w, h: Math.min(H, (w / img.naturalWidth) * img.naturalHeight) }
  })
  const rowW = sizes.reduce((sum, s) => sum + s.w, 0) + GAP * Math.max(0, sizes.length - 1)

  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error('no canvas')
  measure.font = FONT
  const text = caption?.trim() ?? ''
  const textW = text ? measure.measureText(text).width : 0
  const textH = text ? MEMORIA.TIRA_TEXT * 1.4 : 0
  // The description wraps at the width of the pictures and the text, or a readable minimum
  measure.font = NOTA_FONT
  const notaMax = Math.max(rowW, textW, MEMORIA.TIRA_NOTA_MIN_W)
  const notaLines = descripcio?.trim() ? wrap(measure, descripcio.trim(), notaMax) : []
  const notaW = Math.max(0, ...notaLines.map((l) => measure.measureText(l).width))
  const notaH = notaLines.length * NOTA_LINE
  const contentW = Math.max(rowW, textW, notaW)
  if (!contentW) throw new Error('nothing to draw')

  const blocks = [sizes.length ? H : 0, textH, notaH].filter((h) => h > 0)
  const width = contentW + PAD * 2
  const height = blocks.reduce((sum, h) => sum + h, 0) + GAP * Math.max(0, blocks.length - 1) + PAD * 2
  const scale = Math.min(1, MEMORIA.TIRA_MAX_W / width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  ctx.scale(scale, scale)

  if (!transparent) {
    ctx.fillStyle = BG
    ctx.beginPath()
    ctx.roundRect(0, 0, width, height, 16)
    ctx.fill()
  }

  let y = PAD
  if (sizes.length) {
    let x = PAD + (contentW - rowW) / 2
    loaded.forEach((img, i) => {
      const { w, h } = sizes[i]
      ctx.drawImage(img, x, y + (H - h) / 2, w, h)
      x += w + GAP
    })
    y += H + GAP
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (text) {
    ctx.font = FONT
    ctx.fillStyle = INK
    ctx.fillText(text, width / 2, y + textH / 2)
    y += textH + GAP
  }
  if (notaLines.length) {
    ctx.font = NOTA_FONT
    ctx.fillStyle = MUTED
    notaLines.forEach((line, i) => ctx.fillText(line, width / 2, y + NOTA_LINE * (i + 0.5)))
  }
  return canvasBlob(canvas, 'image/png')
}
