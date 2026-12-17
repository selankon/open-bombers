import { MEMORIA } from '~utils/constants'
import { llegeix, Taula, trossos } from './logic'
import { Cliche, ClichesState, Imatge, Llista, MemoriaState, Segment } from './types'

/**
 * Clichés and the reader of phrases: a phrase is read left to right, clichés first (longest key wins),
 * then numbers (mental file) and words (phonetic code).
 */

// Lower case without accents
const pla = (s: string) => s.toLocaleLowerCase('ca').normalize('NFD').replace(/[̀-ͯ]/g, '')

const isLletra = (ch: string) => /\p{L}/u.test(ch)
const isDigit = (ch: string) => /[0-9]/.test(ch)
const isEspai = (ch: string) => /\s/.test(ch)

/** Whether a key is only letters (it can then be read inside a run of letters, like H in H2O) */
const nomesLletres = (clau: string) => Array.from(clau).every(isLletra)

/** Short keys are exact (C ≠ c); longer ones also match ignoring case and accents */
export const isExactKey = (clau: string) => Array.from(clau).length < MEMORIA.CLICHE_CI_MIN

type Index = { cliches: Cliche[] }

/** The clichés that can be read, the longest keys first */
export const indexOf = (cliches: Cliche[]): Index => ({
  cliches: cliches.filter((c) => c.clau.trim()).sort((a, b) => b.clau.length - a.clau.length),
})

// Length of the text matched by the key at position i (0 when it doesn't match)
const matchAt = (text: string, i: number, clau: string) => {
  const slice = text.slice(i, i + clau.length)
  if (slice === clau) return clau.length
  if (!isExactKey(clau) && slice.length === clau.length && pla(slice) === pla(clau)) return clau.length
  return 0
}

// Exact matches beat the ones that ignore case, then the longest key wins
const bestAt = (text: string, i: number, index: Index, filter?: (c: Cliche) => boolean) => {
  let best: Cliche | null = null
  let bestExact = false
  for (const c of index.cliches) {
    if (filter && !filter(c)) continue
    const len = matchAt(text, i, c.clau)
    if (!len) continue
    const exact = text.slice(i, i + len) === c.clau
    if (!best || len > best.clau.length || (len === best.clau.length && exact && !bestExact)) {
      best = c
      bestExact = exact
    }
  }
  return best
}

// Splits a run of letters into letter-only clichés (C, H, Ec…), or null when it can't be fully split
const splitRun = (run: string, index: Index): Cliche[] | null => {
  const memo = new Map<number, Cliche[] | null>()
  const go = (i: number): Cliche[] | null => {
    if (i === run.length) return []
    if (memo.has(i)) return memo.get(i)!
    let out: Cliche[] | null = null
    for (const c of index.cliches) {
      if (!nomesLletres(c.clau)) continue
      const len = matchAt(run, i, c.clau)
      if (!len) continue
      const rest = go(i + len)
      if (rest) {
        out = [c, ...rest]
        break
      }
    }
    memo.set(i, out)
    return out
  }
  return go(0)
}

/**
 * Reads a phrase. A run of letters is a cliché when it is one (or can be split into letter clichés,
 * like C·H·O), otherwise a word read with the phonetic code. A run of digits is a number of the mental
 * file, unless a cliché starts there (1/2). Keys with spaces or symbols (S.G. OPERATIVA, ^2, +) are
 * read first when they are the longest match.
 */
export const llegeixFrase = (text: string, index: Index, taula: Taula): Segment[] => {
  const out: Segment[] = []
  const chars = text
  let i = 0
  while (i < chars.length) {
    const ch = chars[i]
    if (isEspai(ch)) {
      let j = i
      while (j < chars.length && isEspai(chars[j])) j++
      out.push({ tipus: 'espai', text: chars.slice(i, j) })
      i = j
      continue
    }
    const best = bestAt(chars, i, index)
    if (isLletra(ch)) {
      let j = i
      while (j < chars.length && isLletra(chars[j])) j++
      const run = chars.slice(i, j)
      if (best && best.clau.length > run.length) {
        out.push({ tipus: 'cliche', text: chars.slice(i, i + best.clau.length), cliche: best })
        i += best.clau.length
        continue
      }
      const parts = splitRun(run, index)
      if (parts) {
        let k = i
        for (const c of parts) {
          out.push({ tipus: 'cliche', text: chars.slice(k, k + c.clau.length), cliche: c })
          k += c.clau.length
        }
      } else {
        const l = llegeix(run, taula)
        out.push({ tipus: 'paraula', text: run, lectura: l.lectura, digits: l.digits })
      }
      i = j
      continue
    }
    if (isDigit(ch)) {
      let j = i
      while (j < chars.length && isDigit(chars[j])) j++
      if (best && best.clau.length >= j - i && !Array.from(best.clau).every(isDigit)) {
        out.push({ tipus: 'cliche', text: chars.slice(i, i + best.clau.length), cliche: best })
        i += best.clau.length
        continue
      }
      // A cliché that is just a number (e.g. 112 as an emergency number) wins over the mental file
      if (best && best.clau.length === j - i) {
        out.push({ tipus: 'cliche', text: chars.slice(i, j), cliche: best })
      } else {
        out.push({ tipus: 'numero', text: chars.slice(i, j), digits: chars.slice(i, j) })
      }
      i = j
      continue
    }
    if (best) {
      out.push({ tipus: 'cliche', text: chars.slice(i, i + best.clau.length), cliche: best })
      i += best.clau.length
      continue
    }
    const last = out[out.length - 1]
    if (last?.tipus === 'altre') last.text += ch
    else out.push({ tipus: 'altre', text: ch })
    i++
  }
  return out
}

export type ImatgeLlegida = { key: string; imatge: Imatge; alt: string }

/** What reading needs: your clichés, the phonetic code and the mental file */
export type Diccionari = { index: Index; taula: Taula; memoria: MemoriaState }

export const diccionariOf = (cliches: Cliche[], taula: Taula, memoria: MemoriaState): Diccionari => ({
  index: indexOf(cliches),
  taula,
  memoria,
})

// The pictures that the code and the mental file give to a cliché's text. Only shorter clichés take part,
// so a cliché never reads itself (and the reading always ends).
const imatgesGenerades = (c: Cliche, dic: Diccionari, cache: Map<string, Imatge[]>): Imatge[] => {
  const hit = cache.get(c.id)
  if (hit) return hit
  const len = c.clau.length
  const index: Index = { cliches: dic.index.cliches.filter((x) => x.clau.length < len) }
  const out = imatgesDe(llegeixFrase(c.clau, index, dic.taula), dic, cache).map((i) => i.imatge)
  cache.set(c.id, out)
  return out
}

const imatgesDe = (segments: Segment[], dic: Diccionari, cache: Map<string, Imatge[]>): ImatgeLlegida[] => {
  const { memoria } = dic
  const out: ImatgeLlegida[] = []
  segments.forEach((s, i) => {
    if (s.tipus === 'cliche') {
      if (s.cliche.nomes_text) return
      if (s.cliche.imatge) out.push({ key: `${i}`, imatge: s.cliche.imatge, alt: s.cliche.clau })
      else
        imatgesGenerades(s.cliche, dic, cache).forEach((imatge, j) =>
          out.push({ key: `${i}-${j}`, imatge, alt: s.cliche.clau })
        )
    } else if (s.tipus === 'numero') {
      trossos(s.digits).forEach((n, j) => {
        const e = memoria.fitxer[n]
        if (e?.imatge) out.push({ key: `${i}-${j}`, imatge: e.imatge, alt: e.paraula || String(n) })
      })
    } else if (s.tipus === 'paraula') {
      s.lectura.forEach((p, j) => {
        const img = p.digit === null ? null : memoria.codi[p.digit]?.imatge
        if (img) out.push({ key: `${i}-${j}`, imatge: img, alt: String(p.digit) })
      })
    }
  })
  return out
}

/**
 * The pictures of a read phrase, in order: clichés (their own picture, or the ones their text gives),
 * mental file (numbers) and phonetic code (words)
 */
export const imatgesOf = (segments: Segment[], dic: Diccionari): ImatgeLlegida[] =>
  imatgesDe(segments, dic, new Map()).slice(0, MEMORIA.LECTOR_IMATGES_MAX)

/** The pictures of a phrase, read with the clichés, the mental file and the phonetic code */
export const imatgesDeFrase = (text: string, dic: Diccionari): ImatgeLlegida[] =>
  imatgesOf(llegeixFrase(text, dic.index, dic.taula), dic)

/**
 * A short signature of some pictures (a hash of their data), to notice when the pictures a phrase gives
 * have changed since it was drawn
 */
export const firmaImatges = (imatges: ImatgeLlegida[]) => {
  let h = 5381
  for (const { imatge } of imatges) {
    const s = `${imatge.src.length}:${imatge.src}|`
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  }
  return `${imatges.length}-${(h >>> 0).toString(36)}`
}

/** The pictures a cliché shows: its own one, or the ones its text gives */
export const imatgesDeCliche = (c: Cliche, dic: Diccionari): ImatgeLlegida[] =>
  c.nomes_text ? [] : c.imatge ? [{ key: c.id, imatge: c.imatge, alt: c.clau }] : imatgesPerDefecte(c.clau, dic)

/**
 * The default pictures of a key: what the code, the mental file and your shorter clichés give to it.
 * A cliché without a picture of its own shows these.
 */
export const imatgesPerDefecte = (clau: string, dic: Diccionari): ImatgeLlegida[] => {
  const len = clau.trim().length
  const index: Index = { cliches: dic.index.cliches.filter((x) => x.clau.length < len) }
  return imatgesOf(llegeixFrase(clau.trim(), index, dic.taula), dic)
}

/** The last word being typed (after the last space), to suggest clichés */
export const ultimTros = (text: string) => text.match(/(\S+)$/)?.[1] ?? ''

/**
 * Clichés that start with what's being typed (the shortest first), then the longer ones (formulas,
 * phrases) that contain it
 */
export const suggerimentsOf = (fragment: string, state: ClichesState, text: string) => {
  const f = pla(fragment.trim())
  if (!f) return [] as Cliche[]
  const others = state.cliches.filter((c) => c.clau !== fragment && c.clau !== text.trim())
  const starts = others.filter((c) => pla(c.clau).startsWith(f)).sort((a, b) => a.clau.length - b.clau.length)
  const contains = others.filter((c) => /\s/.test(c.clau) && !starts.includes(c) && pla(c.clau).includes(f))
  return [...starts, ...contains].slice(0, MEMORIA.SUGGERIMENTS_MAX)
}

/** Other clichés with the same key (exact for short keys, ignoring case and accents for long ones) */
export const duplicatsOf = (clau: string, cliches: Cliche[], exceptId?: string) => {
  const k = clau.trim()
  if (!k) return []
  return cliches.filter((c) => c.id !== exceptId && (isExactKey(k) ? c.clau === k : pla(c.clau) === pla(k)))
}

// Sorting for the screens
export const sortCliches = (cliches: Cliche[]) =>
  [...cliches].sort((a, b) => a.clau.localeCompare(b.clau, 'ca', { sensitivity: 'base' }))
export const sortLlistes = (llistes: Llista[]) => [...llistes].sort((a, b) => (a.creat < b.creat ? -1 : 1))

const isImatge = (v: any) => !!v && typeof v.src === 'string' && typeof v.w === 'number' && typeof v.h === 'number'
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const nowIso = () => new Date().toISOString()

// Stored records with the current shape, or null when they aren't one
export const migrateLlista = (raw: any): Llista | null =>
  raw && typeof raw.id === 'string' ? { id: raw.id, nom: str(raw.nom), creat: str(raw.creat) || nowIso() } : null

export const migrateCliche = (raw: any): Cliche | null =>
  raw && typeof raw.id === 'string' && typeof raw.clau === 'string'
    ? {
        id: raw.id,
        llista_id: typeof raw.llista_id === 'string' ? raw.llista_id : null,
        clau: raw.clau,
        imatge: !raw.nomes_text && isImatge(raw.imatge) ? raw.imatge : null,
        nomes_text: !!raw.nomes_text,
        nota: str(raw.nota),
        creat: str(raw.creat) || nowIso(),
        modificat: str(raw.modificat) || nowIso(),
      }
    : null
