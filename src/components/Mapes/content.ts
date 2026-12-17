import { Cliche } from '~components/Memoria/types'
import { MAPA } from '~utils/constants'
import { addChild, addRoot, byId, childrenOf, newId, subtreeIds, visibleNodes } from './logic'
import {
  ClicheMostra,
  ItemRef,
  MapaColor,
  MapaContingut,
  MapaForma,
  MapaImatge,
  MapaNode,
  MapaTrace,
  NodeSizes,
  Viewport,
} from './types'

/**
 * Pure helpers over the whole content of a map (ideas, ink, shapes and pictures).
 * Like the node helpers, they return the same object when nothing changes.
 */

type Fn<T> = (v: T) => T

/**
 * Any content with drawings: a mind map, or one page of an annotated PDF (which has no ideas)
 */
export type Dibuix = Pick<MapaContingut, 'traces' | 'formes' | 'imatges'> & { nodes?: MapaNode[] }

export const onNodes =
  (fn: Fn<MapaNode[]>): Fn<MapaContingut> =>
  (c) => {
    const nodes = fn(c.nodes)
    return nodes === c.nodes ? c : { ...c, nodes }
  }

/**
 * Text of an idea linked to a cliché: its text, its description, or both (the description underneath).
 * A text idea never goes empty: without a description it shows the text of the cliché.
 */
export const clicheText = (c: Pick<Cliche, 'clau' | 'nota'>, mostra: ClicheMostra | undefined, imatge = false) => {
  const nota = c.nota.trim()
  if (mostra === 'res') return imatge ? '' : c.clau
  if (mostra === 'nota') return nota || (imatge ? '' : c.clau)
  if (mostra === 'tot' && nota) return `${c.clau}\n${nota}`
  return c.clau
}

/** The caption of a picture idea: a title line and a description (in a softer color) */
export const captionOf = (n: MapaNode): { titol: string; nota: string } => {
  const text = n.text.trim()
  if (!text) return { titol: '', nota: '' }
  if (n.cliche && n.cliche_mostra === 'nota') return { titol: '', nota: text }
  if (n.cliche && n.cliche_mostra === 'tot') {
    const [titol, ...rest] = text.split('\n')
    return { titol, nota: rest.join('\n').trim() }
  }
  return { titol: text, nota: '' }
}

/**
 * Ideas linked to a cliché show its current text (and description, if they show it). A deleted cliché
 * leaves the last text it had.
 */
export const withCliches = (c: MapaContingut, cliches: Cliche[] | undefined): MapaContingut => {
  if (!cliches || !c.nodes.some((n) => n.cliche)) return c
  const byClau = new Map(cliches.map((x) => [x.id, x]))
  let changed = false
  const nodes = c.nodes.map((n) => {
    const linked = n.cliche ? byClau.get(n.cliche) : undefined
    const text = linked ? clicheText(linked, n.cliche_mostra, !!n.imatge) : undefined
    if (text === undefined || text === n.text) return n
    changed = true
    return { ...n, text }
  })
  return changed ? { ...c, nodes } : c
}

export const sizeOf = (sizes: NodeSizes, id: string) => sizes[id] ?? { w: MAPA.NODE_W, h: MAPA.NODE_H }

/** Removes an idea with its branch and the ink and shapes anchored to them */
export const removeNodeContent = (c: MapaContingut, id: string): MapaContingut => {
  const ids = subtreeIds(c.nodes, id)
  const kept = (i: { node?: string | null }) => !i.node || !ids.has(i.node)
  return {
    ...c,
    nodes: c.nodes.filter((n) => !ids.has(n.id)),
    traces: c.traces.filter(kept),
    formes: c.formes.filter(kept),
  }
}

// ---- Drawings anchored to an idea ----
// Strokes and shapes with `node` keep their coordinates relative to the center of that idea,
// so they move with it, hide when it is folded away and go when it is deleted.

const anchorOf = (i: { node?: string | null }, map: Record<string, MapaNode>) => (i.node ? map[i.node] : undefined)

/** A shape in world coordinates */
export const absForma = (f: MapaForma, map: Record<string, MapaNode>): MapaForma => {
  const n = anchorOf(f, map)
  return n ? { ...f, x1: f.x1 + n.x, y1: f.y1 + n.y, x2: f.x2 + n.x, y2: f.y2 + n.y } : f
}

/** Shapes and pictures on screen, in world coordinates: shapes of hidden (folded) ideas are left out */
export const visibleDrawings = (c: Pick<MapaContingut, 'nodes' | 'formes' | 'imatges'>, visibleIds: Set<string>) => {
  const map = Object.fromEntries(c.nodes.map((n) => [n.id, n]))
  const shown = (i: { node?: string }) => !i.node || visibleIds.has(i.node)
  return {
    formes: c.formes.filter(shown).map((f) => absForma(f, map)),
    imatges: c.imatges,
  }
}

/** Points of a stroke in world coordinates */
export const absPoints = (t: MapaTrace, map: Record<string, MapaNode>): [number, number, number][] => {
  const node = t.node ? map[t.node] : undefined
  if (!node) return t.punts
  return t.punts.map(([x, y, p]) => [x + node.x, y + node.y, p])
}

const boundsOfPoints = (pts: { x: number; y: number }[]) => ({
  minX: Math.min(...pts.map((p) => p.x)),
  maxX: Math.max(...pts.map((p) => p.x)),
  minY: Math.min(...pts.map((p) => p.y)),
  maxY: Math.max(...pts.map((p) => p.y)),
})

export const traceBounds = (t: MapaTrace, map: Record<string, MapaNode>) => {
  const b = boundsOfPoints(absPoints(t, map).map(([x, y]) => ({ x, y })))
  const pad = t.gruix / 2
  return { minX: b.minX - pad, maxX: b.maxX + pad, minY: b.minY - pad, maxY: b.maxY + pad }
}

export const formaBounds = (f: MapaForma) => {
  const pad = f.gruix / 2 + (f.tipus === 'fletxa' ? f.gruix * 3 : 0)
  return {
    minX: Math.min(f.x1, f.x2) - pad,
    maxX: Math.max(f.x1, f.x2) + pad,
    minY: Math.min(f.y1, f.y2) - pad,
    maxY: Math.max(f.y1, f.y2) + pad,
  }
}

/** Visible ink: strokes of hidden (folded) ideas are hidden too */
export const visibleTraces = (c: MapaContingut, visibleIds: Set<string>) =>
  c.traces.filter((t) => !t.node || visibleIds.has(t.node))

const imatgeBounds = (i: MapaImatge) => ({ minX: i.x, maxX: i.x + i.w, minY: i.y, maxY: i.y + i.h })

/** Box of everything visible in the map (world px) */
export const contentBounds = (c: MapaContingut, sizes: NodeSizes) => {
  const visible = visibleNodes(c.nodes)
  const visibleIds = new Set(visible.map((n) => n.id))
  const map = Object.fromEntries(c.nodes.map((n) => [n.id, n]))
  const { formes, imatges } = visibleDrawings(c, visibleIds)
  const boxes = [
    ...visible.map((n) => {
      const s = sizeOf(sizes, n.id)
      return { minX: n.x - s.w / 2, maxX: n.x + s.w / 2, minY: n.y - s.h / 2, maxY: n.y + s.h / 2 }
    }),
    ...visibleTraces(c, visibleIds).map((t) => traceBounds(t, map)),
    ...formes.map(formaBounds),
    ...imatges.map(imatgeBounds),
  ]
  if (!boxes.length) return null
  return {
    minX: Math.min(...boxes.map((b) => b.minX)),
    maxX: Math.max(...boxes.map((b) => b.maxX)),
    minY: Math.min(...boxes.map((b) => b.minY)),
    maxY: Math.max(...boxes.map((b) => b.maxY)),
  }
}

/**
 * Idea under the middle of a new stroke (the stroke will move with it), the topmost one
 */
export const nodeUnder = (nodes: MapaNode[], sizes: NodeSizes, x: number, y: number) => {
  const visible = visibleNodes(nodes)
  for (let i = visible.length - 1; i >= 0; i--) {
    const n = visible[i]
    const s = sizeOf(sizes, n.id)
    if (Math.abs(x - n.x) <= s.w / 2 && Math.abs(y - n.y) <= s.h / 2) return n
  }
  return null
}

/** Makes a stroke from world points, attached to the idea it was drawn on (if any) */
export const makeTrace = (
  base: Omit<MapaTrace, 'node' | 'punts'>,
  punts: [number, number, number][],
  nodes: MapaNode[],
  sizes: NodeSizes
): MapaTrace => {
  const b = boundsOfPoints(punts.map(([x, y]) => ({ x, y })))
  const node = nodeUnder(nodes, sizes, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)
  // Fewer decimals: smaller maps, same look
  const round = (v: number) => Math.round(v * 10) / 10
  return {
    ...base,
    node: node?.id ?? null,
    punts: punts.map(([x, y, p]) => [
      round(node ? x - node.x : x),
      round(node ? y - node.y : y),
      Math.round(p * 100) / 100,
    ]),
  }
}

/** Box of a drawing in world coordinates */
const itemBounds = (c: MapaContingut, ref: ItemRef) => {
  const map = Object.fromEntries(c.nodes.map((n) => [n.id, n]))
  const item = findItem(c, ref)
  if (!item) return null
  return ref.kind === 'trace'
    ? traceBounds(item as MapaTrace, map)
    : ref.kind === 'forma'
      ? formaBounds(absForma(item as MapaForma, map))
      : imatgeBounds(item as MapaImatge)
}

/** Center of a drawing in world coordinates */
export const itemCenter = (c: MapaContingut, ref: ItemRef) => {
  const b = itemBounds(c, ref)
  return b ? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 } : null
}

/**
 * Idea a drawing would be anchored to: the one under its middle or, when there is none (a picture
 * much bigger than the idea, dropped touching it), the one it overlaps the most
 */
export const anchorTargetOf = (c: MapaContingut, ref: ItemRef, sizes: NodeSizes): string | null => {
  const b = itemBounds(c, ref)
  if (!b) return null
  const under = nodeUnder(c.nodes, sizes, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)
  if (under) return under.id
  let best: { id: string; area: number } | null = null
  for (const n of visibleNodes(c.nodes)) {
    const s = sizeOf(sizes, n.id)
    const w = Math.min(b.maxX, n.x + s.w / 2) - Math.max(b.minX, n.x - s.w / 2)
    const h = Math.min(b.maxY, n.y + s.h / 2) - Math.max(b.minY, n.y - s.h / 2)
    if (w > 0 && h > 0 && (!best || w * h > best.area)) best = { id: n.id, area: w * h }
  }
  return best?.id ?? null
}

/** Idea a drawing is anchored to (id), if any */
export const anchorIdOf = (c: MapaContingut, ref: ItemRef) =>
  (findItem(c, ref) as { node?: string | null })?.node ?? null

/**
 * Anchors a drawing to an idea (or frees it with null) without moving it on screen: its coordinates
 * become relative to the new idea
 */
export const setAnchor = (c: MapaContingut, ref: ItemRef, nodeId: string | null): MapaContingut => {
  const current = anchorIdOf(c, ref)
  if (current === nodeId || !findItem(c, ref)) return c
  const map = Object.fromEntries(c.nodes.map((n) => [n.id, n]))
  const from = current ? map[current] : undefined
  const to = nodeId ? map[nodeId] : undefined
  if (nodeId && !to) return c
  const moved = moveItem(c, ref, (from?.x ?? 0) - (to?.x ?? 0), (from?.y ?? 0) - (to?.y ?? 0))
  const key = listOf(ref.kind)
  const items = (moved[key] as { id: string; node?: string | null }[]).map((i) => {
    if (i.id !== ref.id) return i
    if (ref.kind === 'trace') return { ...i, node: nodeId }
    const { node: _, ...rest } = i
    return nodeId ? { ...rest, node: nodeId } : rest
  })
  return { ...moved, [key]: items }
}

/**
 * A free picture dropped on an idea becomes a picture idea hanging from it (same place, same size), with
 * a line like any other idea
 */
export const imatgeToNode = (c: MapaContingut, id: string, pare: string): MapaContingut => {
  const i = c.imatges.find((im) => im.id === id)
  if (!i || !c.nodes.some((n) => n.id === pare)) return c
  const node: MapaNode = {
    id: i.id,
    pare,
    text: '',
    x: i.x + i.w / 2,
    y: i.y + i.h / 2,
    imatge: { src: i.src, w: i.w, h: i.h },
  }
  // A folded parent opens so the picture is seen where it was dropped
  const nodes = c.nodes.map((n) => (n.id === pare && n.plegat ? { ...n, plegat: false } : n))
  return { ...c, nodes: [...nodes, node], imatges: c.imatges.filter((im) => im.id !== id) }
}

/** Size of a picture idea (world px): its own width, or the one set by hand, keeping the ratio */
export const imatgeNodeSize = (n: MapaNode) => {
  const im = n.imatge!
  const w = n.ample ?? im.w
  return { w, h: (w * im.h) / im.w }
}

/** Anchors a drawing to the idea it is over (see anchorTargetOf), or frees it when it touches none */
export const anchorToNodeUnder = (c: MapaContingut, ref: ItemRef, sizes: NodeSizes) =>
  findItem(c, ref) ? setAnchor(c, ref, anchorTargetOf(c, ref, sizes)) : c

const listOf = (kind: ItemRef['kind']) => (({ trace: 'traces', forma: 'formes', imatge: 'imatges' }) as const)[kind]

export const findItem = (c: Dibuix, ref: ItemRef) =>
  (c[listOf(ref.kind)] as { id: string }[]).find((i) => i.id === ref.id)

export const removeItem = <C extends Dibuix>(c: C, ref: ItemRef): C => {
  const key = listOf(ref.kind)
  return { ...c, [key]: (c[key] as { id: string }[]).filter((i) => i.id !== ref.id) }
}

const updateIn = <T extends { id: string }>(items: T[], id: string, fn: (i: T) => T) =>
  items.map((i) => (i.id === id ? fn(i) : i))

export const moveItem = <C extends Dibuix>(c: C, ref: ItemRef, dx: number, dy: number): C => {
  if (ref.kind === 'trace')
    return {
      ...c,
      traces: updateIn(c.traces, ref.id, (t) => ({ ...t, punts: t.punts.map(([x, y, p]) => [x + dx, y + dy, p]) })),
    }
  if (ref.kind === 'forma')
    return {
      ...c,
      formes: updateIn(c.formes, ref.id, (f) => ({ ...f, x1: f.x1 + dx, y1: f.y1 + dy, x2: f.x2 + dx, y2: f.y2 + dy })),
    }
  return { ...c, imatges: updateIn(c.imatges, ref.id, (i) => ({ ...i, x: i.x + dx, y: i.y + dy })) }
}

/** New color and / or width of a stroke or shape */
export const restyleItem = <C extends Dibuix>(c: C, ref: ItemRef, patch: { color?: MapaColor; gruix?: number }): C => {
  if (ref.kind === 'trace') return { ...c, traces: updateIn(c.traces, ref.id, (t) => ({ ...t, ...patch })) }
  if (ref.kind === 'forma') return { ...c, formes: updateIn(c.formes, ref.id, (f) => ({ ...f, ...patch })) }
  return c
}

export const resizeImatge = <C extends Dibuix>(c: C, id: string, w: number, h: number): C => ({
  ...c,
  imatges: updateIn(c.imatges, id, (i) => ({ ...i, w, h })),
})

// ---- Hit testing (eraser) ----

const distToSegment = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

const hitsTrace = (t: MapaTrace, map: Record<string, MapaNode>, x: number, y: number, r: number) => {
  const pts = absPoints(t, map)
  const reach = r + t.gruix / 2
  if (pts.length === 1) return Math.hypot(pts[0][0] - x, pts[0][1] - y) <= reach
  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) <= reach) return true
  }
  return false
}

const hitsForma = (f: MapaForma, x: number, y: number, r: number) => {
  const reach = r + f.gruix / 2
  if (f.tipus === 'linia' || f.tipus === 'fletxa') return distToSegment(x, y, f.x1, f.y1, f.x2, f.y2) <= reach
  const [l, rr, t, b] = [Math.min(f.x1, f.x2), Math.max(f.x1, f.x2), Math.min(f.y1, f.y2), Math.max(f.y1, f.y2)]
  if (f.tipus === 'rect') {
    return (
      distToSegment(x, y, l, t, rr, t) <= reach ||
      distToSegment(x, y, rr, t, rr, b) <= reach ||
      distToSegment(x, y, rr, b, l, b) <= reach ||
      distToSegment(x, y, l, b, l, t) <= reach
    )
  }
  const rx = Math.max(1, (rr - l) / 2)
  const ry = Math.max(1, (b - t) / 2)
  const nx = (x - (l + rx)) / rx
  const ny = (y - (t + ry)) / ry
  return Math.abs(Math.hypot(nx, ny) - 1) * Math.min(rx, ry) <= reach
}

/** Removes the strokes and shapes touched by the eraser at (x, y) */
export const eraseAt = <C extends Dibuix>(c: C, x: number, y: number, r: number): C => {
  const map = Object.fromEntries((c.nodes ?? []).map((n) => [n.id, n]))
  const traces = c.traces.filter((t) => !hitsTrace(t, map, x, y, r))
  const formes = c.formes.filter((f) => !hitsForma(absForma(f, map), x, y, r))
  if (traces.length === c.traces.length && formes.length === c.formes.length) return c
  return { ...c, traces, formes }
}

/** Where a new picture goes: centered on the screen, at most a comfortable width */
export const placeImatge = (vp: Viewport, screen: { w: number; h: number }, w: number, h: number) => {
  const maxW = Math.min(MAPA.IMAGE_WORLD_W, (screen.w * 0.6) / vp.k)
  const scale = Math.min(1, maxW / w)
  const cw = w * scale
  const ch = h * scale
  const cx = (screen.w / 2 - vp.x) / vp.k
  const cy = (screen.h / 2 - vp.y) / vp.k
  return { x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch }
}

// ---- Copying and pasting a branch ----

/**
 * A copied branch: an idea with all its descendants and the ink and shapes anchored to them.
 * `costat` is the side it grew towards (+1 right, -1 left, 0 for a main idea, which grows both ways).
 */
export interface BrancaCopiada {
  nodes: MapaNode[]
  traces: MapaTrace[]
  formes: MapaForma[]
  costat: 1 | -1 | 0
  // Indented outline of the branch, what other apps get when it is pasted there
  text: string
}

/** Indented outline of a branch (pictures show as "[imatge]") */
const outlineOf = (nodes: MapaNode[], id: string, depth = 0): string[] => {
  const node = nodes.find((n) => n.id === id)
  if (!node) return []
  const line = `${'  '.repeat(depth)}${depth ? '- ' : ''}${node.imatge ? `[imatge]${node.text.trim() ? ` ${node.text.trim().replace(/\s+/g, ' ')}` : ''}` : node.text.trim()}`
  return [line, ...childrenOf(nodes, id).flatMap((k) => outlineOf(nodes, k.id, depth + 1))]
}

/** Copy of the branch that starts at an idea (null if the idea is gone) */
export const copyBranch = (c: MapaContingut, id: string): BrancaCopiada | null => {
  const map = byId(c.nodes)
  const node = map[id]
  if (!node) return null
  const ids = subtreeIds(c.nodes, id)
  const parent = node.pare ? map[node.pare] : undefined
  const nodes = c.nodes.filter((n) => ids.has(n.id)).map((n) => (n.id === id ? { ...n, pare: null } : n))
  return {
    nodes,
    traces: c.traces.filter((t) => t.node && ids.has(t.node)),
    formes: c.formes.filter((f) => f.node && ids.has(f.node)),
    costat: parent ? (node.x >= parent.x ? 1 : -1) : 0,
    text: outlineOf(nodes, id).join('\n'),
  }
}

/** New ids for everything in a copied branch (made outside the update, so it stays pure) */
export const freshIds = (clip: BrancaCopiada) =>
  new Map([...clip.nodes, ...clip.traces, ...clip.formes].map((i) => [i.id, newId()]))

/** Id the main idea of a branch gets when it is pasted with these ids */
export const pastedId = (clip: BrancaCopiada, ids: Map<string, string>) => {
  const top = clip.nodes.find((n) => !n.pare)
  return top ? (ids.get(top.id) ?? null) : null
}

/**
 * Pastes a copied branch with the ids of `freshIds`: as a child of `parentId` (where a new child would
 * go, turned around when it grows towards the other side), or as a free branch around `at`
 */
export const pasteBranch = (
  c: MapaContingut,
  clip: BrancaCopiada,
  ids: Map<string, string>,
  parentId: string | null,
  at: { x: number; y: number }
): MapaContingut => {
  const top = clip.nodes.find((n) => !n.pare)
  const parent = parentId ? c.nodes.find((n) => n.id === parentId) : undefined
  const newTop = top && ids.get(top.id)
  if (!top || !newTop) return c
  // The spot of the pasted idea: where a new child (or a new main idea) would go
  const placed = parent ? addChild(c.nodes, parent.id, '', newTop) : addRoot(c.nodes, at.x, at.y, '', newTop)
  const spot = placed.nodes.find((n) => n.id === newTop)
  if (!spot) return c
  // A branch pasted on the other side of its new parent is mirrored, so it keeps growing outwards
  const costat = parent ? (spot.x >= parent.x ? 1 : -1) : 0
  const flip = clip.costat !== 0 && costat !== 0 && costat !== clip.costat
  const nodes = clip.nodes.map((n): MapaNode => ({
    ...n,
    id: ids.get(n.id)!,
    pare: n.pare ? (ids.get(n.pare) ?? null) : (parent?.id ?? null),
    x: spot.x + (flip ? -1 : 1) * (n.x - top.x),
    y: spot.y + (n.y - top.y),
  }))
  // Anchored ink and shapes keep their place relative to their idea (and their own handwriting)
  const relink = <T extends { id: string; node?: string | null }>(i: T): T => ({
    ...i,
    id: ids.get(i.id)!,
    node: ids.get(i.node!)!,
  })
  // `placed` opened the parent when it was folded; the empty spot idea itself is left out
  const rest = placed.nodes.filter((n) => n.id !== newTop)
  return {
    ...c,
    nodes: [...rest, ...nodes],
    traces: [...c.traces, ...clip.traces.map(relink)],
    formes: [...c.formes, ...clip.formes.map(relink)],
  }
}
