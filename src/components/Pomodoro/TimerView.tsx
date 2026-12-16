import { Box, Button, Flex, Grid, Heading, HStack, Icon, Progress, Stack, Text } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { Card } from '~components/Layout/LayoutComponents'
import { TemesPicker } from '~components/Notes/TemesPicker'
import { temaShortCode } from '~components/Planificacio/structure'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { today } from '~utils/dates'
import { CycleDots } from './CycleDots'
import { FASE_ICONS, useFaseName, useFormatDurada } from './fases'
import { formatClock, isCycleStart } from './logic'
import { OpenMaterials } from './MaterialLine'
import { usePomodoro } from './PomodoroContext'
import { usePomodoroDies } from './queries'
import { perTema, sessionsOf, totalsOf } from './reports'
import { useTimerClock } from './store'
import { TimerControls } from './TimerControls'
import { TimerRing } from './TimerRing'
import { Fase, FASES } from './types'

/**
 * The timer: the period, the time left, what you are studying and how today is going
 */
export const TimerView = () => {
  const { t } = useTranslation()
  const { timer, restant } = useTimerClock()
  const pomodoro = usePomodoro()
  const progress = timer.durada ? 1 - restant / timer.durada : 0

  return (
    <Grid
      templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }}
      gap={{ base: 4, md: 6 }}
      alignItems='start'
    >
      <Card p={{ base: 4, md: 8 }}>
        <Flex direction='column' align='center' gap={{ base: 5, md: 6 }}>
          <FaseTabs value={timer.fase} onChange={pomodoro.setFase} />
          <TimerRing fase={timer.fase} progress={progress} size={{ base: '248px', md: '320px' }}>
            <Flex direction='column' align='center' gap={2}>
              <Text
                fontSize={{ base: '5xl', md: '6xl' }}
                fontWeight={700}
                lineHeight={1}
                letterSpacing='-0.03em'
                sx={{ fontVariantNumeric: 'tabular-nums' }}
                role='timer'
                aria-live='off'
              >
                {formatClock(restant)}
              </Text>
              <CycleDots fets={timer.fets} total={pomodoro.config.llarga_cada} fase={timer.fase} />
            </Flex>
          </TimerRing>
          <TimerControls timer={timer} size='lg' />
          <Button
            variant='ghost'
            colorScheme='gray'
            size='sm'
            borderRadius='full'
            color='textMuted'
            leftIcon={<Icon as={icons.restartCycle} boxSize={4} />}
            isDisabled={isCycleStart(timer)}
            onClick={pomodoro.restartCycle}
          >
            {t('pomodoro.restart_cycle', { defaultValue: 'Torna a començar el cicle' })}
          </Button>
        </Flex>
      </Card>

      <Stack spacing={{ base: 4, md: 6 }}>
        <Card p={{ base: 4, md: 5 }}>
          <Heading size='sm' mb={1}>
            {t('pomodoro.studying_title', { defaultValue: 'Què estudies?' })}
          </Heading>
          <Text fontSize='sm' color='textMuted' mb={4}>
            {t('pomodoro.studying_desc', {
              defaultValue:
                'Si tens obert un PDF, un mapa o una nota, el temps va al seu tema. La resta del temps (llibres en paper, altres aplicacions) va als temes que triïs aquí.',
            })}
          </Text>
          <Stack spacing={4}>
            <OpenMaterials />
            <TemesPicker
              value={timer.temes}
              onChange={pomodoro.setTemes}
              addLabel={t('pomodoro.add_temes', { defaultValue: 'Tria els temes' })}
              changeLabel={t('pomodoro.change_temes', { defaultValue: 'Canvia els temes' })}
            />
          </Stack>
        </Card>
        <TodayCard />
      </Stack>
    </Grid>
  )
}

const MotionBox = motion(Box)

/**
 * Segmented control of the three periods
 */
const FaseTabs = ({ value, onChange }: { value: Fase; onChange: (f: Fase) => void }) => {
  const faseName = useFaseName()
  return (
    <Flex
      role='tablist'
      bg='surfaceMuted'
      borderWidth='1px'
      borderColor='border'
      borderRadius='full'
      p={1}
      gap={1}
      maxW='full'
      overflowX='auto'
    >
      {FASES.map((f) => {
        const active = f === value
        return (
          <MotionBox
            key={f}
            as='button'
            role='tab'
            aria-selected={active}
            onClick={() => onChange(f)}
            whileTap={{ scale: PRESS_SCALE }}
            position='relative'
            px={{ base: 3, md: 4 }}
            py={1.5}
            borderRadius='full'
            fontSize={{ base: 'xs', sm: 'sm' }}
            fontWeight={600}
            whiteSpace='nowrap'
            flexShrink={0}
            color={active ? `fase.${f}` : 'textMuted'}
            _focusVisible={{ boxShadow: 'outline' }}
          >
            {active && (
              <Box
                as={motion.div}
                layoutId='pomodoro-fase'
                position='absolute'
                inset={0}
                borderRadius='full'
                bg='surface'
                boxShadow='card'
                // @ts-ignore framer-motion transition prop through Chakra
                transition={spring.smooth}
              />
            )}
            <HStack position='relative' spacing={1.5}>
              <Icon as={FASE_ICONS[f]} boxSize={4} display={{ base: 'none', sm: 'block' }} />
              <Text>{faseName(f)}</Text>
            </HStack>
          </MotionBox>
        )
      })}
    </Flex>
  )
}

/**
 * Today: pomodoros against the daily goal, time, and the temes studied
 */
const TodayCard = () => {
  const { t } = useTranslation()
  const { config } = usePomodoro()
  const { structure, avui } = useStudyData()
  const { data: dies = [] } = usePomodoroDies()
  const formatDurada = useFormatDurada()
  const day = avui ?? today()
  const totals = totalsOf(dies, day, day)
  const temes = useMemo(() => {
    const { temes: map } = perTema(sessionsOf(dies, day, day))
    return structure.temes
      .filter((tm) => (map.get(tm.id) ?? 0) >= 60)
      .map((tm) => ({ tema: tm, segons: map.get(tm.id)! }))
      .sort((a, b) => b.segons - a.segons)
  }, [day, dies, structure.temes])

  return (
    <Card p={{ base: 4, md: 5 }}>
      <Flex justify='space-between' align='baseline' mb={3}>
        <Heading size='sm'>{t('pomodoro.today', { defaultValue: 'Avui' })}</Heading>
        <Text fontSize='sm' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatDurada(totals.segons)}
        </Text>
      </Flex>
      <HStack spacing={2} mb={2} align='baseline'>
        <Icon as={icons.goal} boxSize={4} color='fase.pomodoro' alignSelf='center' />
        <Text fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {t('pomodoro.goal_progress', {
            defaultValue: '{{n}} de {{goal}} pomodoros',
            n: totals.pomodoros,
            goal: config.objectiu_diari,
          })}
        </Text>
      </HStack>
      <Progress
        value={Math.min(100, (totals.pomodoros / config.objectiu_diari) * 100)}
        size='sm'
        borderRadius='full'
        bg='pomodoro.track'
        sx={{ '& > div': { bg: 'fase.pomodoro' } }}
        aria-label={t('pomodoro.goal', { defaultValue: 'Objectiu del dia' })}
      />
      {temes.length > 0 ? (
        <Stack spacing={1.5} mt={4}>
          {temes.slice(0, 5).map(({ tema, segons }) => (
            <Flex key={tema.id} justify='space-between' gap={3} fontSize='sm'>
              <Text noOfLines={1} title={tema.nom}>
                <Text as='span' color='textMuted' fontWeight={600} mr={2}>
                  {temaShortCode(tema)}
                </Text>
                {tema.nom}
              </Text>
              <Text color='textMuted' flexShrink={0} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatDurada(segons)}
              </Text>
            </Flex>
          ))}
        </Stack>
      ) : totals.segons > 0 ? (
        <Text fontSize='sm' color='textMuted' mt={4}>
          {t('pomodoro.today_no_temes', {
            defaultValue:
              'El temps d’avui no ha anat a cap tema. Tria els temes que estudies o obre el PDF, el mapa o la nota del tema.',
          })}
        </Text>
      ) : (
        <Text fontSize='sm' color='textMuted' mt={4}>
          {t('pomodoro.today_empty', {
            defaultValue:
              'Encara no has fet cap pomodoro avui. Quan n’acabis un, aquí veuràs a quins temes ha anat el temps.',
          })}
        </Text>
      )}
    </Card>
  )
}
