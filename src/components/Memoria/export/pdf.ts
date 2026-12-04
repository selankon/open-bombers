import type { PDFDocument, PDFFont, PDFImage, PDFPage } from 'pdf-lib'
import { PdfImageData } from '~components/Anotacions/export/burn'
import { MEMORIA } from '~utils/constants'
import { SO_LABEL } from '../logic'
import { CodiDigit, Imatge, MemoriaState } from '../types'

/**
 * Printable sheets of the phonetic code and the mental file, laid out like the course material:
 * the code as a big table (picture, digit, letters) and the file as 6 × 8 numbers per landscape page.
 */

type Lib = typeof import('pdf-lib')

type Rgb = ReturnType<Lib['rgb']>

export interface MemoriaPdfOptions {
  // Accent colors (hex): tint behind the digits and the color of the letters
  tint: string
  accent: string
  title: string
  // Title of the reminder table on the last page of the file ("Recorda")
  recorda: string
  author: string
  loadImage: (src: string) => Promise<PdfImageData | null>
}

const A4 = { w: 595.28, h: 841.89 }

const hexToRgb = (lib: Lib, hex: string, fallback: [number, number, number]): Rgb => {
  const m = hex.trim().match(/^#?([0-9a-f]{6})$/i)
  if (!m) return lib.rgb(...fallback)
  const n = parseInt(m[1], 16)
  return lib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

// The standard fonts only know Latin-1: drop what they can't write (emoji…)
const writable = (font: PDFFont, text: string) =>
  Array.from(text)
    .filter((ch) => {
      try {
        font.encodeText(ch)
        return true
      } catch {
        return false
      }
    })
    .join('')

// Largest size (down to `min`) at which the text fits in `maxW`
const fitSize = (font: PDFFont, text: string, size: number, maxW: number, min = 6) => {
  let s = size
  while (s > min && font.widthOfTextAtSize(text, s) > maxW) s -= 0.5
  return s
}

type Ctx = {
  lib: Lib
  regular: PDFFont
  bold: PDFFont
  black: Rgb
  line: Rgb
  tint: Rgb
  accent: Rgb
  images: Map<string, PDFImage | null>
}

const embedAll = async (doc: PDFDocument, imatges: (Imatge | null)[], loadImage: MemoriaPdfOptions['loadImage']) => {
  const images = new Map<string, PDFImage | null>()
  for (const img of imatges) {
    if (!img || images.has(img.src)) continue
    const data = await loadImage(img.src)
    // A broken picture leaves its cell empty instead of stopping the export
    images.set(img.src, data ? await (data.kind === 'png' ? doc.embedPng(data.data) : doc.embedJpg(data.data)) : null)
  }
  return images
}

// Draws a picture contained (centered, aspect kept) in a box
const drawContained = (page: PDFPage, image: PDFImage, x: number, y: number, w: number, h: number) => {
  const scale = Math.min(w / image.width, h / image.height)
  const iw = image.width * scale
  const ih = image.height * scale
  page.drawImage(image, { x: x + (w - iw) / 2, y: y + (h - ih) / 2, width: iw, height: ih })
}

const cell = (page: PDFPage, c: Ctx, x: number, y: number, w: number, h: number, fill?: Rgb) =>
  page.drawRectangle({ x, y, width: w, height: h, borderColor: c.line, borderWidth: 0.75, color: fill })

// Text centered in a box
const centered = (
  page: PDFPage,
  font: PDFFont,
  text: string,
  size: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: Rgb
) => {
  const s = fitSize(font, text, size, w - 6)
  const tw = font.widthOfTextAtSize(text, s)
  page.drawText(text, { x: x + (w - tw) / 2, y: y + (h - s * 0.7) / 2, size: s, font, color })
}

const newDoc = async (lib: Lib, options: MemoriaPdfOptions) => {
  const doc = await lib.PDFDocument.create()
  doc.setTitle(options.title)
  doc.setAuthor(options.author)
  doc.setCreator(options.author)
  const ctx: Ctx = {
    lib,
    regular: await doc.embedFont(lib.StandardFonts.Helvetica),
    bold: await doc.embedFont(lib.StandardFonts.HelveticaBold),
    black: lib.rgb(0.07, 0.09, 0.15),
    line: lib.rgb(0.2, 0.2, 0.2),
    tint: hexToRgb(lib, options.tint, [0.9, 0.95, 0.96]),
    accent: hexToRgb(lib, options.accent, [0.05, 0.4, 0.45]),
    images: new Map(),
  }
  return { doc, ctx }
}

/** Code table: picture, digit and one cell per letter (at least 3 columns, like the course sheet) */
const drawCodiTable = (page: PDFPage, c: Ctx, codi: CodiDigit[], x0: number, top: number, sizes: CodiSizes) => {
  const { imgW, digitW, letterW, rowH, cols, digitSize, letterSize } = sizes
  codi.forEach((d, r) => {
    const y = top - (r + 1) * rowH
    const image = d.imatge ? c.images.get(d.imatge.src) : null
    if (image && imgW) drawContained(page, image, x0 + 4, y + 4, imgW - 8, rowH - 8)
    const xd = x0 + imgW
    cell(page, c, xd, y, digitW, rowH, c.tint)
    centered(page, c.bold, String(d.digit), digitSize, xd, y, digitW, rowH, c.black)
    for (let i = 0; i < cols; i++) {
      const xl = xd + digitW + i * letterW
      cell(page, c, xl, y, letterW, rowH)
      const so = d.sons[i]
      if (so) centered(page, c.bold, SO_LABEL[so], letterSize, xl, y, letterW, rowH, c.accent)
    }
  })
}

type CodiSizes = {
  imgW: number
  digitW: number
  letterW: number
  rowH: number
  cols: number
  digitSize: number
  letterSize: number
}

/** The phonetic code on one A4 portrait page */
export const buildCodiPdf = async (lib: Lib, state: MemoriaState, options: MemoriaPdfOptions) => {
  const { doc, ctx } = await newDoc(lib, options)
  ctx.images = await embedAll(
    doc,
    state.codi.map((d) => d.imatge),
    options.loadImage
  )
  const page = doc.addPage([A4.w, A4.h])

  const title = writable(ctx.bold, options.title)
  const titleSize = 30
  page.drawText(title, {
    x: (A4.w - ctx.bold.widthOfTextAtSize(title, titleSize)) / 2,
    y: A4.h - 90,
    size: titleSize,
    font: ctx.bold,
    color: ctx.black,
  })

  const cols = Math.max(3, ...state.codi.map((d) => d.sons.length))
  const imgW = 76
  const digitW = 64
  const letterW = Math.min(78, (A4.w - 80 - imgW - digitW) / cols)
  const rowH = 64
  const width = imgW + digitW + cols * letterW
  drawCodiTable(page, ctx, state.codi, (A4.w - width) / 2 - imgW / 4, A4.h - 130, {
    imgW,
    digitW,
    letterW,
    rowH,
    cols,
    digitSize: 32,
    letterSize: 28,
  })
  return doc.save()
}

/** The mental file: 6 columns × 8 rows of numbers per A4 landscape page, and the code to remember */
export const buildFitxerPdf = async (lib: Lib, state: MemoriaState, options: MemoriaPdfOptions) => {
  const { doc, ctx } = await newDoc(lib, options)
  const entrades = Object.values(state.fitxer)
  ctx.images = await embedAll(
    doc,
    entrades.map((e) => e.imatge),
    options.loadImage
  )

  const pageW = A4.h
  const pageH = A4.w
  const COLS = 6
  const ROWS = 8
  const margin = 24
  const top = pageH - 40
  const colW = (pageW - margin * 2) / COLS
  const rowH = (top - margin) / ROWS
  const perPage = COLS * ROWS
  const total = MEMORIA.FITXER_MAX + 1
  const pages = Math.ceil(total / perPage)

  for (let p = 0; p < pages; p++) {
    const page = doc.addPage([pageW, pageH])
    const header = writable(ctx.bold, options.title)
    page.drawText(header, { x: margin, y: pageH - 28, size: 11, font: ctx.bold, color: ctx.black })

    for (let i = 0; i < perPage; i++) {
      // Numbers go down the columns, like the course sheet
      const n = p * perPage + i
      if (n >= total) break
      const col = Math.floor(i / ROWS)
      const row = i % ROWS
      const x = margin + col * colW
      const y = top - (row + 1) * rowH
      cell(page, ctx, x, y, colW, rowH)

      const e = state.fitxer[n]
      const num = `${n} `
      const word = writable(ctx.regular, (e?.paraula ?? '').toLocaleUpperCase('ca'))
      const numSize = 11
      const numW = ctx.bold.widthOfTextAtSize(num, numSize)
      const wordSize = word ? fitSize(ctx.regular, word, 11, colW - 10 - numW) : numSize
      const textW = numW + (word ? ctx.regular.widthOfTextAtSize(word, wordSize) : 0)
      const textY = y + rowH - 15
      page.drawText(num, { x: x + 5, y: textY, size: numSize, font: ctx.bold, color: ctx.black })
      if (word) page.drawText(word, { x: x + 5 + numW, y: textY, size: wordSize, font: ctx.regular, color: ctx.black })

      const image = e?.imatge ? ctx.images.get(e.imatge.src) : null
      if (image) {
        // Picture on the right; below the text when the word is long
        const boxX = x + colW * 0.42
        const boxTop = textW + 5 > colW * 0.42 - 4 ? textY - 4 : y + rowH - 4
        drawContained(page, image, boxX, y + 4, x + colW - 4 - boxX, boxTop - (y + 4))
      }
    }

    // Free room on the last page: the code to remember
    const used = Math.min(perPage, total - p * perPage)
    const freeCols = COLS - Math.ceil(used / ROWS)
    if (p === pages - 1 && freeCols >= 3) {
      drawRecorda(page, ctx, state.codi, options.recorda, margin + (COLS - freeCols) * colW + 40, top - 10)
    }
  }
  return doc.save()
}

// Two halves (0-4 and 5-9) of the code side by side, with a title under them
const drawRecorda = (page: PDFPage, c: Ctx, codi: CodiDigit[], title: string, x0: number, top: number) => {
  const cols = Math.max(3, ...codi.map((d) => d.sons.length))
  const digitW = 40
  const letterW = 38
  const rowH = 34
  const halfW = digitW + cols * letterW
  const half = Math.ceil(codi.length / 2)
  ;[codi.slice(0, half), codi.slice(half)].forEach((rows, h) => {
    const xh = x0 + h * halfW
    rows.forEach((d, r) => {
      const y = top - (r + 1) * rowH
      cell(page, c, xh, y, digitW, rowH, c.tint)
      centered(page, c.bold, String(d.digit), 20, xh, y, digitW, rowH, c.black)
      for (let i = 0; i < cols; i++) {
        const xl = xh + digitW + i * letterW
        cell(page, c, xl, y, letterW, rowH)
        const so = d.sons[i]
        if (so) centered(page, c.bold, SO_LABEL[so], 16, xl, y, letterW, rowH, c.accent)
      }
    })
  })
  const text = writable(c.bold, title.toLocaleUpperCase('ca'))
  const size = 26
  const tableW = halfW * 2
  page.drawText(text, {
    x: x0 + (tableW - c.bold.widthOfTextAtSize(text, size)) / 2,
    y: top - half * rowH - 70,
    size,
    font: c.bold,
    color: c.black,
  })
}

/** One cliché as printed: its key, note and pictures (its own one, or the ones its text gives) */
export interface ClichePdfItem {
  clau: string
  nota: string
  imatges: Imatge[]
}

// Last part of the text cut with an ellipsis so it fits in `maxW` at `size`
const truncate = (font: PDFFont, text: string, size: number, maxW: number) => {
  if (font.widthOfTextAtSize(text, size) <= maxW) return text
  let out = text
  while (out && font.widthOfTextAtSize(`${out}...`, size) > maxW) out = out.slice(0, -1)
  return out ? `${out.trimEnd()}...` : ''
}

// Pictures side by side at the same height, the row as big as fits in the box and centered in it
const drawRow = (page: PDFPage, images: PDFImage[], x: number, y: number, w: number, h: number) => {
  const gap = 4
  const ratios = images.map((img) => img.width / img.height)
  const sum = ratios.reduce((a, b) => a + b, 0)
  const rowH = Math.min(h, (w - gap * (images.length - 1)) / sum)
  const rowW = rowH * sum + gap * (images.length - 1)
  let ix = x + (w - rowW) / 2
  images.forEach((img, i) => {
    const iw = rowH * ratios[i]
    page.drawImage(img, { x: ix, y: y + (h - rowH) / 2, width: iw, height: rowH })
    ix += iw + gap
  })
}

/** The clichés as cards (pictures, key and note), 4 × 5 per A4 portrait page */
export const buildClichesPdf = async (lib: Lib, items: ClichePdfItem[], options: MemoriaPdfOptions) => {
  const { doc, ctx } = await newDoc(lib, options)
  ctx.images = await embedAll(
    doc,
    items.flatMap((c) => c.imatges.slice(0, MEMORIA.CLICHES_PDF_IMATGES)),
    options.loadImage
  )
  const muted = lib.rgb(0.39, 0.45, 0.55)

  const COLS = 4
  const ROWS = 5
  const margin = 28
  const top = A4.h - 56
  const colW = (A4.w - margin * 2) / COLS
  const rowH = (top - margin) / ROWS
  const perPage = COLS * ROWS
  const pages = Math.max(1, Math.ceil(items.length / perPage))
  const pad = 6
  const keySize = 13
  const noteSize = 8.5
  const textH = 40

  for (let p = 0; p < pages; p++) {
    const page = doc.addPage([A4.w, A4.h])
    const header = writable(ctx.bold, options.title)
    page.drawText(header, {
      x: margin,
      y: A4.h - 40,
      size: fitSize(ctx.bold, header, 18, A4.w - margin * 2 - 40),
      font: ctx.bold,
      color: ctx.black,
    })
    if (pages > 1) {
      const n = `${p + 1}/${pages}`
      page.drawText(n, {
        x: A4.w - margin - ctx.regular.widthOfTextAtSize(n, 9),
        y: A4.h - 38,
        size: 9,
        font: ctx.regular,
        color: muted,
      })
    }

    items.slice(p * perPage, (p + 1) * perPage).forEach((c, i) => {
      const x = margin + (i % COLS) * colW
      const y = top - (Math.floor(i / COLS) + 1) * rowH
      cell(page, ctx, x, y, colW, rowH)

      // Pictures fill the card above the text
      const images = c.imatges
        .slice(0, MEMORIA.CLICHES_PDF_IMATGES)
        .map((img) => ctx.images.get(img.src))
        .filter((img): img is PDFImage => !!img)
      const boxY = y + textH
      if (images.length) drawRow(page, images, x + pad, boxY, colW - pad * 2, rowH - textH - pad)
      page.drawLine({
        start: { x, y: boxY },
        end: { x: x + colW, y: boxY },
        thickness: 0.5,
        color: ctx.line,
        opacity: 0.3,
      })

      const maxW = colW - pad * 2
      const clau = writable(ctx.bold, c.clau)
      const size = fitSize(ctx.bold, clau, keySize, maxW, 8)
      page.drawText(truncate(ctx.bold, clau, size, maxW), {
        x: x + pad,
        y: y + textH - 6 - size,
        size,
        font: ctx.bold,
        color: ctx.accent,
      })
      const nota = writable(ctx.regular, c.nota.replace(/\s+/g, ' ').trim())
      if (nota)
        page.drawText(truncate(ctx.regular, nota, noteSize, maxW), {
          x: x + pad,
          y: y + 8,
          size: noteSize,
          font: ctx.regular,
          color: muted,
        })
    })
  }
  return doc.save()
}
