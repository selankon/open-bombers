import { Box } from '@chakra-ui/react'
import {
  forwardRef,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { MAPA } from '~utils/constants'
import { anchorIdOf, imatgeNodeSize, itemCenter, visibleDrawings, visibleTraces } from '../content'
import { BoxSize, byId, canReparent, childrenOf, colorOf, toWorld, visibleNodes } from '../logic'
import { FormaTipus, ItemRef, MapaColor, MapaContingut, MapaForma, NodeSizes, Tool, Viewport } from '../types'
import { AnchorLink, Draft, DraftLayer, FormesLayer, ImatgesLayer, TracesLayer } from './Drawings'
import { EdgeLabels } from './EdgeLabels'
import { Edges } from './Edges'
import { NodeView } from './NodeView'

type Pt = { x: number; y: number }

type Gesture =
  | { type: 'pan'; start: Pt; vp: Viewport; moved: boolean }
  | { type: 'pinch'; dist: number; mid: Pt; vp: Viewport }
  | {
      type: 'node'
      id: string
      last: Pt
      start: Pt
      moved: boolean
      // Center of the idea where the pointer alone would leave it, and where it really is (lined up)
      free: Pt
      at: Pt
      aligned: boolean
    }
  | { type: 'item'; ref: ItemRef; last: Pt; start: Pt; moved: boolean }
  | { type: 'resize'; id: string; start: Pt; w: number; h: number; started: boolean }
  | {
      type: 'box'
      id: string
      sx: 1 | -1
      sy: 1 | -1
      start: Pt
      w: number
      h: number
      at: Pt
      // Sides really moved: dragging only sideways keeps the automatic height
      dx: boolean
      dy: boolean
      // Picture idea: height / width, kept while resizing
      ratio: number | null
    }
  | {
      type: 'draw'
      punts: [number, number, number][]
      pressio: boolean
      // Held still and straightened: from now on the stroke is a line from its start to the pointer
      recta: boolean
      // Where the pointer last moved (screen px), to tell a hold from jitter
      quiet: Pt
    }
  | { type: 'shape'; from: Pt; to: Pt }
  | { type: 'erase' }
  // Text tool: a tap writes there (a drag pans instead)
  | { type: 'text'; start: Pt; at: Pt; vp: Viewport; moved: boolean }

export type CanvasHandle = { focus: () => void }

export type Brush = { color: MapaColor; gruix: number; forma: FormaTipus }

type CanvasProps = {
  content: MapaContingut
  sizes: NodeSizes
  vp: Viewport
  vpRef: { current: Viewport }
  setVp: (vp: Viewport | ((v: Viewport) => Viewport)) => void
  tool: Tool
  brush: Brush
  selectedId: string | null
  selectedItem: ItemRef | null
  editingId: string | null
  editDraft: string | null
  labelEditingId: string | null
  dragIds: Set<string> | null
  dropTarget: string | null
  onSize: (id: string, w: number, h: number) => void
  onSelect: (id: string | null) => void
  onSelectItem: (ref: ItemRef | null) => void
  onTapSelected: (id: string) => void
  onEdit: (id: string) => void
  onDragStart: (id: string) => void
  onDragMove: (id: string, dx: number, dy: number, target: string | null) => void
  onDragEnd: (id: string, target: string | null) => void
  onItemDragStart: (ref: ItemRef) => void
  // target: idea under the pointer while dragging a free picture (dropped there, it hangs from it)
  onItemDragMove: (ref: ItemRef, dx: number, dy: number, target: string | null) => void
  onItemDragEnd: (ref: ItemRef, target: string | null) => void
  onResizeStart: () => void
  onResize: (id: string, w: number, h: number) => void
  onNodeBox: (id: string, size: BoxSize | null, at?: { x: number; y: number }) => void
  onToggleFold: (id: string) => void
  onBackgroundDoubleClick: (x: number, y: number) => void
  // Text tool: a tap on an idea (its id) or on the background (null)
  onTextTap: (x: number, y: number, nodeId: string | null) => void
  onCommit: (id: string, text: string, next?: 'child' | 'sibling') => void
  onCancel: (id: string) => void
  onEditLabel: (id: string) => void
  onCommitLabel: (id: string, text: string) => void
  onCancelLabel: () => void
  onAddTrace: (punts: [number, number, number][], pressio: boolean) => void
  onAddForma: (forma: Omit<MapaForma, 'id'>) => void
  onEraseStart: () => void
  onErase: (x: number, y: number, r: number) => void
  onKeyDown: (e: KeyboardEvent) => void
  ariaLabel: string
}

const isDrawingTool = (tool: Tool) => tool !== 'seleccio' && tool !== 'text'

/**
 * The infinite canvas.
 * - Selection tool: drag the background (or one finger) to pan, pinch / wheel to zoom, drag ideas
 *   (with their branch) and drawings, drop an idea on another one to hang it there.
 * - Text tool: a tap on the background writes a floating text there, a tap on an idea edits it.
 * - Drawing tools: the pen / mouse draws. Once a stylus has been used, fingers pan and zoom instead
 *   of drawing (palm friendly, like on paper apps).
 */
export const Canvas = forwardRef<CanvasHandle, CanvasProps>((props, ref) => {
  const { content, sizes, vp, vpRef, setVp, tool, brush, selectedId, selectedItem } = props
  const { t } = useTranslation()
  const el = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Pt>())
  const gesture = useRef<Gesture | null>(null)
  const penSeen = useRef(false)
  const holdTimer = useRef<number>()
  const [draft, setDraft] = useState<Draft | null>(null)
  const nodesRef = useRef(content.nodes)
  nodesRef.current = content.nodes
  const propsRef = useRef(props)
  propsRef.current = props

  useImperativeHandle(ref, () => ({ focus: () => el.current?.focus({ preventScroll: true }) }), [])

  const local = (e: { clientX: number; clientY: number }) => {
    const rect = el.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const world = (e: { clientX: number; clientY: number }) => {
    const p = local(e)
    return toWorld(vpRef.current, p.x, p.y)
  }

  const grab = (e: PointerEvent) => {
    el.current?.focus({ preventScroll: true })
    el.current?.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
  }

  const startPinch = () => {
    const [a, b] = Array.from(pointers.current.values())
    setDraft(null)
    gesture.current = {
      type: 'pinch',
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      vp: vpRef.current,
    }
  }

  // Idea under the pointer while dragging a free picture (ideas are drawn above pictures)
  const pictureTargetAt = (e: PointerEvent, ref: ItemRef) => {
    if (ref.kind !== 'imatge') return null
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]')
    return hit?.getAttribute('data-node-id') ?? null
  }

  // Node under the pointer, ignoring the dragged branch (it has pointer-events off)
  const targetAt = (e: PointerEvent, id: string) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]')
    const target = hit?.getAttribute('data-node-id') ?? null
    if (!target || target === id) return null
    const node = nodesRef.current.find((n) => n.id === id)
    if (node?.pare === target || !canReparent(nodesRef.current, id, target)) return null
    return target
  }

  const pressure = (e: PointerEvent) => (e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5)

  // Hold to straighten: when the pen stays still a moment, the stroke becomes a straight line
  const armHold = (g: Extract<Gesture, { type: 'draw' }>) => {
    window.clearTimeout(holdTimer.current)
    holdTimer.current = window.setTimeout(() => {
      // Only the same stroke, still going (lifting the pen or a pinch replaces the gesture)
      if (gesture.current !== g || g.recta) return
      const k = vpRef.current.k
      const [x0, y0] = g.punts[0]
      const [x1, y1] = g.punts[g.punts.length - 1]
      if (Math.hypot(x1 - x0, y1 - y0) * k < MAPA.HOLD_STRAIGHT_MIN_LEN) return
      g.recta = true
      const pressio = g.punts.reduce((sum, p) => sum + p[2], 0) / g.punts.length
      g.punts = straightStroke({ x: x0, y: y0 }, snapLine({ x: x0, y: y0 }, { x: x1, y: y1 }), pressio, k)
      setDraft((d) => (d?.kind === 'trace' ? { ...d, punts: [...g.punts] } : d))
      if (navigator.vibrate) navigator.vibrate(8)
    }, MAPA.HOLD_STRAIGHT_MS)
  }

  // Drawing tools take the pointer before the ideas see it
  const onPointerDownCapture = (e: PointerEvent) => {
    if (e.pointerType === 'pen') penSeen.current = true
    const p = propsRef.current
    if (p.tool === 'text' && e.button === 0 && !pointers.current.size) {
      e.stopPropagation()
      grab(e)
      gesture.current = { type: 'text', start: local(e), at: world(e), vp: vpRef.current, moved: false }
      return
    }
    if (!isDrawingTool(p.tool) || e.button !== 0) return
    if (e.pointerType === 'touch' && penSeen.current) return
    if (pointers.current.size) return
    e.stopPropagation()
    grab(e)
    const w = world(e)
    if (p.tool === 'goma') {
      gesture.current = { type: 'erase' }
      const r = MAPA.ERASER_RADIUS / vpRef.current.k
      p.onEraseStart()
      p.onErase(w.x, w.y, r)
      setDraft({ kind: 'goma', x: w.x, y: w.y, r })
    } else if (p.tool === 'forma') {
      gesture.current = { type: 'shape', from: w, to: w }
    } else {
      const punts: [number, number, number][] = [[w.x, w.y, pressure(e)]]
      const g: Gesture = { type: 'draw', punts, pressio: e.pointerType === 'pen', recta: false, quiet: local(e) }
      gesture.current = g
      armHold(g)
      setDraft({
        kind: 'trace',
        eina: p.tool,
        color: p.brush.color,
        gruix: p.brush.gruix,
        pressio: e.pointerType === 'pen',
        punts,
      })
    }
  }

  const onNodePointerDown = useCallback(
    (id: string, e: PointerEvent) => {
      if (e.button !== 0) return
      e.stopPropagation()
      grab(e)
      if (pointers.current.size >= 2) return startPinch()
      const p = local(e)
      const node = nodesRef.current.find((n) => n.id === id)
      const at = { x: node?.x ?? 0, y: node?.y ?? 0 }
      gesture.current = {
        type: 'node',
        id,
        last: toWorld(vpRef.current, p.x, p.y),
        start: p,
        moved: false,
        free: at,
        at,
        aligned: false,
      }
    },
    [vpRef]
  )

  const onItemPointerDown = useCallback(
    (ref: ItemRef, e: PointerEvent) => {
      if (e.button !== 0) return
      e.stopPropagation()
      grab(e)
      if (pointers.current.size >= 2) return startPinch()
      const p = local(e)
      propsRef.current.onSelectItem(ref)
      gesture.current = { type: 'item', ref, last: toWorld(vpRef.current, p.x, p.y), start: p, moved: false }
    },
    [vpRef]
  )

  const onResizePointerDown = useCallback((id: string, e: PointerEvent) => {
    grab(e)
    const img = propsRef.current.content.imatges.find((i) => i.id === id)
    if (!img) return
    gesture.current = { type: 'resize', id, start: world(e), w: img.w, h: img.h, started: false }
  }, [])

  // Corner of an idea: resizes the box keeping the opposite corner still. A double press gives back the
  // automatic size (detected here: the pointer capture sends the dblclick event to the canvas).
  const lastCorner = useRef<{ id: string; time: number } | null>(null)
  const onBoxPointerDown = useCallback((id: string, sx: 1 | -1, sy: 1 | -1, e: PointerEvent) => {
    if (e.button !== 0) return
    const P = propsRef.current
    const last = lastCorner.current
    if (last?.id === id && e.timeStamp - last.time < MAPA.DOUBLE_TAP_MS) {
      lastCorner.current = null
      e.preventDefault()
      return P.onNodeBox(id, null)
    }
    lastCorner.current = { id, time: e.timeStamp }
    grab(e)
    const node = P.content.nodes.find((n) => n.id === id)
    if (!node) return
    if (P.selectedId !== id) P.onSelect(id)
    // A picture resizes by the picture alone (its caption follows underneath)
    const size = node.imatge ? imatgeNodeSize(node) : P.sizes[id]
    gesture.current = {
      type: 'box',
      id,
      sx,
      sy,
      start: world(e),
      w: node.ample ?? size?.w ?? MAPA.NODE_W,
      h: node.alt ?? size?.h ?? MAPA.NODE_H,
      at: { x: node.x, y: node.y },
      dx: false,
      dy: false,
      ratio: node.imatge ? node.imatge.h / node.imatge.w : null,
    }
  }, [])

  const onSelectEdge = useCallback((id: string) => {
    el.current?.focus({ preventScroll: true })
    propsRef.current.onSelect(id)
  }, [])

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return
    grab(e)
    if (pointers.current.size >= 2) return startPinch()
    gesture.current = { type: 'pan', start: local(e), vp: vpRef.current, moved: false }
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    const g = gesture.current
    const P = propsRef.current
    if (!g) return
    switch (g.type) {
      case 'pinch': {
        if (pointers.current.size < 2) return
        const [a, b] = Array.from(pointers.current.values())
        const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        const k = Math.min(MAPA.ZOOM_MAX, Math.max(MAPA.ZOOM_MIN, g.vp.k * (dist / g.dist)))
        const f = k / g.vp.k
        setVp({ k, x: mid.x - (g.mid.x - g.vp.x) * f, y: mid.y - (g.mid.y - g.vp.y) * f })
        return
      }
      case 'text':
      case 'pan': {
        const dx = p.x - g.start.x
        const dy = p.y - g.start.y
        if (!g.moved && Math.hypot(dx, dy) < MAPA.DRAG_THRESHOLD) return
        g.moved = true
        setVp({ ...g.vp, x: g.vp.x + dx, y: g.vp.y + dy })
        return
      }
      case 'node':
      case 'item': {
        if (!g.moved) {
          if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < MAPA.DRAG_THRESHOLD) return
          g.moved = true
          if (g.type === 'node') P.onDragStart(g.id)
          else P.onItemDragStart(g.ref)
        }
        const w = toWorld(vpRef.current, p.x, p.y)
        if (g.type === 'node') {
          g.free = { x: g.free.x + w.x - g.last.x, y: g.free.y + w.y - g.last.y }
          const target = targetAt(e, g.id)
          // Over another idea (to hang it there) it follows the pointer; otherwise it lines up with its parent
          const parent = target ? null : parentOf(nodesRef.current, g.id)
          const to = parent ? alignTo(parent, g.free, e.shiftKey, MAPA.ALIGN_SNAP / vpRef.current.k) : g.free
          const aligned = to.x !== g.free.x || to.y !== g.free.y
          if (aligned && !g.aligned && navigator.vibrate) navigator.vibrate(8)
          g.aligned = aligned
          P.onDragMove(g.id, to.x - g.at.x, to.y - g.at.y, target)
          g.at = to
        } else P.onItemDragMove(g.ref, w.x - g.last.x, w.y - g.last.y, pictureTargetAt(e, g.ref))
        g.last = w
        return
      }
      case 'resize': {
        if (!g.started) {
          g.started = true
          P.onResizeStart()
        }
        const w = world(e)
        const nw = Math.max(32, g.w + (w.x - g.start.x))
        P.onResize(g.id, nw, (nw * g.h) / g.w)
        return
      }
      case 'box': {
        const w = world(e)
        const mx = w.x - g.start.x
        const my = w.y - g.start.y
        const min = MAPA.DRAG_THRESHOLD / vpRef.current.k
        if (!g.dx && !g.dy && Math.max(Math.abs(mx), Math.abs(my)) < min) return
        if (!g.dx && !g.dy) P.onResizeStart()
        g.dx ||= Math.abs(mx) >= min
        g.dy ||= Math.abs(my) >= min
        const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)))
        if (g.ratio) {
          // A picture keeps its shape: the side moved the most sets the new width
          const fromW = g.w + mx * g.sx
          const fromH = (g.h + my * g.sy) / g.ratio
          const nw = clamp(Math.abs(mx) >= Math.abs(my) ? fromW : fromH, 32, MAPA.NODE_AMPLE_MAX)
          const nh = nw * g.ratio
          P.onNodeBox(g.id, { ample: nw }, { x: g.at.x + ((nw - g.w) / 2) * g.sx, y: g.at.y + ((nh - g.h) / 2) * g.sy })
          return
        }
        const nw = g.dx ? clamp(g.w + mx * g.sx, MAPA.NODE_AMPLE_MIN, MAPA.NODE_AMPLE_MAX) : g.w
        const nh = g.dy ? clamp(g.h + my * g.sy, MAPA.NODE_ALT_MIN, MAPA.NODE_ALT_MAX) : g.h
        P.onNodeBox(
          g.id,
          { ...(g.dx ? { ample: nw } : {}), ...(g.dy ? { alt: nh } : {}) },
          { x: g.at.x + ((nw - g.w) / 2) * g.sx, y: g.at.y + ((nh - g.h) / 2) * g.sy }
        )
        return
      }
      case 'draw': {
        // Coalesced events give smoother strokes with fast pens
        const events = (e.nativeEvent as globalThis.PointerEvent).getCoalescedEvents?.() ?? []
        const list = events.length ? events : [e.nativeEvent]
        if (e.shiftKey || g.recta) {
          // A straight stroke from where it started. Shift: always horizontal, vertical or at 45°;
          // straightened by holding: it can still turn and stretch, and snaps when close to those.
          const [x0, y0, p0] = g.punts[0]
          const from = { x: x0, y: y0 }
          const to = e.shiftKey ? constrain('linia', from, world(e)) : snapLine(from, world(e))
          g.punts = straightStroke(from, to, p0, vpRef.current.k)
        } else {
          const at = local(e)
          if (Math.hypot(at.x - g.quiet.x, at.y - g.quiet.y) > MAPA.HOLD_STRAIGHT_TOLERANCE) {
            g.quiet = at
            armHold(g)
          }
          for (const ev of list) {
            const w = world(ev)
            g.punts.push([w.x, w.y, ev.pointerType === 'pen' ? ev.pressure || 0.5 : 0.5])
          }
        }
        setDraft((d) => (d?.kind === 'trace' ? { ...d, punts: [...g.punts] } : d))
        return
      }
      case 'shape': {
        let to = world(e)
        if (e.shiftKey) to = constrain(P.brush.forma, g.from, to)
        g.to = to
        setDraft({
          kind: 'forma',
          forma: {
            tipus: P.brush.forma,
            x1: g.from.x,
            y1: g.from.y,
            x2: to.x,
            y2: to.y,
            color: P.brush.color,
            gruix: P.brush.gruix,
          },
        })
        return
      }
      case 'erase': {
        const w = world(e)
        const r = MAPA.ERASER_RADIUS / vpRef.current.k
        P.onErase(w.x, w.y, r)
        setDraft({ kind: 'goma', x: w.x, y: w.y, r })
      }
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    const P = propsRef.current
    if (g?.type === 'pinch') {
      // Lifting one finger of a pinch: the other one goes on panning
      const rest = Array.from(pointers.current.values())[0]
      gesture.current = rest ? { type: 'pan', start: rest, vp: vpRef.current, moved: true } : null
      return
    }
    gesture.current = null
    window.clearTimeout(holdTimer.current)
    setDraft(null)
    if (!g) return
    const cancelled = e.type === 'pointercancel'
    switch (g.type) {
      case 'text': {
        if (g.moved || cancelled) return
        // On an idea: edit it. On the background: new floating text.
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]')
        P.onTextTap(g.at.x, g.at.y, hit?.getAttribute('data-node-id') ?? null)
        return
      }
      case 'pan':
        if (!g.moved && !cancelled) {
          P.onSelect(null)
          P.onSelectItem(null)
        }
        return
      case 'item':
        if (g.moved) P.onItemDragEnd(g.ref, cancelled ? null : pictureTargetAt(e, g.ref))
        return
      case 'node':
        if (g.moved) P.onDragEnd(g.id, cancelled ? null : targetAt(e, g.id))
        else if (!cancelled) g.id === P.selectedId ? P.onTapSelected(g.id) : P.onSelect(g.id)
        return
      case 'draw':
        if (!cancelled) P.onAddTrace(g.punts, g.pressio)
        return
      case 'shape': {
        const minSize = 4 / vpRef.current.k
        if (!cancelled && Math.hypot(g.to.x - g.from.x, g.to.y - g.from.y) >= minSize) {
          P.onAddForma({
            tipus: P.brush.forma,
            x1: g.from.x,
            y1: g.from.y,
            x2: g.to.x,
            y2: g.to.y,
            color: P.brush.color,
            gruix: P.brush.gruix,
          })
        }
      }
    }
  }

  // The pointer capture sends every double click here, even one on an idea: look at what's under the pointer
  const onDoubleClick = (e: MouseEvent) => {
    if (isDrawingTool(propsRef.current.tool)) return
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    const node = hit?.closest('[data-node-id]')
    if (node) {
      // A double press on a corner gives back the automatic size (handled in onBoxPointerDown)
      if (hit?.closest('[data-node-corner]')) return
      const id = node.getAttribute('data-node-id')
      if (id) props.onEdit(id)
      return
    }
    const w = world(e)
    props.onBackgroundDoubleClick(w.x, w.y)
  }

  const interactive = tool === 'seleccio'
  const map = useMemo(() => byId(content.nodes), [content.nodes])
  const visible = useMemo(() => visibleNodes(content.nodes), [content.nodes])
  const visibleIds = useMemo(() => new Set(visible.map((n) => n.id)), [visible])
  const traces = useMemo(() => visibleTraces(content, visibleIds), [content, visibleIds])
  // Shapes and pictures in world coordinates (the anchored ones follow their idea)
  const drawings = useMemo(() => visibleDrawings(content, visibleIds), [content, visibleIds])
  // Selected drawing anchored to an idea: a dashed line shows to which one
  const anchorLink = useMemo(() => {
    if (!selectedItem || !interactive) return null
    const nodeId = anchorIdOf(content, selectedItem)
    const node = nodeId && visibleIds.has(nodeId) ? map[nodeId] : undefined
    const from = node && itemCenter(content, selectedItem)
    return node && from ? { from, to: { x: node.x, y: node.y } } : null
  }, [content, selectedItem, interactive, visibleIds, map])
  const childCount = useMemo(() => {
    const counts: Record<string, number> = {}
    content.nodes.forEach((n) => n.pare && (counts[n.pare] = (counts[n.pare] || 0) + 1))
    return counts
  }, [content.nodes])

  const {
    editingId,
    editDraft,
    labelEditingId,
    dragIds,
    dropTarget,
    onEdit,
    onToggleFold,
    onSize,
    onCommit,
    onCancel,
    onEditLabel,
    onCommitLabel,
    onCancelLabel,
  } = props

  // Rendered apart from the viewport so panning doesn't re-render every node
  const world_ = useMemo(() => {
    const itemProps = { interactive, selected: selectedItem, onItemPointerDown }
    return (
      <>
        <ImatgesLayer
          imatges={drawings.imatges}
          {...itemProps}
          onResizePointerDown={onResizePointerDown}
          altText={t('mapes.image_alt', { defaultValue: 'Imatge del mapa' })}
          resizeLabel={t('mapes.image_resize', { defaultValue: 'Canvia la mida de la imatge' })}
        />
        <FormesLayer formes={drawings.formes} {...itemProps} />
        {anchorLink && <AnchorLink {...anchorLink} />}
        <Edges
          nodes={visible}
          map={map}
          sizes={sizes}
          selectedId={selectedId}
          interactive={interactive}
          onSelect={onSelectEdge}
          onEditLabel={onEditLabel}
        />
        {visible.map((n) => {
          const parent = n.pare ? map[n.pare] : undefined
          const kids = childrenOf(content.nodes, n.id)
          const side = parent ? (n.x >= parent.x ? 1 : -1) : kids.length && kids.every((k) => k.x < n.x) ? -1 : 1
          return (
            <NodeView
              key={n.id}
              node={n}
              color={colorOf(map, n.id)}
              isRoot={!n.pare}
              childCount={childCount[n.id] || 0}
              side={side}
              isSelected={n.id === selectedId}
              isEditing={n.id === editingId}
              isDropTarget={n.id === dropTarget}
              isDragging={!!dragIds?.has(n.id)}
              interactive={interactive}
              onPointerDown={onNodePointerDown}
              onDoubleClick={onEdit}
              onToggleFold={onToggleFold}
              onSize={onSize}
              onResizePointerDown={onBoxPointerDown}
              initialDraft={n.id === editingId ? editDraft : null}
              onCommit={onCommit}
              onCancel={onCancel}
            />
          )
        })}
        {/* Labels stay readable even where a line passes under an idea */}
        <EdgeLabels
          nodes={visible}
          map={map}
          sizes={sizes}
          editingId={labelEditingId}
          interactive={interactive}
          onSelect={onSelectEdge}
          onEdit={onEditLabel}
          onCommit={onCommitLabel}
          onCancel={onCancelLabel}
        />
        {/* See-through highlighter over the ideas, pen ink on top of everything */}
        <TracesLayer traces={traces.filter((tr) => tr.eina === 'subratllador')} map={map} {...itemProps} />
        <TracesLayer traces={traces.filter((tr) => tr.eina === 'ploma')} map={map} {...itemProps} />
      </>
    )
  }, [
    content,
    traces,
    drawings,
    anchorLink,
    visible,
    map,
    sizes,
    childCount,
    interactive,
    selectedId,
    selectedItem,
    editingId,
    editDraft,
    labelEditingId,
    dropTarget,
    dragIds,
    onNodePointerDown,
    onItemPointerDown,
    onResizePointerDown,
    onBoxPointerDown,
    onSelectEdge,
    onEdit,
    onToggleFold,
    onSize,
    onCommit,
    onCancel,
    onEditLabel,
    onCommitLabel,
    onCancelLabel,
    t,
  ])

  // Dots get sparser when zooming out so the background stays calm
  let grid = MAPA.GRID * vp.k
  while (grid < MAPA.GRID_MIN) grid *= 2

  return (
    <Box
      ref={el}
      position='absolute'
      inset={0}
      bg='mapa.canvas'
      tabIndex={0}
      role='tree'
      aria-label={props.ariaLabel}
      outline='none'
      cursor={isDrawingTool(tool) ? 'crosshair' : tool === 'text' ? 'text' : 'default'}
      onPointerDownCapture={onPointerDownCapture}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onKeyDown={props.onKeyDown}
      sx={{ touchAction: 'none', overflow: 'clip' }}
      style={{
        backgroundImage: 'radial-gradient(var(--chakra-colors-mapa-grid) 1.2px, transparent 1.2px)',
        backgroundSize: `${grid}px ${grid}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      }}
    >
      <Box
        position='absolute'
        left={0}
        top={0}
        transformOrigin='0 0'
        style={{ transform: `translate3d(${vp.x}px, ${vp.y}px, 0) scale(${vp.k})` }}
      >
        {world_}
        <DraftLayer draft={draft} />
      </Box>
    </Box>
  )
})
Canvas.displayName = 'Canvas'

/** Shift while drawing: squares / circles, and lines at multiples of 45° */
export const constrain = (tipus: FormaTipus, from: Pt, to: Pt): Pt => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (tipus === 'rect' || tipus === 'elipse') {
    const s = Math.max(Math.abs(dx), Math.abs(dy))
    return { x: from.x + Math.sign(dx || 1) * s, y: from.y + Math.sign(dy || 1) * s }
  }
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  const len = Math.hypot(dx, dy)
  return { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len }
}

/** Evenly spaced points from `from` to `to` (a straight stroke), about every 2 screen px */
const straightStroke = (from: Pt, to: Pt, pressio: number, k: number): [number, number, number][] => {
  const steps = Math.min(500, Math.max(1, Math.ceil((Math.hypot(to.x - from.x, to.y - from.y) * k) / 2)))
  return Array.from({ length: steps + 1 }, (_, i) => [
    from.x + ((to.x - from.x) * i) / steps,
    from.y + ((to.y - from.y) * i) / steps,
    pressio,
  ])
}

/** A straightened line: snaps to horizontal, vertical or 45° when it is close to one of them */
const snapLine = (from: Pt, to: Pt): Pt => {
  const step = Math.PI / 4
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const near = Math.round(angle / step) * step
  return Math.abs(angle - near) <= (MAPA.STRAIGHT_SNAP_DEG * Math.PI) / 180 ? constrain('linia', from, to) : to
}

const parentOf = (nodes: { id: string; pare: string | null; x: number; y: number }[], id: string) => {
  const pare = nodes.find((n) => n.id === id)?.pare
  return pare ? (nodes.find((n) => n.id === pare) ?? null) : null
}

/**
 * Dragging an idea: lines it up with its parent (same row or column) so the line between them is
 * straight. Near that row / column it snaps; with Shift it always stays on the closest one.
 */
export const alignTo = (parent: Pt, free: Pt, force: boolean, snap: number): Pt => {
  const dx = free.x - parent.x
  const dy = free.y - parent.y
  if (force) return Math.abs(dx) >= Math.abs(dy) ? { x: free.x, y: parent.y } : { x: parent.x, y: free.y }
  return {
    x: Math.abs(dx) < snap ? parent.x : free.x,
    y: Math.abs(dy) < snap ? parent.y : free.y,
  }
}
