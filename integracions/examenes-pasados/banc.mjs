// Builds the question bank the app imports (Tests → «Exàmens anteriors») from the tabs downloaded by descarrega.mjs.
//
//   node integracions/examenes-pasados/banc.mjs [--dades <dir>] [--out <file>] [--sense-oficials]
//
// - Reads <dades>/index.json and the CSV of every tab (default: integracions/examenes-pasados/dades/).
// - The answers come from the sheet itself (the «RESPOSTES» block after each group of exams). For the exams of the
//   official calls (81/16 … 81/25) they are checked against the definitive official answer keys, which win when they
//   disagree. The keys (PDF, public) are downloaded once to <dades>/plantilles/ and read with `pdftotext`
//   (poppler-utils). --sense-oficials skips them.
// - Output (default <dades>/examens.json, git-ignored): the format the app imports, plus a report of what didn't fit.
//   Layout of the sheet and the format: README.md.

import { spawnSync } from 'child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'

const FORMAT = 'bombers-app/examens'
const VERSION = 1

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : def
}
const DADES = arg('dades', fileURLToPath(new URL('./dades/', import.meta.url)))
const OUT = arg('out', join(DADES, 'examens.json'))
const OFICIALS = !args.includes('--sense-oficials')

// Definitive answer keys of the official calls (model A, the numbering the sheet uses), as Interior published them.
// 81/16 and 81/18 are no longer on its site: web.archive.org copies.
const INTERIOR =
  'https://interior.gencat.cat/web/.content/home/030_arees_dactuacio/bombers/acces_al_cos_de_bombers/convocatories/convocatories_de_bombers/'
const ARCHIVE = (date, url) => `https://web.archive.org/web/${date}id_/${url}`
const PLANTILLES = {
  '81/16': ARCHIVE(
    '20160626144023',
    INTERIOR.replace('https', 'http') +
      'Acces_2016/Resultats_1aprova/ANNEX1_PLANTILLES_QUESTIONARI_81-16_DEFINITIVES.pdf'
  ),
  '81/18': ARCHIVE('20240812205718', INTERIOR + 'Acces_2018/Resultats_1_prova/Annex_1_plantilla_def_CAT_81_18.pdf'),
  '81/19':
    INTERIOR +
    'Acces_2019/2A-MODIFICACIO-RESULTATS-1A-PROVA-I-CONV-2A/PLANTILLES_QUESTIONARI_81-19_PUB_MODIFICADA_23052019.pdf',
  '81/19.2': INTERIOR + 'Acces-81_19.2/RESUTATS-1A-PROVA-I-CONV.-2A/NOVES-PLANTILLES_QUESTIONARI_81-19.2.pdf',
  '81/21': INTERIOR + 'ACCES-81_21/RESULTATS-1A-PROVA-I-CONV-2A/ANNEX-1_PLANTILLES-DEFINITIVES-PUBLICACIO.pdf',
  '81/23': INTERIOR + 'ACCES-81_23/RESULTATS-1A-I-PICA-CARNET-C/ANNEX1_PLANTILLES_81-23.pdf',
  '81/24': INTERIOR + 'ACCES-81_24/RESULTATS_1A_PROVA/ANNEX2_PLANTILLES_81-24_DEF.pdf',
  '81/25': INTERIOR + 'ACCES-81_25/RESULTATS_1A_I_CARNET_C/Annex-1-PLANTILLES_QUESTIONARI_81-25.pdf',
}

// ---------- Reading the tabs ----------

// Text to compare statements: lower case, no accents, only letters and digits
const normText = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 80)

// The official calls since 2016 are named 81/YY; some tabs head them with the year (2016, 2019.2)
const examKey = (e) => (/^20(1[6-9]|[2-9]\d)(\.\d)?$/.test(e) ? `81/${e.slice(2)}` : e)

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

const ANULLADA = /ANUL[·∙.]?LADA/i
// «81/25», «81/19.2 (model A)», «2009», «1998:»
const EXAM_HEADER = /^(81\/\d\d(?:\.\d)?|(?:19|20)\d\d(?:\.\d)?)\s*(?:\(model [A-Z]\))?\s*:?$/
const QUESTION = /^(\d{1,3})\s*[.\-)]?\s+(\S.*)$/
const OPTION = /^([a-eA-E])\s*\)\s*(.*)$/

// The exam of a line of answers: «81/21 (model A)» → 81/21, «76/09 (model B)» → 2009, «2005 (model B)» → 2005
const examOfLabel = (label) => {
  const l = label.trim()
  let m = l.match(/^81\/(\d\d(?:\.\d)?)/)
  if (m) return `81/${m[1]}`
  m = l.match(/^\d+\/(\d\d)(?:\.(\d))?\b/)
  if (m) return examKey(`${Number(m[1]) >= 90 ? 19 : 20}${m[1]}${m[2] ? `.${m[2]}` : ''}`)
  m = l.match(/^((?:19|20)\d\d(?:\.\d)?)/)
  return m ? examKey(m[1]) : null
}

// «4A, 6A, 59 ANUL·LADA, 103 impugnada (hauria de ser la B)» → { 4: {clau:'A'}, 59: {anullada:true}, 103: {...} }
const parseAnswers = (list) => {
  const out = {}
  for (const part of list.split(/[,;]/)) {
    const m = part.trim().match(/^(\d{1,3})\s*(.*)$/)
    if (!m) continue
    const rest = m[2].trim().replace(/\.$/, '')
    if (ANULLADA.test(rest)) out[m[1]] = { anullada: true }
    else if (/^[A-E]$/i.test(rest)) out[m[1]] = { clau: rest.toUpperCase() }
    else if (rest) {
      // «impugnada (hauria de ser la B)»: challenged; the letter it should be, when the note says it
      const clau = rest.match(/\b(?:hauria de ser|és)\s+(?:la\s+)?([A-E])\b/i)?.[1]
      out[m[1]] = clau ? { clau: clau.toUpperCase(), nota: rest } : { anullada: true, nota: rest }
    }
  }
  return out
}

// One tab → its questions (with the answers of its RESPOSTES blocks)
const parseTab = (rows) => {
  // The text of a row: its first non-empty cell (the sheet keeps one column; others hold copies or stray marks)
  const lines = rows.map((r) => r.find((c) => c.trim())?.trim() ?? '').filter(Boolean)
  const preguntes = []
  const pendents = [] // [{ exam, valid, answers }] to apply when the group ends
  let group = [] // questions of the current group of exams (up to its RESPOSTES block)
  let valid = true
  let exam = null
  let q = null
  let inAnswers = false
  const closeGroup = () => {
    pendents.push({ group, answers: answersOfGroup })
    group = []
    answersOfGroup = {}
  }
  let answersOfGroup = {}
  for (const line of lines) {
    if (/^PREGUNTES V[AÀ]LIDES/i.test(line) || /^FORA DE L.ACTUAL TEMARI/i.test(line)) {
      if (group.length || Object.keys(answersOfGroup).length) closeGroup()
      valid = /^PREGUNTES/i.test(line)
      inAnswers = false
      exam = null
      q = null
      continue
    }
    // The heading of the answers block (once it is «PREGUNTES» by mistake): the lines themselves say it
    if (/^(RESPOSTES|PREGUNTES)\s*:?$/i.test(line)) {
      q = null
      continue
    }
    // «81/25: 4A, 6A», «76/09 (model B): 7C»: answers of the group of exams above
    const a = line.match(/^([^:]{2,40}):\s*(\d{1,3}\s*(?:[A-E]|ANUL|impug).*)$/i)
    const ex = a && examOfLabel(a[1])
    if (ex) {
      answersOfGroup[ex] = { ...(answersOfGroup[ex] ?? {}), ...parseAnswers(a[2]) }
      inAnswers = true
      q = null
      continue
    }
    if (inAnswers) {
      // Something else after the answers: a new group of exams starts
      inAnswers = false
      closeGroup()
    }
    const h = line.match(EXAM_HEADER)
    if (h) {
      exam = examKey(h[1])
      q = null
      continue
    }
    const o = line.match(OPTION)
    if (o && q) {
      q.opcions.push({ clau: o[1].toUpperCase(), text: o[2].trim() })
      continue
    }
    const n = line.match(QUESTION)
    if (n && exam && (!q || q.opcions.length >= 2)) {
      q = { examen: exam, num: Number(n[1]), enunciat: n[2].trim(), opcions: [], valida: valid }
      group.push(q)
      continue
    }
    // A line that continues the statement or the last option (cells split by the sheet)
    if (q && !q.opcions.length) q.enunciat += `\n${line}`
    else if (q) q.opcions[q.opcions.length - 1].text += `\n${line}`
  }
  closeGroup()
  for (const { group: g, answers } of pendents) {
    for (const p of g) {
      const a = answers[p.examen]?.[p.num]
      preguntes.push({ ...p, ...(a ?? {}) })
    }
  }
  return preguntes
}

// ---------- Official answer keys ----------

const pdfText = (file) => {
  const r = spawnSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  if (r.error)
    throw new Error('Cal pdftotext (paquet poppler-utils) per llegir les plantilles oficials, o --sense-oficials')
  return r.stdout
}

// Model A is the first «number letter» pair of every row of the key
const parseKey = (text) => {
  const key = {}
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*(\d{1,3})\s+([A-E]|ANUL[·∙.]?LADA)\b/i)
    if (m && !(m[1] in key)) key[m[1]] = ANULLADA.test(m[2]) ? { anullada: true } : { clau: m[2].toUpperCase() }
  }
  return key
}

// web.archive.org answers 429 to quick repeated calls: wait and try again
const download = async (url, exam) => {
  for (let intent = 0; ; intent++) {
    const res = await fetch(url)
    if (res.ok) return Buffer.from(await res.arrayBuffer())
    if ((res.status !== 429 && res.status < 500) || intent >= 4)
      throw new Error(`${exam}: ${res.status} en baixar la plantilla oficial (${url})`)
    const wait = 5000 * 2 ** intent
    console.warn(`  ${exam}: ${res.status}, reintent en ${wait / 1000} s`)
    await new Promise((r) => setTimeout(r, wait))
  }
}

const officialKeys = async () => {
  const dir = join(DADES, 'plantilles')
  mkdirSync(dir, { recursive: true })
  const keys = {}
  for (const [exam, url] of Object.entries(PLANTILLES)) {
    const file = join(dir, `${exam.replace('/', '-')}.pdf`)
    if (!existsSync(file)) writeFileSync(file, await download(url, exam))
    keys[exam] = parseKey(pdfText(file))
    if (Object.keys(keys[exam]).length < 50)
      throw new Error(`${exam}: la plantilla oficial no s'ha pogut llegir (${file})`)
  }
  return keys
}

// ---------- Build ----------

const index = JSON.parse(readFileSync(join(DADES, 'index.json'), 'utf8'))
const keys = OFICIALS ? await officialKeys() : {}
const informe = { duplicades: [], discrepancies: [], confirmades: 0, ambigues: [] }

// 1. Every question of every tab. A question may be in several tabs (it belongs to several temes): it stays in each
//    one, once.
const parsed = []
for (const tab of index.pestanyes) {
  if (!tab.fitxer || /^TOTS ELS TEMES$/i.test(tab.nom)) continue
  const vistes = new Set()
  const preguntes = []
  for (const p of parseTab(parseCsv(readFileSync(join(DADES, tab.fitxer), 'utf8')))) {
    const key = `${p.examen}#${p.num}|${normText(p.enunciat)}`
    if (vistes.has(key)) {
      informe.duplicades.push(`${tab.nom}: ${p.examen} #${p.num}`)
      continue
    }
    vistes.add(key)
    preguntes.push(p)
  }
  parsed.push({ tab, preguntes })
}

// 2. Ids: exam and number. Two different questions with the same exam and number (the sheet mislabels some) get
//    their own ids, and the official key is not applied to them: it can't say which one it is about.
const textsOf = {}
for (const { preguntes } of parsed)
  for (const p of preguntes) (textsOf[`${p.examen}#${p.num}`] ??= new Set()).add(normText(p.enunciat))
const idOf = (p) => {
  const base = `${p.examen.replace('/', '-')}-${p.num}`
  const texts = [...textsOf[`${p.examen}#${p.num}`]]
  return texts.length > 1 ? `${base}~${texts.indexOf(normText(p.enunciat)) + 1}` : base
}

// 3. Answers: the sheet's, checked against the official key when there is one (the official one wins)
const pestanyes = parsed.map(({ tab, preguntes }) => ({
  id: tab.gid,
  nom: tab.nom,
  tema: tab.nom.match(/^T?\s*(\d+)/)?.[1] ?? null,
  preguntes: preguntes.map((p) => {
    const id = idOf(p)
    const ambigua = id.includes('~')
    const oficial = ambigua ? undefined : keys[p.examen]?.[p.num]
    let { clau, anullada } = p
    let font = clau || anullada ? 'full' : undefined
    if (ambigua && keys[p.examen]) informe.ambigues.push(`${p.examen} #${p.num} (${tab.nom})`)
    if (oficial) {
      const same = (oficial.anullada && anullada) || (oficial.clau && oficial.clau === clau)
      if (same) informe.confirmades++
      else
        informe.discrepancies.push(
          `${p.examen} #${p.num} (${tab.nom}): full ${anullada ? 'anul·lada' : (clau ?? '—')}, oficial ${oficial.anullada ? 'anul·lada' : oficial.clau}`
        )
      clau = oficial.clau
      anullada = oficial.anullada
      font = 'oficial'
    }
    return {
      id,
      examen: p.examen,
      num: p.num,
      enunciat: p.enunciat,
      opcions: p.opcions,
      ...(clau && !anullada ? { correcta: clau } : {}),
      ...(anullada ? { anullada: true } : {}),
      ...(font ? { font } : {}),
      ...(p.valida ? {} : { fora_temari: true }),
      ...(p.nota ? { nota: p.nota } : {}),
    }
  }),
}))

writeFileSync(
  OUT,
  JSON.stringify(
    {
      format: FORMAT,
      version: VERSION,
      titol: index.titol,
      full: index.full,
      generat: new Date().toISOString(),
      pestanyes,
    },
    null,
    1
  ) + '\n'
)

const totes = [...new Map(pestanyes.flatMap((t) => t.preguntes).map((p) => [p.id, p])).values()]
const n = (f) => totes.filter(f).length
const compartides = pestanyes.reduce((s, t) => s + t.preguntes.length, 0) - totes.length
const malformades = totes.filter(
  (p) => p.opcions.length < 2 || (p.correcta && !p.opcions.some((o) => o.clau === p.correcta))
)
console.log(`${totes.length} preguntes a ${pestanyes.length} pestanyes (${compartides} en més d'una) → ${OUT}`)
console.log(
  `  amb resposta: ${n((p) => p.correcta)} (de la plantilla oficial: ${n((p) => p.font === 'oficial' && p.correcta)})`
)
console.log(
  `  anul·lades: ${n((p) => p.anullada)}, sense resposta: ${n((p) => !p.correcta && !p.anullada)}, fora del temari: ${n((p) => p.fora_temari)}`
)
console.log(
  `  plantilles oficials: ${informe.confirmades} coincideixen amb el full, ${informe.discrepancies.length} no (mana l'oficial)`
)
for (const d of informe.discrepancies) console.log(`    ${d}`)
if (informe.ambigues.length)
  console.log(`  mateix examen i número, preguntes diferents (resposta del full): ${informe.ambigues.join('; ')}`)
if (informe.duplicades.length) console.log(`  repetides a la mateixa pestanya: ${informe.duplicades.join('; ')}`)
if (malformades.length)
  console.log(`  amb opcions estranyes: ${malformades.map((p) => `${p.examen} #${p.num}`).join(', ')}`)
