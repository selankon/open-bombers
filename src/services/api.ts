import { COL, DEFAULT_COLUMNS, FET } from '~components/Planificacio/columns'
import { defaultStructure } from '~components/Planificacio/structure'
import { Cells, SaveCellParams, Structure } from '~components/Planificacio/types'
import { defaultRepassosState, migrateRepassosState } from '~components/Repassos/config'
import {
  cellColumnForInstance,
  instanceId,
  instancesFromState,
  nextPendingByRow,
  parseInstanceId,
} from '~components/Repassos/logic'
import {
  AddPuntualsParams,
  IcsState,
  Instance,
  MoveSessionParams,
  RegisterStudyParams,
  RepasConfig,
  RepassosState,
  SaveTestParams,
  WeekConfig,
} from '~components/Repassos/types'
import { BackupFile } from '~components/Backup/types'
import { defaultPomodoroConfig, diaOfSessio, migrateDia, migratePomodoroConfig } from '~components/Pomodoro/logic'
import { PomodoroConfig, PomodoroDia, PomodoroSessio } from '~components/Pomodoro/types'
import { PublicacioState } from '~components/Sync/types'
import { defaultPerfil, migratePerfil, PerfilState } from '~components/Profile/types'
import { pdfById, pdfUrl } from '~components/Temari/logic'
import { ALL_TEMARI_PDFS } from '~src/data/temari-pdfs'
import {
  Recurs,
  RecursParams,
  TemariBatchResult,
  TemariPdf,
  TemariProgress,
  UpdateRecursParams,
} from '~components/Temari/types'
import { migrateRecurs, recursIdOf, recursPdfId, sortRecursos } from '~components/Temari/recursos'
import {
  BACKUP_VERSION,
  IDB_STORES,
  MAPA,
  MAPA_FILE_FORMAT,
  MAPA_FILE_VERSION,
  STORAGE_KEYS,
  TEMARI_CACHE_NAME,
  TESTS,
} from '~utils/constants'
import { DayString, IsoDay, isoDayOf, today, weekIdOf, WeekId } from '~utils/dates'
import { getBackupSlices, readSlice, registerSlice, removeSlice, writeSlice } from './storage'
import { db } from './db'
import { isCustomColor } from '~components/Mapes/colors'
import { migrateMapa, newId, resumOf } from '~components/Mapes/logic'
import {
  CustomColor,
  MapaFile,
  MapaInfoParams,
  MapaMental,
  NouMapaParams,
  SaveContentParams,
} from '~components/Mapes/types'
import { countPagines, migrateAnotacions } from '~components/Anotacions/logic'
import { AnotacionsResum, PdfAnotacions, SaveAnotacionsParams } from '~components/Anotacions/types'
import {
  CopiaCap,
  defaultDigit,
  digitsACopiar,
  fitxerId,
  isEmptyEntrada,
  migrateMemoriaRecord,
  stateFromRecords,
  suggerimentOf,
} from '~components/Memoria/logic'
import { migrateCliche, migrateLlista } from '~components/Memoria/cliches'
import {
  Cliche,
  ClichesState,
  CodiDigit,
  CopiaImatges,
  FitxerEntrada,
  Llista,
  MemoriaRecord,
  SaveClicheParams,
  SaveDigitParams,
  SaveEntradaParams,
  SaveLlistaParams,
} from '~components/Memoria/types'
import { migrateNota } from '~components/Notes/logic'
import {
  CreateNotaParams,
  Nota,
  NotaInfoParams,
  SaveNotaParams,
  SavePaginesParams,
  SetFetParams,
} from '~components/Notes/types'
import { parseCsvPreguntes } from '~components/Tests/csv'
import {
  barrejar,
  estatErrors,
  dinsAbast,
  PreguntaFallada,
  defaultTestsConfig,
  disponiblesOf,
  migrateIntent,
  migratePreguntaDesada,
  migrateTestsConfig,
  nodesOfAbast,
  repartir,
  repartirIgual,
  ubicacioOf,
} from '~components/Tests/logic'
import {
  Abast,
  Correspondencia,
  CsvImportResult,
  Intent,
  PreguntaDesada,
  ProveidorId,
  RespondreParams,
  SavePreguntaParams,
  TestsConfig,
  TestSetup,
} from '~components/Tests/types'
import { proposaCorrespondencia } from '~components/Tests/mapping'
import { comptesConnectats, credencialOf, desaCredencial, oblidaCredencial } from './tests/credentials'
import { arbreExamens, parseBanc, pestanyesExamens, ResumExamens, resumExamens } from './tests/examens'
import { afegeixOutbox, outboxIds, treuOutbox } from './tests/outbox'
import { proveidorById } from './tests/registry'
import { Compte, Node, Pregunta, TestProviderError, TestProviderErrorCode } from './tests/types'
import { canonicalJson } from './sync/merge'

/**
 * Local "API". There is no backend: every method reads and writes localStorage through the
 * registered storage slices. Methods are async and keep the shape of a remote API so a real
 * backend can replace this file later without touching the query hooks.
 */

export class ApiError extends Error {
  constructor(message?: string) {
    super(message ? message : 'api error')
    this.name = 'ApiError'
  }
}

// Persisted slices. The `name` is the property used in the backup file.
export const structureSlice = registerSlice<Structure>({
  name: 'structure',
  key: STORAGE_KEYS.STRUCTURE,
  defaults: defaultStructure,
  // Columns are not editable: always use the current definitions (e.g. data_classe is per apartat now)
  migrate: (raw) => ({ ...defaultStructure(), ...(raw || {}), columns: DEFAULT_COLUMNS.map((c) => ({ ...c })) }),
})

export const cellsSlice = registerSlice<Cells>({
  name: 'cells',
  key: STORAGE_KEYS.CELLS,
  defaults: () => ({}),
})

export const repassosSlice = registerSlice<RepassosState>({
  name: 'repassos',
  key: STORAGE_KEYS.REPASSOS,
  defaults: defaultRepassosState,
  migrate: migrateRepassosState,
})

export const defaultIcsState = (): IcsState => ({
  entries: {},
  exported: {},
  darrera_exportacio: null,
})

export const icsSlice = registerSlice<IcsState>({
  name: 'ics',
  key: STORAGE_KEYS.ICS,
  defaults: defaultIcsState,
  // `ajuda_vista` (the calendar help page, removed) is dropped from old data
  migrate: (raw: any) => {
    const { ajuda_vista: _ajudaVista, ...rest } = raw || {}
    return { ...defaultIcsState(), ...rest }
  },
})

const now = () => new Date().toISOString()

/** Copy of `map` without the instance ids that match */
const withoutIds = <T>(map: Record<string, T>, drop: (id: string) => boolean) =>
  Object.fromEntries(Object.entries(map).filter(([id]) => !drop(id)))

/** Returns a copy of `cells` with one cell changed (only the touched row gets a new object) */
const withCell = (cells: Cells, rowId: string, colId: string, value: string, manual?: boolean): Cells => {
  const row = { ...(cells[rowId] || {}) }
  if (value === '' && !manual) delete row[colId]
  else row[colId] = manual ? { v: value, t: now(), m: true } : { v: value, t: now() }
  return { ...cells, [rowId]: row }
}

/**
 * Keeps `repas_seguent` in sync with the next pending review of every studied apartat
 */
const syncRepasSeguent = (cells: Cells, repassos: RepassosState): Cells => {
  if (!repassos.config.sync_repas_seguent) return cells
  const next = nextPendingByRow(instancesFromState(repassos, cells, today()))
  let result = cells
  for (const rowId of Object.keys(repassos.estudis)) {
    const value = next[rowId] || ''
    if ((result[rowId]?.[COL.REPAS_SEGUENT]?.v || '') !== value) {
      result = withCell(result, rowId, COL.REPAS_SEGUENT, value)
    }
  }
  return result
}

/**
 * Re-applies `repas_seguent` to the current cells and writes them only if they changed
 * (used by the sync engine after applying remote changes, since that column is never synced)
 */
export const resyncRepasSeguent = async () => {
  const cells = readSlice(cellsSlice)
  const synced = syncRepasSeguent(cells, readSlice(repassosSlice))
  if (synced !== cells) writeSlice(cellsSlice, synced)
  return synced
}

/** Writes both slices after a change that may affect reviews */
const commit = (cells: Cells, repassos: RepassosState) => {
  const synced = syncRepasSeguent(cells, repassos)
  writeSlice(repassosSlice, repassos)
  writeSlice(cellsSlice, synced)
  return { cells: synced, repassos }
}

// Planificació endpoints
export const plan = {
  getStructure: async () => readSlice(structureSlice),
  getCells: async () => readSlice(cellsSlice),
  saveCell: async ({ rowId, colId, value, manual }: SaveCellParams) => {
    const previous = readSlice(cellsSlice)
    const cells = withCell(previous, rowId, colId, value, manual)
    if (colId === COL.REPAS_DIA || colId === COL.REPAS_SETMANA || colId === COL.REPAS_MES) {
      // Ticked from the table: remember the day the review had, so it stays there in the calendar
      const state = readSlice(repassosSlice)
      const tipus = colId === COL.REPAS_DIA ? 'd1' : colId === COL.REPAS_SETMANA ? 'setmanal' : 'mensual'
      const id = instanceId(rowId, tipus, 1)
      const fet_dates = { ...state.fet_dates }
      const current = instancesFromState(state, previous, today()).find((i) => i.id === id)
      if (value && current) fet_dates[id] = current.date
      else delete fet_dates[id]
      return commit(cells, { ...state, fet_dates }).cells
    }
    writeSlice(cellsSlice, cells)
    return cells
  },
}

// Calendari de repassos endpoints
export const repassos = {
  getState: async () => readSlice(repassosSlice),

  // Sets the class (study) day of some apartats, restarts their cycle and ticks "Veure la classe"
  registerStudy: async ({ rowIds, date }: RegisterStudyParams) => {
    const state = readSlice(repassosSlice)
    const rows = new Set(rowIds)
    const estudis = { ...state.estudis }
    rowIds.forEach((r) => (estudis[r] = date))
    const overrides = withoutIds(state.overrides, (id) => rows.has(parseInstanceId(id).rowId))
    // Long-term reminders done belong to the previous cycle
    const isOldLlarg = (id: string) => {
      const { rowId, tipus } = parseInstanceId(id)
      return tipus === 'llarg' && rows.has(rowId) && state.estudis[rowId] !== date
    }
    let cells = readSlice(cellsSlice)
    for (const r of rowIds) {
      if (cells[r]?.[COL.VEURE_CLASSE]?.v !== FET) cells = withCell(cells, r, COL.VEURE_CLASSE, FET)
    }
    return commit(cells, {
      ...state,
      estudis,
      overrides,
      fets: withoutIds(state.fets, isOldLlarg),
      fet_dates: withoutIds(state.fet_dates, isOldLlarg),
    })
  },

  // Forgets the study day of some apartats (their reviews disappear)
  removeStudy: async (rowIds: string[]) => {
    const state = readSlice(repassosSlice)
    const rows = new Set(rowIds)
    const estudis = Object.fromEntries(Object.entries(state.estudis).filter(([r]) => !rows.has(r)))
    // Puntual reviews don't depend on the study day: they stay
    const ofRows = (id: string) => {
      const { rowId, tipus } = parseInstanceId(id)
      return rows.has(rowId) && tipus !== 'puntual'
    }
    let cells = readSlice(cellsSlice)
    if (state.config.sync_repas_seguent) rowIds.forEach((r) => (cells = withCell(cells, r, COL.REPAS_SEGUENT, '')))
    return commit(cells, {
      ...state,
      estudis,
      overrides: withoutIds(state.overrides, ofRows),
      fets: withoutIds(state.fets, ofRows),
      fet_dates: withoutIds(state.fet_dates, ofRows),
    })
  },

  updateConfig: async (config: Partial<RepasConfig>) => {
    const state = readSlice(repassosSlice)
    return commit(readSlice(cellsSlice), { ...state, config: { ...state.config, ...config } })
  },

  // Sets (or clears with null) the review days of one week
  setWeekConfig: async ({ week, config }: { week: WeekId; config: WeekConfig | null }) => {
    const state = readSlice(repassosSlice)
    const setmanes = { ...state.setmanes }
    const clean = config ? Object.fromEntries(Object.entries(config).filter(([, v]) => !!v)) : {}
    if (!Object.keys(clean).length) delete setmanes[week]
    else setmanes[week] = clean
    return commit(readSlice(cellsSlice), { ...state, setmanes })
  },

  // Moves a whole session: inside its own week it becomes a week override, otherwise manual moves
  moveSession: async ({ session, date }: MoveSessionParams) => {
    const state = readSlice(repassosSlice)
    const isWeekly = session.kind === 'setmanal' || session.kind === 'mensual'
    if (isWeekly && !session.isManual && weekIdOf(date) === session.anchor) {
      const key = session.kind === 'setmanal' ? 'dia_setmanal' : 'dia_mensual'
      const setmanes = {
        ...state.setmanes,
        [session.anchor]: { ...state.setmanes[session.anchor], [key]: isoDayOf(date) as IsoDay },
      }
      return commit(readSlice(cellsSlice), { ...state, setmanes })
    }
    if (session.kind === 'estudi') {
      return repassos.registerStudy({ rowIds: session.rowIds, date })
    }
    const overrides = { ...state.overrides }
    session.instances.filter((i) => !i.isDone).forEach((i) => (overrides[i.id] = date))
    return commit(readSlice(cellsSlice), { ...state, overrides })
  },

  // Moves one instance (null restores the calculated day)
  moveInstance: async ({ id, date }: { id: string; date: DayString | null }) => {
    const state = readSlice(repassosSlice)
    const overrides = { ...state.overrides }
    if (date) overrides[id] = date
    else delete overrides[id]
    return commit(readSlice(cellsSlice), { ...state, overrides })
  },

  // Marks instances as done / not done (d1, setmanal and mensual live in the planificació cells)
  setDone: async ({ instances, done }: { instances: Instance[]; done: boolean }) => {
    const state = readSlice(repassosSlice)
    let cells = readSlice(cellsSlice)
    const fets = { ...state.fets }
    const fet_dates = { ...state.fet_dates }
    for (const inst of instances) {
      const col = cellColumnForInstance(inst.tipus, inst.n)
      if (col) cells = withCell(cells, inst.rowId, col, done ? 'FET' : '')
      else if (done) fets[inst.id] = now()
      else delete fets[inst.id]
      if (done) fet_dates[inst.id] = inst.date
      else delete fet_dates[inst.id]
    }
    return commit(cells, { ...state, fets, fet_dates })
  },

  // Creates manual moves of every overdue instance to today
  moveOverdueToToday: async (instances: Instance[]) => {
    const state = readSlice(repassosSlice)
    const overrides = { ...state.overrides }
    const avui = today()
    instances.filter((i) => i.status === 'endarrerit').forEach((i) => (overrides[i.id] = avui))
    return commit(readSlice(cellsSlice), { ...state, overrides })
  },

  // Creates one-off reviews of the blurry apartats of a test (one pending per apartat and day)
  addPuntuals: async ({ rowIds, date }: AddPuntualsParams) => {
    const state = readSlice(repassosSlice)
    const puntuals = { ...state.puntuals }
    for (const rowId of rowIds) {
      const ids = Object.keys(puntuals).filter((id) => parseInstanceId(id).rowId === rowId)
      if (ids.some((id) => puntuals[id] === date && !state.fets[id])) continue
      const n = ids.reduce((max, id) => Math.max(max, parseInstanceId(id).n), 0) + 1
      puntuals[instanceId(rowId, 'puntual', n)] = date
    }
    return commit(readSlice(cellsSlice), { ...state, puntuals })
  },

  removePuntual: async (id: string) => {
    const state = readSlice(repassosSlice)
    const drop = (key: string) => key === id
    return commit(readSlice(cellsSlice), {
      ...state,
      puntuals: withoutIds(state.puntuals, drop),
      fets: withoutIds(state.fets, drop),
      fet_dates: withoutIds(state.fet_dates, drop),
      overrides: withoutIds(state.overrides, drop),
    })
  },

  // Saves (or removes) the test result of a tema on a day
  saveTestResult: async ({ temaId, data, resultat }: SaveTestParams) => {
    const state = readSlice(repassosSlice)
    const list = (state.paquet.resultats[temaId] || []).filter((r) => r.data !== data)
    if (resultat) list.push({ data, percent: resultat.percent })
    list.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
    const resultats = { ...state.paquet.resultats }
    if (list.length) resultats[temaId] = list
    else delete resultats[temaId]
    return commit(readSlice(cellsSlice), { ...state, paquet: { ...state.paquet, resultats } })
  },

  // Adds a tema to the package by hand, or removes it
  setInPaquet: async ({ temaId, inPaquet }: { temaId: string; inPaquet: boolean }) => {
    const state = readSlice(repassosSlice)
    const exclosos = state.paquet.exclosos.filter((id) => id !== temaId)
    const manuals = { ...state.paquet.manuals }
    if (inPaquet) manuals[temaId] ||= today()
    else {
      delete manuals[temaId]
      exclosos.push(temaId)
    }
    return commit(readSlice(cellsSlice), { ...state, paquet: { ...state.paquet, exclosos, manuals } })
  },

  // Remembers which temes are already in the package of the tests App
  setAApp: async ({ temaIds, value }: { temaIds: string[]; value: boolean }) => {
    const state = readSlice(repassosSlice)
    const set = new Set(state.paquet.a_app)
    temaIds.forEach((id) => (value ? set.add(id) : set.delete(id)))
    return commit(readSlice(cellsSlice), { ...state, paquet: { ...state.paquet, a_app: Array.from(set) } })
  },
}

// Calendar export state endpoints
export const ics = {
  getState: async () => readSlice(icsSlice),
  saveState: async (state: Partial<IcsState>) => {
    const next = { ...readSlice(icsSlice), ...state }
    writeSlice(icsSlice, next)
    return next
  },
}

// Mind maps endpoints. They live in IndexedDB (ink strokes don't fit in localStorage).
const readMapa = async (id: string) => {
  const raw = await db.get<MapaMental>(IDB_STORES.MAPES, id)
  return raw ? migrateMapa(raw) : null
}

const getMapa = async (id: string) => {
  const mapa = await readMapa(id)
  if (!mapa) throw new ApiError(`mapa ${id} not found`)
  return mapa
}

const allMapes = async () => (await db.getAll<MapaMental>(IDB_STORES.MAPES)).map(migrateMapa)

export const mapes = {
  // Summaries of every map, the most recently edited first
  list: async () => (await allMapes()).map(resumOf).sort((a, b) => (a.modificat < b.modificat ? 1 : -1)),
  get: getMapa,
  create: async ({ titol, tema_id, row_id, nodes }: NouMapaParams) => {
    const t = now()
    const mapa: MapaMental = {
      id: newId(),
      titol,
      tema_id,
      row_id,
      creat: t,
      modificat: t,
      nodes: nodes?.length ? nodes : [{ id: newId(), pare: null, text: titol, x: 0, y: 0 }],
      traces: [],
      formes: [],
      imatges: [],
    }
    return db.put(IDB_STORES.MAPES, mapa)
  },
  // Saves the content edited in the editor (ideas, ink, shapes and pictures)
  saveContent: async ({ id, nodes, traces, formes, imatges }: SaveContentParams) => {
    const mapa = await getMapa(id)
    return db.put(IDB_STORES.MAPES, { ...mapa, nodes, traces, formes, imatges, modificat: now() })
  },
  // Title and link to the temari
  saveInfo: async ({ id, titol, tema_id, row_id }: MapaInfoParams) => {
    const mapa = await getMapa(id)
    return db.put(IDB_STORES.MAPES, { ...mapa, titol, tema_id, row_id, modificat: now() })
  },
  duplicate: async ({ id, titol }: { id: string; titol: string }) => {
    const mapa = await getMapa(id)
    const t = now()
    return db.put(IDB_STORES.MAPES, { ...mapa, id: newId(), titol, creat: t, modificat: t })
  },
  remove: async (id: string) => {
    await db.delete(IDB_STORES.MAPES, id)
    return id
  },
  // One map as a file to share it
  exportFile: async (id: string): Promise<MapaFile> => ({
    format: MAPA_FILE_FORMAT,
    version: MAPA_FILE_VERSION,
    exported_at: now(),
    mapa: await getMapa(id),
  }),
  // Adds a shared map as a new one (the maps already on this device are kept)
  importFile: async (file: unknown) => {
    const f = file as Partial<MapaFile> | null
    if (!f || f.format !== MAPA_FILE_FORMAT || typeof f.version !== 'number' || !Array.isArray(f.mapa?.nodes)) {
      throw new ApiError('invalid map file')
    }
    if (f.version > MAPA_FILE_VERSION) throw new ApiError('map file from a newer version')
    const mapa = migrateMapa(f.mapa)
    // Keep the link to the temari only if this device has the same tema / apartat
    const tema = readSlice(structureSlice).temes.find((tm) => tm.id === mapa.tema_id)
    const rowOk = !!tema && !!mapa.row_id && tema.apartats.some((a) => a.row_id === mapa.row_id)
    const t = now()
    return db.put(IDB_STORES.MAPES, {
      ...mapa,
      id: newId(),
      tema_id: tema ? tema.id : null,
      row_id: rowOk ? mapa.row_id : null,
      creat: t,
      modificat: t,
    })
  },
}

const allAnotacions = async () =>
  (await db.getAll<PdfAnotacions>(IDB_STORES.ANOTACIONS))
    .map(migrateAnotacions)
    .filter((a): a is PdfAnotacions => a !== null)

/**
 * Annotations drawn over the syllabus PDFs (one record per PDF, in IndexedDB).
 * A PDF without annotations has no record, so `list` tells which PDFs are annotated.
 */
export const anotacions = {
  list: async (): Promise<AnotacionsResum[]> =>
    (await allAnotacions()).map((a) => ({ id: a.id, modificat: a.modificat, total: countPagines(a.pagines) })),
  // Annotations of one PDF (empty when it has none)
  get: async (id: string): Promise<PdfAnotacions> => {
    const raw = await db.get<PdfAnotacions>(IDB_STORES.ANOTACIONS, id)
    return migrateAnotacions(raw) ?? { id, modificat: now(), pagines: {} }
  },
  save: async ({ id, pagines }: SaveAnotacionsParams): Promise<PdfAnotacions> => {
    const record: PdfAnotacions = { id, modificat: now(), pagines }
    if (countPagines(pagines)) await db.put(IDB_STORES.ANOTACIONS, record)
    else await db.delete(IDB_STORES.ANOTACIONS, id)
    return record
  },
  remove: async (id: string) => {
    await db.delete(IDB_STORES.ANOTACIONS, id)
    return id
  },
}

const allMemoria = async () =>
  (await db.getAll<MemoriaRecord>(IDB_STORES.MEMORIA))
    .map(migrateMemoriaRecord)
    .filter((r): r is MemoriaRecord => r !== null)

/**
 * Memory techniques: the phonetic code (one record per digit, only once it differs from the default)
 * and the mental file of the numbers (one record per number with something saved). In IndexedDB:
 * the pictures don't fit in localStorage.
 */
export const memoria = {
  get: async () => stateFromRecords(await allMemoria()),
  // Saves one digit. The sounds it takes are removed from the digits that had them.
  saveDigit: async ({ digit, sons, nota, imatge }: SaveDigitParams): Promise<CodiDigit[]> => {
    const { codi } = stateFromRecords(await allMemoria())
    const t = now()
    const canviats: CodiDigit[] = [{ ...codi[digit], sons, nota, imatge, modificat: t }]
    for (const d of codi) {
      if (d.digit === digit || !d.sons.some((s) => sons.includes(s))) continue
      canviats.push({ ...d, sons: d.sons.filter((s) => !sons.includes(s)), modificat: t })
    }
    for (const d of canviats) await db.put(IDB_STORES.MEMORIA, d)
    return canviats
  },
  // Puts back the sounds of the course material (notes and pictures are kept)
  resetSons: async (): Promise<CodiDigit[]> => {
    const { codi } = stateFromRecords(await allMemoria())
    const next = codi.map((d) => ({ ...d, sons: defaultDigit(d.digit).sons }))
    for (const d of next) await db.put(IDB_STORES.MEMORIA, d)
    return next
  },
  // Saves one number of the mental file (an empty one is deleted). Returns null when deleted.
  saveEntrada: async ({ numero, paraula, nota, imatge }: SaveEntradaParams): Promise<FitxerEntrada | null> => {
    const entrada: FitxerEntrada = { id: fitxerId(numero), numero, paraula, nota, imatge, modificat: now() }
    if (isEmptyEntrada(entrada)) {
      await db.delete(IDB_STORES.MEMORIA, entrada.id)
      return null
    }
    return db.put(IDB_STORES.MEMORIA, entrada)
  },
  // Writes the suggested word in every number without a word. Returns the entries changed.
  fillSuggeriments: async (numeros: number[]): Promise<FitxerEntrada[]> => {
    const { fitxer } = stateFromRecords(await allMemoria())
    const t = now()
    const canviats: FitxerEntrada[] = []
    for (const numero of numeros) {
      const prev = fitxer[numero]
      const paraula = suggerimentOf(numero)
      if (!paraula || prev?.paraula.trim()) continue
      canviats.push({ id: fitxerId(numero), numero, nota: '', imatge: null, ...prev, paraula, modificat: t })
    }
    for (const e of canviats) await db.put(IDB_STORES.MEMORIA, e)
    return canviats
  },
  // Copies the pictures of the digits 0–9 between the code and the mental file, only where `cap` has none
  copyImatges: async (cap: CopiaCap): Promise<CopiaImatges> => {
    const state = stateFromRecords(await allMemoria())
    const t = now()
    const result: CopiaImatges = { codi: [], fitxer: [] }
    for (const n of digitsACopiar(state, cap)) {
      if (cap === 'codi') result.codi.push({ ...state.codi[n], imatge: state.fitxer[n].imatge, modificat: t })
      else
        result.fitxer.push({
          id: fitxerId(n),
          numero: n,
          paraula: '',
          nota: '',
          ...state.fitxer[n],
          imatge: state.codi[n].imatge,
          modificat: t,
        })
    }
    for (const r of [...result.codi, ...result.fitxer]) await db.put(IDB_STORES.MEMORIA, r)
    return result
  },
}

const allOf = async <T>(store: (typeof IDB_STORES)[keyof typeof IDB_STORES], migrate: (raw: any) => T | null) =>
  (await db.getAll<T>(store)).map(migrate).filter((r): r is T => r !== null)

const allLlistes = () => allOf(IDB_STORES.LLISTES, migrateLlista)
const allCliches = () => allOf(IDB_STORES.CLICHES, migrateCliche)

/**
 * Clichés (anything typed in the reader, kept with a picture) and the lists that group them. Clichés
 * without a list (llista_id null) are kept too. In IndexedDB, like the rest of Memòria.
 */
export const cliches = {
  get: async (): Promise<ClichesState> => ({
    llistes: await allLlistes(),
    cliches: await allCliches(),
  }),
  saveLlista: async ({ id, nom }: SaveLlistaParams): Promise<Llista> => {
    const prev = id ? migrateLlista(await db.get(IDB_STORES.LLISTES, id)) : null
    return db.put(IDB_STORES.LLISTES, { id: prev?.id ?? newId(), nom, creat: prev?.creat ?? now() })
  },
  // Deletes a list. Its items are kept without a list unless `withItems`.
  removeLlista: async ({ id, withItems }: { id: string; withItems: boolean }) => {
    for (const item of (await allCliches()).filter((i) => i.llista_id === id)) {
      if (withItems) await db.delete(IDB_STORES.CLICHES, item.id)
      else await db.put(IDB_STORES.CLICHES, { ...item, llista_id: null })
    }
    await db.delete(IDB_STORES.LLISTES, id)
    return id
  },
  saveCliche: async ({ id, ...params }: SaveClicheParams): Promise<Cliche> => {
    const prev = id ? migrateCliche(await db.get(IDB_STORES.CLICHES, id)) : null
    const t = now()
    return db.put(IDB_STORES.CLICHES, { ...params, id: prev?.id ?? newId(), creat: prev?.creat ?? t, modificat: t })
  },
  removeCliche: async (id: string) => {
    await db.delete(IDB_STORES.CLICHES, id)
    return id
  },
}

const allNotes = () => allOf(IDB_STORES.NOTES, migrateNota)

const getNota = async (id: string) => {
  const nota = migrateNota(await db.get(IDB_STORES.NOTES, id))
  if (!nota) throw new ApiError(`nota ${id} not found`)
  return nota
}

// Changes to a note read it and write it back: one at a time, so the autosave of the sheets and a new
// title never overwrite each other
let notesQueue: Promise<unknown> = Promise.resolve()
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = notesQueue.then(fn, fn)
  notesQueue = next.catch(() => undefined)
  return next
}

const updateNota = (id: string, changes: (prev: Nota) => Partial<Nota>) =>
  serial(async () => {
    const prev = await getNota(id)
    return db.put<Nota>(IDB_STORES.NOTES, { ...prev, ...changes(prev), modificat: now() })
  })

/**
 * Notes and tasks, each one maybe linked to some temes. One IndexedDB record each, so two devices
 * editing different notes merge without conflicts.
 */
export const notes = {
  list: async (): Promise<Nota[]> => allNotes(),
  // Stores a new note the first time something is saved in its editor
  create: ({ id, titol, temes, fixada, pagines }: CreateNotaParams): Promise<Nota> =>
    serial(async () => {
      const t = now()
      return db.put<Nota>(IDB_STORES.NOTES, {
        id,
        tipus: 'nota',
        titol: titol.trim(),
        text: '',
        pagines,
        temes: Array.from(new Set(temes)),
        fet: false,
        fet_el: null,
        data: null,
        fixada,
        creat: t,
        modificat: t,
      })
    }),
  // Creates or edits a task (or the details of a note, keeping its sheets)
  save: ({ id, tipus, titol, text, temes, data, fixada }: SaveNotaParams): Promise<Nota> =>
    serial(async () => {
      const prev = id ? migrateNota(await db.get(IDB_STORES.NOTES, id)) : null
      const t = now()
      const isTasca = tipus === 'tasca'
      const nota: Nota = {
        id: prev?.id ?? newId(),
        tipus,
        titol: titol.trim(),
        text: isTasca ? text : '',
        pagines: isTasca ? {} : (prev?.pagines ?? {}),
        temes: Array.from(new Set(temes)),
        fet: isTasca && !!prev?.fet,
        fet_el: isTasca ? (prev?.fet_el ?? null) : null,
        data: isTasca ? data : null,
        fixada,
        creat: prev?.creat ?? t,
        modificat: t,
      }
      return db.put(IDB_STORES.NOTES, nota)
    }),
  // Title, temes and pin of a note, from its editor
  saveInfo: ({ id, titol, temes, fixada }: NotaInfoParams) =>
    updateNota(id, () => ({ titol: titol.trim(), temes: Array.from(new Set(temes)), fixada })),
  // What is on the sheets of a note (its editor autosaves it)
  savePagines: ({ id, pagines }: SavePaginesParams) => updateNota(id, () => ({ pagines })),
  setFet: ({ id, fet }: SetFetParams) => updateNota(id, () => ({ fet, fet_el: fet ? now() : null })),
  remove: (id: string) =>
    serial(async () => {
      await db.delete(IDB_STORES.NOTES, id)
      return id
    }),
  // Deletes every done task. Returns the ids deleted.
  removeFetes: async (): Promise<string[]> => {
    const ids = (await allNotes()).filter((n) => n.tipus === 'tasca' && n.fet).map((n) => n.id)
    for (const id of ids) await db.delete(IDB_STORES.NOTES, id)
    return ids
  },
}

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new ApiError('could not read a resource file'))
    reader.readAsDataURL(blob)
  })

const dataUrlToBlob = async (dataUrl: string) => {
  if (!dataUrl.startsWith('data:')) throw new ApiError('invalid resource file in backup')
  return (await fetch(dataUrl)).blob()
}

// Backup endpoints: every registered slice goes into the file, plus the mind maps, the PDF annotations,
// the memory techniques and the own resources (with their files)
export const backup = {
  export: async (): Promise<BackupFile> => {
    const file: BackupFile = { version: BACKUP_VERSION, app: 'bombers', exported_at: now() }
    for (const slice of getBackupSlices()) file[slice.name] = readSlice(slice)
    file.mapes = await allMapes()
    file.anotacions = await allAnotacions()
    file.memoria = await allMemoria()
    file.llistes = await allLlistes()
    file.cliches = await allCliches()
    file.notes = await allNotes()
    file.pomodoros = await allPomodoroDies()
    file.test_intents = await allIntents()
    file.test_preguntes = await allPreguntes()
    file.recursos = await db.getAll<Recurs>(IDB_STORES.RECURSOS)
    file.recursos_fitxers = await Promise.all(
      (await db.getAll<RecursBlob>(IDB_STORES.RECURSOS_FITXERS)).map(async ({ id, blob }) => ({
        id,
        data: await blobToDataUrl(blob),
      }))
    )
    return file
  },
  import: async (file: BackupFile) => {
    if (!file || typeof file !== 'object' || typeof file.version !== 'number') {
      throw new ApiError('invalid backup')
    }
    if (file.version > BACKUP_VERSION) throw new ApiError('backup from a newer version')
    // Validate the maps and the annotations before writing anything, so a broken file changes nothing
    const importedMapes = Array.isArray(file.mapes) ? file.mapes.map(migrateMapa) : null
    const importedAnotacions = Array.isArray(file.anotacions) ? file.anotacions.map(migrateAnotacions) : null
    if (importedAnotacions?.some((a) => a === null)) throw new ApiError('invalid annotations in backup')
    const importedMemoria = Array.isArray(file.memoria) ? file.memoria.map(migrateMemoriaRecord) : null
    if (importedMemoria?.some((r) => r === null)) throw new ApiError('invalid memory data in backup')
    const importedLlistes = Array.isArray(file.llistes) ? file.llistes.map(migrateLlista) : null
    const importedCliches = Array.isArray(file.cliches) ? file.cliches.map(migrateCliche) : null
    if ([importedLlistes, importedCliches].some((list) => list?.some((r) => r === null))) {
      throw new ApiError('invalid clichés in backup')
    }
    const importedNotes = Array.isArray(file.notes) ? file.notes.map(migrateNota) : null
    if (importedNotes?.some((n) => n === null)) throw new ApiError('invalid notes in backup')
    const importedPomodoros = Array.isArray(file.pomodoros) ? file.pomodoros.map(migrateDia) : null
    if (importedPomodoros?.some((d) => d === null)) throw new ApiError('invalid pomodoros in backup')
    const importedIntents = Array.isArray(file.test_intents) ? file.test_intents.map(migrateIntent) : null
    if (importedIntents?.some((i) => i === null)) throw new ApiError('invalid tests in backup')
    const importedPreguntes = Array.isArray(file.test_preguntes) ? file.test_preguntes.map(migratePreguntaDesada) : null
    if (importedPreguntes?.some((q) => q === null)) throw new ApiError('invalid questions in backup')
    const importedRecursos = Array.isArray(file.recursos) ? file.recursos.map(migrateRecurs) : null
    if (importedRecursos?.some((r) => r === null)) throw new ApiError('invalid resources in backup')
    const importedFitxers = Array.isArray(file.recursos_fitxers)
      ? await Promise.all(
          file.recursos_fitxers.map(async (f) => {
            if (!f || typeof f.id !== 'string' || typeof f.data !== 'string') return null
            return { id: f.id, blob: await dataUrlToBlob(f.data) } as RecursBlob
          })
        )
      : null
    if (importedFitxers?.some((f) => f === null)) throw new ApiError('invalid resource files in backup')
    for (const slice of getBackupSlices()) {
      const raw = file[slice.name]
      if (raw === undefined && slice.keepIfMissing) continue
      // v1 backups have no repassos: start them empty
      const value = raw === undefined ? slice.defaults() : slice.migrate ? slice.migrate(raw) : raw
      writeSlice(slice, value)
    }
    // Backups older than v3 have no maps: keep the ones on this device
    if (importedMapes) await db.replaceAll(IDB_STORES.MAPES, importedMapes)
    // Backups older than v4 (and transfer codes) have no annotations: keep the ones on this device
    if (importedAnotacions) {
      // A PDF without annotations has no record
      const records = (importedAnotacions as PdfAnotacions[]).filter((a) => countPagines(a.pagines) > 0)
      await db.replaceAll(IDB_STORES.ANOTACIONS, records)
    }
    // Backups older than v6 (and transfer codes) have no memory techniques: keep the ones on this device
    if (importedMemoria) await db.replaceAll(IDB_STORES.MEMORIA, importedMemoria as MemoriaRecord[])
    // Backups older than v7 (and transfer codes) have no clichés: keep the ones on this device
    if (importedLlistes) await db.replaceAll(IDB_STORES.LLISTES, importedLlistes as Llista[])
    if (importedCliches) await db.replaceAll(IDB_STORES.CLICHES, importedCliches as Cliche[])
    // Backups older than v9 have no notes: keep the ones on this device
    if (importedNotes) await db.replaceAll(IDB_STORES.NOTES, importedNotes as Nota[])
    // Backups older than v10 (and transfer codes) have no pomodoros: keep the ones on this device
    if (importedPomodoros) await db.replaceAll(IDB_STORES.POMODOROS, importedPomodoros as PomodoroDia[])
    // Backups older than v11 (and transfer codes) have no tests: keep the ones on this device
    if (importedIntents) await db.replaceAll(IDB_STORES.TEST_INTENTS, importedIntents as Intent[])
    if (importedPreguntes) await db.replaceAll(IDB_STORES.TEST_PREGUNTES, importedPreguntes as PreguntaDesada[])
    // Backups older than v8 (and transfer codes) have no own resources: keep the ones on this device
    if (importedFitxers) await db.replaceAll(IDB_STORES.RECURSOS_FITXERS, importedFitxers as RecursBlob[])
    if (importedRecursos) await db.replaceAll(IDB_STORES.RECURSOS, importedRecursos as Recurs[])
  },
  reset: async () => {
    for (const slice of getBackupSlices()) removeSlice(slice)
    await db.clear(IDB_STORES.MAPES)
    await db.clear(IDB_STORES.ANOTACIONS)
    await db.clear(IDB_STORES.RECURSOS)
    await db.clear(IDB_STORES.RECURSOS_FITXERS)
    await db.clear(IDB_STORES.MEMORIA)
    await db.clear(IDB_STORES.LLISTES)
    await db.clear(IDB_STORES.CLICHES)
    await db.clear(IDB_STORES.NOTES)
    await db.clear(IDB_STORES.POMODOROS)
    await db.clear(IDB_STORES.TEST_INTENTS)
    await db.clear(IDB_STORES.TEST_PREGUNTES)
    await db.clear(IDB_STORES.TEST_EXAMENS)
  },
}

const hasCacheStorage = () => typeof caches !== 'undefined'

const openTemariCache = () => {
  if (!hasCacheStorage()) throw new ApiError('cache storage not supported')
  return caches.open(TEMARI_CACHE_NAME)
}

const fetchPdf = async (pdf: TemariPdf) => {
  const res = await fetch(pdfUrl(pdf))
  if (!res.ok) throw new ApiError(`pdf ${pdf.id}: ${res.status}`)
  return res
}

/**
 * Syllabus PDFs. They are not a storage slice (too big for localStorage, and not part of backups):
 * offline copies live in Cache Storage, keyed by their official URL.
 */
export const temari = {
  // Ids of the PDFs saved on this device
  getSaved: async (): Promise<string[]> => {
    if (!hasCacheStorage()) return []
    const cache = await openTemariCache()
    const urls = new Set((await cache.keys()).map((r) => r.url))
    return ALL_TEMARI_PDFS.filter((pdf) => urls.has(pdfUrl(pdf))).map((pdf) => pdf.id)
  },
  // Download PDFs into the offline cache, one by one. Failures don't stop the batch.
  save: async (ids: string[], onProgress?: TemariProgress): Promise<TemariBatchResult> => {
    const cache = await openTemariCache()
    // Ask the browser not to evict the files under storage pressure (best effort)
    navigator.storage?.persist?.().catch(() => undefined)
    const result: TemariBatchResult = { ok: [], failed: [] }
    for (const [i, id] of ids.entries()) {
      const pdf = pdfById(id)
      try {
        if (!pdf) throw new ApiError(`unknown pdf ${id}`)
        await cache.put(pdfUrl(pdf), await fetchPdf(pdf))
        result.ok.push(id)
      } catch {
        result.failed.push(id)
      }
      onProgress?.(i + 1, ids.length)
    }
    return result
  },
  remove: async (ids: string[]) => {
    if (!hasCacheStorage()) return
    const cache = await openTemariCache()
    for (const id of ids) {
      const pdf = pdfById(id)
      if (pdf) await cache.delete(pdfUrl(pdf))
    }
  },
  // The PDF contents: the offline copy when there is one, otherwise from the official server.
  // PDFs added by the user come from this device.
  getBlob: async (id: string): Promise<Blob> => {
    const own = recursIdOf(id)
    if (own) return new Blob([await (await recursos.getBlob(own)).arrayBuffer()], { type: 'application/pdf' })
    const pdf = pdfById(id)
    if (!pdf) throw new ApiError(`unknown pdf ${id}`)
    const cached = hasCacheStorage() ? await (await openTemariCache()).match(pdfUrl(pdf)) : undefined
    const res = cached ?? (await fetchPdf(pdf))
    // Force the type so the browser opens it with its PDF viewer
    return new Blob([await res.arrayBuffer()], { type: 'application/pdf' })
  },
}

type RecursBlob = { id: string; blob: Blob }

const getRecurs = async (id: string) => {
  const recurs = migrateRecurs(await db.get<Recurs>(IDB_STORES.RECURSOS, id))
  if (!recurs) throw new ApiError(`recurs ${id} not found`)
  return recurs
}

const fitxerOf = (file: File) => ({ nom: file.name, mime: file.type, mida: file.size })

/**
 * Extra temes and resources added by the user. They only live on this device (IndexedDB) and are
 * not part of backups: the files can be far too big for a backup file.
 */
export const recursos = {
  list: async (): Promise<Recurs[]> =>
    sortRecursos(
      (await db.getAll<Recurs>(IDB_STORES.RECURSOS)).map(migrateRecurs).filter((r): r is Recurs => r !== null)
    ),
  getBlob: async (id: string): Promise<Blob> => {
    const record = await db.get<RecursBlob>(IDB_STORES.RECURSOS_FITXERS, id)
    if (!record?.blob) throw new ApiError(`file of recurs ${id} not found`)
    return record.blob
  },
  create: async ({ categoria, tema, titol, fitxer, url }: RecursParams): Promise<Recurs> => {
    if (!fitxer && !url) throw new ApiError('a resource needs a file or a link')
    const t = now()
    const recurs: Recurs = {
      id: newId(),
      categoria,
      tema: categoria === 'tema' ? tema : null,
      titol,
      fitxer: fitxer ? fitxerOf(fitxer) : null,
      url: fitxer ? null : url,
      creat: t,
      modificat: t,
    }
    // Ask the browser not to evict the files under storage pressure (best effort)
    navigator.storage?.persist?.().catch(() => undefined)
    // The file first: a record never points to a missing file
    if (fitxer) await db.put<RecursBlob>(IDB_STORES.RECURSOS_FITXERS, { id: recurs.id, blob: fitxer })
    return db.put(IDB_STORES.RECURSOS, recurs)
  },
  // Changes the number, title, link or file (a null file keeps the current one)
  update: async ({ id, tema, titol, fitxer, url }: UpdateRecursParams): Promise<Recurs> => {
    const prev = await getRecurs(id)
    if (fitxer) await db.put<RecursBlob>(IDB_STORES.RECURSOS_FITXERS, { id, blob: fitxer })
    const keepsFile = !fitxer && !!prev.fitxer && !url
    const next: Recurs = {
      ...prev,
      tema: prev.categoria === 'tema' ? tema : null,
      titol,
      fitxer: fitxer ? fitxerOf(fitxer) : keepsFile ? prev.fitxer : null,
      url: fitxer || keepsFile ? null : url,
      modificat: now(),
    }
    if (!next.fitxer && !next.url) throw new ApiError('a resource needs a file or a link')
    await db.put(IDB_STORES.RECURSOS, next)
    if (!next.fitxer && prev.fitxer) await db.delete(IDB_STORES.RECURSOS_FITXERS, id)
    return next
  },
  // Deletes the resource, its file and the annotations of its PDF
  remove: async (id: string) => {
    await db.delete(IDB_STORES.RECURSOS, id)
    await db.delete(IDB_STORES.RECURSOS_FITXERS, id)
    await db.delete(IDB_STORES.ANOTACIONS, recursPdfId(id))
    return id
  },
}

// Custom colors of ideas saved by the user, shared by every map
const cleanColors = (raw: unknown): CustomColor[] =>
  Array.isArray(raw)
    ? Array.from(new Set(raw.filter(isCustomColor).map((c) => c.toLowerCase() as CustomColor))).slice(
        0,
        MAPA.SAVED_COLORS_MAX
      )
    : []

const defaultPublicacio = (): PublicacioState => ({
  actiu: false,
  url: null,
  amagar_noms: false,
  hash: null,
  actualitzat_el: null,
})

export const publicacioSlice = registerSlice<PublicacioState>({
  name: 'publicacio',
  key: STORAGE_KEYS.PUBLICACIO,
  defaults: defaultPublicacio,
  migrate: (raw: any) => ({ ...defaultPublicacio(), ...(raw && typeof raw === 'object' ? raw : {}) }),
})

// Published calendar endpoints
const publicacio = {
  get: async () => readSlice(publicacioSlice),
  save: async (state: Partial<PublicacioState>) => {
    const next = { ...readSlice(publicacioSlice), ...state }
    writeSlice(publicacioSlice, next)
    return next
  },
}

export const pomodoroSlice = registerSlice<PomodoroConfig>({
  name: 'pomodoro',
  key: STORAGE_KEYS.POMODORO,
  defaults: defaultPomodoroConfig,
  migrate: migratePomodoroConfig,
  // Backups from before the pomodoro (and transfer codes) don't have it: keep the settings
  keepIfMissing: true,
})

const allPomodoroDies = () => allOf(IDB_STORES.POMODOROS, migrateDia)

// Every change reads the day and writes it back: one at a time, so two pomodoros recorded together never collide
let pomodorosQueue: Promise<unknown> = Promise.resolve()
const pomodoroSerial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = pomodorosQueue.then(fn, fn)
  pomodorosQueue = next.catch(() => undefined)
  return next
}

/**
 * Pomodoro: its settings (a slice) and the pomodoros done, one IndexedDB record per day so the sync merges two
 * devices session by session
 */
export const pomodoro = {
  config: async () => readSlice(pomodoroSlice),
  saveConfig: async (changes: Partial<PomodoroConfig>) => {
    const next = migratePomodoroConfig({ ...readSlice(pomodoroSlice), ...changes })
    writeSlice(pomodoroSlice, next)
    return next
  },
  list: async (): Promise<PomodoroDia[]> => allPomodoroDies(),
  record: (sessio: PomodoroSessio) =>
    pomodoroSerial(async () => {
      const id = diaOfSessio(sessio)
      const prev = migrateDia(await db.get(IDB_STORES.POMODOROS, id))
      return db.put<PomodoroDia>(IDB_STORES.POMODOROS, {
        id,
        sessions: { ...(prev?.sessions ?? {}), [sessio.id]: sessio },
      })
    }),
  remove: ({ dia, id }: { dia: string; id: string }) =>
    pomodoroSerial(async () => {
      const prev = migrateDia(await db.get(IDB_STORES.POMODOROS, dia))
      if (!prev) return { id: dia, sessions: {} }
      const { [id]: _removed, ...sessions } = prev.sessions
      const next: PomodoroDia = { id: dia, sessions }
      if (Object.keys(sessions).length) await db.put(IDB_STORES.POMODOROS, next)
      else await db.delete(IDB_STORES.POMODOROS, dia)
      return next
    }),
}

export const mapaColorsSlice = registerSlice<CustomColor[]>({
  name: 'mapa_colors',
  key: STORAGE_KEYS.MAPA_COLORS,
  defaults: () => [],
  migrate: cleanColors,
})

const mapaColors = {
  list: async () => readSlice(mapaColorsSlice),
  add: async (color: CustomColor) => {
    const next = cleanColors([color, ...readSlice(mapaColorsSlice)])
    writeSlice(mapaColorsSlice, next)
    return next
  },
  remove: async (color: CustomColor) => {
    const next = readSlice(mapaColorsSlice).filter((c) => c !== color.toLowerCase())
    writeSlice(mapaColorsSlice, next)
    return next
  },
}

export const perfilSlice = registerSlice<PerfilState>({
  name: 'perfil',
  key: STORAGE_KEYS.PERFIL,
  defaults: defaultPerfil,
  migrate: migratePerfil,
  // Backups from before profiles existed (and transfer codes) don't have it: keep the name and picture
  keepIfMissing: true,
})

// Name and picture of the active profile
const perfil = {
  get: async () => readSlice(perfilSlice),
  save: async (changes: Partial<PerfilState>) => {
    const next = migratePerfil({ ...readSlice(perfilSlice), ...changes })
    writeSlice(perfilSlice, next)
    return next
  },
}

// ---------- Tests ----------

export const testsSlice = registerSlice<TestsConfig>({
  name: 'tests',
  key: STORAGE_KEYS.TESTS,
  defaults: defaultTestsConfig,
  migrate: migrateTestsConfig,
})

const allIntents = () => allOf(IDB_STORES.TEST_INTENTS, migrateIntent)
const allPreguntes = () => allOf(IDB_STORES.TEST_PREGUNTES, migratePreguntaDesada)

const getIntent = async (id: string) => {
  const intent = migrateIntent(await db.get(IDB_STORES.TEST_INTENTS, id))
  if (!intent) throw new ApiError(`test ${id} not found`)
  return intent
}

// Answers arrive faster than they are written: one change at a time, so none overwrites another
let testsQueue: Promise<unknown> = Promise.resolve()
const serialTests = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = testsQueue.then(fn, fn)
  testsQueue = next.catch(() => undefined)
  return next
}

const updateIntent = (id: string, changes: (prev: Intent) => Partial<Intent>) =>
  serialTests(async () => {
    const prev = await getIntent(id)
    return db.put<Intent>(IDB_STORES.TEST_INTENTS, { ...prev, ...changes(prev), modificat: now() })
  })

// Providers in use: active in the settings and connected on this device (the user's own ones need no session)
const proveidorsUsables = (config: TestsConfig, demanats?: ProveidorId[]) =>
  (Object.keys(config.proveidors) as ProveidorId[])
    .filter((id) => config.proveidors[id]?.actiu && (!demanats || demanats.includes(id)))
    .map((id) => proveidorById(id))
    .filter((p): p is NonNullable<typeof p> => !!p && (p.auth === 'none' || !!credencialOf(p.id)))

const errorCode = (e: unknown): TestProviderErrorCode => (e instanceof TestProviderError ? e.code : 'unknown')

// The mapping of a provider brought up to date with its tree (new sections, changes of our syllabus)
const correspondenciaAlDia = (id: ProveidorId, arbre: Node[]) => {
  const config = readSlice(testsSlice)
  const actual = config.correspondencia[id] ?? {}
  const next = proposaCorrespondencia(arbre, readSlice(structureSlice), actual)
  if (canonicalJson(next) !== canonicalJson(actual)) {
    writeSlice(testsSlice, { ...config, correspondencia: { ...config.correspondencia, [id]: next } })
  }
  return next
}

export interface Disponibles {
  // Questions each provider has for the scope
  preguntes: Partial<Record<ProveidorId, number>>
  // Providers that failed, with the reason
  errors: Partial<Record<ProveidorId, TestProviderErrorCode>>
}

const disponiblesPer = async (config: TestsConfig, abast: Abast, demanats?: ProveidorId[]) => {
  const out: Disponibles & { nodes: Partial<Record<ProveidorId, string[]>> } = { preguntes: {}, errors: {}, nodes: {} }
  for (const p of proveidorsUsables(config, demanats)) {
    try {
      const arbre = await p.arbre(credencialOf(p.id))
      const corr = p.capacitats.propi ? null : correspondenciaAlDia(p.id, arbre)
      const nodes = nodesOfAbast(abast, arbre, corr)
      // A scope with no node in this provider: nothing to ask (an empty list would mean the whole syllabus)
      if (abast.tipus !== 'general' && !nodes.length) {
        out.preguntes[p.id] = 0
        continue
      }
      out.nodes[p.id] = nodes
      out.preguntes[p.id] = disponiblesOf(arbre, nodes)
    } catch (e) {
      out.errors[p.id] = errorCode(e)
    }
  }
  return out
}

/** Stores a new test with its questions in their final order */
const nouIntent = async (
  setup: TestSetup,
  preguntes: PreguntaDesada[],
  llocs: Record<string, ReturnType<typeof ubicacioOf>>
) => {
  const t = now()
  const intent: Intent = {
    id: newId(),
    inici: t,
    fi: null,
    modificat: t,
    mode: setup.mode,
    temps_s: setup.temps_s,
    abast: setup.abast,
    ...(setup.origen ? { origen: setup.origen } : {}),
    ...(setup.origen === 'errors' && setup.repas_tot ? { repas_tot: true as const } : {}),
    proveidors: Array.from(new Set(preguntes.map((q) => q.proveidor))),
    respostes: preguntes.map((q) => ({
      pregunta: q.id,
      ...llocs[q.id],
      triada: null,
      correcta: q.correcta,
      ms: 0,
    })),
    actual: 0,
  }
  await db.put(IDB_STORES.TEST_INTENTS, intent)
  writeSlice(testsSlice, {
    ...readSlice(testsSlice),
    ultima_config: setup.origen ? readSlice(testsSlice).ultima_config : setup,
  })
  return intent
}

/** Where a stored question is in our syllabus now */
const llocDe = (q: PreguntaDesada, config: TestsConfig) => ubicacioOf(q, config.correspondencia[q.proveidor])

/**
 * A test with the questions failed or the saved ones: they are all on this device, so it works without connection
 * and asks no provider
 */
const crearRepas = async (config: TestsConfig, setup: TestSetup): Promise<Intent> => {
  const totes = Object.fromEntries((await allPreguntes()).map((q) => [q.id, q]))
  const candidates: PreguntaDesada[] = []
  if (setup.origen === 'errors') {
    // Only the ones due today (or all of them, to consolidate them at once)
    const avui = today()
    for (const f of estatErrors(await allIntents(), config.errors_passos).pendents) {
      if (!setup.repas_tot && f.proper > avui) continue
      const q = totes[f.pregunta]
      if (q && dinsAbast(setup.abast, llocDe(q, config))) candidates.push(q)
    }
  } else {
    for (const q of Object.values(totes)) if (q.desada && dinsAbast(setup.abast, llocDe(q, config))) candidates.push(q)
  }
  // The errors in the order they come back, the saved ones at random; then mixed
  const triades =
    setup.origen === 'errors' ? candidates.slice(0, setup.nombre) : barrejar(candidates).slice(0, setup.nombre)
  if (!triades.length) throw new ApiError('no questions')
  return nouIntent(setup, barrejar(triades), Object.fromEntries(triades.map((q) => [q.id, llocDe(q, config)])))
}

/**
 * Tests with questions from providers (see ../ESPECIFICACION-tests.md). The tests done keep the raw answers; every
 * mark and statistic is computed from them. The questions of a test are kept on this device, so it can be resumed
 * and reviewed without connection.
 */
export const tests = {
  config: async (): Promise<TestsConfig> => readSlice(testsSlice),
  saveConfig: async (changes: Partial<TestsConfig>): Promise<TestsConfig> => {
    const next = { ...readSlice(testsSlice), ...changes }
    writeSlice(testsSlice, next)
    return next
  },
  // Sessions of the providers connected on this device
  comptes: async () => comptesConnectats(),
  disponibles: async ({ abast, proveidors }: { abast: Abast; proveidors?: ProveidorId[] }): Promise<Disponibles> => {
    const { preguntes, errors } = await disponiblesPer(readSlice(testsSlice), abast, proveidors)
    return { preguntes, errors }
  },
  intents: async (): Promise<Intent[]> => allIntents(),
  // Creates a test: asks each provider its share of questions, mixes them and keeps them on this device
  crear: async (setup: TestSetup): Promise<Intent> => {
    const config = readSlice(testsSlice)
    if (setup.origen) return crearRepas(config, setup)
    // With several temes, each one gets the same share, so every tema has enough questions to count in the paquet
    let parts = [{ abast: setup.abast, disp: await disponiblesPer(config, setup.abast, setup.proveidors), nombre: 0 }]
    if (setup.abast.tipus === 'temes' && setup.abast.ids.length > 1) {
      parts = await Promise.all(
        setup.abast.ids.map(async (id) => {
          const abast: Abast = { tipus: 'temes', ids: [id] }
          return { abast, disp: await disponiblesPer(config, abast, setup.proveidors), nombre: 0 }
        })
      )
      const quotes = repartirIgual(
        Object.fromEntries(
          parts.map((part, i) => [i, Object.values(part.disp.preguntes).reduce((s: number, n) => s + (n ?? 0), 0)])
        ),
        setup.nombre
      )
      parts.forEach((part, i) => (part.nombre = quotes[i] ?? 0))
    } else parts[0].nombre = setup.nombre
    const preguntes: Pregunta[] = []
    for (const { disp, nombre } of parts) {
      const quotes = repartir(disp.preguntes, nombre)
      for (const [id, n] of Object.entries(quotes) as [ProveidorId, number][]) {
        const p = proveidorById(id)
        if (!p || !n) continue
        preguntes.push(...(await p.preguntes(credencialOf(id), { nodes: disp.nodes[id] ?? [], nombre: n })))
      }
    }
    if (!preguntes.length) {
      const failed = parts.flatMap((part) => Object.values(part.disp.errors))[0]
      throw failed ? new TestProviderError(failed) : new ApiError('no questions')
    }
    // The mapping as disponiblesPer just left it
    const corr = readSlice(testsSlice).correspondencia
    const t = now()
    const desades: Record<string, PreguntaDesada> = {}
    for (const q of preguntes) {
      // The user's own questions are already here: copy only the ones of other providers
      const prev = migratePreguntaDesada(await db.get(IDB_STORES.TEST_PREGUNTES, q.id))
      const desada = q.proveidor === 'local' && prev ? prev : { ...prev, ...q, creat: prev?.creat ?? t, modificat: t }
      if (q.proveidor !== 'local') await db.put(IDB_STORES.TEST_PREGUNTES, desada)
      desades[q.id] = desada
    }
    const ordre = barrejar(preguntes).map((q) => desades[q.id])
    return nouIntent(setup, ordre, Object.fromEntries(ordre.map((q) => [q.id, ubicacioOf(q, corr[q.proveidor])])))
  },
  // The questions of a test, in its order (missing ones are left out)
  preguntesOf: async (intent: Intent): Promise<PreguntaDesada[]> => {
    const out: PreguntaDesada[] = []
    for (const r of intent.respostes) {
      const q = migratePreguntaDesada(await db.get(IDB_STORES.TEST_PREGUNTES, r.pregunta))
      if (q) out.push(q)
    }
    return out
  },
  respondre: ({ id, index, triada, ms }: RespondreParams): Promise<Intent> =>
    updateIntent(id, (prev) => {
      if (prev.fi) throw new ApiError('test already finished')
      const respostes = prev.respostes.map((r, i) => (i === index ? { ...r, triada, ms: r.ms + ms } : r))
      return { respostes, actual: index }
    }),
  // The question shown, to resume the test there (and the time spent on the one left)
  moure: ({ id, index, ms, desde }: { id: string; index: number; ms: number; desde: number }): Promise<Intent> =>
    updateIntent(id, (prev) => ({
      actual: index,
      respostes: prev.respostes.map((r, i) => (i === desde ? { ...r, ms: r.ms + ms } : r)),
    })),
  // Ends a test. Its results wait to be sent to the providers that want them (see enviaPendents).
  acabar: async (id: string): Promise<Intent> => {
    const config = readSlice(testsSlice)
    const intent = await updateIntent(id, (prev) => {
      if (prev.fi) return {}
      const t = now()
      const enviament: Intent['enviament'] = {}
      for (const p of prev.proveidors) {
        const prov = proveidorById(p)
        if (
          config.proveidors[p]?.enviar_resultats &&
          (prov?.enviarResultat || (prev.origen === 'errors' && prov?.marcarRepas))
        ) {
          enviament[p] = { estat: 'pendent', intentat_el: t }
        }
      }
      return { fi: t, ...(Object.keys(enviament).length ? { enviament } : {}) }
    })
    if (intent.enviament) afegeixOutbox(intent.id)
    return intent
  },
  // Sends the results waiting on this device. Returns the tests that changed.
  enviaPendents: async (): Promise<Intent[]> => {
    const changed: Intent[] = []
    for (const id of outboxIds()) {
      const intent = migrateIntent(await db.get(IDB_STORES.TEST_INTENTS, id))
      if (!intent?.fi || !intent.enviament) {
        treuOutbox(id)
        continue
      }
      const preguntes = await tests.preguntesOf(intent)
      let pending = false
      const enviament = { ...intent.enviament }
      for (const [pid, estat] of Object.entries(intent.enviament) as [ProveidorId, { estat: string }][]) {
        if (estat.estat !== 'pendent') continue
        const p = proveidorById(pid)
        const cred = credencialOf(pid)
        if (!p?.enviarResultat || !cred) {
          pending = true
          continue
        }
        const propies = preguntes.filter((q) => q.proveidor === pid)
        const triades = Object.fromEntries(intent.respostes.map((r) => [r.pregunta, r.triada]))
        const segons = Math.round(
          intent.respostes.filter((r) => r.pregunta.startsWith(`${pid}:`)).reduce((s, r) => s + r.ms, 0) / 1000
        )
        try {
          await p.enviarResultat(cred, {
            preguntes: propies,
            triades,
            segons,
            mode: intent.mode,
            origen: intent.origen,
          })
          // A review of errors also tells the provider which ones are learned now
          if (intent.origen === 'errors' && p.marcarRepas) {
            for (const q of propies) {
              const t = triades[q.id]
              await p.marcarRepas(cred, q.id, t !== null && t === q.correcta)
            }
          }
          enviament[pid] = { estat: 'fet', intentat_el: now() }
        } catch (e) {
          const code = errorCode(e)
          // Without connection (or with too many calls) it is tried again later; anything else needs the user
          const retry = code === 'network' || code === 'rate_limit' || code === 'auth'
          if (retry) pending = true
          enviament[pid] = { estat: retry ? 'pendent' : 'error', intentat_el: now(), error: code }
        }
      }
      if (!pending) treuOutbox(id)
      if (canonicalJson(enviament) !== canonicalJson(intent.enviament)) {
        changed.push(await updateIntent(id, () => ({ enviament })))
      }
    }
    return changed
  },
  // Sends again the results of a test that failed (the user asks for it)
  reenvia: async (id: string): Promise<Intent> => {
    const intent = await updateIntent(id, (prev) => ({
      enviament: Object.fromEntries(
        Object.entries(prev.enviament ?? {}).map(([p, e]) => [
          p,
          e?.estat === 'error' ? { estat: 'pendent', intentat_el: now() } : e,
        ])
      ),
    }))
    afegeixOutbox(id)
    return intent
  },
  // Connects a provider with email and password, or with a pasted session
  connecta: async ({
    proveidor,
    email,
    password,
    token,
    enviar,
  }: {
    proveidor: ProveidorId
    email?: string
    password?: string
    token?: string
    enviar: boolean
  }): Promise<Compte> => {
    const p = proveidorById(proveidor)
    if (!p) throw new ApiError(`unknown provider ${proveidor}`)
    const cred = token
      ? await p.connectaAmbToken?.(token.trim())
      : await p.login?.((email ?? '').trim(), password ?? '')
    if (!cred) throw new ApiError(`provider ${proveidor} can't connect that way`)
    desaCredencial(proveidor, cred)
    const config = readSlice(testsSlice)
    writeSlice(testsSlice, {
      ...config,
      proveidors: { ...config.proveidors, [proveidor]: { actiu: true, enviar_resultats: enviar } },
    })
    // Map its syllabus right away (it is done again whenever it is used)
    try {
      correspondenciaAlDia(proveidor, await p.arbre(cred))
    } catch {
      // Not now: the next test does it
    }
    return cred.compte
  },
  // Disconnects a provider on this device only, or on every device (closing the session on the provider)
  desconnecta: async ({ proveidor, arreu }: { proveidor: ProveidorId; arreu: boolean }) => {
    const cred = credencialOf(proveidor)
    if (arreu && cred) {
      try {
        await proveidorById(proveidor)?.logout?.(cred)
      } catch {
        // The session is forgotten here anyway
      }
    }
    oblidaCredencial(proveidor, arreu)
    return proveidor
  },
  // Tree of a provider and its current mapping, for the mapping screen
  arbre: async (
    proveidor: ProveidorId
  ): Promise<{ nodes: Node[]; correspondencia: Record<string, Correspondencia | null> }> => {
    const p = proveidorById(proveidor)
    if (!p) throw new ApiError(`unknown provider ${proveidor}`)
    const nodes = await p.arbre(credencialOf(proveidor))
    return { nodes, correspondencia: correspondenciaAlDia(proveidor, nodes) }
  },
  // A section mapped by hand: to a tema or apartat, left out (null), or back to automatic ('auto')
  saveCorrespondencia: async ({
    proveidor,
    nodeId,
    value,
  }: {
    proveidor: ProveidorId
    nodeId: string
    value: Correspondencia | null | 'auto'
  }): Promise<TestsConfig> => {
    const config = readSlice(testsSlice)
    const { [nodeId]: _prev, ...rest } = config.correspondencia[proveidor] ?? {}
    const map =
      value === 'auto' ? rest : { ...rest, [nodeId]: value === null ? null : { ...value, manual: true as const } }
    const next = { ...config, correspondencia: { ...config.correspondencia, [proveidor]: map } }
    writeSlice(testsSlice, next)
    return next
  },
  removeIntent: async (id: string) => {
    await db.delete(IDB_STORES.TEST_INTENTS, id)
    return id
  },
  // The user's own questions («Les meves preguntes»)
  // The questions failed still to be learned, with the question itself when it is on this device
  // (spaced repetition: each one with the day it comes back), and how many were learned already
  errors: async (): Promise<{
    pendents: { fallada: PreguntaFallada; pregunta: PreguntaDesada }[]
    consolidades: number
  }> => {
    const config = readSlice(testsSlice)
    const totes = Object.fromEntries((await allPreguntes()).map((q) => [q.id, q]))
    const { pendents, consolidades } = estatErrors(await allIntents(), config.errors_passos)
    return {
      pendents: pendents
        .filter((f) => totes[f.pregunta])
        .map((f) => ({ fallada: { ...f, ...llocDe(totes[f.pregunta], config) }, pregunta: totes[f.pregunta] })),
      consolidades,
    }
  },
  // The saved questions, last saved first, with where they are in our syllabus
  desades: async (): Promise<(PreguntaDesada & { lloc: ReturnType<typeof ubicacioOf> })[]> => {
    const config = readSlice(testsSlice)
    return (await allPreguntes())
      .filter((q) => q.desada)
      .sort((a, b) => (b.desada as string).localeCompare(a.desada as string))
      .map((q) => ({ ...q, lloc: llocDe(q, config) }))
  },
  // Saves a question to go over it (or forgets it); also on its provider when results are sent there
  desar: async ({ id, valor }: { id: string; valor: boolean }): Promise<PreguntaDesada> => {
    const prev = migratePreguntaDesada(await db.get(IDB_STORES.TEST_PREGUNTES, id))
    if (!prev) throw new ApiError(`question ${id} not found`)
    const { desada: _old, ...rest } = prev
    const next: PreguntaDesada = { ...rest, modificat: now(), ...(valor ? { desada: now() } : {}) }
    await db.put(IDB_STORES.TEST_PREGUNTES, next)
    const p = proveidorById(prev.proveidor)
    const cred = credencialOf(prev.proveidor)
    if (p?.desar && cred && readSlice(testsSlice).proveidors[prev.proveidor]?.enviar_resultats) {
      // Best effort: it is saved here anyway
      await p.desar(cred, id, valor).catch(() => undefined)
    }
    return next
  },
  // Tells the provider a question is wrong
  avisarError: async ({ id, comentari }: { id: string; comentari: string }) => {
    const proveidor = id.slice(0, id.indexOf(':')) as ProveidorId
    const p = proveidorById(proveidor)
    const cred = credencialOf(proveidor)
    if (!p?.avisarError || !cred) throw new TestProviderError('auth')
    await p.avisarError(cred, id, comentari.trim())
    return id
  },
  propies: async (): Promise<PreguntaDesada[]> => (await allPreguntes()).filter((q) => q.proveidor === 'local'),
  savePropia: async ({ id, tema_id, row_id, enunciat, opcions, correcta, explicacio }: SavePreguntaParams) => {
    const prev = id ? migratePreguntaDesada(await db.get(IDB_STORES.TEST_PREGUNTES, id)) : null
    const t = now()
    const pregunta: PreguntaDesada = {
      id: prev?.id ?? `local:${newId()}`,
      proveidor: 'local',
      enunciat: enunciat.trim(),
      opcions: opcions.map((text, i) => ({ clau: TESTS.CLAUS[i], text: text.trim() })),
      correcta,
      ...(explicacio?.trim() ? { explicacio: explicacio.trim() } : {}),
      node: row_id ?? tema_id,
      tema_id,
      ...(row_id ? { row_id } : {}),
      creat: prev?.creat ?? t,
      modificat: t,
      ...(prev?.desada ? { desada: prev.desada } : {}),
    }
    return db.put(IDB_STORES.TEST_PREGUNTES, pregunta)
  },
  removePropia: async (id: string) => {
    await db.delete(IDB_STORES.TEST_PREGUNTES, id)
    return id
  },
  importCsv: async (text: string): Promise<CsvImportResult> => {
    const { preguntes, errors } = parseCsvPreguntes(text, readSlice(structureSlice))
    for (const p of preguntes) await tests.savePropia(p)
    return { importades: preguntes.length, errors }
  },
  // «Exàmens anteriors»: what is imported (null: nothing yet)
  examens: async (): Promise<ResumExamens | null> => resumExamens(await pestanyesExamens()),
  // Replaces the bank with the file made by banc.mjs and turns the provider on. Throws BancError when it is not one.
  importaExamens: async (text: string): Promise<ResumExamens & { descartades: number }> => {
    const { pestanyes, descartades } = parseBanc(text, now())
    await db.replaceAll(IDB_STORES.TEST_EXAMENS, pestanyes)
    const config = readSlice(testsSlice)
    writeSlice(testsSlice, {
      ...config,
      proveidors: { ...config.proveidors, examens: { actiu: true, enviar_resultats: false } },
    })
    correspondenciaAlDia('examens', arbreExamens(pestanyes))
    return { ...(resumExamens(pestanyes) as ResumExamens), descartades }
  },
  // Forgets the bank on every device (the tests done with it keep their questions)
  esborraExamens: async () => {
    await db.clear(IDB_STORES.TEST_EXAMENS)
    const config = readSlice(testsSlice)
    writeSlice(testsSlice, {
      ...config,
      proveidors: { ...config.proveidors, examens: { actiu: false, enviar_resultats: false } },
    })
    return null
  },
}

export default {
  perfil,
  plan,
  repassos,
  ics,
  backup,
  temari,
  mapes,
  mapaColors,
  anotacions,
  recursos,
  memoria,
  cliches,
  notes,
  pomodoro,
  publicacio,
  tests,
}
