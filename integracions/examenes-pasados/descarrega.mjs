// Downloads every tab of the past-exam questions spreadsheet (Google Sheets) as CSV, one file per tab.
//
//   node integracions/examenes-pasados/descarrega.mjs --cookies <cookies.txt> [--proxy socks5h://localhost:8123]
//        [--compte 0] [--full <id or URL>] [--out <dir>] [--pausa 1000]
//
// - Your Google session, one of two ways:
//   - --cookies <file> (recommended): google.com cookies in Netscape `cookies.txt` format, exported from the browser
//     where the sheet opens (e.g. with a "cookies.txt" extension). It needs the accounts.google.com cookies too: with
//     the docs.google.com ones alone Google asks you to sign in again. The file is copied, never changed.
//   - GSHEETS_COOKIE: the `Cookie` request header of a docs.google.com request, pasted from DevTools
//     (`read -s GSHEETS_COOKIE; export GSHEETS_COOKIE`, so it stays out of the shell history). It may not be enough,
//     for the same reason: see README.md.
//   Cookies go to curl in a temporary jar (mode 0600, deleted at the end), never on the command line.
// - --proxy: any proxy curl understands, e.g. the SOCKS tunnel of the browser profile (`socks5h://localhost:8123`).
// - --compte: the `authuser` index of the Google account with access (0 = the first one signed in).
// - Only GET calls, made with curl (Node's fetch can't use a SOCKS proxy).
// - Output (git-ignored): <out>/NN_<tab>.csv, <out>/html/NN.html (the tab as Google renders it, with formatting,
//   to find e.g. the right answers later) and <out>/index.json. How it works and why: README.md.

import { spawnSync } from 'child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { fileURLToPath } from 'url'

const DEFAULT_SHEET = '1bX7z5xrkSQuISCemEB49yDX57JEw-HIif-gHpiuz5mA'
const UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : def
}
const SHEET = (arg('full', DEFAULT_SHEET).match(/[-\w]{25,}/) ?? [])[0]
const PROXY = arg('proxy', process.env.GSHEETS_PROXY)
const COMPTE = Number(arg('compte', 0))
const OUT = arg('out', fileURLToPath(new URL('./dades/', import.meta.url)))
const PAUSA = Number(arg('pausa', 1000))
const COOKIES_FILE = arg('cookies')
const COOKIE_HEADER = process.env.GSHEETS_COOKIE?.trim().replace(/^cookie:\s*/i, '')

if (!COOKIES_FILE && !COOKIE_HEADER) {
  console.error(
    'Falten les cookies: --cookies <cookies.txt> (exportat del navegador) o GSHEETS_COOKIE (capçalera Cookie).\n' +
      'Ex.: read -s GSHEETS_COOKIE; export GSHEETS_COOKIE'
  )
  process.exit(1)
}
if (!SHEET) {
  console.error('--full no sembla un id ni una URL de Google Sheets')
  process.exit(1)
}

// Temporary cookie jar: curl reads it and writes back the cookies Google refreshes on the way (the sign-in redirect).
const tmp = mkdtempSync(join(tmpdir(), 'gsheets-'))
chmodSync(tmp, 0o700)
const JAR = join(tmp, 'cookies.txt')
const cleanup = () => rmSync(tmp, { recursive: true, force: true })
process.on('exit', cleanup)
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(130))

const headerToJar = (header) =>
  header
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p.includes('='))
    .map((p) => {
      const i = p.indexOf('=')
      const [name, value] = [p.slice(0, i), p.slice(i + 1)]
      // __Host- cookies must be host-only; the rest go to every google.com host (accounts too).
      const domain = name.startsWith('__Host-') ? 'docs.google.com\tFALSE' : '.google.com\tTRUE'
      return `${domain}\t/\tTRUE\t0\t${name}\t${value}`
    })
    .join('\n')
writeFileSync(
  JAR,
  '# Netscape HTTP Cookie File\n' +
    (COOKIES_FILE ? readFileSync(COOKIES_FILE, 'utf8') : headerToJar(COOKIE_HEADER)) +
    '\n',
  { mode: 0o600 }
)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const BASE = `https://docs.google.com/spreadsheets/d/${SHEET}/`

// One GET through curl, with the cookie jar. Returns the status, the final URL (after redirects) and the body.
const get = (path) => {
  const sep = path.includes('?') ? '&' : '?'
  const url = `${BASE}${path}${sep}authuser=${COMPTE}`
  const curlArgs = ['-sS', '-L', '-b', JAR, '-c', JAR, '-A', UA, '-w', '\n%{http_code} %{url_effective}']
  if (PROXY) curlArgs.push('-x', PROXY)
  const r = spawnSync('curl', [...curlArgs, url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`curl: ${r.stderr.trim() || r.error}`)
  const cut = r.stdout.lastIndexOf('\n')
  const [status, finalUrl] = r.stdout.slice(cut + 1).split(' ')
  if (finalUrl.startsWith('https://accounts.google.com/'))
    throw new Error(
      'Google demana iniciar sessió: les cookies no valen. Exporta-les amb --cookies (amb les de accounts.google.com) ' +
        'des del navegador on el full sí que obre.'
    )
  return { status: Number(status), text: r.stdout.slice(0, cut) }
}

const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const titleOf = (html) => decode((html.match(/<title>([^<]*)/) ?? [])[1] ?? '')

// Minimal RFC 4180 reader (gviz quotes every cell).
const parseCsv = (text) => {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') ((cell += '"'), i++)
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') (row.push(cell), (cell = ''))
    else if (c === '\n') (row.push(cell), rows.push(row), (row = []), (cell = ''))
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) (row.push(cell), rows.push(row))
  return rows
}

const toCsv = (rows) => {
  const width = Math.max(0, ...rows.map((r) => r.length))
  return rows
    .map((r) => [...r, ...Array(width - r.length).fill('')].map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
    .join('\n')
}

// The table cells of an htmlview page, row by row (colspan expanded, trailing empty rows dropped).
const parseHtmlTable = (html) => {
  const rows = []
  for (const tr of html.split(/<tr\b/i).slice(1)) {
    const row = []
    for (const [, attrs, inner] of tr.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)) {
      const text = decode(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim()
      row.push(text, ...Array(Number((attrs.match(/colspan="(\d+)"/) ?? [])[1] ?? 1) - 1).fill(''))
    }
    rows.push(row)
  }
  while (rows.length && !rows[rows.length - 1].some(Boolean)) rows.pop()
  return rows
}

const cellCounts = (rows) => {
  const m = new Map()
  for (const r of rows) for (const c of r) if (c.trim()) m.set(c.trim(), (m.get(c.trim()) ?? 0) + 1)
  return m
}

// 1. The sheet itself: title and tabs (gid + name) from the editor page.
const edit = get('edit')
const title = titleOf(edit.text)
if (edit.status !== 200 || !/Google/.test(title) || /denegado|denied|Sign in|Inicia/i.test(title)) {
  const who = (edit.text.match(/(?:iniciado sesión como|signed in as) ([^"<]+)/) ?? [])[1]
  throw new Error(
    `Sense accés al full (${edit.status} "${title}")${who ? ` amb el compte ${who}: prova un altre --compte` : ''}. ` +
      'Comprova la cookie, el compte i el proxy.'
  )
}
const tabs = []
for (const [, gid, raw] of edit.text.matchAll(
  /\[\d+,0,\\"(\d+)\\",\[\{\\"1\\":\[\[0,0,\\"((?:[^\\]|\\\\u[0-9a-f]{4})*)/gi
)) {
  if (tabs.some((t) => t.gid === gid)) continue
  tabs.push({ gid, nom: raw.replace(/\\\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) })
}
if (!tabs.length) {
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, 'edit.html'), edit.text)
  throw new Error(
    `No he trobat les pestanyes a l'editor (Google deu haver canviat el format): ${join(OUT, 'edit.html')}`
  )
}
const nomFull = title.replace(/ - (Hojas de cálculo de Google|Google Sheets|Fulls de càlcul de Google)$/, '')
console.log(`${nomFull}: ${tabs.length} pestanyes`)

// 2. Each tab twice: gviz CSV (keeps hidden columns, but blanks cells whose type differs from the rest of their
//    column) and htmlview (keeps every visible cell as shown, but leaves hidden columns out). Keep the gviz CSV
//    unless the HTML has cells it lost.
mkdirSync(join(OUT, 'html'), { recursive: true })
const index = { full: SHEET, titol: nomFull, descarregat: new Date().toISOString(), pestanyes: [] }
for (const [i, tab] of tabs.entries()) {
  const nn = String(i + 1).padStart(2, '0')
  await sleep(PAUSA)
  const csv = get(`gviz/tq?tqx=out:csv&headers=0&gid=${tab.gid}`)
  await sleep(PAUSA)
  const html = get(`htmlview/sheet?headers=false&gid=${tab.gid}`)
  if (csv.status !== 200 || html.status !== 200) throw new Error(`${tab.nom}: ${csv.status} / ${html.status}`)

  const gvizRows = parseCsv(csv.text)
  const htmlRows = parseHtmlTable(html.text)
  const g = cellCounts(gvizRows)
  const perdudes = [...cellCounts(htmlRows)]
    .filter(([k, n]) => (g.get(k) ?? 0) < n)
    .reduce((s, [k, n]) => s + n - (g.get(k) ?? 0), 0)
  const rows = perdudes ? htmlRows : gvizRows
  const fitxer = `${nn}_${tab.nom.replace(/[\s/:\\]+/g, '_').replace(/_+$/, '')}.csv`
  const entrada = { gid: tab.gid, nom: tab.nom, fitxer: null, files: rows.length, font: perdudes ? 'htmlview' : 'gviz' }
  writeFileSync(join(OUT, 'html', `${nn}.html`), html.text)
  if (rows.some((r) => r.some((c) => c.trim()))) {
    writeFileSync(join(OUT, fitxer), toCsv(rows) + '\n')
    entrada.fitxer = fitxer
  }
  index.pestanyes.push(entrada)
  const nota = !entrada.fitxer
    ? '  (buida, no es desa)'
    : perdudes
      ? `  (de l'HTML: gviz en perdia ${perdudes} cel·les)`
      : ''
  console.log(`[${i + 1}/${tabs.length}] ${tab.nom}: ${rows.length} files${nota}`)
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 2) + '\n')
console.log(`\nFet: ${OUT}`)
