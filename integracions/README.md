# Integrated apps

Notes and tools for the external apps that bombers-app talks to: one folder per app. The app code itself lives in
`src/services/tests/providers/` (one adapter per test provider). This folder is for what sits around it: how each
app's API works, and scripts to analyse it or download from it.

| App | Folder | What it gives | Adapter |
|---|---|---|---|
| Òptim (`bombers.optimacademia.cat`) | [`optim/`](optim/) | Test questions, results sent back, saved questions, error reports | `src/services/tests/providers/optim.ts` |
| Past exams (Google Sheets, shared by name) | [`examenes-pasados/`](examenes-pasados/) | Questions from previous access exams, with their answers, as a file to import | `src/services/tests/providers/examens.ts` |

## Layout of an app folder

| File | Content |
|---|---|
| `API.md` | How the app's API works: calls, real responses (personal data removed), errors, limits, improvement ideas |
| `*.mjs` | Scripts (run with `node`, from the repo root) |
| `dades/` | Data downloaded by the scripts. **Git-ignored**: it can be paid content or personal data, so it never goes in the repo |

## Adding an app

1. Create `integracions/<app>/` with an `API.md` written from real, read-only calls.
2. For test questions, write an adapter in `src/services/tests/providers/` and register it in
   `src/services/tests/registry.ts`.
3. Add a row to the table above.
