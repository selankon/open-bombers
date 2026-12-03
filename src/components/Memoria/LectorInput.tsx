import { Box, Button, Flex, Image, Input, Text } from '@chakra-ui/react'
import { KeyboardEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Diccionari, imatgesDeCliche, suggerimentsOf, ultimTros } from './cliches'
import { ClichesState } from './types'

type Suggeriment = { key: string; label: string; src?: string; insert: string }

type LectorInputProps = {
  text: string
  onChange: (text: string) => void
  cliches: ClichesState | undefined
  dic: Diccionari
  autoFocus?: boolean
}

/**
 * The text box of the reader. While typing, it suggests the clichés that start with the last word and
 * the longer ones (formulas, phrases) that contain it; picking one puts it in place of that word.
 */
export const LectorInput = ({ text, onChange, cliches, dic, autoFocus }: LectorInputProps) => {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(0)
  const fragment = ultimTros(text)

  const suggeriments = useMemo<Suggeriment[]>(() => {
    if (!cliches || dismissed) return []
    return suggerimentsOf(fragment, cliches, text).map((c) => ({
      key: c.id,
      label: c.clau,
      src: imatgesDeCliche(c, dic)[0]?.imatge.src,
      insert: c.clau,
    }))
  }, [fragment, text, cliches, dic, dismissed])

  const pick = (s: Suggeriment) => {
    onChange(text.slice(0, text.length - fragment.length) + s.insert)
    setDismissed(true)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!suggeriments.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => (a + step + suggeriments.length) % suggeriments.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      pick(suggeriments[Math.min(active, suggeriments.length - 1)])
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setDismissed(true)
    }
  }

  return (
    <Box>
      <Input
        value={text}
        onChange={(e) => {
          onChange(e.target.value)
          setDismissed(false)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        placeholder={t('memoria.reader_placeholder_cliches', { defaultValue: 'Per exemple: C6H12O6 o bombers 112' })}
        borderRadius='sm'
        autoComplete='off'
        autoCapitalize='off'
        spellCheck={false}
        autoFocus={autoFocus}
        aria-label={t('memoria.reader_title', { defaultValue: 'Llegeix una paraula o un número' })}
        aria-autocomplete='list'
      />
      {suggeriments.length > 0 && (
        <Flex
          role='listbox'
          aria-label={t('memoria.suggestions', { defaultValue: 'Suggeriments' })}
          gap={1.5}
          wrap='wrap'
          mt={2}
        >
          {suggeriments.map((s, i) => (
            <Button
              key={s.key}
              role='option'
              aria-selected={i === active}
              size='sm'
              variant={i === active ? 'solid' : 'outline'}
              colorScheme={i === active ? 'primary' : 'gray'}
              borderRadius='full'
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              leftIcon={
                s.src ? <Image src={s.src} alt='' boxSize={5} objectFit='contain' borderRadius='sm' /> : undefined
              }
              maxW='xs'
            >
              <Text as='span' noOfLines={1}>
                {s.label}
              </Text>
            </Button>
          ))}
        </Flex>
      )}
    </Box>
  )
}
