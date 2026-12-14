import { Box, HStack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { Fase } from './types'

/**
 * The pomodoros done until the long break, as dots
 */
export const CycleDots = ({ fets, total, fase }: { fets: number; total: number; fase: Fase }) => {
  const { t } = useTranslation()
  // During a pomodoro, the one being done is the next dot
  const done = Math.min(fets, total)
  return (
    <HStack
      spacing={1.5}
      role='img'
      aria-label={t('pomodoro.cycle', {
        defaultValue: '{{done}} de {{total}} pomodoros fins a la pausa llarga',
        done,
        total,
      })}
    >
      {Array.from({ length: total }, (_, i) => (
        <Box
          key={i}
          boxSize={2}
          borderRadius='full'
          bg={i < done ? 'fase.pomodoro' : i === done && fase === 'pomodoro' ? 'fase.pomodoro.bg' : 'pomodoro.track'}
          borderWidth={i === done && fase === 'pomodoro' ? '1px' : 0}
          borderColor='fase.pomodoro'
        />
      ))}
      <Text fontSize='xs' color='textMuted' pl={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {done}/{total}
      </Text>
    </HStack>
  )
}
