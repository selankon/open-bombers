import { Button, HStack, Icon, IconButton, Tooltip } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { estatOf } from './logic'
import { usePomodoro } from './PomodoroContext'
import { TimerState } from './types'

/**
 * Start / pause, start over and skip to the next period
 */
export const TimerControls = ({ timer, size = 'md' }: { timer: TimerState; size?: 'md' | 'lg' }) => {
  const { t } = useTranslation()
  const pomodoro = usePomodoro()
  const estat = estatOf(timer)
  const running = estat === 'enMarxa'
  const big = size === 'lg'
  const solid = `fase.${timer.fase}.solid`

  const resetLabel = t('pomodoro.reset', { defaultValue: 'Torna a començar' })
  const skipLabel = t('pomodoro.skip', { defaultValue: 'Salta al següent període' })

  return (
    <HStack spacing={big ? 4 : 2} justify='center'>
      <Tooltip label={resetLabel} openDelay={400}>
        <IconButton
          aria-label={resetLabel}
          icon={<Icon as={icons.reset} boxSize={big ? 5 : 4} />}
          variant='ghost'
          colorScheme='gray'
          size={big ? 'lg' : 'sm'}
          borderRadius='full'
          isDisabled={estat === 'aturat'}
          onClick={pomodoro.reset}
        />
      </Tooltip>
      <Button
        onClick={running ? pomodoro.pause : pomodoro.start}
        leftIcon={<Icon as={running ? icons.pause : icons.play} boxSize={big ? 5 : 4} />}
        size={big ? 'lg' : 'sm'}
        minW={big ? 40 : 28}
        h={big ? 14 : undefined}
        borderRadius='full'
        bg={solid}
        color='white'
        _hover={{ bg: solid, filter: 'brightness(1.08)' }}
        _active={{ bg: solid, filter: 'brightness(0.95)' }}
        boxShadow='raised'
      >
        {running
          ? t('pomodoro.pause', { defaultValue: 'Pausa' })
          : estat === 'pausa'
            ? t('pomodoro.resume', { defaultValue: 'Continua' })
            : t('pomodoro.start', { defaultValue: 'Comença' })}
      </Button>
      <Tooltip label={skipLabel} openDelay={400}>
        <IconButton
          aria-label={skipLabel}
          icon={<Icon as={icons.skip} boxSize={big ? 5 : 4} />}
          variant='ghost'
          colorScheme='gray'
          size={big ? 'lg' : 'sm'}
          borderRadius='full'
          onClick={pomodoro.skip}
        />
      </Tooltip>
    </HStack>
  )
}
