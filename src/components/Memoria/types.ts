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

/** What copying the pictures of the digits changed */
export interface CopiaImatges {
  codi: CodiDigit[]
  fitxer: FitxerEntrada[]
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

/** A list of clichés or of saved phrases, created by the user */
/** A list of clichés, created by you (Fórmules de física, Química…) */
export interface Llista {
  id: string
  nom: string
  creat: string
}

/**
 * A cliché: anything typed in the reader (a word, an abbreviation, a symbol, a number, a formula) kept
 * with a picture. Without a picture of your own (`imatge` null) it shows the ones that the phonetic code,
 * the mental file and your shorter clichés give to its text. A text-only one (`nomes_text`) has no picture
 * at all: it is just its text, which a mind map can show as a linked idea.
 */
export interface Cliche {
  id: string
  llista_id: string | null
  clau: string
  imatge: Imatge | null
  nomes_text: boolean
  nota: string
  creat: string
  modificat: string
}

export interface ClichesState {
  llistes: Llista[]
  cliches: Cliche[]
}

export type SaveClicheParams = Pick<Cliche, 'llista_id' | 'clau' | 'imatge' | 'nomes_text' | 'nota'> & { id?: string }
export type SaveLlistaParams = Pick<Llista, 'nom'> & { id?: string }

/** One piece of a phrase read by the reader */
export type Segment =
  | { tipus: 'espai'; text: string }
  | { tipus: 'cliche'; text: string; cliche: Cliche }
  | { tipus: 'numero'; text: string; digits: string }
  | { tipus: 'paraula'; text: string; lectura: Lectura[]; digits: string }
  | { tipus: 'altre'; text: string }
