import { useMemo } from 'react'
import { Diccionari, diccionariOf, imatgesOf, llegeixFrase } from './cliches'
import { taulaOf } from './logic'
import { ClichesState, MemoriaState } from './types'

const NO_CLICHES: ClichesState = { llistes: [], cliches: [] }
const NO_MEMORIA: MemoriaState = { codi: [], fitxer: {} }

/**
 * Everything the reader needs (your clichés, the phonetic code and the mental file), built once
 */
export const useDiccionari = (memoria: MemoriaState | undefined, cliches: ClichesState | undefined): Diccionari => {
  const list = (cliches ?? NO_CLICHES).cliches
  const taula = useMemo(() => (memoria ? taulaOf(memoria.codi) : {}), [memoria])
  return useMemo(() => diccionariOf(list, taula, memoria ?? NO_MEMORIA), [list, taula, memoria])
}

/**
 * A phrase read with the clichés, the mental file and the phonetic code: its pieces and pictures
 */
export const useFrase = (text: string, dic: Diccionari) => {
  const segments = useMemo(() => llegeixFrase(text, dic.index, dic.taula), [text, dic])
  const imatges = useMemo(() => imatgesOf(segments, dic), [segments, dic])
  return { segments, imatges }
}
