import { Box, Flex, Icon, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { Lectura } from './types'

/**
 * A word read with the phonetic code: every sound of the code with its digit under it
 */
export const LecturaParaula = ({ lectura }: { lectura: Lectura[] }) => (
  <Flex wrap='wrap' align='flex-end' rowGap={2}>
    {lectura.map((p, i) => (
      <Flex key={i} direction='column' align='center' px='1px'>
        <Text
          fontSize='lg'
          lineHeight='short'
          whiteSpace='pre'
          fontWeight={p.digit === null ? 400 : 700}
          color={p.digit === null ? 'textMuted' : 'accent'}
        >
          {p.text}
        </Text>
        <Text
          fontSize='xs'
          fontWeight={700}
          lineHeight='short'
          color='textPrimary'
          visibility={p.digit === null ? 'hidden' : 'visible'}
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {p.digit ?? 0}
        </Text>
      </Flex>
    ))}
  </Flex>
)

/**
 * Whether the word spells the number: a gentle check, never a block
 */
export const EncaixMessage = ({ digits, numero }: { digits: string; numero: number }) => {
  const { t } = useTranslation()
  const ok = digits === String(numero)
  return (
    <Flex
      align='center'
      gap={2}
      px={3}
      py={2}
      borderRadius='sm'
      bg={ok ? 'memoria.ok.bg' : 'memoria.warn.bg'}
      color={ok ? 'memoria.ok' : 'memoria.warn'}
      fontSize='sm'
    >
      <Icon as={ok ? icons.done : icons.warning} boxSize={4} flexShrink={0} />
      <Box>
        {ok
          ? t('memoria.fits', { defaultValue: 'Encaixa: es llegeix {{ numero }}', numero })
          : digits
            ? t('memoria.not_fits', {
                defaultValue: 'Aquesta paraula es llegeix {{ digits }}, no {{ numero }}. La pots desar igualment.',
                digits,
                numero,
              })
            : t('memoria.no_sounds', {
                defaultValue: 'Aquesta paraula no té cap so del codi. La pots desar igualment.',
              })}
      </Box>
    </Flex>
  )
}
