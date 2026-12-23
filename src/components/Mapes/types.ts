// Colors of branches and drawings. Each one has the semantic tokens `mapa.<color>`, `mapa.<color>.bg`
// (soft tint) and `mapa.<color>.solid` (strong fill with white text)
export const MAPA_COLORS = ['tinta', 'primari', 'blau', 'verd', 'groc', 'vermell', 'lila'] as const
export type MapaColor = (typeof MAPA_COLORS)[number]
// Color picked by the user for an idea: `#rrggbb` or `#rrggbbaa` (see-through / transparent)
export type CustomColor = `#${string}`
export type NodeColor = MapaColor | CustomColor

// What an idea linked to a cliché shows: its text (the default, missing), its description, both or
// nothing (only a picture idea can show nothing: just its pictures)
export const CLICHE_MOSTRA = ['nota', 'tot', 'res'] as const
export type ClicheMostra = (typeof CLICHE_MOSTRA)[number]

/**
 * The picture of a picture idea. One built with Memòria keeps the phrase it read (`frase`) and a
 * signature of the pictures it used (`firma`): when those pictures change, the map draws it again.
 */
export interface NodeImatge {
  src: string
  w: number
  h: number
  frase?: string
  firma?: string
}

// Look of an idea
export const NODE_FORMES = ['rectangle', 'pindola', 'cercle', 'text'] as const
export type NodeForma = (typeof NODE_FORMES)[number]
export const NODE_EMPLENATS = ['buit', 'suau', 'ple'] as const
export type NodeEmplenat = (typeof NODE_EMPLENATS)[number]
export const NODE_MIDES = ['s', 'm', 'l'] as const
export type NodeMida = (typeof NODE_MIDES)[number]
// Background of a picture idea (missing: see-through): white like paper, or the soft tint of its branch
export const IMATGE_FONS = ['blanc', 'suau'] as const
export type ImatgeFons = (typeof IMATGE_FONS)[number]
// Border of an idea's box (world px). 0: no border.
export const NODE_VORA_GRUIXOS = [0, 1.5, 2, 3, 5] as const

/** Border of an idea set by hand. Missing width: the shape's own; missing color: the branch's. */
export interface NodeVora {
  gruix?: number
  color?: NodeColor
}

// Line from the parent to an idea
export const BRANCA_GRUIXOS = [1, 2, 3, 5, 8] as const
export const BRANCA_ESTILS = ['continua', 'discontinua', 'puntejada'] as const
export type BrancaEstil = (typeof BRANCA_ESTILS)[number]
export const BRANCA_TRACATS = ['corba', 'recta', 'colze'] as const
export type BrancaTracat = (typeof BRANCA_TRACATS)[number]

export interface BrancaStyle {
  // Width in px (default: depends on the depth)
  gruix?: number
  estil?: BrancaEstil
  tracat?: BrancaTracat
  // Arrow head at the idea
  fletxa?: boolean
  // Label written on the line
  text?: string
}

/**
 * A mind map node. Nodes without `pare` are roots (a map can hold several trees).
 * `x`/`y` are the center of the node in world coordinates.
 */
export interface MapaNode {
  id: string
  pare: string | null
  // With `cliche` it is the last text seen of that cliché: the map always shows the current one
  text: string
  // Linked cliché of Memòria (id): editing the idea edits the cliché
  cliche?: string
  // What a linked idea shows of its cliché (missing: its text)
  cliche_mostra?: ClicheMostra
  x: number
  y: number
  // Own color; when missing the node uses the color of its nearest colored ancestor
  color?: NodeColor
  // Hides the descendants
  plegat?: boolean
  // Style (defaults: rectangle, empty fill except roots, medium text)
  forma?: NodeForma
  emplenat?: NodeEmplenat
  mida?: NodeMida
  // Width of the box set by hand (world px): longer lines of text. Missing: it follows the text.
  ample?: number
  // Height of the box set by hand (world px). Text that doesn't fit ends with "…".
  alt?: number
  // Border of the box (missing: the one of its shape, in the branch color)
  vora?: NodeVora
  // Line that joins the node with its parent
  branca?: BrancaStyle
  // An idea that is a picture: a free picture dropped on an idea becomes its child, with a line like any
  // other idea. w / h: size when it was placed; `ample` resizes it keeping the ratio. Its text (one built
  // with Memòria, or linked to a cliché) is a caption under the picture.
  imatge?: NodeImatge
  // Background behind a picture idea and its caption
  fons?: ImatgeFons
  // Floating text made with the text tool: a free idea with the lighter type of a branch, not of a
  // central idea
  flotant?: boolean
}

export type Eina = 'ploma' | 'subratllador'

/**
 * A handwritten stroke. Points are [x, y, pressure] in world coordinates, or relative to the node
 * center when `node` is set (so the ink moves with the node).
 */
export interface MapaTrace {
  id: string
  node: string | null
  eina: Eina
  color: MapaColor
  gruix: number
  // Whether the pressure comes from a pen (otherwise it is simulated from the speed)
  pressio?: boolean
  punts: [number, number, number][]
}

export const FORMA_TIPUS = ['rect', 'elipse', 'linia', 'fletxa'] as const
export type FormaTipus = (typeof FORMA_TIPUS)[number]

/**
 * A geometric shape drawn with the shapes tool, from (x1, y1) to (x2, y2): world coordinates, or
 * relative to the center of the idea `node` when it is anchored to one (it moves with it)
 */
export interface MapaForma {
  id: string
  // Idea the shape is anchored to (mind maps only; PDF shapes never have it)
  node?: string
  tipus: FormaTipus
  x1: number
  y1: number
  x2: number
  y2: number
  color: MapaColor
  gruix: number
}

/**
 * A free pasted / inserted picture. (x, y) is the top-left corner. `src` is a data URL.
 * Dropped on an idea it stops being a drawing and becomes a picture idea (`MapaNode.imatge`).
 */
export interface MapaImatge {
  id: string
  x: number
  y: number
  w: number
  h: number
  src: string
}

// Everything the editor changes (and undo / redo restores)
export interface MapaContingut {
  nodes: MapaNode[]
  traces: MapaTrace[]
  formes: MapaForma[]
  imatges: MapaImatge[]
}

export interface MapaMental extends MapaContingut {
  id: string
  titol: string
  // Linked tema (id) and apartat (row_id). Both null for a free map.
  tema_id: string | null
  row_id: string | null
  creat: string
  modificat: string
}

// A single map saved as a file to share it (".mapa.json")
export interface MapaFile {
  format: string
  version: number
  exported_at: string
  mapa: MapaMental
}

// What the list needs from every map
export interface MapaResum {
  id: string
  titol: string
  tema_id: string | null
  row_id: string | null
  creat: string
  modificat: string
  num_nodes: number
}

export interface NouMapaParams {
  titol: string
  tema_id: string | null
  row_id: string | null
  // Initial nodes (e.g. the tema with its apartats). Empty: one root with the title.
  nodes?: MapaNode[]
}

export interface MapaInfoParams {
  id: string
  titol: string
  tema_id: string | null
  row_id: string | null
}

export type SaveContentParams = { id: string } & MapaContingut

export interface Viewport {
  x: number
  y: number
  k: number
}

// Canvas tools
export type Tool = 'seleccio' | 'text' | 'ploma' | 'subratllador' | 'goma' | 'forma'

// Selected drawing element (ideas use their own selection)
export type ItemRef = { kind: 'trace' | 'forma' | 'imatge'; id: string }

// Measured size of every node (world px)
export type NodeSizes = Record<string, { w: number; h: number }>
