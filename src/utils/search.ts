/**
 * Text for searching: lower case and without accents or cedilla ("Física" → "fisica", "Força" → "forca")
 */
export const fold = (s: string) => s.toLocaleLowerCase('ca').normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * How well `text` matches the folded `query`: 0 starts with it, 1 a word starts with it, 2 contains it, null no match
 */
export const matchRank = (text: string, query: string): number | null => {
  const f = fold(text)
  if (f.startsWith(query)) return 0
  let i = f.indexOf(query)
  if (i < 0) return null
  for (; i >= 0; i = f.indexOf(query, i + 1)) {
    if (!/[\p{L}\p{N}]/u.test(f[i - 1])) return 1
  }
  return 2
}

/**
 * The items whose texts match `query`, best first (start of a text, then start of a word, then anywhere), keeping
 * their order inside each group. An empty query keeps them all
 */
export const searchRanked = <T>(items: T[], query: string, texts: (item: T) => string[]): T[] => {
  const q = fold(query.trim())
  if (!q) return items
  const ranked: { item: T; rank: number; i: number }[] = []
  items.forEach((item, i) => {
    let best: number | null = null
    for (const text of texts(item)) {
      const r = matchRank(text, q)
      if (r !== null && (best === null || r < best)) best = r
    }
    if (best !== null) ranked.push({ item, rank: best, i })
  })
  return ranked.sort((a, b) => a.rank - b.rank || a.i - b.i).map((r) => r.item)
}
