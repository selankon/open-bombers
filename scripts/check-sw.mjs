// Sanity check of the generated service worker, run after `yarn build`.
// Workbox throws `add-to-cache-list-conflicting-entries` when the precache list has the same URL with two
// different revisions. In the built sw.js that error is swallowed, so the worker activates without caching
// anything and the app silently stops working offline. This makes CI fail instead.
import fs from 'fs'
import path from 'path'

const outDir = process.env.BUILD_PATH || 'dist'
const swPath = path.join(outDir, 'sw.js')
const fail = (msg) => {
  console.error(`✗ ${swPath}: ${msg}`)
  process.exit(1)
}

if (!fs.existsSync(swPath)) fail('not found (run `yarn build` first)')
const match = fs.readFileSync(swPath, 'utf8').match(/precacheAndRoute\((\[.*?\])\s*,\s*\{/s)
if (!match) fail('precache manifest not found')

const entries = new Function(`return ${match[1]}`)()
const revisions = new Map()
const conflicts = []
for (const { url, revision = null } of entries) {
  if (revisions.has(url) && revisions.get(url) !== revision) conflicts.push(url)
  revisions.set(url, revision)
}

if (conflicts.length) fail(`same URL precached with different revisions:\n  ${conflicts.join('\n  ')}`)
if (!revisions.has('index.html')) fail('index.html is not precached, the app would not open offline')
console.log(`✓ ${swPath}: ${revisions.size} precached URLs, no conflicts`)
