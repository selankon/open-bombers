// Downloads every Òptim question into one JSON file, section by section, slowly.
//
//   OPTIM_TOKEN=<session token> node integracions/optim/descarrega.mjs [--out <file>] [--pausa 2500] [--limit N]
//
// - Token: the `token` of https://bombers.optimacademia.cat/api/auth.php?action=check while logged in
//   (the same session code the app accepts). Read it without leaving it in the shell history: `read -s OPTIM_TOKEN; export OPTIM_TOKEN`.
// - Only GET calls. Any other request to Òptim aborts the script.
// - Resumable: progress is written to the output file after each section; running again skips the sections done.
// - Cloudflare blocks non-browser clients (403 "error code: 1010"), so the calls run inside headless Chromium.
// - Default output: integracions/optim/dades/preguntes.json (git-ignored). Format and details in API.md, §9.
// - Your own paid access: keep the file for yourself, don't share it.

import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const BASE = 'https://bombers.optimacademia.cat/api/'
const FORMAT = 'bombers-app/optim-banc'
const VERSION = 1

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : def
}
const OUT = arg('out', fileURLToPath(new URL('./dades/preguntes.json', import.meta.url)))
const PAUSA = Number(arg('pausa', 2500)) // ms between calls, plus up to 50% random
const LIMIT = Number(arg('limit', Infinity)) // sections to download in this run (for a try)
const PER_CALL = 1000 // largest count asked in one call (a 400-question section came whole in one call)
const MAX_INTENTS = 6 // calls per section while new questions keep coming

const TOKEN = process.env.OPTIM_TOKEN?.trim()
if (!TOKEN) {
  console.error('Falta OPTIM_TOKEN (el token de auth.php?action=check). Ex.: read -s OPTIM_TOKEN; export OPTIM_TOKEN')
  process.exit(1)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pausa = () => sleep(PAUSA * (1 + Math.random() * 0.5))

const save = (data) => {
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT + '.tmp', JSON.stringify(data))
  renameSync(OUT + '.tmp', OUT)
}

const browser = await chromium.launch()
const page = await browser.newPage()
page.on('request', (r) => {
  if (r.url().includes('optimacademia') && !['GET', 'OPTIONS'].includes(r.method())) {
    console.error(`Aturat: petició ${r.method()} a Òptim`)
    process.exit(1)
  }
})
await page.goto('https://bombers.optimacademia.cat/', { waitUntil: 'domcontentloaded' })

// One GET from the page; retries network errors, 429 and 5xx with a growing wait. Stops on auth errors.
const get = async (path) => {
  for (let intent = 1; ; intent++) {
    const r = await page.evaluate(
      async ({ url, token }) => {
        try {
          const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } })
          return { status: res.status, text: await res.text() }
        } catch (e) {
          return { status: 0, text: String(e) }
        }
      },
      { url: BASE + path, token: TOKEN }
    )
    let json = null
    try {
      json = JSON.parse(r.text)
    } catch {}
    const authError = r.status === 401 || r.status === 403 || /autorit|login|sessi/i.test(json?.error ?? '')
    if (authError) throw new Error(`Sessió no vàlida o caducada (${r.status} ${r.text.slice(0, 80)})`)
    if (r.status === 200 && json !== null) return json
    if (intent >= 5) throw new Error(`${path}: ${r.status} ${r.text.slice(0, 120)}`)
    const wait = PAUSA * 2 ** intent
    console.warn(`  ${r.status || 'xarxa'}: reintent en ${Math.round(wait / 1000)} s`)
    await sleep(wait)
  }
}

const anterior = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null
if (anterior && anterior.format !== FORMAT) throw new Error(`${OUT} no és un fitxer d'aquest script`)

const arbre = await get('questions.php?action=get_content_tree')
if (!Array.isArray(arbre?.tree)) throw new Error('Resposta inesperada de get_content_tree')
await pausa()

const data = {
  format: FORMAT,
  version: VERSION,
  proveidor: 'optim',
  font: BASE,
  descarregat: anterior?.descarregat ?? new Date().toISOString(),
  actualitzat: new Date().toISOString(),
  arbre: arbre.tree,
  seccions: anterior?.seccions ?? {}, // section_id → { esperades, obtingudes, data }
  preguntes: anterior?.preguntes ?? [],
}
const ids = new Set(data.preguntes.map((q) => q.id))

const pendents = arbre.tree.filter((s) => s.question_count > 0 && !data.seccions[s.section_id])
const total = arbre.tree.reduce((n, s) => n + s.question_count, 0)
console.log(`${arbre.tree.length} seccions, ${total} preguntes. Falten ${pendents.length} seccions.`)

let fetes = 0
for (const s of pendents.slice(0, LIMIT)) {
  const trobades = new Set()
  for (let intent = 0; intent < MAX_INTENTS && trobades.size < s.question_count; intent++) {
    const count = Math.min(s.question_count, PER_CALL)
    const qs = await get(`questions.php?action=fetch&count=${count}&content_type=Apartat&content_ids=${s.section_id}`)
    await pausa()
    if (!Array.isArray(qs)) throw new Error(`Resposta inesperada de fetch: ${JSON.stringify(qs).slice(0, 120)}`)
    const abans = trobades.size
    for (const q of qs) {
      trobades.add(q.id)
      if (ids.has(q.id)) continue
      ids.add(q.id)
      // isSaved and isAnswered are this user's state at download time, not part of the question.
      const { isSaved, isAnswered, ...pregunta } = q
      data.preguntes.push({ ...pregunta, section_id: s.section_id, theme_id: s.theme_id, block_id: s.block_id })
    }
    if (trobades.size === abans) break // nothing new: the section has no more
  }
  data.seccions[s.section_id] = {
    esperades: s.question_count,
    obtingudes: trobades.size,
    data: new Date().toISOString(),
  }
  data.actualitzat = new Date().toISOString()
  save(data)
  fetes++
  const falta = trobades.size < s.question_count ? `  (falten ${s.question_count - trobades.size})` : ''
  console.log(
    `[${fetes}/${Math.min(pendents.length, LIMIT)}] ${s.section_code} ${s.section_name}: ${trobades.size}/${s.question_count}${falta}`
  )
}

save(data)
const incompletes = Object.entries(data.seccions).filter(([, v]) => v.obtingudes < v.esperades)
console.log(`\n${data.preguntes.length} preguntes a ${OUT}. Seccions fetes: ${Object.keys(data.seccions).length}.`)
if (incompletes.length)
  console.log(`Incompletes: ${incompletes.length} (per completar-les, esborra-les de "seccions" i torna-ho a executar)`)
await browser.close()
