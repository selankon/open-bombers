export const ROUTES = {
  HOME: '/',
  PLANIFICACIO: '/planificacio',
  REPASSOS: {
    TODAY: '/repassos',
    CALENDAR: '/repassos/calendari',
    PAQUET: '/repassos/paquet',
  },
  TEMARI: '/temari',
  TEMARI_PDF: '/temari/:id',
  MAPES: {
    LIST: '/mapes',
    EDITOR: '/mapes/:id',
  },
  MEMORIA: {
    ROOT: '/memoria',
    CODI: '/memoria/codi',
    FITXER: '/memoria/fitxer',
    CLICHES: '/memoria/cliches',
  },
  NOTES: {
    LIST: '/notes',
    EDITOR: '/notes/:id',
  },
  POMODORO: {
    TIMER: '/pomodoro',
    INFORMES: '/pomodoro/informes',
    AJUSTOS: '/pomodoro/ajustos',
  },
  TESTS: {
    NOU: '/tests',
    ESTADISTIQUES: '/tests/estadistiques',
    PREGUNTES: '/tests/preguntes',
    REPAS: '/tests/repas',
    FER: '/tests/fer/:id',
    RESULTAT: '/tests/resultat/:id',
  },
  SETTINGS: '/ajustos',
  SYNC: {
    // Dropbox sends the user back here after the login (must match the app's redirect URIs)
    DROPBOX_CALLBACK: '/ajustos/sincronitzacio/dropbox',
  },
} as const

// Path of one mind map in the editor
export const mapaPath = (id: string) => ROUTES.MAPES.EDITOR.replace(':id', encodeURIComponent(id))

// Path of one syllabus PDF in the reader
export const temariPdfPath = (id: string) => ROUTES.TEMARI_PDF.replace(':id', encodeURIComponent(id))

// Path of a test being done, and of the result of a finished one
export const ferTestPath = (id: string) => ROUTES.TESTS.FER.replace(':id', encodeURIComponent(id))
export const resultatPath = (id: string) => ROUTES.TESTS.RESULTAT.replace(':id', encodeURIComponent(id))
// New test with some temes already chosen (and how many questions, if given)
export const nouTestPath = ({ temes, nombre }: { temes: string[]; nombre?: number }) => {
  const params = new URLSearchParams({ temes: temes.join(',') })
  if (nombre) params.set('nombre', String(nombre))
  return `${ROUTES.TESTS.NOU}?${params}`
}

// Path of one note in its editor
export const notaPath = (id: string) => ROUTES.NOTES.EDITOR.replace(':id', encodeURIComponent(id))

// Id in the path of a note not written yet
export const NOVA_NOTA = 'nova'

// Path of a new note, maybe linked to a tema
export const novaNotaPath = (temaId?: string | null) =>
  notaPath(NOVA_NOTA) + (temaId ? `?tema=${encodeURIComponent(temaId)}` : '')
