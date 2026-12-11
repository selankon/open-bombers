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
  NOTES: '/notes',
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
