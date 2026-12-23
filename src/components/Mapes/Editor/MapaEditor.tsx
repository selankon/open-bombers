import { Box, Button, Icon, useDisclosure, useToast } from '@chakra-ui/react'
import { DragEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { firmaImatges, imatgesDeFrase } from '~components/Memoria/cliches'
import { renderTira } from '~components/Memoria/export/tira'
import { MemoriaInsert, MemoriaPicker } from '~components/Memoria/MemoriaPicker'
import { useCliches, useMemoria } from '~components/Memoria/queries'
import { Cliche } from '~components/Memoria/types'
import { useDiccionari } from '~components/Memoria/useFrase'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { icons } from '~theme/icons'
import { MAPA } from '~utils/constants'
import {
  anchorIdOf,
  anchorTargetOf,
  anchorToNodeUnder,
  BrancaCopiada,
  clicheText,
  contentBounds,
  copyBranch,
  eraseAt,
  findItem,
  freshIds,
  imatgeNodeSize,
  imatgeToNode,
  makeTrace,
  moveItem,
  onNodes,
  pasteBranch,
  pastedId,
  placeImatge,
  removeItem,
  removeNodeContent,
  resizeImatge,
  restyleItem,
  setAnchor,
  withCliches,
} from '../content'
import { getBrancaCopiada, setBrancaCopiada, useBrancaCopiada } from '../clipboard'
import { useExportMapa } from '../export/useExportMapa'
import { imageFromData, imageFromFile } from '../images'
import {
  addChild,
  addRoot,
  addSibling,
  attachTo,
  byId,
  centerOn,
  colorOf,
  fitViewport,
  isOffscreen,
  moveSubtree,
  neighbour,
  newId,
  rootOf,
  setBoxSize,
  BoxSize,
  setBranchColor,
  subtreeIds,
  toWorld,
  updateNode,
} from '../logic'
import { useSaveMapaContent } from '../queries'
import {
  BrancaStyle,
  ClicheMostra,
  ItemRef,
  MapaColor,
  MapaContingut,
  MapaForma,
  MapaMental,
  MapaNode,
  MapaTrace,
  NodeColor,
  NodeSizes,
  Tool,
} from '../types'
import { Brush, Canvas, CanvasHandle } from './Canvas'
import { EditorHeader } from './EditorHeader'
import { StylePanel } from './StylePanel'
import { ContextBar, ToolRail } from './Toolbar'
import { useEditorState } from './useEditorState'
import { useViewport } from './useViewport'

// Callback with a stable identity that always runs the latest version (keeps memoized nodes from re-rendering)
const useStable = <A extends unknown[], R>(fn: (...args: A) => R) => {
  const ref = useRef(fn)
  ref.current = fn
  return useCallback((...args: A) => ref.current(...args), [])
}

type BrushTool = 'ploma' | 'subratllador' | 'forma'

const DEFAULT_BRUSHES: Record<BrushTool, Brush> = {
  ploma: { color: 'tinta', gruix: MAPA.GRUIX.ploma[1], forma: 'rect' },
  subratllador: { color: 'groc', gruix: MAPA.GRUIX.subratllador[1], forma: 'rect' },
  forma: { color: 'tinta', gruix: MAPA.GRUIX.forma[1], forma: 'rect' },
}

const contentOf = (m: MapaMental): MapaContingut => ({
  nodes: m.nodes,
  traces: m.traces,
  formes: m.formes,
  imatges: m.imatges,
})

const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || (el as HTMLElement).isContentEditable)
}

// Some text of the page is selected: copying it is the browser's job
const hasTextSelection = () => !!window.getSelection()?.toString()

/** What an idea linked to a cliché shows, from the choices of the Memòria picker */
const mostraOf = (
  c: Cliche,
  { ambText, ambNota }: { ambText: boolean; ambNota: boolean },
  imatge: boolean
): ClicheMostra | undefined => {
  const nota = ambNota && !!c.nota.trim()
  if (ambText) return nota ? 'tot' : undefined
  if (nota) return 'nota'
  return imatge ? 'res' : undefined
}

// Line breaks of the system clipboard can change on the way (\r\n on Windows)
const sameText = (a: string, b: string) => a.replace(/\r\n/g, '\n').trim() === b.replace(/\r\n/g, '\n').trim()

/**
 * Mind map editor: canvas, tools, keyboard shortcuts, pictures, export and autosave
 */
export const MapaEditor = ({ mapa }: { mapa: MapaMental }) => {
  const { t } = useTranslation()
  const toast = useToast()
  // The editor owns the content once opened (later cache updates are its own saves)
  const initial = useMemo(() => contentOf(mapa), [])
  const { content: raw, apply, patch, checkpoint, undo, redo, drop, canUndo, canRedo } = useEditorState(initial)
  // Ideas linked to a cliché always show its current text
  const { data: clichesData } = useCliches()
  const cliches = clichesData?.cliches
  const content = useMemo(() => withCliches(raw, cliches), [raw, cliches])
  // Pictures built with Memòria are drawn again when the pictures they used change
  const { data: memoriaData } = useMemoria()
  const dic = useDiccionari(memoriaData, clichesData)
  const nodes = content.nodes
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<ItemRef | null>(null)
  const [editing, setEditing] = useState<{ id: string; draft: string | null } | null>(null)
  const [labelEditingId, setLabelEditingId] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ ids: Set<string>; target: string | null } | null>(null)
  // Idea under a free picture being dragged: dropped there, the picture hangs from it
  const [pictureTarget, setPictureTarget] = useState<string | null>(null)
  const [tool, setToolState] = useState<Tool>('seleccio')
  // Style panel of the selected idea (also opened with Ctrl+E)
  const [styleOpen, setStyleOpen] = useState(false)
  const [brushes, setBrushes] = useState(DEFAULT_BRUSHES)
  // Node just created: its first text joins the creation in the undo history
  const freshId = useRef<string | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<CanvasHandle>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { vp, vpRef, setVp, size, zoomBy } = useViewport(areaRef)
  const contentRef = useRef(raw)
  contentRef.current = raw
  const { exportMapa, busy: exporting } = useExportMapa()

  const map = useMemo(() => byId(nodes), [nodes])
  const selected = selectedId ? map[selectedId] : undefined
  const brushTool: BrushTool = tool === 'subratllador' || tool === 'forma' ? tool : 'ploma'
  const brush = brushes[brushTool]

  // ---- Measured node sizes (batched once per frame) ----
  const sizesRef = useRef<NodeSizes>({})
  const [sizes, setSizes] = useState<NodeSizes>({})
  const sizeFrame = useRef(0)
  const onSize = useCallback((id: string, w: number, h: number) => {
    const prev = sizesRef.current[id]
    if (prev && prev.w === w && prev.h === h) return
    sizesRef.current = { ...sizesRef.current, [id]: { w, h } }
    cancelAnimationFrame(sizeFrame.current)
    sizeFrame.current = requestAnimationFrame(() => setSizes(sizesRef.current))
  }, [])

  // ---- Autosave ----
  const { mutateAsync: saveContent } = useSaveMapaContent()
  const savedRef = useRef(initial)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  // The map is being deleted: nothing more to save
  const removed = useRef(false)
  const stopSaving = useStable(() => {
    removed.current = true
    clearTimeout(timer.current)
  })

  const flush = useStable(async () => {
    clearTimeout(timer.current)
    const current = contentRef.current
    if (removed.current || current === savedRef.current) return
    const previous = savedRef.current
    savedRef.current = current
    try {
      // Linked ideas keep the last text of their cliché, so the map reads well without it
      await saveContent({ id: mapa.id, ...withCliches(current, cliches) })
    } catch {
      savedRef.current = previous
      if (!toast.isActive('mapa-save-error')) {
        toast({
          id: 'mapa-save-error',
          title: t('mapes.save_error', { defaultValue: 'No s’han pogut desar els canvis' }),
          description: t('mapes.save_error_desc', {
            defaultValue: 'Els canvis són a la pantalla però no al dispositiu. Ho tornarem a provar al proper canvi.',
          }),
          status: 'error',
          duration: 5000,
          isClosable: true,
        })
      }
    }
  })

  // Save a moment after the last change
  useEffect(() => {
    if (raw === savedRef.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, MAPA.SAVE_DELAY)
  }, [raw, flush])

  // Save right away when leaving the editor or hiding the app
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [flush])

  // ---- Viewport ----
  const fitted = useRef(false)
  const fit = useStable(() => setVp(fitViewport(contentBounds(contentRef.current, sizesRef.current), size.w, size.h)))

  // Centers the main idea of the selected branch (or of the map) keeping the zoom
  const center = useStable(() => {
    const c = contentRef.current
    const root = (selectedId && rootOf(byId(c.nodes), selectedId)) || c.nodes.find((n) => !n.pare)
    if (root) return setVp((v) => centerOn(v, root.x, root.y, size.w, size.h))
    const b = contentBounds(c, sizesRef.current)
    if (b) setVp((v) => centerOn(v, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, size.w, size.h))
  })

  // Show the whole map once the canvas has a size (or its main idea, when the whole map would be too small)
  useEffect(() => {
    if (fitted.current || !size.w || !size.h) return
    fitted.current = true
    const all = fitViewport(contentBounds(contentRef.current, sizesRef.current), size.w, size.h)
    const root = contentRef.current.nodes.find((n) => !n.pare)
    if (all.k >= MAPA.READABLE_ZOOM || !root) return setVp(all)
    setVp(centerOn({ x: 0, y: 0, k: MAPA.READABLE_ZOOM }, root.x, root.y, size.w, size.h))
  }, [size, setVp])

  // Keep the selected node in view (new nodes, keyboard navigation)
  useEffect(() => {
    if (!selected || drag) return
    if (isOffscreen(vpRef.current, selected.x, selected.y, size.w, size.h)) {
      setVp((v) => centerOn(v, selected.x, selected.y, size.w, size.h))
    }
  }, [selectedId])

  // Close the style panel when the selection changes
  useEffect(() => setStyleOpen(false), [selectedId])

  // ---- Selection and tools ----
  const keepFocus = () =>
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (!active || active === document.body) canvasRef.current?.focus()
    })

  const select = useStable((id: string | null) => {
    setSelectedId(id)
    if (id) setSelectedItem(null)
    if (editing && editing.id !== id) setEditing(null)
  })

  const selectItem = useStable((ref: ItemRef | null) => {
    setSelectedItem(ref)
    if (ref) {
      setSelectedId(null)
      setEditing(null)
    }
  })

  const setTool = useStable((next: Tool) => {
    setToolState(next)
    setSelectedItem(null)
    setEditing(null)
    setLabelEditingId(null)
    if (next !== 'seleccio') setSelectedId(null)
    canvasRef.current?.focus()
  })

  const setBrush = useStable((p: Partial<Brush>) =>
    setBrushes((b) => ({ ...b, [brushTool]: { ...b[brushTool], ...p } }))
  )

  const startEdit = useStable((id: string, draft: string | null = null) => {
    setSelectedId(id)
    setSelectedItem(null)
    const node = contentRef.current.nodes.find((n) => n.id === id)
    // An idea linked to a cliché follows its text, and a picture has none to write: their options (what
    // shows of the cliché, the background of the picture) are in the style panel
    if (node?.imatge || (node?.cliche && cliches?.some((c) => c.id === node.cliche))) {
      setEditing(null)
      return setStyleOpen(true)
    }
    setEditing({ id, draft })
  })

  // ---- Ideas ----
  const createAndEdit = (id: string, make: (ns: MapaNode[]) => MapaNode[]) => {
    apply(onNodes(make))
    freshId.current = id
    startEdit(id)
  }

  const addChildOf = useStable((parentId: string | null) => {
    const id = newId()
    if (parentId) return createAndEdit(id, (ns) => addChild(ns, parentId, '', id).nodes)
    const c = toWorld(vpRef.current, size.w / 2, size.h / 2)
    createAndEdit(id, (ns) => addRoot(ns, c.x, c.y, '', id).nodes)
  })

  const addSiblingOf = useStable((nodeId: string) => {
    const id = newId()
    createAndEdit(id, (ns) => addSibling(ns, nodeId, '', id).nodes)
  })

  const removeNode = useStable((id: string) => {
    const parent = map[id]?.pare ?? null
    apply((c) => removeNodeContent(c, id))
    setEditing(null)
    setSelectedId(parent)
    keepFocus()
  })

  const commit = useStable((id: string, text: string, next?: 'child' | 'sibling') => {
    if (editing?.id !== id) return
    setEditing(null)
    keepFocus()
    const node = contentRef.current.nodes.find((n) => n.id === id)
    if (!node) return
    const value = text.trim()
    const hasChildren = contentRef.current.nodes.some((n) => n.pare === id)
    if (freshId.current === id) {
      freshId.current = null
      // A new idea left empty stays (it shows "Nova idea" and can be moved and written later), but an
      // empty floating text would be invisible: it disappears without leaving an undo step. Esc drops both.
      if (!value && !hasChildren && node.flotant) {
        drop()
        setSelectedId(node.pare)
        return
      }
      patch(onNodes((ns) => updateNode(ns, id, { text: value })))
    } else if (value !== node.text) {
      // The cliché of a linked idea no longer exists: the idea becomes a plain one
      apply(
        onNodes((ns) =>
          updateNode(
            ns,
            id,
            node.cliche ? { text: value, cliche: undefined, cliche_mostra: undefined } : { text: value }
          )
        )
      )
    }
    if (next === 'child') addChildOf(id)
    else if (next === 'sibling') addSiblingOf(id)
  })

  const cancel = useStable((id: string) => {
    if (editing?.id !== id) return
    setEditing(null)
    const node = contentRef.current.nodes.find((n) => n.id === id)
    if (freshId.current === id) {
      freshId.current = null
      drop()
      setSelectedId(node?.pare ?? null)
    }
    keepFocus()
  })

  const toggleFold = useStable((id: string) => {
    const node = map[id]
    if (node) apply(onNodes((ns) => updateNode(ns, id, { plegat: !node.plegat })))
  })

  // Dragging in the color picker or the opacity slider: the whole drag is a single undo step
  const pickingColor = useRef(false)
  const setColor = useStable((c: NodeColor) => {
    pickingColor.current = false
    if (selectedId) apply(onNodes((ns) => setBranchColor(ns, selectedId, c)))
  })
  const previewColor = useStable((c: NodeColor) => {
    if (!selectedId) return
    if (!pickingColor.current) {
      pickingColor.current = true
      checkpoint()
    }
    patch(onNodes((ns) => setBranchColor(ns, selectedId, c)))
  })
  const endColorPreview = useStable(() => (pickingColor.current = false))
  const setNodeStyle = useStable((p: Partial<Pick<MapaNode, 'forma' | 'emplenat' | 'mida' | 'fons' | 'vora'>>) => {
    if (selectedId) apply(onNodes((ns) => updateNode(ns, selectedId, p)))
  })

  const setBranca = (id: string, p: Partial<BrancaStyle>) =>
    apply(
      onNodes((ns) => {
        const node = ns.find((n) => n.id === id)
        if (!node) return ns
        const branca: BrancaStyle = { ...node.branca, ...p }
        if (!branca.text?.trim()) delete branca.text
        if (!branca.fletxa) delete branca.fletxa
        return updateNode(ns, id, { branca: Object.keys(branca).length ? branca : undefined })
      })
    )

  // ---- Labels on lines ----
  const editLabel = useStable((id: string) => {
    if (!contentRef.current.nodes.find((n) => n.id === id)?.pare) return
    setSelectedId(id)
    setLabelEditingId(id)
  })
  const commitLabel = useStable((id: string, text: string) => {
    setLabelEditingId(null)
    if ((map[id]?.branca?.text ?? '') !== text.trim()) setBranca(id, { text: text.trim() })
    keepFocus()
  })
  const cancelLabel = useStable(() => {
    setLabelEditingId(null)
    keepFocus()
  })

  // ---- Dragging ----
  const onDragStart = useStable((id: string) => {
    checkpoint()
    setSelectedId(id)
    setDrag({ ids: subtreeIds(contentRef.current.nodes, id), target: null })
  })
  const onDragMove = useStable((id: string, dx: number, dy: number, target: string | null) => {
    patch(onNodes((ns) => moveSubtree(ns, id, dx, dy)))
    setDrag((d) => (d && d.target !== target ? { ...d, target } : d))
  })
  const onDragEnd = useStable((id: string, target: string | null) => {
    if (target) patch(onNodes((ns) => attachTo(ns, id, target)))
    setDrag(null)
  })
  const onItemDragStart = useStable(() => checkpoint())
  const onItemDragMove = useStable((ref: ItemRef, dx: number, dy: number, target: string | null) => {
    patch((c) => moveItem(c, ref, dx, dy))
    setPictureTarget(target)
  })
  // Where a drawing is dropped decides what it follows (same undo step as the drag): a picture dropped on
  // an idea becomes its child; ink and shapes follow the idea under them, or nothing
  const onItemDragEnd = useStable((ref: ItemRef, target: string | null) => {
    setPictureTarget(null)
    if (ref.kind === 'imatge') {
      if (!target) return
      patch((c) => imatgeToNode(c, ref.id, target))
      if (navigator.vibrate) navigator.vibrate(8)
      return select(ref.id)
    }
    const before = anchorIdOf(contentRef.current, ref)
    const next = anchorToNodeUnder(contentRef.current, ref, sizesRef.current)
    if (anchorIdOf(next, ref) !== before && navigator.vibrate) navigator.vibrate(8)
    patch((c) => anchorToNodeUnder(c, ref, sizesRef.current))
  })
  const onResize = useStable((id: string, w: number, h: number) => patch((c) => resizeImatge(c, id, w, h)))
  // Dragging a corner patches (after onResizeStart's checkpoint); a double click resets the size as one step
  const onNodeBox = useStable((id: string, size: BoxSize | null, at?: { x: number; y: number }) =>
    (size ? patch : apply)(onNodes((ns) => setBoxSize(ns, id, size, at)))
  )

  const onBackgroundDoubleClick = useStable((x: number, y: number) => {
    const id = newId()
    createAndEdit(id, (ns) => addRoot(ns, x, y, '', id).nodes)
  })

  // Text tool: writes a floating text where the tap was (or edits the idea tapped), then back to selecting
  const onTextTap = useStable((x: number, y: number, nodeId: string | null) => {
    setToolState('seleccio')
    if (nodeId) return startEdit(nodeId)
    const id = newId()
    const node: MapaNode = { id, pare: null, text: '', x, y, forma: 'text', emplenat: 'buit', flotant: true }
    createAndEdit(id, (ns) => [...ns, node])
  })

  // ---- Drawing ----
  const onAddTrace = useStable((punts: [number, number, number][], pressio: boolean) => {
    if (tool !== 'ploma' && tool !== 'subratllador') return
    const base: Omit<MapaTrace, 'node' | 'punts'> = {
      id: newId(),
      eina: tool,
      color: brush.color,
      gruix: brush.gruix,
      ...(pressio ? { pressio: true } : {}),
    }
    apply((c) => ({ ...c, traces: [...c.traces, makeTrace(base, punts, c.nodes, sizesRef.current)] }))
  })

  const onAddForma = useStable((f: Omit<MapaForma, 'id'>) => {
    const round = (v: number) => Math.round(v * 10) / 10
    const forma: MapaForma = { ...f, id: newId(), x1: round(f.x1), y1: round(f.y1), x2: round(f.x2), y2: round(f.y2) }
    // Like ink, a shape drawn over an idea moves with it
    const ref: ItemRef = { kind: 'forma', id: forma.id }
    apply((c) => anchorToNodeUnder({ ...c, formes: [...c.formes, forma] }, ref, sizesRef.current))
  })

  // The eraser makes one undo step, created at the first stroke it really removes
  const erasing = useRef(false)
  const onEraseStart = useStable(() => (erasing.current = false))
  const onErase = useStable((x: number, y: number, r: number) => {
    const next = eraseAt(contentRef.current, x, y, r)
    if (next === contentRef.current) return
    if (!erasing.current) {
      erasing.current = true
      checkpoint()
    }
    patch((c) => eraseAt(c, x, y, r))
  })

  // ---- Drawings selected with the selection tool ----
  const item = selectedItem ? findItem(content, selectedItem) : undefined
  // An undo can remove the selected drawing
  const activeItem = item ? selectedItem : null
  const restyle = useStable(
    (p: { color?: MapaColor; gruix?: number }) => selectedItem && apply((c) => restyleItem(c, selectedItem, p))
  )
  const itemAnchor = selectedItem && item ? anchorIdOf(content, selectedItem) : null
  const anchorCandidate = selectedItem && item && !itemAnchor ? anchorTargetOf(content, selectedItem, sizes) : null
  // The tap alternative to dragging: ink and shapes follow the idea under them (or stop following it), a
  // picture becomes a child of the idea it touches
  const toggleAnchor = useStable(() => {
    if (!selectedItem) return
    if (selectedItem.kind === 'imatge') {
      if (!anchorCandidate) return
      apply((c) => imatgeToNode(c, selectedItem.id, anchorCandidate))
      select(selectedItem.id)
    } else apply((c) => setAnchor(c, selectedItem, itemAnchor ? null : anchorCandidate))
    if (navigator.vibrate) navigator.vibrate(8)
    keepFocus()
  })
  // A picture idea comes loose from its parent (it keeps its place, without the line)
  const detachSelected = useStable(() => {
    if (!selectedId) return
    apply(onNodes((ns) => ns.map((n) => (n.id === selectedId ? { ...n, pare: null } : n))))
    if (navigator.vibrate) navigator.vibrate(8)
    keepFocus()
  })
  const removeSelectedItem = useStable(() => {
    if (!selectedItem) return
    apply((c) => removeItem(c, selectedItem))
    setSelectedItem(null)
    keepFocus()
  })

  // ---- Memòria: clichés and phrases ----
  // A new idea: a child of the selected idea, or a new one in the middle of the screen
  const insertIdea = (text: string, extra: Partial<MapaNode>) => {
    const id = newId()
    const parent = selectedId && map[selectedId] ? selectedId : null
    const centre = toWorld(vpRef.current, size.w / 2, size.h / 2)
    apply(
      onNodes((ns) => {
        const next = parent ? addChild(ns, parent, text, id).nodes : addRoot(ns, centre.x, centre.y, text, id).nodes
        return updateNode(next, id, extra)
      })
    )
    setToolState('seleccio')
    select(id)
  }

  // A cliché as an idea linked to it, showing its text, its description or both
  const insertCliche = useStable((c: Cliche, show: { ambText: boolean; ambNota: boolean }) => {
    const mostra = mostraOf(c, show, false)
    insertIdea(clicheText(c, mostra), { cliche: c.id, ...(mostra ? { cliche_mostra: mostra } : {}) })
  })

  // A phrase of Memòria as a picture idea, with its text and description as a caption. It remembers the
  // phrase, so it is drawn again when its pictures change, and a cliché stays linked (its text follows it).
  const insertMemoria = useStable(async ({ frase, imatge, cliche, ambText, ambNota }: MemoriaInsert) => {
    if (!imatge) {
      if (cliche) return insertCliche(cliche, { ambText, ambNota })
      return insertIdea(frase, {})
    }
    const img = await imageFromFile(imatge)
    const { w, h } = placeImatge(vpRef.current, size, img.w, img.h)
    const firma = firmaImatges(imatgesDeFrase(frase, dic))
    const mostra = cliche ? mostraOf(cliche, { ambText, ambNota }, true) : undefined
    insertIdea(cliche ? clicheText(cliche, mostra, true) : ambText ? frase : '', {
      imatge: { src: img.src, w, h, frase, firma },
      ...(cliche ? { cliche: cliche.id, ...(mostra ? { cliche_mostra: mostra } : {}) } : {}),
    })
  })

  // Memòria pictures whose pictures changed since they were drawn (in a cliché, the mental file or the code)
  const memoriaKey = nodes
    .filter((n) => n.imatge?.frase)
    .map((n) => `${n.id}:${n.imatge!.firma ?? ''}:${n.imatge!.frase}`)
    .join('|')
  const redrawing = useRef(new Set<string>())
  // Draws those pictures again, keeping their height on the map (not an undo step)
  useEffect(() => {
    if (!memoriaData || !clichesData) return
    for (const n of contentRef.current.nodes) {
      const frase = n.imatge?.frase
      if (!frase || redrawing.current.has(n.id)) continue
      const imatges = imatgesDeFrase(frase, dic)
      const firma = firmaImatges(imatges)
      if (!imatges.length || firma === n.imatge!.firma) continue
      redrawing.current.add(n.id)
      renderTira(imatges, null, null, true)
        .then(imageFromFile)
        .then((img) => {
          const cur = contentRef.current.nodes.find((x) => x.id === n.id)
          if (!cur?.imatge || cur.imatge.frase !== frase) return
          const { h } = imatgeNodeSize(cur)
          const imatge = { ...cur.imatge, src: img.src, w: (h * img.w) / img.h, h, firma }
          patch(onNodes((ns) => updateNode(ns, n.id, { imatge, ample: undefined })))
        })
        .catch(() => undefined)
        .finally(() => redrawing.current.delete(n.id))
    }
  }, [memoriaKey, dic])

  // What a linked idea shows of its cliché (its text, its description), or whether a Memòria picture shows
  // its phrase under it
  const setCaption = useStable(({ ambText, ambNota }: { ambText: boolean; ambNota: boolean }) => {
    const node = selectedId ? map[selectedId] : undefined
    if (!node) return
    const linked = node.cliche ? cliches?.find((c) => c.id === node.cliche) : undefined
    const imatge = !!node.imatge
    if (linked) {
      const mostra = mostraOf(linked, { ambText, ambNota }, imatge)
      apply(
        onNodes((ns) => updateNode(ns, node.id, { cliche_mostra: mostra, text: clicheText(linked, mostra, imatge) }))
      )
    } else if (node.imatge?.frase) {
      apply(onNodes((ns) => updateNode(ns, node.id, { text: ambText ? node.imatge!.frase! : '' })))
    }
  })

  // ---- Copying and pasting branches ----
  const copied = useBrancaCopiada()

  // Copies the branch of the selected idea (and takes it away with `cut`). Returns what was copied.
  const copySelected = useStable((cut = false): BrancaCopiada | null => {
    if (!selectedId) return null
    const clip = copyBranch(withCliches(contentRef.current, cliches), selectedId)
    if (!clip) return null
    setBrancaCopiada(clip)
    if (cut) removeNode(selectedId)
    const feedback = {
      id: 'mapa-branca',
      title: cut
        ? t('mapes.branch_cut', { defaultValue: 'Branca retallada' })
        : t('mapes.branch_copied', { defaultValue: 'Branca copiada' }),
      description: t('mapes.branch_copied_desc', {
        defaultValue: 'Selecciona una idea i enganxa-la a dins (Ctrl+V), també en un altre mapa.',
      }),
      status: 'success' as const,
      duration: 3000,
    }
    if (toast.isActive(feedback.id)) toast.update(feedback.id, feedback)
    else toast(feedback)
    return clip
  })

  // Buttons: there is no clipboard event, so the outline goes to the system clipboard when it can
  const copyFromButton = useStable((cut = false) => {
    const clip = copySelected(cut)
    if (clip) navigator.clipboard?.writeText(clip.text).catch(() => undefined)
    keepFocus()
  })

  // Pastes the copied branch inside the selected idea, or as a free branch in the middle of the screen
  const pasteCopied = useStable((clip: BrancaCopiada | null = getBrancaCopiada()) => {
    if (!clip) return
    const parent = selectedId && contentRef.current.nodes.some((n) => n.id === selectedId) ? selectedId : null
    const at = toWorld(vpRef.current, size.w / 2, size.h / 2)
    const ids = freshIds(clip)
    apply((c) => pasteBranch(c, clip, ids, parent, at))
    setToolState('seleccio')
    select(pastedId(clip, ids))
    if (navigator.vibrate) navigator.vibrate(8)
    keepFocus()
  })

  // Ctrl+C / Ctrl+X copy the selected branch; the outline goes to the system clipboard for other apps
  useEffect(() => {
    const onCopy = (cut: boolean) => (e: ClipboardEvent) => {
      if (isTyping() || hasTextSelection()) return
      const clip = copySelected(cut)
      if (!clip) return
      e.preventDefault()
      e.clipboardData?.setData('text/plain', clip.text)
    }
    const copy = onCopy(false)
    const cut = onCopy(true)
    document.addEventListener('copy', copy)
    document.addEventListener('cut', cut)
    return () => {
      document.removeEventListener('copy', copy)
      document.removeEventListener('cut', cut)
    }
  }, [copySelected])

  // ---- Pictures ----
  const memoriaPicker = useDisclosure()
  const insertImage = useStable(async (file: Blob) => {
    try {
      const img = await imageFromFile(file)
      const place = placeImatge(vpRef.current, size, img.w, img.h)
      const id = newId()
      apply((c) => ({ ...c, imatges: [...c.imatges, { id, src: img.src, ...place }] }))
      setToolState('seleccio')
      selectItem({ kind: 'imatge', id })
    } catch {
      toast({
        title: t('mapes.image_error', { defaultValue: 'No s’ha pogut afegir la imatge' }),
        description: t('mapes.image_error_desc', {
          defaultValue: 'Prova amb una altra imatge (PNG, JPG o WebP) o fes-ne una captura de pantalla.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  })

  // Paste pictures or a copied branch from the clipboard (Ctrl+V) anywhere in the editor
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping()) return
      const file = imageFromData(e.clipboardData)
      if (file) {
        e.preventDefault()
        return insertImage(file)
      }
      // A copied branch, unless something else was copied after it (another text in the clipboard)
      const clip = getBrancaCopiada()
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (!clip || (text && !sameText(text, clip.text))) return
      e.preventDefault()
      pasteCopied(clip)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [insertImage, pasteCopied])

  const onDrop = (e: DragEvent) => {
    const file = imageFromData(e.dataTransfer)
    if (!file) return
    e.preventDefault()
    insertImage(file)
  }

  // ---- Keyboard ----
  const onKeyDown = useStable((e: KeyboardEvent) => {
    if (editing || labelEditingId) return
    const mod = e.ctrlKey || e.metaKey
    const key = e.key.toLowerCase()
    if (mod && key === 'z') {
      e.preventDefault()
      return e.shiftKey ? redo() : undo()
    }
    if (mod && key === 'y') {
      e.preventDefault()
      return redo()
    }
    if (mod && key === 'e') {
      e.preventDefault()
      if (tool === 'seleccio' && selectedId) setStyleOpen(true)
      return
    }
    if (mod || e.altKey) return
    const handled = () => e.preventDefault()
    if (e.key === 'Escape') {
      if (tool !== 'seleccio') return setTool('seleccio')
      setSelectedItem(null)
      return setSelectedId(null)
    }
    if (selectedItem && (e.key === 'Delete' || e.key === 'Backspace')) {
      handled()
      return removeSelectedItem()
    }
    switch (e.key) {
      case '+':
      case '=':
        handled()
        return zoomBy(1)
      case '-':
        handled()
        return zoomBy(-1)
      case '0':
        handled()
        return fit()
      case 'Home':
        handled()
        return center()
    }
    if (tool !== 'seleccio') return
    switch (e.key) {
      case 'Tab':
        handled()
        return addChildOf(selectedId)
      case 'Enter':
        handled()
        return selectedId ? addSiblingOf(selectedId) : addChildOf(null)
      case 'F2':
      case ' ':
        if (selectedId) {
          handled()
          startEdit(selectedId)
        }
        return
      case 'Delete':
      case 'Backspace':
        if (selectedId) {
          handled()
          removeNode(selectedId)
        }
        return
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight': {
        handled()
        if (!selectedId) return setSelectedId(nodes.find((n) => !n.pare)?.id ?? null)
        const dir = e.key.slice(5).toLowerCase() as 'up' | 'down' | 'left' | 'right'
        const next = neighbour(nodes, selectedId, dir)
        if (next) setSelectedId(next)
        return
      }
    }
    // Typing on a selected idea starts editing it with that character
    if (selectedId && e.key.length === 1) {
      handled()
      startEdit(selectedId, e.key)
    }
  })

  const itemWidths =
    selectedItem?.kind === 'trace'
      ? MAPA.GRUIX[(item as MapaTrace | undefined)?.eina ?? 'ploma']
      : selectedItem?.kind === 'forma'
        ? MAPA.GRUIX.forma
        : []

  return (
    <>
      <Box
        ref={areaRef}
        position='relative'
        h='calc(100dvh - 56px - env(safe-area-inset-top))'
        // clip (not hidden): focusing popovers or text boxes must never scroll the editor
        sx={{ overflow: 'clip' }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        <Canvas
          ref={canvasRef}
          content={content}
          sizes={sizes}
          vp={vp}
          vpRef={vpRef}
          setVp={setVp}
          tool={tool}
          brush={brush}
          selectedId={selectedId}
          selectedItem={activeItem}
          editingId={editing?.id ?? null}
          editDraft={editing?.draft ?? null}
          labelEditingId={labelEditingId}
          dragIds={drag?.ids ?? null}
          dropTarget={drag?.target ?? pictureTarget}
          onSize={onSize}
          onSelect={select}
          onSelectItem={selectItem}
          onTapSelected={startEdit}
          onEdit={startEdit}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onItemDragStart={onItemDragStart}
          onItemDragMove={onItemDragMove}
          onItemDragEnd={onItemDragEnd}
          onResizeStart={checkpoint}
          onResize={onResize}
          onNodeBox={onNodeBox}
          onToggleFold={toggleFold}
          onBackgroundDoubleClick={onBackgroundDoubleClick}
          onTextTap={onTextTap}
          onCommit={commit}
          onCancel={cancel}
          onEditLabel={editLabel}
          onCommitLabel={commitLabel}
          onCancelLabel={cancelLabel}
          onAddTrace={onAddTrace}
          onAddForma={onAddForma}
          onEraseStart={onEraseStart}
          onErase={onErase}
          onKeyDown={onKeyDown}
          ariaLabel={t('mapes.canvas_label', { defaultValue: 'Mapa mental {{title}}', title: mapa.titol })}
        />

        <EditorHeader
          mapa={mapa}
          onBeforeLeave={flush}
          onBeforeRemove={stopSaving}
          onExport={(kind) => exportMapa(kind, mapa.titol, withCliches(contentRef.current, cliches), sizesRef.current)}
          exporting={exporting}
        />

        {!nodes.length && !content.traces.length && !content.formes.length && !content.imatges.length && (
          <Box
            position='absolute'
            inset={0}
            display='flex'
            alignItems='center'
            justifyContent='center'
            pointerEvents='none'
          >
            <ElementNotFound
              pointerEvents='auto'
              icon={icons.mapes}
              title={t('mapes.empty_map_title', { defaultValue: 'Aquest mapa està buit' })}
              desc={t('mapes.empty_map_desc', {
                defaultValue: 'Comença per la idea central i després afegeix-hi branques amb Tab o amb el botó +.',
              })}
              action={
                <Button leftIcon={<Icon as={icons.add} />} onClick={() => addChildOf(null)}>
                  {t('mapes.add_central', { defaultValue: 'Afegeix la idea central' })}
                </Button>
              }
            />
          </Box>
        )}

        <ToolRail
          tool={tool}
          onTool={setTool}
          onImage={() => fileRef.current?.click()}
          onMemoria={memoriaPicker.onOpen}
          onCenter={center}
        />
        <MemoriaPicker
          isOpen={memoriaPicker.isOpen}
          onClose={memoriaPicker.onClose}
          onInsert={insertImage}
          onInsertMemoria={insertMemoria}
          onInsertText={insertCliche}
        />
        <input
          ref={fileRef}
          type='file'
          accept='image/*'
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) insertImage(file)
            e.target.value = ''
          }}
        />

        <ContextBar
          tool={tool}
          brush={brush}
          onBrush={setBrush}
          hasSelection={!!selected}
          itemSelected={activeItem?.kind ?? null}
          itemColor={(item as { color?: MapaColor } | undefined)?.color ?? null}
          itemGruix={(item as { gruix?: number } | undefined)?.gruix ?? null}
          itemWidths={itemWidths}
          onItemStyle={restyle}
          itemAnchored={!!itemAnchor}
          itemCanAnchor={!!anchorCandidate}
          onToggleAnchor={toggleAnchor}
          selectedPicture={selected?.imatge ? { attached: !!selected.pare } : null}
          onDetach={detachSelected}
          stylePanel={
            selected && (
              <StylePanel
                node={selected}
                color={colorOf(map, selected.id)}
                isRoot={!selected.pare}
                onColor={setColor}
                onColorPreview={previewColor}
                onColorPreviewEnd={endColorPreview}
                onNode={setNodeStyle}
                onBranca={(p) => setBranca(selected.id, p)}
                onEditLabel={() => editLabel(selected.id)}
                cliche={selected.cliche ? cliches?.find((c) => c.id === selected.cliche) : undefined}
                onCaption={setCaption}
              />
            )
          }
          styleOpen={styleOpen && !!selected}
          onStyleOpen={() => setStyleOpen(true)}
          onStyleClose={() => {
            setStyleOpen(false)
            keepFocus()
          }}
          canUndo={canUndo}
          canRedo={canRedo}
          zoom={vp.k}
          onAddChild={() => addChildOf(selectedId)}
          onAddSibling={() => selectedId && addSiblingOf(selectedId)}
          onEdit={() => selectedId && startEdit(selectedId)}
          onDelete={() => (activeItem ? removeSelectedItem() : selectedId && removeNode(selectedId))}
          canPaste={!!copied}
          onCopy={() => copyFromButton()}
          onCut={() => copyFromButton(true)}
          onPaste={() => pasteCopied()}
          onUndo={undo}
          onRedo={redo}
          onZoomIn={() => zoomBy(1)}
          onZoomOut={() => zoomBy(-1)}
          onFit={fit}
          onCenter={center}
        />
      </Box>
    </>
  )
}
