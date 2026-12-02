import { ImatgeData } from '~utils/images'

/**
 * Consonant sounds of the phonetic code. Every sound belongs to one digit at most; the sounds of no
 * digit are skipped when reading a word, like the vowels.
 * CK is the hard C (C/K, "ca", "co", "cu"), CS the soft one (Ç, "ce", "ci").
 */
export const SONS = [
  'R',
  'RR',
  'T',
  'D',
  'N',
  'NY',
  'M',
  'W',
  'CK',
  'Q',
  'L',
  'LL',
  'S',
  'Z',
  'CS',
  'F',
  'J',
  'G',
  'CH',
  'X',
  'P',
  'B',
  'V',
] as const

export type So = (typeof SONS)[number]

export type Imatge = ImatgeData

/** One digit of the phonetic code: its sounds and the picture that helps to remember it */
export interface CodiDigit {
  id: string
  digit: number
  sons: So[]
  nota: string
  imatge: Imatge | null
  modificat: string | null
}

/** One number of the mental file: a word that spells it with the code, and its picture */
export interface FitxerEntrada {
  id: string
  numero: number
  paraula: string
  nota: string
  imatge: Imatge | null
  modificat: string
}

export interface MemoriaState {
  // Always the 10 digits, in order
  codi: CodiDigit[]
  // Only the numbers with something saved
  fitxer: Record<number, FitxerEntrada>
}

export type MemoriaRecord = CodiDigit | FitxerEntrada

export type SaveDigitParams = Pick<CodiDigit, 'digit' | 'sons' | 'nota' | 'imatge'>

export type SaveEntradaParams = Pick<FitxerEntrada, 'numero' | 'paraula' | 'nota' | 'imatge'>

/** A piece of a word read with the code: the letters and, for a consonant sound of the code, its digit */
export interface Lectura {
  text: string
  so: So | null
  digit: number | null
}
