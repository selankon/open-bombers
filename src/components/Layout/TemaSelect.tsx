import {
  Box,
  Flex,
  Icon,
  Input,
  InputGroup,
  InputGroupProps,
  InputProps,
  InputRightElement,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Text,
} from '@chakra-ui/react'
import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { temaShortCode } from '~components/Planificacio/structure'
import { Tema } from '~components/Planificacio/types'
import { icons } from '~theme/icons'
import { searchRanked } from '~utils/search'

export interface TemaSelectExtra {
  value: string
  label: string
}

type TemaSelectProps = {
  temes: Tema[]
  value: string
  onChange: (value: string) => void
  // Choices that are not a tema ("Tots els temes", "Sense tema"…), listed first
  extraOptions?: TemaSelectExtra[]
  // Shown when nothing is chosen
  placeholder?: string
  // Muted text after a tema's name (a count…)
  hint?: (tema: Tema) => string | undefined
  size?: 'sm' | 'md'
  bg?: InputProps['bg']
  borderRadius?: InputProps['borderRadius']
  maxW?: InputGroupProps['maxW']
  flex?: InputGroupProps['flex']
  'aria-label'?: string
}

interface Option {
  value: string
  code?: string
  label: string
  hint?: string
  texts: string[]
}

/**
 * Choose a tema by typing: the list shows the temes that contain the text (accents ignored), the ones whose name
 * starts with it first. Works with the keyboard (arrows, Enter, Escape) like a native select
 */
export const TemaSelect = ({
  temes,
  value,
  onChange,
  extraOptions,
  placeholder,
  hint,
  size = 'md',
  bg,
  borderRadius,
  maxW,
  flex,
  'aria-label': ariaLabel,
}: TemaSelectProps) => {
  const { t } = useTranslation()
  const id = useId()
  const listRef = useRef<HTMLDivElement>(null)
  // null: closed, showing the chosen option. A string: open, filtering by it
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const isOpen = query !== null

  const options = useMemo<Option[]>(
    () => [
      ...(extraOptions ?? []).map((o) => ({ ...o, texts: [o.label] })),
      ...temes.map((tm) => {
        const code = temaShortCode(tm)
        return { value: tm.id, code, label: tm.nom, hint: hint?.(tm), texts: [tm.nom, code, tm.codi] }
      }),
    ],
    [temes, extraOptions, hint]
  )
  const filtered = useMemo(() => searchRanked(options, query ?? '', (o) => o.texts), [options, query])
  const selected = options.find((o) => o.value === value)
  const selectedLabel = selected ? (selected.code ? `${selected.code} · ${selected.label}` : selected.label) : ''

  const open = (q: string) => {
    setQuery(q)
    // With no text, start on the chosen option; with text, on the best match
    const i = q.trim() ? 0 : options.findIndex((o) => o.value === value)
    setActive(Math.max(i, 0))
  }

  const pick = (o: Option | undefined) => {
    if (o && o.value !== value) onChange(o.value)
    setQuery(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!isOpen) return open('')
      const n = filtered.length
      if (n) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : n - 1)) % n)
    } else if (e.key === 'Enter' && isOpen) {
      e.preventDefault()
      pick(filtered[active])
    } else if (e.key === 'Escape' && isOpen) {
      // Close the list, not the dialog it may be in
      e.stopPropagation()
      setQuery(null)
    }
  }

  // Keep the highlighted option in view while moving through the list with the keyboard
  useEffect(() => {
    if (!isOpen) return
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, isOpen])

  const listId = `${id}-list`
  const optionId = (i: number) => `${id}-opt-${i}`
  const fontSize = size === 'sm' ? 'sm' : 'md'

  return (
    <Popover
      isOpen={isOpen}
      autoFocus={false}
      returnFocusOnClose={false}
      closeOnBlur={false}
      placement='bottom-start'
      gutter={4}
      matchWidth
      isLazy
    >
      <PopoverAnchor>
        <InputGroup size={size} maxW={maxW} flex={flex}>
          <Input
            role='combobox'
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-autocomplete='list'
            aria-activedescendant={isOpen && filtered.length ? optionId(active) : undefined}
            autoComplete='off'
            value={isOpen ? query : selectedLabel}
            placeholder={(isOpen && selectedLabel) || placeholder}
            onChange={(e) => open(e.target.value)}
            onFocus={(e) => e.target.select()}
            onClick={() => !isOpen && open('')}
            onBlur={() => setQuery(null)}
            onKeyDown={onKeyDown}
            bg={bg}
            borderRadius={borderRadius}
            pr={8}
            textOverflow='ellipsis'
          />
          <InputRightElement pointerEvents='none' color='textMuted'>
            <Icon as={icons.down} aria-hidden />
          </InputRightElement>
        </InputGroup>
      </PopoverAnchor>
      <PopoverContent
        w='auto'
        minW='72'
        maxW='calc(100vw - 32px)'
        borderRadius='sm'
        borderColor='border'
        bg='surface'
        boxShadow='floating'
        role='presentation'
        rootProps={{ zIndex: 'popover' }}
        _focus={{ outline: 'none' }}
      >
        <Box
          ref={listRef}
          id={listId}
          role='listbox'
          aria-label={ariaLabel}
          maxH='min(320px, 50vh)'
          overflowY='auto'
          p={1}
          // Keep the focus on the text box while clicking an option
          onMouseDown={(e) => e.preventDefault()}
        >
          {filtered.length ? (
            filtered.map((o, i) => (
              <Flex
                key={o.value}
                id={optionId(i)}
                data-index={i}
                role='option'
                aria-selected={o.value === value}
                align='baseline'
                gap={2}
                px={3}
                py={2}
                borderRadius='8px'
                cursor='pointer'
                fontSize={fontSize}
                bg={i === active ? 'surfaceMuted' : undefined}
                color={o.value === value ? 'accent' : undefined}
                fontWeight={o.value === value ? 600 : undefined}
                onMouseMove={() => i !== active && setActive(i)}
                onClick={() => pick(o)}
              >
                {o.code && (
                  <Text
                    as='span'
                    flexShrink={0}
                    minW='9'
                    color='textMuted'
                    fontWeight={600}
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {o.code}
                  </Text>
                )}
                <Text as='span' flex={1} minW={0}>
                  {o.label}
                </Text>
                {o.hint && (
                  <Text
                    as='span'
                    flexShrink={0}
                    color='textMuted'
                    fontSize='xs'
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {o.hint}
                  </Text>
                )}
                {o.value === value && <Icon as={icons.check} flexShrink={0} alignSelf='center' aria-hidden />}
              </Flex>
            ))
          ) : (
            <Text px={3} py={2} fontSize='sm' color='textMuted'>
              {t('temes.no_match', { defaultValue: 'Cap tema conté «{{text}}»', text: query?.trim() })}
            </Text>
          )}
        </Box>
      </PopoverContent>
    </Popover>
  )
}
