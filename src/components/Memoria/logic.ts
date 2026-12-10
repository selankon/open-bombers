import { PARAULES_SUGGERIDES } from '~src/data/fitxer-mental'
import { MEMORIA } from '~utils/constants'
import { CodiDigit, FitxerEntrada, Lectura, MemoriaRecord, MemoriaState, So, SONS } from './types'

/**
 * Phonetic code and mental file: ids, defaults and the reading of a word as a number
 */

export const DIGITS = Array.from({ length: 10 }, (_, d) => d)
export const NUMEROS = Array.from({ length: MEMORIA.FITXER_MAX + 1 }, (_, n) => n)

const CODI_PREFIX = 'codi-'
const FITXER_PREFIX = 'fitxer-'

export const codiId = (digit: number) => `${CODI_PREFIX}${digit}`
export const fitxerId = (numero: number) => `${FITXER_PREFIX}${numero}`

// The code of the course material
export const SONS_PER_DEFECTE: Record<number, So[]> = {
  0: ['R', 'RR'],
  1: ['T', 'D'],
  2: ['N', 'NY'],
  3: ['M', 'W'],
  4: ['CK', 'Q'],
  5: ['L', 'LL'],
  6: ['S', 'Z', 'CS'],
  7: ['F', 'J'],
  8: ['G', 'CH', 'X'],
  9: ['P', 'B', 'V'],
}

// How each sound is written on screen
export const SO_LABEL: Record<So, string> = Object.fromEntries(
  SONS.map((s) => [s, s === 'CK' ? 'C/K' : s === 'CS' ? 'Ç/C' : s])
) as Record<So, string>

export const defaultDigit = (digit: number): CodiDigit => ({
  id: codiId(digit),
  digit,
  sons: [...SONS_PER_DEFECTE[digit]],
  nota: '',
  imatge: null,
  modificat: null,
})

const isSo = (v: unknown): v is So => typeof v === 'string' && (SONS as readonly string[]).includes(v)

const isImatge = (v: any) => !!v && typeof v.src === 'string' && typeof v.w === 'number' && typeof v.h === 'number'

const isCodi = (r: any): r is CodiDigit =>
  typeof r?.id === 'string' && r.id.startsWith(CODI_PREFIX) && Number.isInteger(r.digit) && r.digit >= 0 && r.digit <= 9

const isFitxer = (r: any): r is FitxerEntrada =>
  typeof r?.id === 'string' &&
  r.id.startsWith(FITXER_PREFIX) &&
  Number.isInteger(r.numero) &&
  r.numero >= 0 &&
  r.numero <= MEMORIA.FITXER_MAX

/** A stored record with the current shape, or null when it isn't one */
export const migrateMemoriaRecord = (raw: unknown): MemoriaRecord | null => {
  const r = raw as any
  if (isCodi(r)) {
    return {
      ...defaultDigit(r.digit),
      sons: Array.isArray(r.sons) ? Array.from(new Set(r.sons.filter(isSo))) : [...SONS_PER_DEFECTE[r.digit]],
      nota: typeof r.nota === 'string' ? r.nota : '',
      imatge: isImatge(r.imatge) ? r.imatge : null,
      modificat: typeof r.modificat === 'string' ? r.modificat : null,
    }
  }
  if (isFitxer(r)) {
    return {
      id: fitxerId(r.numero),
      numero: r.numero,
      paraula: typeof r.paraula === 'string' ? r.paraula : '',
      nota: typeof r.nota === 'string' ? r.nota : '',
      imatge: isImatge(r.imatge) ? r.imatge : null,
      modificat: typeof r.modificat === 'string' ? r.modificat : new Date().toISOString(),
    }
  }
  return null
}

/** The whole state from the stored records (digits without a record get the default code) */
export const stateFromRecords = (records: MemoriaRecord[]): MemoriaState => {
  const codi = DIGITS.map(defaultDigit)
  const fitxer: Record<number, FitxerEntrada> = {}
  for (const r of records) {
    if ('digit' in r) codi[r.digit] = r
    else fitxer[r.numero] = r
  }
  // A sound belongs to one digit at most: the first one keeps it
  const vistos = new Set<So>()
  for (const d of codi) {
    const sons = d.sons.filter((s) => !vistos.has(s))
    sons.forEach((s) => vistos.add(s))
    if (sons.length !== d.sons.length) codi[d.digit] = { ...d, sons }
  }
  return { codi, fitxer }
}

/** A mental file entry with nothing in it is not stored */
export const isEmptyEntrada = (e: Pick<FitxerEntrada, 'paraula' | 'nota' | 'imatge'>) =>
  !e.paraula.trim() && !e.nota.trim() && !e.imatge

/** Where the pictures of the digits 0–9 are copied to: the mental file or the phonetic code */
export type CopiaCap = 'fitxer' | 'codi'

/** The digits whose picture can be copied to `cap`: the other side has one and `cap` has none yet */
export const digitsACopiar = ({ codi, fitxer }: MemoriaState, cap: CopiaCap): number[] =>
  codi
    .map((d) => d.digit)
    .filter((n) => (cap === 'fitxer' ? codi[n].imatge && !fitxer[n]?.imatge : fitxer[n]?.imatge && !codi[n].imatge))

export type Taula = Partial<Record<So, number>>

/** Sound → digit */
export const taulaOf = (codi: CodiDigit[]): Taula => {
  const taula: Taula = {}
  for (const d of codi) for (const s of d.sons) taula[s] = d.digit
  return taula
}

/** The digit that owns a sound, if any */
export const digitOfSo = (codi: CodiDigit[], so: So) => codi.find((d) => d.sons.includes(so))?.digit ?? null

const VOCALS = new Set(['A', 'E', 'I', 'O', 'U', 'Y'])
const SIMPLES: Partial<Record<string, So>> = {
  R: 'R',
  T: 'T',
  D: 'D',
  N: 'N',
  M: 'M',
  W: 'W',
  K: 'CK',
  Q: 'Q',
  L: 'L',
  S: 'S',
  Z: 'Z',
  Ç: 'CS',
  F: 'F',
  J: 'J',
  G: 'G',
  X: 'X',
  P: 'P',
  B: 'B',
  V: 'V',
}

// Upper case without accents, but keeping the Ç
const normalitza = (ch: string) => {
  const up = ch.toUpperCase()
  return up === 'Ç' ? up : up.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const isLletra = (c: string) => /^[A-ZÇ]$/.test(c)

/**
 * Reads a word with the phonetic code. Vowels, a silent H and the sounds outside the code are skipped;
 * digraphs come first (RR, LL, NY, CH, TX, QU, GU before E/I, L·L); C before E/I is soft; a doubled
 * consonant (SS, TT…) is one sound; anything that isn't a letter (a space, "&") splits two sounds.
 */
export const llegeix = (paraula: string, taula: Taula): { lectura: Lectura[]; digits: string } => {
  const orig = Array.from(paraula)
  const u = orig.map(normalitza)
  const peces: Lectura[] = []
  const push = (from: number, len: number, so: So | null) => {
    const text = orig.slice(from, from + len).join('')
    const digit = so ? (taula[so] ?? null) : null
    const last = peces[peces.length - 1]
    // Pieces that don't count join together
    if (digit === null && last && last.digit === null) last.text += text
    else peces.push({ text, so: digit === null ? null : so, digit })
  }

  let i = 0
  while (i < u.length) {
    const c = u[i]
    const n = u[i + 1] ?? ''
    const n2 = u[i + 2] ?? ''
    if (!isLletra(c) || VOCALS.has(c) || c === 'H') {
      push(i, 1, null)
      i++
      continue
    }
    // Doubled consonant: one sound (CC are two different ones, RR and LL are digraphs read before)
    if (i > 0 && u[i - 1] === c && c !== 'C') {
      push(i, 1, null)
      i++
      continue
    }
    const pair = c + n
    if (pair === 'RR' || pair === 'LL' || pair === 'NY' || pair === 'CH') {
      push(i, 2, pair as So)
      i += 2
    } else if (c === 'L' && n === '·' && n2 === 'L') {
      push(i, 3, 'L')
      i += 3
    } else if (pair === 'TX') {
      push(i, 2, 'CH')
      i += 2
    } else if (pair === 'QU') {
      push(i, 2, 'Q')
      i += 2
    } else if (pair === 'GU' && (n2 === 'E' || n2 === 'I')) {
      push(i, 2, 'G')
      i += 2
    } else if (c === 'C') {
      push(i, 1, n === 'E' || n === 'I' ? 'CS' : 'CK')
      i++
    } else {
      push(i, 1, SIMPLES[c] ?? null)
      i++
    }
  }
  return { lectura: peces, digits: peces.map((p) => (p.digit === null ? '' : String(p.digit))).join('') }
}

export type Encaix = 'ok' | 'diferent' | 'buit'

/** Whether a word spells its number with the code */
export const encaixOf = (paraula: string, numero: number, taula: Taula): Encaix => {
  if (!paraula.trim()) return 'buit'
  return llegeix(paraula, taula).digits === String(numero) ? 'ok' : 'diferent'
}

/** The suggested word for a number, if any */
export const suggerimentOf = (numero: number) => PARAULES_SUGGERIDES[numero] ?? null

/** Groups of ten numbers for the grid: 0-9, 10-19… */
export const DESENES = Array.from({ length: Math.ceil(NUMEROS.length / 10) }, (_, i) =>
  NUMEROS.slice(i * 10, i * 10 + 10)
)

/** Whether the text has letters (a word to read) rather than only a number */
export const teLletres = (text: string) => /\p{L}/u.test(text)

/**
 * A long number split into pieces of the mental file, two digits at a time from the left:
 * 93906 → 93 · 90 · 6. A pair that starts with 0 has no entry (the file has 5, not 05), so its
 * digits go one by one: 2005 → 20 · 0 · 5.
 */
export const trossos = (digits: string): number[] => {
  const out: number[] = []
  let i = 0
  while (i < digits.length) {
    const pair = digits.slice(i, i + 2)
    if (pair.length === 2 && pair[0] !== '0') {
      out.push(Number(pair))
      i += 2
    } else {
      out.push(Number(digits[i]))
      i += 1
    }
  }
  return out
}
