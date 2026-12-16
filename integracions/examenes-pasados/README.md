# Past exams: questions from previous Bombers access exams

A Google Sheets spreadsheet, "RECOPILACIÓ PREGUNTES D'ACCÉS GENERALITAT", that collects the questions of past
Generalitat Bombers access exams, sorted by syllabus tema: one tab per tema (statement plus options a–d) and a summary
tab with valid / not valid question counts per tema. It is shared with named accounts only, so reading it needs a
Google session with access.

The app uses them through the **«Exàmens anteriors»** test provider (`src/services/tests/providers/examens.ts`): two
scripts turn the sheet into one file, and you import that file in the app. Nothing of the sheet goes into the repo.

1. `descarrega.mjs` downloads every tab as CSV (needs your Google session).
2. `banc.mjs` reads the tabs, takes the answers from the sheet, checks them against the official answer keys and
   writes `dades/examens.json`.
3. In the app: Ajustos → Tests → Exàmens anteriors → «Importa el fitxer». Once is enough: the sync takes it to the
   other devices (one record per tab, store `test_examens`).

Everything here was observed on 2026-12-16, with read-only calls (GET).

## Download: `descarrega.mjs`

```sh
# Recommended: cookies.txt exported from the browser where the sheet opens (google.com cookies, accounts.google.com included)
node integracions/examenes-pasados/descarrega.mjs --cookies ~/cookies-google.txt --proxy socks5h://localhost:8123

# Alternative: paste the Cookie header of a docs.google.com request (DevTools → Network → Request headers)
read -s GSHEETS_COOKIE; export GSHEETS_COOKIE
node integracions/examenes-pasados/descarrega.mjs --proxy socks5h://localhost:8123
```

| Option | Default | |
|---|---|---|
| `--cookies <file>` | | Netscape `cookies.txt`. Copied to a temporary jar, the file itself is never changed |
| `GSHEETS_COOKIE` (env) | | Pasted `Cookie` header, used when `--cookies` is not given |
| `--proxy <url>` | `GSHEETS_PROXY` env | Any proxy curl understands. Use the same network as the browser |
| `--compte <n>` | `0` | `authuser` index: which signed-in Google account to use |
| `--full <id or URL>` | the sheet above | Another spreadsheet with the same layout |
| `--out <dir>` | `dades/` | Output folder |
| `--pausa <ms>` | `1000` | Wait between calls |

Output (in `dades/`, git-ignored: it is someone else's material, keep it local):

| File | Content |
|---|---|
| `NN_<tab>.csv` | One per tab, in sheet order, every cell quoted. Empty tabs are not saved |
| `html/NN.html` | The tab as Google renders it, with formatting (not used: the answers are in the text, see below) |
| `index.json` | Sheet id and title, download time, and per tab: `gid`, name, file, rows and where the CSV came from (`gviz` or `htmlview`) |

## How it works

### Session

- **Cookies from `docs.google.com` alone are not enough.** Without a fresh docs session Google redirects to
  `accounts.google.com/ServiceLogin`, which needs that host's own cookies to send you back signed in. The
  `.google.com` cookies alone also end on the sign-in page. With every `*.google.com` cookie it works, which is why
  `--cookies` with a full export is the recommended way. A pasted `Cookie` header may work while the docs session
  cookies in it are still alive (the tab is open), but this was not verified.
- The script uses curl's cookie engine (`-b`/`-c` on a temporary jar), so the cookies Google sets during that
  redirect are kept for the next calls. The jar is mode 0600 in a fresh temp folder and deleted on exit.
- With several Google accounts signed in, `authuser=N` picks one. The wrong one gets `403` and a page titled
  "Acceso denegado" that names the account. A login redirect means the cookies are not valid: the script stops.
- curl, not Node's `fetch`: the sheet may only be reachable through an SSH SOCKS tunnel (`ssh -D`), and `fetch`
  can't use SOCKS.

### Endpoints (all `GET https://docs.google.com/spreadsheets/d/<id>/…`)

| Path | Use | Notes |
|---|---|---|
| `edit` | Title and tabs | Tabs are found as `[n,0,\"<gid>\",[{\"1\":[[0,0,\"<name>\"` in the page's inline data. If Google changes this, the script saves the page as `edit.html` and stops |
| `export?format=csv&gid=…` | **Not usable** | `403` "Acceso denegado" even with access: the owner turned off download / print / copy for viewers |
| `gviz/tq?tqx=out:csv&headers=0&gid=…` | CSV of one tab | Works despite the download block. `headers=0` stops it from merging rows into a header. Keeps hidden columns. **Loses cells**: each column gets one type, and cells of another type come back empty (in the summary tab it dropped the header row, the `***` marks and most `-` cells) |
| `htmlview/sheet?headers=false&gid=…` | HTML of one tab | Every visible cell as shown, with formatting. Leaves hidden columns out (tab `1: CE` has a hidden copy of question 72 in column G) |

So each tab is downloaded both ways and compared as multisets of non-empty cells: the gviz CSV is kept unless the
HTML has cells gviz lost, and then the CSV is rebuilt from the HTML. On 2026-12-16 only the summary tab
(`TOTS ELS TEMES`) needed the HTML; the 26 question tabs matched cell for cell.

### Layout of a question tab

One column (B or C; a hidden copy sometimes sits in another one) holds, top to bottom:

- `PREGUNTES VALIDES 81/26` and the tema name, then groups of exams: an exam tag (`81/25`, `81/19.2`, `2009`, `1998:`),
  and each question as `NN. statement` (sometimes split over more rows) followed by `a) …` to `d) …`.
- After each group, its answers: a `RESPOSTES` heading (once `PREGUNTES` by mistake) and one line per exam,
  `81/25: 4A, 6A, 30C.`, `81/24: 59 ANUL·LADA`, `81/19: 27 impugnada`, `76/09 (model B): 7C, 22D.`
- Then the same again under `FORA DE L'ACTUAL TEMARI 81/26 (…)`: questions of old temes that are out of the current
  syllabus.

Exam names: the official calls are `81/YY` (81/16 … 81/25; some tabs write the year instead, `2016`, `2019.2`). The
older exams are tagged with the year above the questions and with their call in the answers (`76/09` = 2009,
`41/98` = 1998). The numbers are those of the exam model the answers name (model A for the official calls).

## Bank for the app: `banc.mjs`

```sh
node integracions/examenes-pasados/banc.mjs [--dades <dir>] [--out <file>] [--sense-oficials]
```

- Reads `dades/index.json` and the tab CSVs. The summary tab is skipped.
- **Answers from the sheet**, from the `RESPOSTES` lines of each group (`impugnada` with no letter counts as annulled).
- **Checked against the official answer keys** of 81/16 … 81/25: the definitive keys Interior published (model A), as
  PDF. They are downloaded once to `dades/plantilles/` (81/16 and 81/18 from web.archive.org, which may answer 429:
  the script waits and tries again) and read with `pdftotext` (poppler-utils). **The official key wins** when they
  disagree. `--sense-oficials` skips them.
- A question in several tabs (e.g. T23 and T24) stays in each one. Two different questions with the same exam and
  number (the T15 tab reuses `2016` numbers) get ids `…~1`, `…~2` and keep the sheet's answer: the key can't say
  which one it is about.

On 2026-12-16: 1290 questions, 1245 with an answer, 34 annulled, 11 with no answer (8 out of the syllabus).
Official keys: 729 answers agree with the sheet, 21 don't (11 missing in the sheet, 8 annulled officially, 2 different
letters: 81/21 #64 and 81/18 #17). 823 can be asked in a test (answered, not annulled, in the current syllabus).

`dades/examens.json`:

```jsonc
{
  "format": "bombers-app/examens", "version": 1, "titol": "…", "full": "<sheet id>", "generat": "<ISO>",
  "pestanyes": [{
    "id": "<gid>", "nom": "T9: FÍSICA", "tema": "9",        // tema number of the syllabus, or null
    "preguntes": [{
      "id": "81-25-4", "examen": "81/25", "num": 4,
      "enunciat": "…", "opcions": [{ "clau": "A", "text": "…" }, …],
      "correcta": "A",                                     // absent when annulled or unknown
      "anullada": true, "font": "oficial" | "full", "fora_temari": true, "nota": "impugnada (…)"
    }]
  }]
}
```

The app asks only questions with `correcta`, not `anullada` and not `fora_temari`. Each tab is a node of the
provider's tree under its tema number, mapped to the whole tema (never to one apartat); combined tabs such as
`6: L.PC + 21 GESTIÓ PC` go to the first number and can be moved in «Temari».
