import { canvasBlob } from '~components/Mapes/export/render'
import { MEMORIA } from '~utils/constants'
import { ImatgeLlegida } from '../cliches'

/**
 * A read phrase as one picture: its pictures in a row on a white card, with the text underneath when
 * asked. It's inserted in a map or a PDF like any pasted picture.
 */

// Printed on white, like the exports: fixed colors, not theme tokens
const BG = '#FFFFFF'
const INK = '#0F172A'
const FONT = `600 ${MEMORIA.TIRA_TEXT}px Inter, system-ui, sans-serif`

const load = async (src: string) => {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export const renderTira = async (imatges: ImatgeLlegida[], caption: string | null): Promise<Blob> => {
  const H = MEMORIA.TIRA_ALT
  const GAP = MEMORIA.TIRA_GAP
  const PAD = MEMORIA.TIRA_PADDING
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
  const contentW = Math.max(rowW, textW)
  if (!contentW) throw new Error('nothing to draw')

  const width = contentW + PAD * 2
  const height = (sizes.length ? H : 0) + (sizes.length && text ? GAP : 0) + textH + PAD * 2
  const scale = Math.min(1, MEMORIA.TIRA_MAX_W / width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  ctx.scale(scale, scale)

  ctx.fillStyle = BG
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, 16)
  ctx.fill()

  let x = PAD + (contentW - rowW) / 2
  loaded.forEach((img, i) => {
    const { w, h } = sizes[i]
    ctx.drawImage(img, x, PAD + (H - h) / 2, w, h)
    x += w + GAP
  })

  if (text) {
    ctx.font = FONT
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const y = PAD + (sizes.length ? H + GAP : 0) + textH / 2
    ctx.fillText(text, width / 2, y)
  }
  return canvasBlob(canvas, 'image/png')
}
