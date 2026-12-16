# Past exams: questions from previous Bombers access exams

A Google Sheets spreadsheet, "RECOPILACIÓ PREGUNTES D'ACCÉS GENERALITAT", that collects the questions of past
Generalitat Bombers access exams, sorted by syllabus tema: one tab per tema (statement plus options a–d) and a summary
tab with valid / not valid question counts per tema. It is shared with named accounts only, so reading it needs a
Google session with access.

There is no adapter in the app yet: this folder only downloads the questions for analysis.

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
| `html/NN.html` | The tab as Google renders it, with formatting. The CSV loses bold and colours, so if the right answer is marked that way, it can be read from here |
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

Column B (sometimes others) holds, top to bottom: a title (`PREGUNTES VÀLIDES 81/26`), the tema name, a
year/exam tag (`81/25`), then each question as one row with `NN. statement` and four rows `a) …` to `d) …`.
Questions marked not valid sit in a later block of the same tab. Roughly 5 rows per question: `T9: FÍSICA`, the
largest, has 131 questions in 732 rows.
