import { Structure, Tema } from '~components/Planificacio/types'
import { TESTS } from '~utils/constants'
import { PreguntaDesada, SavePreguntaParams } from './types'

/**
 * CSV of the user's own questions (see ../ESPECIFICACION-tests.md §5.3):
 * `tema;apartat;enunciat;A;B;C;D;correcta;explicacio`, separated by `;` like the CSV of the planning table.
 * A first row with these names is a header and may bring up to 6 options (A…F) in any order.
 */

const DEFAULT_HEADER = ['tema', 'apartat', 'enunciat', 'A', 'B', 'C', 'D', 'correcta', 'explicacio']

/** Rows of a CSV text: `;` or `,` separators, quoted fields with "" escapes and line breaks */
export const parseCsvRows = (text: string): string[][] => {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const sep = firstLine.includes(';') || !firstLine.includes(',') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === sep) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const numberOf = (s: string) => s.match(/\d+/)?.[0]

/** A tema by its number ("10", "T10", "TEMA 10."), its id or its name */
const findTema = (structure: Structure, value: string): Tema | undefined => {
  const v = value.trim()
  if (!v) return undefined
  const byId = structure.temes.find((t) => t.id === v)
  if (byId) return byId
  if (/^(t|tema)?\s*\d+\.?$/i.test(v)) {
    const n = numberOf(v)
    return structure.temes.find((t) => numberOf(t.codi) === n)
  }
  return structure.temes.find((t) => norm(t.nom) === norm(v))
}

/** An apartat of a tema by its number ("2", "2."), its row id or its title */
const findApartat = (tema: Tema, value: string) => {
  const v = value.trim()
  if (!v) return undefined
  return (
    tema.apartats.find((a) => a.row_id === v) ??
    tema.apartats.find((a) => a.num.replace(/\.$/, '') === v.replace(/\.$/, '')) ??
    tema.apartats.find((a) => norm(a.titol) === norm(v))
  )
}

export interface CsvParse {
  preguntes: SavePreguntaParams[]
  errors: { fila: number; motiu: string }[]
}

export type CsvMotiu = 'columnes' | 'tema' | 'apartat' | 'enunciat' | 'opcions' | 'correcta'

/** Questions of a CSV text. Rows with a problem are left out and reported with the reason (a CsvMotiu). */
export const parseCsvPreguntes = (text: string, structure: Structure): CsvParse => {
  const rows = parseCsvRows(text)
  const out: CsvParse = { preguntes: [], errors: [] }
  if (!rows.length) return out
  const first = rows[0].map(norm)
  const hasHeader = first.includes('enunciat') && first.includes('correcta')
  const header = hasHeader ? rows[0].map((h) => h.trim()) : DEFAULT_HEADER
  const col = (name: string) => header.findIndex((h) => norm(h) === norm(name))
  const optionCols = TESTS.CLAUS.map((k) => ({ clau: k, i: col(k) })).filter((o) => o.i >= 0)
  const [iTema, iApartat, iEnunciat, iCorrecta, iExplicacio] = [
    col('tema'),
    col('apartat'),
    col('enunciat'),
    col('correcta'),
    col('explicacio'),
  ]
  const body = hasHeader ? rows.slice(1) : rows
  body.forEach((row, i) => {
    const fila = i + (hasHeader ? 2 : 1)
    const cell = (j: number) => (j >= 0 ? (row[j] ?? '').trim() : '')
    const fail = (motiu: CsvMotiu) => out.errors.push({ fila, motiu })
    if (iEnunciat < 0 || iCorrecta < 0 || iTema < 0) return fail('columnes')
    const tema = findTema(structure, cell(iTema))
    if (!tema) return fail('tema')
    const apartatText = cell(iApartat)
    const apartat = apartatText ? findApartat(tema, apartatText) : undefined
    if (apartatText && !apartat) return fail('apartat')
    const enunciat = cell(iEnunciat)
    if (!enunciat) return fail('enunciat')
    // Options keep their letters; empty trailing ones are dropped
    const filled = optionCols.map((o) => ({ clau: o.clau, text: cell(o.i) }))
    while (filled.length && !filled[filled.length - 1].text) filled.pop()
    if (filled.length < TESTS.OPCIONS_MIN || filled.some((o) => !o.text)) return fail('opcions')
    const correcta = cell(iCorrecta).toUpperCase()
    if (!filled.some((o) => o.clau === correcta)) return fail('correcta')
    out.preguntes.push({
      tema_id: tema.id,
      row_id: apartat?.row_id,
      enunciat,
      opcions: filled.map((o) => o.text),
      correcta,
      explicacio: cell(iExplicacio) || undefined,
    })
  })
  return out
}

const quote = (s: string) => (/[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

/** CSV of the user's own questions, readable by parseCsvPreguntes */
export const preguntesToCsv = (preguntes: PreguntaDesada[], structure: Structure) => {
  const temes = Object.fromEntries(structure.temes.map((t) => [t.id, t]))
  const max = Math.max(4, ...preguntes.map((p) => p.opcions.length))
  const claus = TESTS.CLAUS.slice(0, max)
  const header = ['tema', 'apartat', 'enunciat', ...claus, 'correcta', 'explicacio']
  const lines = preguntes.map((p) => {
    const tema = p.tema_id ? temes[p.tema_id] : undefined
    const apartat = tema?.apartats.find((a) => a.row_id === p.row_id)
    const opcions = claus.map((k) => p.opcions.find((o) => o.clau === k)?.text ?? '')
    return [
      tema ? (numberOf(tema.codi) ?? tema.id) : '',
      apartat ? apartat.num.replace(/\.$/, '') : '',
      p.enunciat,
      ...opcions,
      p.correcta,
      p.explicacio ?? '',
    ]
  })
  return '﻿' + [header, ...lines].map((r) => r.map(quote).join(';')).join('\r\n')
}
