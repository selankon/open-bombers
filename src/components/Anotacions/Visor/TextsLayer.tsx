import { Box } from '@chakra-ui/react'
import { KeyboardEvent, memo, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { MAPA, PDF } from '~utils/constants'
import { TextPdf } from '../types'
import { PageHandlers, trackPointer } from './handlers'

type TextsLayerProps = {
  page: number
  scale: number
  textos: TextPdf[]
  selectedId: string | null
  editingId: string | null
  // Texts react to the pointer with the selection and note tools (not while drawing over them)
  interactive: boolean
  handlers: PageHandlers
}

// The textarea takes the exact look of the text under it, so nothing moves when editing starts
const editorSx = {
  position: 'absolute',
  inset: 0,
  w: '100%',
  h: '100%',
  p: 0,
  m: 0,
  border: 'none',
  outline: 'none',
  bg: 'transparent',
  resize: 'none',
  overflow: 'hidden',
  font: 'inherit',
  color: 'inherit',
  lineHeight: 'inherit',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
} as const

const TextItem = ({
  page,
  scale,
  text,
  isSelected,
  isEditing,
  interactive,
  handlers,
}: { text: TextPdf; isSelected: boolean; isEditing: boolean } & Omit<
  TextsLayerProps,
  'textos' | 'selectedId' | 'editingId'
>) => {
  const { t } = useTranslation()
  const select = () => handlers.onSelect({ page, kind: 'escrit', id: text.id })

  // Drag moves it; a tap selects it, and a tap on the selected one writes in it
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || isEditing) return
    e.stopPropagation()
    const wasSelected = isSelected
    if (!wasSelected) select()
    let last = { x: e.clientX, y: e.clientY }
    trackPointer(e, MAPA.DRAG_THRESHOLD, {
      onDragStart: handlers.onCheckpoint,
      onDrag: (c) => {
        handlers.onTextMove(page, text.id, (c.x - last.x) / scale, (c.y - last.y) / scale)
        last = c
      },
      onTap: () => wasSelected && handlers.onEditText(page, text.id),
    })
  }

  // Right edge: the width where lines wrap
  const onResizePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const start = e.clientX
    trackPointer(e, 0, {
      onDragStart: handlers.onCheckpoint,
      onDrag: (c) => handlers.onTextWidth(page, text.id, Math.max(PDF.TEXT_MIN_W, text.w + (c.x - start) / scale)),
    })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== 'F2') return
    e.preventDefault()
    handlers.onEditText(page, text.id)
  }

  const preview = text.text.trim()
  // The frame sits a little away from the text, so the selection ring goes around it
  const framePad = text.vora ? PDF.TEXT_VORA_PAD * scale : 0
  return (
    <Box
      position='absolute'
      left={`${text.x * scale}px`}
      top={`${text.y * scale}px`}
      w={`${text.w * scale}px`}
      fontSize={`${text.mida * scale}px`}
      lineHeight={PDF.TEXT_LINE}
      fontWeight={500}
      color={`pdf.${text.color}`}
      pointerEvents={interactive || isEditing ? 'auto' : 'none'}
      cursor={isEditing ? 'text' : 'move'}
      borderRadius='4px'
      // Plain CSS: Chakra's outline props leaked the focus ring into every state (a box around unselected text)
      sx={{
        touchAction: 'none',
        outline: isSelected || isEditing ? '1.5px dashed var(--chakra-colors-accent)' : 'none',
        outlineOffset: `${4 + framePad}px`,
        '&:focus-visible': { outline: '2px solid var(--chakra-colors-accent)' },
      }}
      role={isEditing ? undefined : 'button'}
      tabIndex={isEditing ? undefined : 0}
      aria-label={
        isEditing
          ? undefined
          : t('anotacions.text_aria', { defaultValue: 'Text a la pàgina: {{text}}', text: preview.slice(0, 80) })
      }
      onPointerDown={onPointerDown}
      onDoubleClick={() => handlers.onEditText(page, text.id)}
      onKeyDown={isEditing ? undefined : onKeyDown}
    >
      {text.vora && (
        <Box
          position='absolute'
          inset={`${-framePad}px`}
          borderWidth={`${text.vora.gruix * scale}px`}
          borderColor={`pdf.${text.vora.color}`}
          borderRadius={`${PDF.TEXT_VORA_RADIUS * scale}px`}
          pointerEvents='none'
          aria-hidden
        />
      )}
      {/* Sizes the box (a zero-width space keeps an empty last line) */}
      <Box whiteSpace='pre-wrap' overflowWrap='anywhere' visibility={isEditing ? 'hidden' : 'visible'} aria-hidden>
        {text.text + '​'}
      </Box>
      {isEditing && (
        <Box
          as='textarea'
          autoFocus
          value={text.text}
          aria-label={t('anotacions.text_edit', { defaultValue: 'Escriu el text' })}
          placeholder={t('anotacions.text_placeholder', { defaultValue: 'Escriu…' })}
          onChange={(e: { target: { value: string } }) => handlers.onTextChange(page, text.id, e.target.value)}
          onBlur={() => handlers.onEditText(page, null)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
          onFocus={(e: { currentTarget: HTMLTextAreaElement }) => {
            const el = e.currentTarget
            el.setSelectionRange(el.value.length, el.value.length)
          }}
          sx={{ ...editorSx, '&::placeholder': { color: 'textMuted', opacity: 1 } }}
        />
      )}
      {isSelected && !isEditing && interactive && (
        <Box
          as='span'
          role='presentation'
          title={t('anotacions.text_width', { defaultValue: 'Arrossega per canviar l’amplada' })}
          position='absolute'
          right='-14px'
          top='50%'
          mt='-10px'
          w={2.5}
          h={5}
          borderRadius='full'
          bg='surface'
          borderWidth='2px'
          borderColor='accent'
          boxShadow='raised'
          cursor='ew-resize'
          onPointerDown={onResizePointerDown}
        />
      )}
    </Box>
  )
}

/**
 * Text written on one page. It scales with the page; tap to select it, tap again (or double click,
 * Enter) to write in it, drag to move it and drag its right handle to change where lines wrap.
 */
export const TextsLayer = memo(({ textos, selectedId, editingId, ...props }: TextsLayerProps) => (
  <Box position='absolute' inset={0} zIndex={2} pointerEvents='none'>
    {textos.map((text) => (
      <TextItem
        key={text.id}
        text={text}
        isSelected={text.id === selectedId}
        isEditing={text.id === editingId}
        {...props}
      />
    ))}
  </Box>
))
TextsLayer.displayName = 'TextsLayer'
