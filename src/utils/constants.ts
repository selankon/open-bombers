import { APP_SLUG, profileScope } from './profiles'

// App slug used to namespace storage keys and custom events (defined with the profiles, see utils/profiles.ts)
export { APP_SLUG }

// Prefix of everything stored by the active profile: `bombers` for the default profile, `bombers__<id>` otherwise
export const PROFILE_SCOPE = profileScope()

/**
 * localStorage keys of one profile, from its scope (see utils/profiles.ts). Every persisted slice of data has its
 * own key (see services/storage.ts).
 */
export const profileStorageKeys = (scope: string) =>
  ({
    STRUCTURE: `${scope}_structure`,
    CELLS: `${scope}_cells`,
    REPASSOS: `${scope}_repassos`,
    ICS: `${scope}_ics`,
    // Accent palette of the profile on this device (not a slice: not synced nor in backups)
    PALETTE: `${scope}_palette`,
    MAPA_COLORS: `${scope}_mapa_colors`,
    // Published calendar (subscription link). A slice: every device shows the same link.
    PUBLICACIO: `${scope}_publicacio`,
    // Name and picture of the profile. A slice: synced and saved in backups.
    PERFIL: `${scope}_perfil`,
    // Sync settings of this device (provider, credentials, encryption key). Not a slice: never in backups.
    SYNC: `${scope}_sync`,
    // Sync cursor and remote revisions known by this device
    SYNC_STATE: `${scope}_sync_state`,
    // Pomodoro settings. A slice: synced and saved in backups.
    POMODORO: `${scope}_pomodoro`,
    // The pomodoro timer running on this device, and where the current pomodoro went (not slices: device only)
    POMODORO_TIMER: `${scope}_pomodoro_timer`,
    POMODORO_FOCUS: `${scope}_pomodoro_focus`,
    // Tests: settings and mapping of the providers. A slice: synced and saved in backups.
    TESTS: `${scope}_tests`,
    // Sessions (tokens) of the test providers. A slice that is synced (encrypted) but never saved in backups.
    TESTS_COMPTES: `${scope}_tests_comptes`,
    // Test providers disconnected on this device only (not a slice: device only)
    TESTS_LOCAL: `${scope}_tests_local`,
    // Finished tests whose results this device still has to send to a provider (device only)
    TESTS_OUTBOX: `${scope}_tests_outbox`,
  }) as const

// IndexedDB database of one profile, for the data too big for localStorage (mind maps, PDF annotations, own
// files, memory pictures)
export const profileDbName = (scope: string) => `${scope}_db`

// localStorage keys of the active profile, plus the ones shared by every profile (language, dismissed banner)
export const STORAGE_KEYS = {
  ...profileStorageKeys(PROFILE_SCOPE),
  PWA_BANNER_DISMISSED: 'pwaBannerDismissed',
  LANGUAGE: `${APP_SLUG}_lang`,
} as const

// Profiles: name and picture, and switching between them
export const PERFIL = {
  NOM_MAX: 40,
  // The picture is cropped square and kept this small (px), so it fits in localStorage and in the sync
  FOTO_PX: 256,
  FOTO_QUALITY: 0.85,
  // Length of the id of a new profile (lowercase letters and digits)
  ID_LENGTH: 8,
  // Switching profiles: the shortest wait before reloading (so the editors being left save and the veil fades in)
  // and the longest wait for the pending saves (ms)
  SWITCH_MIN_MS: 450,
  SWITCH_MAX_WAIT_MS: 3000,
} as const

// Current version of the backup file format
export const BACKUP_VERSION = 11

// Prefix of the compressed text code used to move data between devices
export const BACKUP_CODE_PREFIX = 'BMB2:'

export const BACKUP_FILE_NAME = 'bombers_copia_seguretat.json'
export const CSV_FILE_NAME = 'planificacio_optim_bombers.csv'
export const CSV_FLAT_FILE_NAME = 'planificacio_pla.csv'
export const ICS_FILE_NAME = 'repassos_bombers.ics'

// MS interval to check for a new PWA version
export const UPDATE_PWA_INTERVAL = 1000 * 60 * 2 // 2 minutes

// Fired when local data changes from outside React Query (e.g. another tab)
export const DATA_CHANGED_EVENT = `${APP_SLUG}:data-changed`

// Score inputs
export const SCORE = { MIN: 0, MAX: 10 }

// Average thresholds for the apartat level (0-10 scale)
export const APARTAT_LEVEL_THRESHOLDS = { NM: 5, NA: 7.5 }

// Average thresholds for the tema level (NB=1, NM=2, NA=3)
export const TEMA_LEVEL_THRESHOLDS = { NM: 1.67, NA: 2.34 }

// How many latest scores are averaged to get the apartat level
export const LEVEL_LAST_SCORES = 3

// Days shown in the "next days" preview of the today view
export const TODAY_PREVIEW_DAYS = 7

// Weeks ahead for which test sessions of the study package are projected (they depend on the results)
export const TEST_PROJECCIO_SETMANES = 8

// To fill a test with few temes, a tema can be brought forward a quarter of its interval, and at least these days
export const TEST_MIN_EARLY_DAYS = 3

// Official server of the syllabus PDFs (convocatòria ACCÉS 81/26). It sends CORS headers, so the app can fetch them
export const TEMARI_BASE_URL =
  'https://interior.gencat.cat/web/.content/home/030_arees_dactuacio/bombers/acces_al_cos_de_bombers/convocatories/convocatories_de_bombers/ACCES-81_26'

// Cache Storage bucket holding the PDFs saved for offline reading
export const TEMARI_CACHE_NAME = `${APP_SLUG}_temari_v1`

// Pause between files on "download all", so browsers don't drop downloads
export const TEMARI_DOWNLOAD_DELAY = 400

// IndexedDB database of the active profile
export const IDB_NAME = profileDbName(PROFILE_SCOPE)
export const IDB_VERSION = 10
export const IDB_STORES = {
  MAPES: 'mapes',
  ANOTACIONS: 'anotacions',
  // Extra temes and resources added by the user (data) and their files (one Blob per record, same id)
  RECURSOS: 'recursos',
  RECURSOS_FITXERS: 'recursos_fitxers',
  // Phonetic code and mental file: one record per digit and per number, with its picture
  MEMORIA: 'memoria',
  // Clichés (key → picture), the saved phrases built with the reader, and the lists that group them
  LLISTES: 'memoria_llistes',
  CLICHES: 'memoria_cliches',
  // Notes and tasks, maybe linked to temes
  NOTES: 'notes',
  // Pomodoros done: one record per day with its sessions (see components/Pomodoro)
  POMODOROS: 'pomodoros',
  // Tests done (one record per test, with the raw answers) and the questions they used, plus the user's own
  // questions (see components/Tests)
  TEST_INTENTS: 'test_intents',
  TEST_PREGUNTES: 'test_preguntes',
  // «Exàmens anteriors»: the imported bank of past exam questions, one record per tab of the source sheet
  TEST_EXAMENS: 'test_examens',
  // Sync: the version of every unit agreed on the last sync (the "base" of the three-way merge). Not synced.
  SYNC_BASE: 'sync_base',
} as const

// Memory techniques (phonetic code and mental file of the numbers)
export const MEMORIA = {
  // Numbers of the mental file: 0 to FITXER_MAX
  FITXER_MAX: 99,
  // Pictures: longest side kept (px) and encoder quality. Small, so 110 pictures fit in a backup.
  IMAGE_MAX_PX: 480,
  IMAGE_QUALITY: 0.8,
  // Printable sheets
  CODI_PDF_NAME: 'codi_fonetic.pdf',
  FITXER_PDF_NAME: 'fitxer_mental.pdf',
  CLICHES_PDF_NAME: 'cliches.pdf',
  // Pictures printed per cliché card, at most
  CLICHES_PDF_IMATGES: 6,
  // Cliché keys this long or longer also match ignoring case and accents (shorter ones, like C or Ca, are exact)
  CLICHE_CI_MIN: 3,
  // Suggestions shown while typing in the reader
  SUGGERIMENTS_MAX: 6,
  // Pictures read from one phrase, at most
  LECTOR_IMATGES_MAX: 40,
  // Picture inserted in a map or a PDF: height of each picture, gap and padding (px), caption size
  TIRA_ALT: 160,
  TIRA_GAP: 12,
  TIRA_PADDING: 16,
  TIRA_TEXT: 30,
  // Description of a cliché under the text: smaller, wrapped at the width of the pictures (or this one)
  TIRA_NOTA: 22,
  TIRA_NOTA_MIN_W: 640,
  TIRA_MAX_W: 3200,
} as const

// Notes
export const NOTES = {
  // Debounce of the title while writing it (ms)
  SAVE_DELAY: 600,
  // Name of an exported note without a title
  EXPORT_NAME: 'nota',
} as const

// Pomodoro timer
export const POMODORO = {
  // Limits of the settings (minutes, and pomodoros until the long break)
  DURADA_MIN: 1,
  DURADA_MAX: 120,
  CADA_MIN: 2,
  CADA_MAX: 12,
  OBJECTIU_MAX: 24,
  // A pomodoro stopped or skipped is kept in the reports when it ran at least this long (s)
  MIN_SAVE_S: 60,
  // A pomodoro skipped after this share of its time counts as done (towards the long break and the reports)
  COMPLET_RATIO: 0.9,
  // Each tab looks this often (ms) at what you have open and on screen, to know what you study
  FOCUS_SAMPLE_MS: 5000,
  // Without touching the keyboard, mouse or screen for this long (ms), the time stops counting for what is open
  IDLE_MS: 5 * 60_000,
  // An end found this late (ms, e.g. the app was closed) is recorded quietly: no alarm and no autostart
  LATE_MS: 60_000,
  // Name of the Web Lock held by the tab that rings the alarm and moves to the next period
  LOCK_NAME: `${PROFILE_SCOPE}-pomodoro`,
  // Every tab tells the others what it has open this often (ms); one quiet for longer drops from the list
  PRESENCE_MS: 5000,
  PRESENCE_TTL_MS: 15_000,
  // Materials listed in the reports, at most
  MATERIALS_MAX: 12,
} as const

// Tests with questions from providers (see ../ESPECIFICACION-tests.md)
export const TESTS = {
  // Number of questions of a test: choices and default
  NOMBRE_CHOICES: [10, 15, 25, 50, 100],
  NOMBRE_DEFAULT: 15,
  // Default time limit per question (s) when the test has a limit
  SEGONS_PER_PREGUNTA: 60,
  // Scoring by default: points of a right, wrong and blank answer (mark = max(0, points / questions) · 10)
  PUNTUACIO_DEFAULT: { encert: 1, error: -0.25, blanc: 0 },
  // Options of a question written by the user: at least and at most
  OPCIONS_MIN: 2,
  OPCIONS_MAX: 6,
  // Keys of the options, in order
  CLAUS: ['A', 'B', 'C', 'D', 'E', 'F'],
  // Results of the CSV import shown in the report, at most
  CSV_ERRORS_MAX: 20,
  CSV_FILE_NAME: 'preguntes.csv',
  // Òptim (unofficial API of bombers.optimacademia.cat, see the spec §5.2)
  OPTIM_API: 'https://bombers.optimacademia.cat/api/',
  // The content tree is asked again after this long (ms)
  OPTIM_ARBRE_TTL_MS: 10 * 60_000,
  // Longest wait for one call (ms)
  OPTIM_TIMEOUT_MS: 20_000,
  // Retry of the results waiting to be sent (ms)
  // Questions of a tema a test needs to count as a result of that tema in the paquet (default)
  MIN_PREGUNTES_TEMA: 5,
  // Spaced reviews of a failed question answered right that consolidate it (default, and most)
  ERRORS_PASSOS: 5,
  ERRORS_PASSOS_MAX: 6,
  // Days until a failed question comes back after each review answered right (the n-th right answer waits the n-th)
  ERRORS_INTERVALS_DIES: [1, 3, 7, 14, 28],
  // Days shown in the chart of the reviews to come
  ERRORS_DIES_GRAFIC: 28,
  OUTBOX_RETRY_MS: 5 * 60_000,
  // File of «Exàmens anteriors» made by integracions/examenes-pasados/banc.mjs: its format and newest version known
  EXAMENS_FORMAT: 'bombers-app/examens',
  EXAMENS_VERSION: 1,
} as const

// Prefix of the reader id of a PDF added by the user ("propi-<recurs id>"), so it never clashes with the official ones
export const RECURS_PDF_PREFIX = 'propi-'

// BroadcastChannel used to tell other tabs that IndexedDB data changed
export const IDB_CHANNEL = `${PROFILE_SCOPE}:idb`

// Mind map editor
export const MAPA = {
  // Debounce of the autosave while editing (ms)
  SAVE_DELAY: 600,
  // Max undo steps kept in memory
  HISTORY_LIMIT: 100,
  // Zoom limits
  ZOOM_MIN: 0.2,
  ZOOM_MAX: 2.5,
  // Zoom step of the +/- buttons and keyboard
  ZOOM_STEP: 1.2,
  // Zoom of one mouse wheel notch
  WHEEL_ZOOM_STEP: 1.15,
  // Opening a map never starts below this zoom (small screens center the main idea instead)
  READABLE_ZOOM: 0.6,
  // Spacing of the background dots (world px) and their minimum on screen
  GRID: 24,
  GRID_MIN: 12,
  // Distance between a node and a new child / sibling (world px)
  CHILD_GAP_X: 240,
  SIBLING_GAP_Y: 64,
  // Half gaps searched up and down for a free spot for a new idea before giving up (and overlapping)
  FREE_SPOT_STEPS: 6,
  // Approximate node box used to avoid overlaps and to fit the view
  NODE_W: 180,
  NODE_H: 48,
  // Size limits of an idea resized by hand (world px) and the step of its sliders
  NODE_AMPLE_MIN: 64,
  NODE_AMPLE_MAX: 800,
  NODE_ALT_MIN: 28,
  NODE_ALT_MAX: 600,
  NODE_AMPLE_STEP: 10,
  // Padding around the content when fitting the view (screen px)
  FIT_PADDING: 48,
  // Pointer movement (px) before a press becomes a drag
  DRAG_THRESHOLD: 4,
  // Max time between two presses of a double press (ms)
  DOUBLE_TAP_MS: 350,
  // Dragging an idea this close (screen px) to the row or column of its parent lines them up,
  // so the line between them comes out straight
  ALIGN_SNAP: 10,
  // Pasted pictures: longest side kept (px) and widest size placed on the map (world px)
  IMAGE_MAX_PX: 1600,
  IMAGE_QUALITY: 0.85,
  IMAGE_WORLD_W: 360,
  // Caption of a picture idea (world px): gap above it, text and description sizes
  CAPTION_GAP: 6,
  CAPTION_PX: 14,
  CAPTION_NOTA_PX: 12,
  // Padding of a picture idea with a background (world px)
  PICTURE_PAD: 8,
  // Stroke widths offered for each tool (world px)
  GRUIX: {
    ploma: [2, 4, 7],
    subratllador: [12, 20, 30],
    forma: [2, 4, 7],
  },
  // Eraser reach (screen px)
  ERASER_RADIUS: 10,
  // Hold to straighten: keeping the pen still this long (ms) at the end of a stroke turns it into a
  // straight line. Jitter tolerated while holding and shortest stroke that straightens (screen px).
  HOLD_STRAIGHT_MS: 500,
  HOLD_STRAIGHT_TOLERANCE: 6,
  HOLD_STRAIGHT_MIN_LEN: 24,
  // A straightened line snaps to horizontal, vertical or 45° when this close to it (degrees)
  STRAIGHT_SNAP_DEG: 6,
  // Export: margin around the content (world px), PNG scale, PDF longest side (px)
  EXPORT_PADDING: 40,
  EXPORT_PNG_SCALE: 2,
  EXPORT_MAX_PX: 8000,
  EXPORT_PDF_PX: 2400,
  // First value of the custom color picker when the idea has a palette color
  CUSTOM_COLOR: '#0e7c86',
  // Opacity step of the custom color (%)
  OPACITY_STEP: 5,
  // Custom colors kept for every map (the newest first)
  SAVED_COLORS_MAX: 16,
}

export const MAPA_PNG_EXT = '.png'
export const MAPA_PDF_EXT = '.pdf'
// File to share a single map with another Open Bombers user
export const MAPA_FILE_EXT = '.mapa.json'
export const MAPA_FILE_FORMAT = 'open-bombers-mapa'
export const MAPA_FILE_VERSION = 1

// PDF reader with annotations
export const PDF = {
  // Zoom limits (1 = page fits the width of the screen)
  ZOOM_MIN: 0.5,
  ZOOM_MAX: 4,
  ZOOM_STEP: 1.25,
  // Widest a page gets at zoom 1 (px), and the space around pages
  FIT_MAX_W: 960,
  GUTTER: 16,
  PAGE_GAP: 16,
  // Pages closer than this to the screen (in screen heights) are rendered
  RENDER_MARGIN: 1,
  // Wait after a zoom before re-rendering the pages sharper (ms)
  RERENDER_DELAY: 180,
  // Most pixels of one page canvas (iOS refuses bigger canvases)
  MAX_CANVAS_PX: 16_000_000,
  // Autosave debounce (ms)
  SAVE_DELAY: 600,
  // Wait after the text selection changes before the toolbar follows it (ms)
  SELECTION_DEBOUNCE: 150,
  // Stroke widths for each tool (PDF points)
  GRUIX: {
    ploma: [1.5, 2.5, 4],
    subratllador: [8, 12, 18],
    forma: [1.5, 2.5, 4],
  },
  // Eraser reach (screen px)
  ERASER_RADIUS: 10,
  // Pasted pictures: widest share of the page they take when placed
  IMAGE_PAGE_SHARE: 0.6,
  // Size of a note pin (screen px)
  NOTE_PIN: 28,
  // Blank sheets of the notes: gap between the dots of the paper (points)
  PAPER_DOT: 20,
  // Text written on the page: font sizes (PDF points), line height, width of a new box and narrowest box
  TEXT_MIDES: [10, 14, 20],
  TEXT_LINE: 1.25,
  TEXT_W: 200,
  TEXT_MIN_W: 40,
  // Frame around a text: widths offered, gap between the text and the frame, corner radius (PDF points)
  TEXT_VORA_GRUIX: [0.75, 1.5, 3],
  TEXT_VORA_PAD: 4,
  TEXT_VORA_RADIUS: 4,
  // Export: side of a sticky note icon (PDF points) and the author shown on the comments
  EXPORT_NOTE_SIZE: 20,
  EXPORT_AUTHOR: 'Open Bombers',
  // Export: underline thickness (share of the line height, never thinner than the minimum, in PDF points)
  EXPORT_UNDERLINE: 0.08,
  EXPORT_UNDERLINE_MIN: 0.75,
  // Export: quality of opaque pictures re-encoded as JPEG (WebP can't go into a PDF)
  EXPORT_JPEG_QUALITY: 0.9,
  // Export: corner radius of pictures (PDF points, same as the reader)
  EXPORT_IMAGE_RADIUS: 10,
}

// Suffix of an exported PDF with its annotations ("tema-9.pdf" → "tema-9-anotat.pdf")
export const PDF_ANOTAT_SUFFIX = '-anotat.pdf'

// Fired (in this tab) when local data is written, with the sync units it touched (see services/sync/events.ts)
export const LOCAL_CHANGE_EVENT = `${APP_SLUG}:local-change`

// Sync between devices through a storage the user brings (Dropbox, …). See ../ESPECIFICACION-sincronitzacio.md
export const SYNC = {
  // Version of the remote format (meta.json)
  FORMAT_VERSION: 1,
  // Prefix of the pairing code (QR or text)
  PAIRING_PREFIX: 'OBSYNC1:',
  // 2: the code names the cloud folder of a profile (`f`). Codes of the default profile (cloud root) stay 1, so
  // older versions of the app still read them, and reject the others instead of syncing them into the root.
  PAIRING_VERSION: 2,
  // Remote layout
  META_FILE: 'meta.json',
  DATA_DIR: 'd',
  // One small encrypted file per device, to list the connected devices
  DEVICES_DIR: 'p',
  // Cloud folders of the profiles other than the default one (which keeps the root): `perfils/<id>/…`
  PROFILES_DIR: 'perfils',
  CALENDAR_FILE: 'calendari.ics',
  // Wait after a local change before syncing (ms)
  DEBOUNCE_MS: 5000,
  // Periodic sync while the app is open (minutes): default and choices
  INTERVAL_DEFAULT_MIN: 5,
  INTERVAL_CHOICES_MIN: [1, 5, 15, 30, 60],
  // Conditional upload retries in one cycle when another device wrote the same file
  MAX_CONFLICT_RETRIES: 3,
  // Backoff after a failed sync (ms): first wait and longest wait
  BACKOFF_MIN_MS: 15_000,
  BACKOFF_MAX_MS: 5 * 60_000,
  // A device refreshes its entry in the list of devices at most this often (ms)
  DEVICE_HEARTBEAT_MS: 60 * 60_000,
  // A device that hasn't synced for this many days is shown as inactive
  DEVICE_STALE_DAYS: 30,
  // Name of the Web Lock that keeps a single tab syncing
  LOCK_NAME: `${PROFILE_SCOPE}-sync`,
  // Dropbox: upload limit of one call (bigger files go through an upload session)
  DROPBOX_UPLOAD_MAX: 140 * 1024 * 1024,
  DROPBOX_UPLOAD_CHUNK: 8 * 1024 * 1024,
  // sessionStorage key holding the PKCE verifier and state during the OAuth redirect
  DROPBOX_OAUTH_SESSION: `${APP_SLUG}_dropbox_oauth`,
} as const
