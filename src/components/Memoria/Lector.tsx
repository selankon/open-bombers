import { Flex, Heading, Image, Input, Text } from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '~components/Layout/LayoutComponents'
import { FadeIn } from './FadeIn'
import { LecturaParaula } from './LecturaParaula'
import { llegeix, taulaOf, teLletres, trossos } from './logic'
import { FitxerEntrada, MemoriaState } from './types'

// More pictures than this is not something to remember
const MAX_IMATGES = 40

type Imatge = NonNullable<FitxerEntrada['imatge']>

type Tros =
  | { tipus: 'paraula'; text: string; lectura: ReturnType<typeof llegeix> }
  | { tipus: 'numero'; text: string; digits: string }

/**
 * Reads a phrase of words and numbers separated by spaces. A word is read with the phonetic code and
 * brings the pictures of its digits (Codi fonètic); a number brings the pictures of its pieces, two
 * digits at a time (Fitxer mental). All the pictures go one after the other, in order.
 */
export const Lector = ({ data }: { data: MemoriaState }) => {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const taula = useMemo(() => taulaOf(data.codi), [data.codi])

  const trossosFrase = useMemo<Tros[]>(
    () =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) =>
          teLletres(tok)
            ? { tipus: 'paraula', text: tok, lectura: llegeix(tok, taula) }
            : { tipus: 'numero', text: tok, digits: tok.replace(/\D/g, '') }
        ),
    [text, taula]
  )

  const imatges = useMemo(() => {
    const out: { key: string; imatge: Imatge; alt: string }[] = []
    trossosFrase.forEach((tr, i) => {
      if (tr.tipus === 'paraula') {
        tr.lectura.lectura.forEach((p, j) => {
          const img = p.digit === null ? null : data.codi[p.digit]?.imatge
          if (img) out.push({ key: `${i}-${j}`, imatge: img, alt: String(p.digit) })
        })
      } else {
        trossos(tr.digits).forEach((n, j) => {
          const e = data.fitxer[n]
          if (e?.imatge) out.push({ key: `${i}-${j}`, imatge: e.imatge, alt: e.paraula || String(n) })
        })
      }
    })
    return out.slice(0, MAX_IMATGES)
  }, [trossosFrase, data])

  return (
    <Card p={{ base: 4, md: 6 }}>
      <Heading size='sm' mb={1}>
        {t('memoria.reader_title', { defaultValue: 'Llegeix una paraula o un número' })}
      </Heading>
      <Text color='textMuted' fontSize='sm' mb={4} maxW='2xl'>
        {t('memoria.reader_desc_mixed', {
          defaultValue:
            'Escriu paraules i números separats per espais. Les paraules agafen les imatges del codi fonètic i els números, les del fitxer mental.',
        })}
      </Text>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('memoria.reader_placeholder_mixed', { defaultValue: 'Per exemple: bombers 112' })}
        borderRadius='sm'
        maxW='sm'
        autoComplete='off'
        autoCapitalize='off'
        spellCheck={false}
        aria-label={t('memoria.reader_title', { defaultValue: 'Llegeix una paraula o un número' })}
      />

      {trossosFrase.length > 0 && (
        <Flex mt={4} gap={6} align='flex-end' wrap='wrap'>
          <Flex gap={4} align='flex-end' wrap='wrap'>
            {trossosFrase.map((tr, i) =>
              tr.tipus === 'paraula' ? (
                <LecturaParaula key={i} lectura={tr.lectura.lectura} />
              ) : (
                <Flex key={i} direction='column' align='center'>
                  <Text fontSize='lg' fontWeight={700} lineHeight='short' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tr.digits || tr.text}
                  </Text>
                  {/* Same height as the digits under a word, so everything stays on one line */}
                  <Text fontSize='xs' lineHeight='short' visibility='hidden'>
                    0
                  </Text>
                </Flex>
              )
            )}
          </Flex>
          {imatges.length > 0 && (
            <Flex gap={1.5} wrap='wrap'>
              {imatges.map((img, i) => (
                <FadeIn key={img.key} index={i}>
                  <Flex
                    w={{ base: 12, md: 16 }}
                    h={{ base: 12, md: 16 }}
                    align='center'
                    justify='center'
                    borderRadius='sm'
                    bg='surfaceMuted'
                    overflow='hidden'
                  >
                    <Image src={img.imatge.src} alt={img.alt} maxW='90%' maxH='90%' objectFit='contain' />
                  </Flex>
                </FadeIn>
              ))}
            </Flex>
          )}
        </Flex>
      )}
    </Card>
  )
}
