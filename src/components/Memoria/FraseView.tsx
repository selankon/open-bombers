import { Box, Flex, Image, Text } from '@chakra-ui/react'
import { ImatgeLlegida } from './cliches'
import { FadeIn } from './FadeIn'
import { LecturaParaula } from './LecturaParaula'
import { Segment } from './types'

/**
 * A read phrase: clichés as tinted chips, numbers in bold, words with their digits underneath
 */
export const SegmentsView = ({ segments }: { segments: Segment[] }) => (
  <Flex align='flex-end' wrap='wrap' columnGap={1} rowGap={2}>
    {segments.map((s, i) => {
      if (s.tipus === 'espai') return <Box key={i} w={2} />
      if (s.tipus === 'paraula') return <LecturaParaula key={i} lectura={s.lectura} />
      return (
        <Flex key={i} direction='column' align='center'>
          <Text
            fontSize='lg'
            lineHeight='short'
            whiteSpace='pre'
            fontWeight={s.tipus === 'altre' ? 400 : 700}
            color={s.tipus === 'altre' ? 'textMuted' : s.tipus === 'cliche' ? 'accent' : 'textPrimary'}
            bg={s.tipus === 'cliche' ? 'memoria.tint' : undefined}
            px={s.tipus === 'cliche' ? 1.5 : 0}
            borderRadius='sm'
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {s.text}
          </Text>
          {/* Same height as the digits under a word, so everything stays on one line */}
          <Text fontSize='xs' lineHeight='short' visibility='hidden'>
            0
          </Text>
        </Flex>
      )
    })}
  </Flex>
)

/**
 * The pictures of a read phrase, one after the other
 */
export const ImatgesView = ({ imatges, size = 'md' }: { imatges: ImatgeLlegida[]; size?: 'sm' | 'md' }) => {
  const box = size === 'sm' ? { base: 9, md: 10 } : { base: 12, md: 16 }
  return (
    <Flex gap={1.5} wrap='wrap'>
      {imatges.map((img, i) => (
        <FadeIn key={img.key} index={i}>
          <Flex w={box} h={box} align='center' justify='center' borderRadius='sm' bg='surfaceMuted' overflow='hidden'>
            <Image src={img.imatge.src} alt={img.alt} maxW='90%' maxH='90%' objectFit='contain' />
          </Flex>
        </FadeIn>
      ))}
    </Flex>
  )
}

/**
 * The picture of a cliché in a box: its own picture, or its default pictures side by side
 */
export const ClicheImatge = ({ imatges }: { imatges: ImatgeLlegida[] }) => {
  if (!imatges.length) return null
  if (imatges.length === 1)
    return <Image src={imatges[0].imatge.src} alt={imatges[0].alt} maxW='86%' maxH='86%' objectFit='contain' />
  const shown = imatges.slice(0, 6)
  return (
    <Flex gap={1} wrap='wrap' justify='center' align='center' p={2} maxW='full'>
      {shown.map((img) => (
        <Image
          key={img.key}
          src={img.imatge.src}
          alt={img.alt}
          w={shown.length <= 3 ? '30%' : '28%'}
          sx={{ aspectRatio: '1' }}
          objectFit='contain'
        />
      ))}
    </Flex>
  )
}
