# Òptim API: how it works and how the app uses it

How the Tests feature talks to Òptim (`bombers.optimacademia.cat`): the calls it makes, what Òptim answers, and how
the questions of a test are chosen. It is meant for analysing the integration and planning improvements.

This is Òptim's **private, unofficial** API: the same one its own web app uses. It is not documented and it can
change at any time. Everything here was observed on 2026-12-14, with read-only calls (GET) to the user's own account.
**No write call (POST) was ever made to the account**, so the write calls in §6 match what Òptim's own front end
sends, but have not been tried from this app.

Code: `src/services/tests/providers/optim.ts` (the adapter), `src/components/Tests/mapping.ts` (syllabus
mapping), `src/services/api.ts` (`tests.*`: building tests and sending results), `src/services/tests/outbox.ts`
(results waiting to be sent).

---

## 1. Basics

| | |
|---|---|
| Base URL | `https://bombers.optimacademia.cat/api/` (`TESTS.OPTIM_API`) |
| Style | PHP scripts, with the operation in the query string: `questions.php?action=fetch&…` |
| Format | JSON in and out (`Content-Type: application/json` on POST) |
| Auth | `Authorization: Bearer <token>` |
| CORS | `Access-Control-Allow-Origin: *`, `Authorization` allowed, so the browser can call it directly with no proxy |
| Timeout | 20 s per call (`TESTS.OPTIM_TIMEOUT_MS`) |

**The token** is the session id of Òptim's PHP session. It is the same value as the `PHPSESSID` /
`optim_sso_token` cookies of the website, and `auth.php?action=check` returns it as `token`. This is what the app
stores (encrypted in sync, never in backups).

**Cloudflare** is in front of the API. Clients that don't look like a browser (Python `urllib`, for example) get
`403` with the body `error code: 1010` before reaching PHP. The app runs in a browser, so this never affects it.
For scripts that analyse the API, use a real browser (Playwright), as was done here.

**Errors come as HTTP 200.** Òptim rarely uses HTTP status codes. Seen so far:

| Situation | Answer |
|---|---|
| No session / expired session on a data endpoint | `200 {"error": "No autoritzat"}` |
| No session on `auth.php?action=check` | `200 {"logged": false, "has_access": false}` |
| Wrong email or password on login | `200 {"success": false, "message": "Credencials incorrectes"}` |
| Cloudflare block | `403`, `text/plain`, `error code: 1010` |

How the adapter turns these into the app's error codes (`TestProviderErrorCode`):

| Condition | Code | What the user sees / what happens |
|---|---|---|
| `fetch` throws (no network, timeout) | `network` | "no connection"; results stay pending and are retried |
| HTTP 401 / 403 | `auth` | "connect again" |
| `{"error": "...autoritz..."}` (HTTP 200) | `auth` | same |
| `check` with `logged: false` | `auth` | same |
| `check` with `has_access: false` | `access` | "your account has no access" |
| Login with `success: false` | `credentials` | "wrong email or password" |
| HTTP 429 | `rate_limit` | retried later |
| HTTP ≥ 500 | `network` | retried later |
| Not JSON, or JSON that doesn't match the expected shape | `format` | "Òptim seems to have changed" |
| POST with `success: false` or another `error` | `unknown` | sending marked `error`, the user can retry |

---

## 2. Session

### `GET auth.php?action=check`

Checks a token and tells who it belongs to. The app calls it on connect (both ways) and from `check()`.

```jsonc
{
  "logged": true,
  "has_access": true,              // false: account without a plan that includes the app
  "token": "<the session token>",
  "is_impersonating": false,
  "impersonated_user": null,
  "has_simulacre_discount": false,
  "user": {
    "id": 0,                       // numeric user id
    "name": "…", "email": "…", "username": "…", "phone": "…",
    "role": "student",
    "anonymous": false,
    "avatar": "",
    "products": [],
    "access_type": "teoric",
    "subscription_status": "active",
    "subscription_platform": "teoric",
    "subscription_plan": "teoric",
    "subscription_product_id": null,
    "subscription_order_id": null,
    "plan_name": "Alumne Curs Teòric (App inclosa)",
    "subscription_expires_at": null,
    "is_student": true,
    "has_simulacre_discount": false
  },
  "pricing_plans": [ /* 3 subscription plans (1, 3, 6 months) with prices and store ids */ ]
}
```

The app keeps only `user.name`, `user.email` and `user.plan_name` (shown in Ajustos → Tests).

### `POST auth.php?action=login`

Body: `{"email": "…", "password": "…"}`.

- Wrong credentials: `{"success": false, "message": "Credencials incorrectes"}` (verified with a made-up address).
- Right credentials: **not verified**. The adapter takes the token from `token` or `session_token` and then calls
  `check`. If the good answer uses another name, login fails with `format` and the user can still connect with the
  session code (the fallback in the connect dialog).
- People who log in with Google can't use this: Òptim's SSO only redirects back to its own site. For them, the
  connect dialog asks them to open `auth.php?action=check` while logged in and paste the `token` value.

### `GET auth.php?action=logout`

Closes the session on Òptim. Used by "Desconnecta → A tots els dispositius". "Només aquest dispositiu" doesn't call
it: the other devices keep the same session.

---

## 3. The syllabus: `GET questions.php?action=get_content_tree`

```jsonc
{
  "success": true,
  "tree": [
    {
      "section_id": 597, "section_code": "1.1", "section_name": "Introducció i estructura",
      "theme_id": 91,    "theme_code": "1",     "theme_name": "CE i EAC",
      "block_id": 8,     "block_code": "A",     "block_name": "Bloc A",
      "question_count": 6
    }
    // … 245 sections in total
  ],
  "custom_questions_count": 0
}
```

It is a flat list: one row per **section** (apartat), each with its tema (`theme`) and block. There are 245 sections
in 34 temes, and Òptim's 34 temes match ours one to one by number.

**What the adapter builds** (`seccionsOf`): a tree of `Node`s with summed counts:

| Node id | Level | Parent | Count |
|---|---|---|---|
| `b:<block_id>` | `bloc` | none | sum of its sections |
| `t:<theme_id>` | `tema` | `b:…` | sum of its sections |
| `s:<section_id>` | `apartat` | `t:…` | `question_count` |

The tree is kept in memory for 10 minutes per token (`TESTS.OPTIM_ARBRE_TTL_MS`). Each new test asks for it at most
once in that time.

### Mapping Òptim's sections to our syllabus (`mapping.ts`)

Every question has to land on one of **our** temes and, when possible, one of our apartats. That is what the
statistics, the paquet and the errors queue use. The mapping is stored in the `tests` config, synced, as
`correspondencia.optim[<node id>]`. It holds one entry per Òptim section:

- `{ tema_id, row_id }`: an apartat of ours;
- `{ tema_id }`: the tema only;
- `null`: "don't use this section";
- with `manual: true`: set by hand in Ajustos → Tests → Temari. The automatic proposal never changes it.

The automatic proposal runs again every time a test is created, so new sections or a changed syllabus get mapped:

1. **Tema**: the number in `theme_code` equals the number in our tema's code (`T11` ↔ `11`). A section whose tema
   doesn't match stays unmapped, and its questions can't be asked.
2. **Apartat**: the first number of `section_code` (`11.5` → `5`) equals our apartat's number. Otherwise, the
   apartat whose title shares the most words with `section_name` (word overlap ≥ 0.5). Otherwise, the tema only.

Result with the current data: of 245 sections, 240 land on an apartat and 5 on the tema only (T13 Hidràulica, where
Òptim has more sections than we have apartats). None is left unmapped. Apartat counts that differ: T1 (9 sections
vs 4 apartats), T2 (28 vs 9), T13 (6 vs 1).

---

## 4. Getting questions: `GET questions.php?action=fetch`

| Parameter | Values |
|---|---|
| `count` | how many questions |
| `content_type` | `General` (whole syllabus), `Tema`, `Apartat` |
| `content_ids` | comma-separated ids: `theme_id`s for `Tema`, `section_id`s for `Apartat`; empty for `General` |

The answer is a JSON **array**:

```jsonc
[
  {
    "id": 17717,
    "statement": "Quina naturalesa té la suspensió de funcions dins la relació de servei?",
    "options": {
      "A": "És un permís retribuït vinculat a la conciliació.",
      "B": "És una modalitat de promoció professional.",
      "C": "És una situació administrativa del funcionari sancionat.",
      "D": "És un sistema ordinari de provisió de llocs."
    },
    "correct": "C",
    "explanation": "La suspensió altera temporalment la situació administrativa…",
    "difficulty": "Bàsic",
    "block": "Bloc A",
    "theme": "Funció pública",                       // tema NAME, not its id
    "section": "Suspensió de funcions/ocupació",     // section NAME, not its id
    "isSaved": 0,                                    // bookmarked on Òptim (0/1)
    "isAnswered": 0,                                 // answered before on Òptim (0/1)
    "isCustom": 0
  }
]
```

Without a session: `{"error": "No autoritzat"}` (HTTP 200).

### Observed behaviour

- **Random order.** Each call returns a different sample.
- **Capped at what exists.** Asking 50 from a section with 1 question returns 1. No error, just fewer questions.
- **No upper limit seen on `count`.** Asking 400 from the biggest section (400 questions) returned all 400, all
  distinct. So `count = question_count` on one section returns the whole section in one call (used by §9).
- **Several sections in one call aren't split evenly.** Asking 8 from two sections that have 12 and 3 questions
  returned 6 + 2. It looks like a random draw from the pooled questions.
- `General` with `count=30` returned questions from 18 different temes.
- `content_type=Tema` also works (the app doesn't use it).
- `question_count` in the tree matches what `fetch` returns for the section (checked on the first sections).
- The question **has no `section_id` or `theme_id`**: only the names.

### What the app does with them (`preguntaOf`)

- `id` → `"optim:<id>"`, so it never clashes with other providers.
- `statement`, `options`, `explanation`: HTML and entities are turned into plain text (`DOMParser`, nothing runs;
  `<br>` becomes a line break).
- `options` are sorted by key (A, B, C, D…). Empty options are dropped. A question with fewer than 2 options, or
  whose `correct` isn't one of the keys, makes the whole answer `format`.
- `difficulty` is kept. `block`, `isSaved`, `isAnswered` and `isCustom` are **ignored**.
- **Section**: since the question has only names, the adapter finds the section in the cached tree with the same
  `theme_name` + `section_name` (case-insensitive, without HTML). It prefers one of the requested sections when
  several have the same names. If no section matches, it falls back to the tema node (`t:…`), and if the tema
  doesn't match either, the node is empty and the question has no tema in our syllabus.

---

## 5. How a test is put together (app side)

`tests.crear(setup)` in `src/services/api.ts`:

1. **Scope → Òptim sections.** For a scope of temes or apartats, the app takes every Òptim section whose mapping
   falls inside it (`nodesOfAbast`). For "Tot el temari", it sends no ids (`content_type=General`). A scope with no
   mapped section asks Òptim nothing.
2. **Available questions**: the sum of `question_count` of those sections (`disponiblesOf`). This is the number
   shown under each provider in "Nou test".
3. **Several temes → equal share per tema** (`repartirIgual`). Each tema gets the same number of questions, capped
   by what it has; the rest goes to the others. That way every tema in a paquet test reaches the minimum needed to
   count (default 5). For that, each tema is asked in its own call.
4. **Several providers → share proportional to what each has** (`repartir`), for example Òptim + "Les meves
   preguntes".
5. **One call per (tema, provider)**: `fetch` with `content_type=Apartat` and the section ids.
6. Each question is **copied** to the device (`test_preguntes` store, synced), so the test can be resumed and
   reviewed offline and the statistics never depend on Òptim.
7. Each answer slot stores the tema and apartat **at that moment** (`ubicacioOf`, using the mapping). Changing the
   mapping later doesn't move old answers.
8. Everything is shuffled together.

**Reviews of errors or saved questions** (`origen: 'errors' | 'desades'`) don't call Òptim at all. They use the
copies already on the device.

---

## 6. Sending results back (writes: not tried from this app yet)

Only when "Envia també els resultats a Òptim" is on (default on). When a test ends, it is marked `pendent` for
Òptim and its id goes into this **device's** outbox (`localStorage`, not synced, so two devices never send the same
test). The outbox is sent:
- right after finishing;
- when the app opens;
- when the connection comes back;
- every 5 minutes.

`network`, `rate_limit` and `auth` keep it pending. Any other error marks it `error`, and the result screen offers
"Torna-ho a enviar". Only Òptim's own questions of the test are sent.

### `POST tests.php?action=save`

```jsonc
{
  "correctCount": 6,
  "incorrectCount": 3,
  "blankCount": 1,
  "totalCount": 10,
  "score": "5.25",             // string, Òptim's rule: (right − wrong/4) / total × 10, minimum 0
  "details": [
    {
      "question": { "id": 17717, "statement": "…", "options": { "A": "…" }, "correct": "C", "explanation": "…" },
      "userAnswer": "B",       // null = blank
      "isCorrect": false
    }
  ],
  "timeUsed": 312,             // seconds, sum of the time on Òptim's questions
  "mode": "test",              // "test" or "pràctica" (with the accent, as Òptim's front sends it)
  "isConsolidatedReview": false,
  "isErrorReview": false,      // true for a review of errors
  "isSavedReview": false       // true for a review of saved questions
}
```

The score sent always follows Òptim's rule, whatever scoring the user set in Ajustos (that one is only for this app).

### `POST errors.php?action=update_review`

`{"question_id": 17717, "is_correct": true}`, sent once per question after an **errors review**, so Òptim's own
errors queue stays in step.

### `POST questions.php?action=toggle_saved`

`{"question_id": 17717}`. It toggles and answers with `isSaved`. To set a definite state, the adapter toggles, reads
`isSaved` and toggles again if it ended the wrong way. Used when the user bookmarks a question, only with sending on.
It is best effort: if it fails, the question stays saved here.

### `POST questions.php?action=report_error`

`{"question_id": 17717, "comment": "…"}`. From "Avisa d'un error" on a corrected question. It is sent right away
(not through the outbox), and a failure is shown to the user.

Every write is considered failed if the answer has `success: false` or an `error` field.

---

## 7. Other endpoints seen (not used)

| Endpoint | Observed answer |
|---|---|
| `GET errors.php?action=get_count` | `{"count": 0}` |
| `GET errors.php?action=get_pending` | array (empty for this account) |
| `GET errors.php?action=get_saved` | array (empty) |
| `GET errors.php?action=get_dashboard` | seen in the front end, not sampled |
| `GET tests.php?action=get_history` | `{"success": true, "tests": []}` |
| `GET stats.php` | empty string (`""`) for this account |
| `simulations.php`, `user_plan.php`, `custom_questions.php` | seen in the front end, not sampled |

---

## 8. Limits and ideas for improvement

**How questions are chosen**
- **Repeated questions.** `fetch` has no "exclude these ids" parameter, so a question can come back in the next test.
  The adapter accepts `excloure` but can only filter what it receives. Ideas: ask for a few more and drop the ones
  just seen, or prefer `isAnswered: 0` (the field is there and currently ignored).
- **Shortfalls aren't topped up.** If a tema has fewer questions than its share, the test comes out shorter. Ideas:
  move the missing ones to the other temes, or make a second call.
- **Uneven split inside a tema.** Within one tema, sections are drawn at random (6 + 2 in the sample). If apartat
  balance matters, ask per section with a share each, at the cost of more calls.
- **Weighting.** Nothing favours weak apartats yet. The local statistics (% per apartat) and the errors queue could
  weight the draw.

**Mapping a question to its section**
- It relies on matching **names**, because the question has no `section_id`. Two sections with the same name in the
  same tema, or a renamed section, break it (the question falls back to the tema). Asking Òptim to add `section_id`
  to `fetch` would remove the guess.
- Sections with no tema match are skipped silently. The "Temari" screen shows them, but nothing warns about them.

**Two-way data**
- Òptim's errors (`get_pending`) and saved questions (`get_saved`) aren't imported. Our queue only knows the errors
  made **here**. They could be merged on connect.
- Òptim's test history (`get_history`) could be imported so the statistics include tests done in Òptim's app.
- `custom_questions_count` suggests Òptim lets users write their own questions. They could come through as well.

**Robustness**
- Login with email and password is still unverified with a real account (only the session code is verified).
- The write calls (§6) haven't been tried from this app. The first real send should be watched (result screen →
  "Enviat a Òptim" or the error shown).
- The API can change without notice. The adapter checks the shape of every answer, so a change shows up as `format`
  ("Òptim seems to have changed") and doesn't break the rest of the app. Tests and statistics already done stay.

**Etiquette**
- The app: one `fetch` per tema per test, and the tree at most every 10 minutes: about the same load as Òptim's own
  app. Only questions actually asked are stored, on the user's own devices.
- The bulk download (§9) is a separate, manual script, slowed down on purpose. Òptim's terms may not allow it: run it
  rarely, and keep the file to yourself.

---

## 9. Downloading the whole bank: `descarrega.mjs`

A script in this folder downloads every question into one JSON file, so they can be analysed or, later, used offline.
**Not used by the app yet**: there is no importer, by choice, until it's decided how the bank should be handled.

```sh
read -s OPTIM_TOKEN; export OPTIM_TOKEN      # the session token (the `token` of auth.php?action=check)
node integracions/optim/descarrega.mjs       # [--out <file>] [--pausa 2500] [--limit N]
```

**How it works**
- Reads `get_content_tree`, then one `fetch` per section with `content_type=Apartat` and `count=question_count`. One
  call brings the whole section (see §4). If a call brings fewer, it calls again (up to 6 times) while new ids keep
  coming.
- **Rate limit**: 2.5 s between calls plus up to 50 % random (`--pausa`), so about 230 calls in roughly 12 minutes.
  Network errors, 429 and 5xx: retried up to 5 times, waiting twice as long each time. An expired session stops it.
- **Only GET**: any other request to Òptim aborts the script.
- Runs inside headless Chromium (Playwright), because Cloudflare blocks non-browser clients (§1).
- **Resumable**: the file is written after each section. Running it again skips the sections already done. To fetch a
  section again, delete its entry in `seccions`.

**Output**: `integracions/optim/dades/preguntes.json` (git-ignored), about 5 MB for the 7,197 questions (first full run: 2026-12-14, 232 sections with questions, all complete, no retries, ~13 minutes). Every question has `difficulty: "Bàsic"`, so that field says nothing yet.

```jsonc
{
  "format": "bombers-app/optim-banc",
  "version": 1,
  "proveidor": "optim",
  "font": "https://bombers.optimacademia.cat/api/",
  "descarregat": "2026-12-14T…",       // first run
  "actualitzat": "2026-12-14T…",       // last section written
  "arbre": [ /* the rows of get_content_tree, as they come (§3) */ ],
  "seccions": { "597": { "esperades": 6, "obtingudes": 6, "data": "…" } },   // per section_id
  "preguntes": [
    {
      "id": 17717, "statement": "…", "options": { "A": "…", "B": "…" }, "correct": "C", "explanation": "…",
      "difficulty": "Bàsic", "block": "Bloc A", "theme": "Funció pública", "section": "…", "isCustom": 0,
      "section_id": 597, "theme_id": 91, "block_id": 8    // added by the script: fetch doesn't return them
    }
  ]
}
```

- Questions are kept as Òptim sends them (HTML included), so nothing is lost. Converting to plain text belongs to
  whoever imports them, like `preguntaOf` does.
- `isSaved` and `isAnswered` are dropped: they are the user's state at download time, not part of the question.
- `section_id` comes from the section that was asked, so it is **exact**, unlike the name matching of §4.

**Ideas for using it** (not decided)
- An offline bank for the Òptim provider: tests without network, no repeats (pick what wasn't asked lately), weighted
  by weak apartats. Ids stay `optim:<id>`, so statistics, errors and saved questions stay the same, and results can
  still be sent to Òptim when back online.
- Exact mapping: `section_id` of each question instead of guessing by name.
- Analysis: questions per apartat compared with our syllabus, difficulty per tema, duplicates.
- Not in Dropbox sync as is (5 MB on every sync): imported per device, or kept as a separate file.
