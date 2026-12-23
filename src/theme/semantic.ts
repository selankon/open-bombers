/**
 * Semantic color tokens (light / dark). Feature code uses these names, never raw hex values.
 */
export const semanticColors = {
  surface: { default: 'white', _dark: '#151C2C' },
  surfaceMuted: { default: 'slate.50', _dark: '#10172A' },
  surfaceGlass: { default: 'rgba(255,255,255,0.72)', _dark: 'rgba(17,24,39,0.68)' },
  pageBg: { default: '#F7F6F4', _dark: '#0B1120' },
  border: { default: 'slate.200', _dark: 'whiteAlpha.200' },
  textPrimary: { default: 'slate.900', _dark: 'slate.100' },
  textMuted: { default: 'slate.500', _dark: 'slate.400' },
  accent: { default: 'primary.600', _dark: 'primary.300' },
  lightText: { default: 'slate.600', _dark: 'slate.400' },
  lighterText: { default: 'slate.500', _dark: 'slate.500' },

  // Profile avatar without a picture (initials or icon on the accent color)
  'avatar.bg': { default: 'primary.600', _dark: 'primary.300' },
  'avatar.fg': { default: 'white', _dark: 'slate.900' },

  // Table: tema cells and groups
  temaCode: { default: 'primary.600', _dark: 'primary.700' },
  temaName: { default: 'primary.100', _dark: '#3A2116' },
  temaNameText: { default: 'slate.900', _dark: 'primary.100' },
  groupHead: { default: 'primary.600', _dark: 'primary.700' },
  groupInfo: { default: 'slate.400', _dark: 'slate.600' },
  rowHover: { default: 'rgba(15,23,42,0.035)', _dark: 'rgba(255,255,255,0.04)' },

  // Subgroups: header / column header / cell tint
  'sg.info.head': { default: 'slate.200', _dark: 'slate.700' },
  'sg.info.col': { default: 'slate.100', _dark: '#1A2335' },
  'sg.info.cell': { default: 'white', _dark: '#131A29' },
  'sg.imprescindibles.head': { default: '#F8C544', _dark: '#7A5D12' },
  'sg.imprescindibles.col': { default: '#FEF7DC', _dark: '#2E2716' },
  'sg.imprescindibles.cell': { default: '#FEFBF2', _dark: '#1B1A17' },
  'sg.tasques2.head': { default: '#95CBCA', _dark: '#2F5F5E' },
  'sg.tasques2.col': { default: '#DCF2F1', _dark: '#172B2C' },
  'sg.tasques2.cell': { default: '#F0F9F8', _dark: '#121F21' },
  'sg.tasques3.head': { default: '#E89DA2', _dark: '#6E3A3E' },
  'sg.tasques3.col': { default: '#FDE4E6', _dark: '#2E1D20' },
  'sg.tasques3.cell': { default: '#FEF3F5', _dark: '#1E1518' },
  'sg.repassos.head': { default: '#E2DCD6', _dark: '#4A4340' },
  'sg.repassos.col': { default: '#F4F1EE', _dark: '#25211F' },
  'sg.repassos.cell': { default: '#FAF9F7', _dark: '#1A1817' },

  // Levels: background / text / border
  'na.bg': { default: '#ECFDF5', _dark: 'rgba(16,185,129,0.16)' },
  'na.fg': { default: '#047857', _dark: '#6EE7B7' },
  'na.border': { default: '#10B981', _dark: '#10B981' },
  'nm.bg': { default: '#FFFBEB', _dark: 'rgba(245,158,11,0.16)' },
  'nm.fg': { default: '#B45309', _dark: '#FCD34D' },
  'nm.border': { default: '#F59E0B', _dark: '#F59E0B' },
  'nb.bg': { default: '#FEF2F2', _dark: 'rgba(239,68,68,0.16)' },
  'nb.fg': { default: '#B91C1C', _dark: '#FCA5A5' },
  'nb.border': { default: '#EF4444', _dark: '#EF4444' },

  // Sync status: up to date / needs attention / failed
  'sync.ok': { default: '#047857', _dark: '#6EE7B7' },
  'sync.ok.bg': { default: '#ECFDF5', _dark: 'rgba(16,185,129,0.14)' },
  'sync.warn': { default: '#B45309', _dark: '#FCD34D' },
  'sync.warn.bg': { default: '#FFFBEB', _dark: 'rgba(245,158,11,0.14)' },
  'sync.error': { default: '#B91C1C', _dark: '#FCA5A5' },
  'sync.error.bg': { default: '#FEF2F2', _dark: 'rgba(239,68,68,0.14)' },
  // QR codes stay dark on light in both modes: cameras read them much better that way
  'qr.fg': { default: '#111827', _dark: '#111827' },
  'qr.bg': { default: '#FFFFFF', _dark: '#FFFFFF' },

  // Scores (purple)
  'score.fg': { default: '#6D28D9', _dark: '#C4B5FD' },
  'score.focus': { default: '#7C3AED', _dark: '#A78BFA' },
  // Memory techniques: a word that spells its number, or not
  'memoria.ok': { default: '#047857', _dark: '#6EE7B7' },
  'memoria.ok.bg': { default: '#ECFDF5', _dark: 'rgba(16,185,129,0.14)' },
  'memoria.warn': { default: '#B45309', _dark: '#FCD34D' },
  'memoria.warn.bg': { default: '#FFFBEB', _dark: 'rgba(245,158,11,0.14)' },
  'memoria.tint': { default: 'primary.50', _dark: 'rgba(255,255,255,0.06)' },
  // Notes and tasks
  'nota.tint': { default: 'primary.50', _dark: 'rgba(255,255,255,0.06)' },
  'nota.vencuda': { default: '#B91C1C', _dark: '#FCA5A5' },
  'nota.avui': { default: '#B45309', _dark: '#FCD34D' },
  'score.fill': { default: '#F5F3FF', _dark: 'rgba(124,58,237,0.18)' },

  // Pomodoro periods (also when the app keeps its own colors): text / soft tint / solid fill with white text
  'fase.pomodoro': { default: '#C13A2F', _dark: '#F78F80' },
  'fase.pomodoro.bg': { default: '#FFF2F0', _dark: 'rgba(224,74,61,0.16)' },
  'fase.pomodoro.solid': { default: '#C13A2F', _dark: '#C13A2F' },
  'fase.curt': { default: '#1F744E', _dark: '#72C49A' },
  'fase.curt.bg': { default: '#EEF8F2', _dark: 'rgba(42,141,96,0.16)' },
  'fase.curt.solid': { default: '#1F744E', _dark: '#1F744E' },
  'fase.llarg': { default: '#4250AE', _dark: '#94A0EA' },
  'fase.llarg.bg': { default: '#F0F2FD', _dark: 'rgba(82,99,204,0.18)' },
  'fase.llarg.solid': { default: '#4250AE', _dark: '#4250AE' },
  // The paused timer
  'fase.pausa': { default: '#A86207', _dark: '#FBBF4D' },
  'fase.pausa.bg': { default: '#FFF8EB', _dark: 'rgba(245,165,36,0.16)' },
  'fase.pausa.solid': { default: '#A86207', _dark: '#A86207' },
  // Track of the timer ring and of the report bars
  'pomodoro.track': { default: 'rgba(15,23,42,0.08)', _dark: 'rgba(255,255,255,0.08)' },

  // Calendar session kinds
  'kind.d1': { default: '#3B82F6', _dark: '#60A5FA' },
  'kind.d1.bg': { default: '#EFF6FF', _dark: 'rgba(59,130,246,0.18)' },
  'kind.setmanal': { default: '#2F8F8D', _dark: '#95CBCA' },
  'kind.setmanal.bg': { default: '#E3F3F2', _dark: 'rgba(149,203,202,0.16)' },
  'kind.mensual': { default: '#C0567E', _dark: '#E89DA2' },
  'kind.mensual.bg': { default: '#FDE8EC', _dark: 'rgba(232,157,162,0.16)' },
  'kind.llarg': { default: '#4F46E5', _dark: '#A5B4FC' },
  'kind.llarg.bg': { default: '#EEF2FF', _dark: 'rgba(165,180,252,0.16)' },
  'kind.puntual': { default: '#B45309', _dark: '#FCD34D' },
  'kind.puntual.bg': { default: '#FEF3C7', _dark: 'rgba(252,211,77,0.14)' },
  'kind.test': { default: '#4D7C0F', _dark: '#BEF264' },
  'kind.test.bg': { default: '#F0F7E4', _dark: 'rgba(190,242,100,0.14)' },
  'kind.estudi': { default: 'primary.600', _dark: 'primary.300' },
  // Tests: right, wrong and blank answers, and the tint of the chosen option
  'resposta.ok': { default: '#047857', _dark: '#6EE7B7' },
  'resposta.ok.bg': { default: '#ECFDF5', _dark: 'rgba(16,185,129,0.14)' },
  'resposta.ko': { default: '#B91C1C', _dark: '#FCA5A5' },
  'resposta.ko.bg': { default: '#FEF2F2', _dark: 'rgba(239,68,68,0.14)' },
  'resposta.blanc': { default: 'slate.500', _dark: 'slate.400' },
  'resposta.blanc.bg': { default: 'slate.100', _dark: 'whiteAlpha.100' },
  'resposta.triada.bg': { default: 'primary.50', _dark: 'rgba(255,255,255,0.08)' },
  'kind.estudi.bg': { default: 'primary.50', _dark: 'rgba(229,83,26,0.18)' },

  // Mind maps: canvas, dot grid and branch colors (line / node tint)
  'mapa.canvas': { default: '#F7F6F4', _dark: '#0B1120' },
  'mapa.grid': { default: 'rgba(15,23,42,0.10)', _dark: 'rgba(255,255,255,0.08)' },
  'mapa.tinta': { default: '#1E293B', _dark: '#E2E8F0' },
  'mapa.tinta.bg': { default: '#F1F5F9', _dark: 'rgba(226,232,240,0.10)' },
  'mapa.tinta.solid': { default: '#1E293B', _dark: '#334155' },
  'mapa.primari.solid': { default: 'primary.600', _dark: 'primary.600' },
  'mapa.blau.solid': { default: '#2563EB', _dark: '#2563EB' },
  'mapa.verd.solid': { default: '#047857', _dark: '#047857' },
  'mapa.groc.solid': { default: '#B45309', _dark: '#B45309' },
  'mapa.vermell.solid': { default: '#BE123C', _dark: '#BE123C' },
  'mapa.lila.solid': { default: '#6D28D9', _dark: '#6D28D9' },
  // Text on solid fills, labels on lines, selection outline of drawings
  'mapa.onSolid': { default: 'white', _dark: 'white' },
  // Text on light custom fills
  'mapa.onLight': { default: '#0F172A', _dark: '#0F172A' },
  'mapa.onLightMuted': { default: '#475569', _dark: '#475569' },
  // White background of a picture idea, in both modes (like the paper it is printed on)
  'mapa.paper': { default: '#FFFFFF', _dark: '#FFFFFF' },
  'mapa.label': { default: 'rgba(255,255,255,0.92)', _dark: 'rgba(21,28,44,0.92)' },
  'mapa.primari': { default: 'primary.500', _dark: 'primary.300' },
  'mapa.primari.bg': { default: 'primary.50', _dark: 'rgba(255,255,255,0.06)' },
  'mapa.blau': { default: '#3B82F6', _dark: '#60A5FA' },
  'mapa.blau.bg': { default: '#EFF6FF', _dark: 'rgba(59,130,246,0.16)' },
  'mapa.verd': { default: '#10B981', _dark: '#34D399' },
  'mapa.verd.bg': { default: '#ECFDF5', _dark: 'rgba(16,185,129,0.16)' },
  'mapa.groc': { default: '#D97706', _dark: '#FBBF24' },
  'mapa.groc.bg': { default: '#FFFBEB', _dark: 'rgba(245,158,11,0.16)' },
  'mapa.vermell': { default: '#E11D48', _dark: '#FB7185' },
  'mapa.vermell.bg': { default: '#FFF1F2', _dark: 'rgba(225,29,72,0.16)' },
  'mapa.lila': { default: '#7C3AED', _dark: '#A78BFA' },
  'mapa.lila.bg': { default: '#F5F3FF', _dark: 'rgba(124,58,237,0.18)' },

  // PDF reader: the page is paper in both modes, so its ink keeps the light colors
  'pdf.canvas': { default: '#ECEAE6', _dark: '#0B1120' },
  'pdf.page': { default: 'white', _dark: 'white' },
  // Dots of the blank sheets of the notes
  'pdf.paper.dot': { default: '#D6D3CE', _dark: '#D6D3CE' },
  'pdf.tinta': { default: '#1E293B', _dark: '#1E293B' },
  'pdf.primari': { default: 'primary.500', _dark: 'primary.500' },
  'pdf.blau': { default: '#3B82F6', _dark: '#3B82F6' },
  'pdf.verd': { default: '#10B981', _dark: '#10B981' },
  'pdf.groc': { default: '#D97706', _dark: '#D97706' },
  'pdf.vermell': { default: '#E11D48', _dark: '#E11D48' },
  'pdf.lila': { default: '#7C3AED', _dark: '#7C3AED' },
  // Highlighter on paper: light marker tints, drawn with mix-blend-mode multiply so the print stays crisp
  'pdf.marca.tinta': { default: '#CBD5E1', _dark: '#CBD5E1' },
  'pdf.marca.primari': { default: 'primary.200', _dark: 'primary.200' },
  'pdf.marca.blau': { default: '#93C5FD', _dark: '#93C5FD' },
  'pdf.marca.verd': { default: '#86EFAC', _dark: '#86EFAC' },
  'pdf.marca.groc': { default: '#FDE047', _dark: '#FDE047' },
  'pdf.marca.vermell': { default: '#FDA4AF', _dark: '#FDA4AF' },
  'pdf.marca.lila': { default: '#C4B5FD', _dark: '#C4B5FD' },
}
