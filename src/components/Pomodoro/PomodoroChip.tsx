import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Portal,
  Text,
} from '@chakra-ui/react'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { duration } from '~theme/motion'
import { FASE_ICONS, useFaseName } from './fases'
import { estatOf, formatClock, isEsperant } from './logic'
import { MaterialLine } from './MaterialLine'
import { usePomodoro } from './PomodoroContext'
import { useTimerClock } from './store'
import { TimerControls } from './TimerControls'
import { CycleDots } from './CycleDots'

/**
 * The timer in the top bar: the time left while it runs, and its controls one tap away, without leaving what you
 * are studying
 */
export const PomodoroChip = () => {
  const { t } = useTranslation()
  const { timer, restant } = useTimerClock()
  const { config } = usePomodoro()
  const faseName = useFaseName()
  const estat = estatOf(timer)
  const esperant = isEsperant(timer)
  const active = estat !== 'aturat'
  const reduce = useReducedMotion()
  const label = t('pomodoro.chip', { defaultValue: 'Temporitzador pomodoro' })

  return (
    <Popover placement='bottom-end' isLazy>
      <PopoverTrigger>
        {esperant ? (
          // Stopped in the middle of the cycle: solid amber, a play icon and a pulsing halo, so you notice it
          <Button
            aria-label={t('pomodoro.chip_esperant', {
              defaultValue: 'Temporitzador aturat ({{fase}}): toca per continuar',
              fase: faseName(timer.fase),
            })}
            size='sm'
            variant='solid'
            borderRadius='full'
            bg='fase.pausa.solid'
            color='white'
            _hover={{ bg: 'fase.pausa.solid', filter: 'brightness(1.08)' }}
            _active={{ bg: 'fase.pausa.solid' }}
            isolation='isolate'
            leftIcon={<Icon as={icons.play} boxSize={4} />}
            px={3}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {!reduce && (
              <Box
                as={motion.span}
                aria-hidden
                position='absolute'
                inset={0}
                borderRadius='full'
                bg='fase.pausa.solid'
                zIndex={-1}
                pointerEvents='none'
                initial={{ scale: 1, opacity: 0.55 }}
                animate={{ scale: 1.4, opacity: 0 }}
                // @ts-expect-error framer's transition, not Chakra's
                transition={{ duration: duration.ping, repeat: Infinity, ease: 'easeOut' }}
              />
            )}
            {formatClock(restant)}
          </Button>
        ) : active ? (
          <Button
            aria-label={label}
            size='sm'
            variant='ghost'
            borderRadius='full'
            bg={`fase.${timer.fase}.bg`}
            color={`fase.${timer.fase}`}
            _hover={{ bg: `fase.${timer.fase}.bg`, filter: 'brightness(0.97)' }}
            leftIcon={<Icon as={FASE_ICONS[timer.fase]} boxSize={4} />}
            px={3}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatClock(restant)}
          </Button>
        ) : (
          <IconButton
            aria-label={label}
            icon={<Icon as={icons.pomodoro} boxSize={5} />}
            variant='ghost'
            colorScheme='gray'
            size='sm'
            borderRadius='full'
          />
        )}
      </PopoverTrigger>
      <Portal>
        <PopoverContent w='300px' maxW='calc(100vw - 16px)' borderRadius='lg' boxShadow='floating' borderColor='border'>
          <PopoverArrow />
          <PopoverBody p={5}>
            <Flex direction='column' align='center' gap={4}>
              <HStack spacing={2} color={`fase.${timer.fase}`} fontWeight={600} fontSize='sm'>
                <Icon as={FASE_ICONS[timer.fase]} boxSize={4} />
                <Text>{faseName(timer.fase)}</Text>
              </HStack>
              <Text
                fontSize='5xl'
                fontWeight={700}
                lineHeight={1}
                letterSpacing='-0.02em'
                sx={{ fontVariantNumeric: 'tabular-nums' }}
                aria-live='off'
              >
                {formatClock(restant)}
              </Text>
              <CycleDots fets={timer.fets} total={config.llarga_cada} fase={timer.fase} />
              <TimerControls timer={timer} />
              <Box w='full' pt={3} borderTopWidth='1px' borderColor='border'>
                <MaterialLine />
              </Box>
              <HStack w='full' spacing={2}>
                <Button
                  as={RouterLink}
                  to={ROUTES.POMODORO.TIMER}
                  flex={1}
                  variant='outline'
                  colorScheme='gray'
                  leftIcon={<Icon as={icons.temari} />}
                >
                  {t('pomodoro.choose_temes', { defaultValue: 'Temes' })}
                </Button>
                <Button
                  as={RouterLink}
                  to={ROUTES.POMODORO.INFORMES}
                  flex={1}
                  variant='outline'
                  colorScheme='gray'
                  leftIcon={<Icon as={icons.reports} />}
                >
                  {t('pomodoro.reports', { defaultValue: 'Informes' })}
                </Button>
                <IconButton
                  as={RouterLink}
                  to={ROUTES.POMODORO.AJUSTOS}
                  aria-label={t('pomodoro.settings_link', { defaultValue: 'Ajustos del pomodoro' })}
                  title={t('pomodoro.settings_link', { defaultValue: 'Ajustos del pomodoro' })}
                  icon={<Icon as={icons.settings} boxSize={4} />}
                  variant='outline'
                  colorScheme='gray'
                />
              </HStack>
            </Flex>
          </PopoverBody>
        </PopoverContent>
      </Portal>
    </Popover>
  )
}
