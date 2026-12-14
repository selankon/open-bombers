import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  HStack,
  Icon,
  IconButton,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Tooltip,
  useToast,
} from '@chakra-ui/react'
import { format, parseISO } from 'date-fns'
import { ca } from 'date-fns/locale'
import { motion } from 'framer-motion'
import { ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { temaShortCode } from '~components/Planificacio/structure'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring, STAGGER_MAX, STAGGER_STEP } from '~theme/motion'
import { POMODORO } from '~utils/constants'
import { addDaysTo, dayRange, DayString, formatDayMonth, formatLong, shortDayName } from '~utils/dates'
import { useFormatDurada } from './fases'
import { MATERIAL_ICONS } from './MaterialLine'
import { usePomodoroDies, useRemovePomodoro } from './queries'
import { Barra, lastMonths, perDia, perMaterial, perMes, perTema, ratxaOf, sessionsOf, totalsOf } from './reports'
import { PomodoroSessio } from './types'

type Rang = 'setmana' | 'mes' | 'any'

const RANG_DIES: Record<Exclude<Rang, 'any'>, number> = { setmana: 7, mes: 30 }

/**
 * Reports: how much you studied, when, and which temes and materials got the time
 */
export const ReportsView = () => {
  const { t } = useTranslation()
  const { structure, avui } = useStudyData()
  const dies = usePomodoroDies()
  const formatDurada = useFormatDurada()
  const [rang, setRang] = useState<Rang>('setmana')
  const [ambBuits, setAmbBuits] = useState(false)

  const { from, barres } = useMemo(() => {
    const list = dies.data ?? []
    if (rang === 'any') {
      const mesos = lastMonths(avui, 12)
      return { from: `${mesos[0]}-01`, barres: perMes(list, mesos) }
    }
    const start = addDaysTo(avui, -(RANG_DIES[rang] - 1))
    return { from: start, barres: perDia(list, dayRange(start, avui)) }
  }, [avui, dies.data, rang])

  const report = useMemo(() => {
    const list = dies.data ?? []
    const sessions = sessionsOf(list, from, avui)
    const totals = totalsOf(list, from, avui)
    const { temes, sense } = perTema(sessions)
    const perTemaList = structure.temes
      .map((tm) => ({ tema: tm, segons: temes.get(tm.id) ?? 0 }))
      .sort((a, b) => b.segons - a.segons)
    return {
      sessions,
      totals,
      perTemaList,
      sense,
      materials: perMaterial(sessions).slice(0, POMODORO.MATERIALS_MAX),
      ratxa: ratxaOf(list, avui),
    }
  }, [avui, dies.data, from, structure.temes])

  if (dies.isPending) return <LoadingSpinner />

  if (dies.isError)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('pomodoro.reports_error', { defaultValue: 'No hem pogut llegir els pomodoros' })}
        desc={t('pomodoro.reports_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat en llegir les dades del dispositiu. Torna-ho a provar.',
        })}
        action={
          <Button leftIcon={<Icon as={icons.reset} />} onClick={() => dies.refetch()}>
            {t('common.retry', { defaultValue: 'Torna-ho a provar' })}
          </Button>
        }
      />
    )

  if (!dies.data.length)
    return (
      <ElementNotFound
        icon={icons.reports}
        title={t('pomodoro.reports_empty', { defaultValue: 'Encara no hi ha pomodoros' })}
        desc={t('pomodoro.reports_empty_desc', {
          defaultValue:
            'Aquí veuràs quant estudies cada dia i a quins temes i materials va el temps. Comença un pomodoro per veure-ho.',
        })}
        action={
          <Button as={RouterLink} to={ROUTES.POMODORO.TIMER} leftIcon={<Icon as={icons.play} />}>
            {t('pomodoro.go_timer', { defaultValue: 'Ves al temporitzador' })}
          </Button>
        }
      />
    )

  const mitjana = report.totals.dies ? report.totals.segons / report.totals.dies : 0
  const maxTema = Math.max(1, ...report.perTemaList.map((x) => x.segons), report.sense)
  const temesVisibles = report.perTemaList.filter((x) => ambBuits || x.segons >= 60)
  const sense = report.perTemaList.filter((x) => x.segons < 60).length

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <RangTabs value={rang} onChange={setRang} />

      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={{ base: 3, md: 4 }}>
        <Stat
          label={t('pomodoro.stat.temps', { defaultValue: 'Temps d’estudi' })}
          value={formatDurada(report.totals.segons)}
        />
        <Stat label={t('pomodoro.stat.pomodoros', { defaultValue: 'Pomodoros' })} value={report.totals.pomodoros} />
        <Stat
          label={t('pomodoro.stat.mitjana', { defaultValue: 'Mitjana per dia d’estudi' })}
          value={formatDurada(mitjana)}
        />
        <Stat
          label={t('pomodoro.stat.ratxa', { defaultValue: 'Dies seguits' })}
          value={report.ratxa}
          icon={report.ratxa > 1 ? icons.streak : undefined}
        />
      </SimpleGrid>

      <Card p={{ base: 4, md: 5 }}>
        <Heading size='sm' mb={4}>
          {rang === 'any'
            ? t('pomodoro.chart.mesos', { defaultValue: 'Temps per mes' })
            : t('pomodoro.chart.dies', { defaultValue: 'Temps per dia' })}
        </Heading>
        <BarChart barres={barres} rang={rang} />
      </Card>

      <Grid
        templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }}
        gap={{ base: 4, md: 6 }}
        alignItems='start'
      >
        <Card p={{ base: 4, md: 5 }}>
          <Flex justify='space-between' align='center' gap={3} mb={4} wrap='wrap'>
            <Heading size='sm'>{t('pomodoro.per_tema', { defaultValue: 'Per tema' })}</Heading>
            {sense > 0 && (
              <HStack as='label' spacing={2} fontSize='sm' color='textMuted' cursor='pointer'>
                <Text>
                  {t('pomodoro.show_unstudied', {
                    defaultValue: 'Mostra els temes sense estudiar ({{n}})',
                    n: sense,
                  })}
                </Text>
                <Switch
                  colorScheme='primary'
                  size='sm'
                  isChecked={ambBuits}
                  onChange={(e) => setAmbBuits(e.target.checked)}
                />
              </HStack>
            )}
          </Flex>
          <Stack spacing={3}>
            {temesVisibles.map(({ tema, segons }, i) => (
              <HBar
                key={tema.id}
                index={i}
                label={
                  <>
                    <Text as='span' color='textMuted' fontWeight={600} mr={2}>
                      {temaShortCode(tema)}
                    </Text>
                    {tema.nom}
                  </>
                }
                title={tema.nom}
                value={segons ? formatDurada(segons) : t('pomodoro.res', { defaultValue: 'Res' })}
                share={segons / maxTema}
              />
            ))}
            {report.sense >= 60 && (
              <HBar
                index={temesVisibles.length}
                label={t('pomodoro.sense_tema', { defaultValue: 'Sense tema' })}
                value={formatDurada(report.sense)}
                share={report.sense / maxTema}
                muted
              />
            )}
            {!temesVisibles.length && report.sense < 60 && (
              <Text fontSize='sm' color='textMuted'>
                {t('pomodoro.per_tema_empty', { defaultValue: 'En aquest període no hi ha temps d’estudi.' })}
              </Text>
            )}
          </Stack>
          {report.sense >= 60 && (
            <Text fontSize='xs' color='textMuted' mt={4}>
              {t('pomodoro.sense_tema_help', {
                defaultValue:
                  '«Sense tema» és el temps sense cap PDF, mapa o nota oberts i sense temes triats al temporitzador.',
              })}
            </Text>
          )}
        </Card>

        <Stack spacing={{ base: 4, md: 6 }}>
          <Card p={{ base: 4, md: 5 }}>
            <Heading size='sm' mb={4}>
              {t('pomodoro.per_material', { defaultValue: 'Materials' })}
            </Heading>
            {report.materials.length ? (
              <Stack spacing={2.5}>
                {report.materials.map((m) => (
                  <Flex key={m.clau} justify='space-between' gap={3} fontSize='sm' align='center'>
                    <HStack spacing={2} minW={0}>
                      <Icon as={MATERIAL_ICONS[m.tipus]} boxSize={4} color='textMuted' flexShrink={0} />
                      <Text noOfLines={1} title={m.titol}>
                        {m.titol}
                      </Text>
                    </HStack>
                    <Text color='textMuted' flexShrink={0} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatDurada(m.segons)}
                    </Text>
                  </Flex>
                ))}
              </Stack>
            ) : (
              <Text fontSize='sm' color='textMuted'>
                {t('pomodoro.per_material_empty', {
                  defaultValue:
                    'Quan estudiïs amb un PDF, un mapa o una nota oberts durant un pomodoro, apareixeran aquí.',
                })}
              </Text>
            )}
          </Card>
          <SessionsCard sessions={report.sessions} />
        </Stack>
      </Grid>
    </Stack>
  )
}

const RangTabs = ({ value, onChange }: { value: Rang; onChange: (r: Rang) => void }) => {
  const { t } = useTranslation()
  const options: [Rang, string][] = [
    ['setmana', t('pomodoro.rang.setmana', { defaultValue: '7 dies' })],
    ['mes', t('pomodoro.rang.mes', { defaultValue: '30 dies' })],
    ['any', t('pomodoro.rang.any', { defaultValue: '12 mesos' })],
  ]
  return (
    <Flex
      role='tablist'
      bg='surfaceMuted'
      borderWidth='1px'
      borderColor='border'
      borderRadius='full'
      p={1}
      gap={1}
      w='fit-content'
    >
      {options.map(([r, label]) => {
        const active = r === value
        return (
          <Box
            key={r}
            as={motion.button}
            role='tab'
            aria-selected={active}
            onClick={() => onChange(r)}
            whileTap={{ scale: PRESS_SCALE }}
            position='relative'
            px={4}
            py={1.5}
            borderRadius='full'
            fontSize='sm'
            fontWeight={600}
            color={active ? 'textPrimary' : 'textMuted'}
            _focusVisible={{ boxShadow: 'outline' }}
          >
            {active && (
              <Box
                as={motion.div}
                layoutId='pomodoro-rang'
                position='absolute'
                inset={0}
                borderRadius='full'
                bg='surface'
                boxShadow='card'
                // @ts-ignore framer-motion transition prop through Chakra
                transition={spring.smooth}
              />
            )}
            <Box position='relative'>{label}</Box>
          </Box>
        )
      })}
    </Flex>
  )
}

const Stat = ({ label, value, icon }: { label: string; value: ReactNode; icon?: typeof icons.streak }) => (
  <Card p={{ base: 4, md: 5 }}>
    <Text fontSize='xs' color='textMuted' fontWeight={600} mb={1}>
      {label}
    </Text>
    <HStack spacing={1.5}>
      <Text
        fontSize={{ base: 'xl', md: '2xl' }}
        fontWeight={700}
        letterSpacing='-0.02em'
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Text>
      {icon && <Icon as={icon} boxSize={5} color='fase.pomodoro' />}
    </HStack>
  </Card>
)

const CHART_H = 160

/**
 * Vertical bars of time per day or per month, with the value on hover (and focus)
 */
const BarChart = ({ barres, rang }: { barres: Barra[]; rang: Rang }) => {
  const { t } = useTranslation()
  const formatDurada = useFormatDurada()
  const max = Math.max(...barres.map((b) => b.segons), 1)
  const labelOf = (b: Barra) =>
    rang === 'any'
      ? format(parseISO(`${b.clau}-01`), 'LLL', { locale: ca })
      : rang === 'setmana'
        ? shortDayName(b.clau as DayString)
        : formatDayMonth(b.clau as DayString)
  const titleOf = (b: Barra) =>
    rang === 'any' ? format(parseISO(`${b.clau}-01`), 'LLLL yyyy', { locale: ca }) : formatLong(b.clau as DayString)
  // With 30 bars, only some labels fit
  const every = rang === 'mes' ? 5 : 1

  return (
    <Box>
      <Flex h={`${CHART_H}px`} align='flex-end' gap='2px' borderBottomWidth='1px' borderColor='border'>
        {barres.map((b, i) => (
          <Tooltip
            key={b.clau}
            hasArrow
            label={
              <>
                <Text fontWeight={600}>{titleOf(b)}</Text>
                <Text>
                  {b.segons
                    ? t('pomodoro.chart.tooltip', {
                        defaultValue: '{{temps}} · {{n}} pomodoros',
                        temps: formatDurada(b.segons),
                        n: b.pomodoros,
                      })
                    : t('pomodoro.chart.tooltip_empty', { defaultValue: 'Sense estudi' })}
                </Text>
              </>
            }
          >
            <Flex
              flex={1}
              h='full'
              align='flex-end'
              justify='center'
              tabIndex={0}
              aria-label={`${titleOf(b)}: ${formatDurada(b.segons)}`}
              _focusVisible={{ outline: '2px solid', outlineColor: 'accent', borderRadius: 'sm' }}
              role='img'
            >
              <Box
                as={motion.div}
                w='full'
                maxW='28px'
                h={`${Math.max(b.segons ? 4 : 0, (b.segons / max) * CHART_H)}px`}
                bg='fase.pomodoro'
                borderTopRadius='4px'
                transformOrigin='bottom'
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                // @ts-ignore framer-motion transition prop through Chakra
                transition={{ ...spring.smooth, delay: Math.min(i, STAGGER_MAX) * STAGGER_STEP }}
              />
            </Flex>
          </Tooltip>
        ))}
      </Flex>
      <Flex gap='2px' mt={2}>
        {barres.map((b, i) => (
          <Text
            key={b.clau}
            flex={1}
            fontSize='2xs'
            color='textMuted'
            textAlign='center'
            textTransform='capitalize'
            whiteSpace='nowrap'
            visibility={i % every === 0 || i === barres.length - 1 ? 'visible' : 'hidden'}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {labelOf(b)}
          </Text>
        ))}
      </Flex>
    </Box>
  )
}

/**
 * One row of the temes: name, time and a bar of its share
 */
const HBar = ({
  label,
  title,
  value,
  share,
  index,
  muted,
}: {
  label: ReactNode
  title?: string
  value: string
  share: number
  index: number
  muted?: boolean
}) => (
  <Box>
    <Flex justify='space-between' gap={3} fontSize='sm' mb={1}>
      <Text noOfLines={1} title={title} color={muted ? 'textMuted' : undefined}>
        {label}
      </Text>
      <Text color='textMuted' flexShrink={0} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Text>
    </Flex>
    <Box h='6px' bg='pomodoro.track' borderRadius='full' overflow='hidden'>
      <Box
        as={motion.div}
        h='full'
        w='full'
        bg={muted ? 'textMuted' : 'fase.pomodoro'}
        borderRadius='full'
        transformOrigin='left'
        initial={{ scaleX: 0 }}
        animate={{ scaleX: share }}
        // @ts-ignore framer-motion transition prop through Chakra
        transition={{ ...spring.smooth, delay: Math.min(index, STAGGER_MAX) * STAGGER_STEP }}
      />
    </Box>
  </Box>
)

const SESSIONS_SHOWN = 8

/**
 * The latest pomodoros of the period, to remove one recorded by mistake
 */
const SessionsCard = ({ sessions }: { sessions: PomodoroSessio[] }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const formatDurada = useFormatDurada()
  const { structure } = useStudyData()
  const [all, setAll] = useState(false)
  const [toRemove, setToRemove] = useState<PomodoroSessio | null>(null)
  const remove = useRemovePomodoro({
    onSuccess: () => {
      toast({ title: t('pomodoro.removed', { defaultValue: 'Pomodoro esborrat' }), status: 'success', duration: 3000 })
      setToRemove(null)
    },
    onError: () =>
      toast({
        title: t('pomodoro.remove_error', { defaultValue: 'No s’ha pogut esborrar' }),
        description: t('pomodoro.remove_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Torna-ho a provar d’aquí a una estona.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const shown = all ? sessions : sessions.slice(0, SESSIONS_SHOWN)
  const temaCodes = (s: PomodoroSessio) =>
    structure.temes
      .filter((tm) => (s.temes[tm.id] ?? 0) >= 60)
      .map(temaShortCode)
      .join(', ')

  return (
    <Card p={{ base: 4, md: 5 }}>
      <Heading size='sm' mb={4}>
        {t('pomodoro.sessions', { defaultValue: 'Darrers pomodoros' })}
      </Heading>
      {shown.length ? (
        <Stack spacing={1}>
          {shown.map((s) => {
            const codes = temaCodes(s)
            const d = new Date(s.inici)
            return (
              <Flex key={s.id} align='center' gap={3} fontSize='sm' py={1}>
                <Box flex={1} minW={0}>
                  <Text sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {format(d, 'd MMM, HH:mm', { locale: ca })} · {formatDurada(s.segons)}
                    {!s.complet && (
                      <Text as='span' color='textMuted'>
                        {' '}
                        · {t('pomodoro.incomplet', { defaultValue: 'incomplet' })}
                      </Text>
                    )}
                  </Text>
                  <Text fontSize='xs' color='textMuted' noOfLines={1}>
                    {codes || t('pomodoro.sense_tema', { defaultValue: 'Sense tema' })}
                  </Text>
                </Box>
                <IconButton
                  aria-label={t('pomodoro.remove', { defaultValue: 'Esborra aquest pomodoro' })}
                  icon={<Icon as={icons.delete} />}
                  size='sm'
                  variant='ghost'
                  colorScheme='gray'
                  borderRadius='full'
                  onClick={() => setToRemove(s)}
                />
              </Flex>
            )
          })}
          {sessions.length > SESSIONS_SHOWN && (
            <Button variant='ghost' size='sm' alignSelf='flex-start' onClick={() => setAll((v) => !v)}>
              {all
                ? t('pomodoro.show_less', { defaultValue: 'Mostra’n menys' })
                : t('pomodoro.show_all', { defaultValue: 'Mostra’ls tots ({{n}})', n: sessions.length })}
            </Button>
          )}
        </Stack>
      ) : (
        <Text fontSize='sm' color='textMuted'>
          {t('pomodoro.sessions_empty', { defaultValue: 'En aquest període no hi ha cap pomodoro.' })}
        </Text>
      )}
      <ConfirmDialog
        isOpen={!!toRemove}
        title={t('pomodoro.remove_title', { defaultValue: 'Vols esborrar aquest pomodoro?' })}
        body={t('pomodoro.remove_body', {
          defaultValue: 'El seu temps deixarà de comptar als informes, també als altres dispositius sincronitzats.',
        })}
        confirmLabel={t('pomodoro.remove_confirm', { defaultValue: 'Esborra' })}
        onConfirm={() => toRemove && remove.mutate(toRemove)}
        onClose={() => setToRemove(null)}
        isDestructive
        isLoading={remove.isPending}
      />
    </Card>
  )
}
