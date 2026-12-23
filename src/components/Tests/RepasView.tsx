import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Icon,
  SimpleGrid,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { ElementType, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { Segmented } from '~components/Layout/Segmented'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { TemaSelect } from '~components/Layout/TemaSelect'
import { temaShortCode } from '~components/Planificacio/structure'
import { Tema } from '~components/Planificacio/types'
import { ferTestPath, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { addDaysTo, DayString, daysBetween, formatShort, shortDayName } from '~utils/dates'
import { DesaButton } from './PreguntaAccions'
import { useCrearTest, useDesades, useErrors, useTestsConfig } from './queries'
import { Abast, OrigenTest, PreguntaDesada, TestSetup } from './types'

type Fila = { pregunta: PreguntaDesada; tema_id: string | null; row_id?: string; errors?: number; proper?: DayString }

/**
 * «Errors i desades»: the questions failed, brought back with spaced repetition until they are consolidated, and the
 * ones saved, to review them in a test
 */
export const RepasView = () => {
  const { t } = useTranslation()
  const errors = useErrors()
  const desades = useDesades()
  const [origen, setOrigen] = useState<OrigenTest>('errors')

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <Segmented<OrigenTest>
        id='tests-repas-origen'
        label={t('tests.repas.quines', { defaultValue: 'Quines preguntes' })}
        value={origen}
        onChange={setOrigen}
        options={[
          {
            value: 'errors',
            label: t('tests.repas.errors', {
              defaultValue: 'Errors ({{count}})',
              count: errors.data?.pendents.length ?? 0,
            }),
          },
          {
            value: 'desades',
            label: t('tests.repas.desades', { defaultValue: 'Desades ({{count}})', count: desades.data?.length ?? 0 }),
          },
        ]}
      />
      {origen === 'errors' ? <ErrorsPanel /> : <DesadesPanel />}
    </Stack>
  )
}

/** Starts a review test and opens it */
const useComencaRepas = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const crear = useCrearTest({
    onSuccess: (nou) => navigate(ferTestPath(nou.id)),
    onError: () =>
      toast({
        title: t('tests.crear_error', { defaultValue: 'No s’ha pogut començar el test' }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const comenca = (setup: Pick<TestSetup, 'abast' | 'nombre' | 'origen' | 'repas_tot'>) =>
    crear.mutate({
      ...setup,
      // A review shows each correction at once: the point is learning them
      mode: 'practica',
      temps_s: null,
      proveidors: [],
    })
  return { comenca, crear }
}

const GENERAL: Abast = { tipus: 'general', ids: [] }

/**
 * The failed questions: how many are due now and consolidated, the reviews of the next days, and each tema's
 */
const ErrorsPanel = () => {
  const { t } = useTranslation()
  const { structure, avui } = useStudyData()
  const { data: config } = useTestsConfig()
  const errors = useErrors()
  const { comenca, crear } = useComencaRepas()
  const confirmTot = useDisclosure()
  // What the running mutation started, for its button's spinner
  const [quin, setQuin] = useState<string | null>(null)

  const pendents = useMemo(() => errors.data?.pendents ?? [], [errors.data])
  const ara = pendents.filter((p) => p.fallada.proper <= avui)
  const temaById = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])

  // Reviews per day of the chart (the ones overdue count today)
  const dies = useMemo(() => {
    const out = Array.from({ length: TESTS.ERRORS_DIES_GRAFIC }, (_, i) => ({ dia: addDaysTo(avui, i), n: 0 }))
    for (const { fallada } of pendents) {
      const i = Math.max(0, daysBetween(avui, fallada.proper))
      if (i < out.length) out[i].n++
    }
    return out
  }, [pendents, avui])

  // Each tema with failed questions, in syllabus order
  const perTema = useMemo(() => {
    const m = new Map<string, { tema: Tema; total: number; ara: number; proper: DayString }>()
    for (const { fallada } of pendents) {
      const tema = fallada.tema_id ? temaById[fallada.tema_id] : undefined
      if (!tema) continue
      const cur = m.get(tema.id) ?? { tema, total: 0, ara: 0, proper: fallada.proper }
      cur.total++
      if (fallada.proper <= avui) cur.ara++
      if (fallada.proper < cur.proper) cur.proper = fallada.proper
      m.set(tema.id, cur)
    }
    return structure.temes.flatMap((tm) => m.get(tm.id) ?? [])
  }, [pendents, temaById, structure, avui])

  const files: Fila[] = pendents.map(({ fallada, pregunta }) => ({
    pregunta,
    tema_id: fallada.tema_id,
    row_id: fallada.row_id,
    errors: fallada.errors,
    proper: fallada.proper,
  }))

  const start = (key: string, setup: Pick<TestSetup, 'abast' | 'nombre' | 'repas_tot'>) => {
    setQuin(key)
    comenca({ ...setup, origen: 'errors' })
  }
  const loading = (key: string) => crear.isPending && quin === key

  if (errors.isLoading) return <LoadingSpinner minH='200px' />
  if (errors.isError)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('tests.repas.errors_error', { defaultValue: 'No hem pogut carregar els teus errors' })}
        desc={t('tests.repas.errors_error_desc', {
          defaultValue: 'Ho sentim. Torna-ho a provar d’aquí una estona.',
        })}
      />
    )

  const passos = config?.errors_passos ?? TESTS.ERRORS_PASSOS

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <SimpleGrid columns={2} spacing={{ base: 3, md: 4 }}>
        <Xifra
          icon={icons.warning}
          tone='resposta.ko'
          label={t('tests.repas.ara', { defaultValue: 'Pendents ara' })}
          value={ara.length}
        />
        <Xifra
          icon={icons.encert}
          tone='resposta.ok'
          label={t('tests.repas.consolidades', { defaultValue: 'Consolidades' })}
          value={errors.data?.consolidades ?? 0}
        />
      </SimpleGrid>

      <Card p={{ base: 4, md: 5 }}>
        <Flex align='center' gap={3} mb={3}>
          <Icon as={icons.calendar} boxSize={5} color='accent' />
          <Box>
            <Heading as='h3' size='sm'>
              {t('tests.repas.grafic', { defaultValue: 'Pròxims {{count}} dies', count: TESTS.ERRORS_DIES_GRAFIC })}
            </Heading>
            <Text fontSize='sm' color='textMuted'>
              {t('tests.repas.grafic_desc', { defaultValue: 'Repassos programats per dia' })}
            </Text>
          </Box>
        </Flex>
        <Grafic dies={dies} avui={avui} />
        <Text mt={3} fontSize='sm' color='textMuted' textAlign='center'>
          {t('tests.repas.total', { defaultValue: 'Total programats:' })}{' '}
          <Text as='span' fontWeight={700} color='accent' sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {pendents.length}
          </Text>
        </Text>
      </Card>

      <Flex gap={3} p={4} borderRadius='card' bg='nota.tint' align='flex-start'>
        <Icon as={icons.info} boxSize={5} color='accent' mt={0.5} flexShrink={0} />
        <Box>
          <Text fontWeight={600} fontSize='sm'>
            {t('tests.repas.com', { defaultValue: 'Com funciona?' })}
          </Text>
          <Text fontSize='sm' color='textMuted'>
            {t('tests.repas.com_desc', {
              defaultValue:
                'Cada pregunta que falles o deixes en blanc torna el mateix dia. Cada cop que l’encertes torna més tard (l’endemà, als 3 dies, als 7…) i, quan l’has encertat {{count}} cops, queda consolidada. Si la tornes a fallar, comença de nou.',
              count: passos,
            })}
          </Text>
        </Box>
      </Flex>

      <Flex gap={3} wrap='wrap'>
        <Button
          size='md'
          flex={{ base: '1 1 100%', sm: 1 }}
          leftIcon={<Icon as={icons.play} />}
          isDisabled={!ara.length}
          isLoading={loading('ara')}
          onClick={() => start('ara', { abast: GENERAL, nombre: ara.length })}
        >
          {ara.length
            ? t('tests.repas.repassa_ara', { defaultValue: 'Repassa ara ({{count}})', count: ara.length })
            : t('tests.repas.res_ara', { defaultValue: 'Res per avui' })}
        </Button>
        <Button
          size='md'
          flex={{ base: '1 1 100%', sm: 1 }}
          variant='outline'
          leftIcon={<Icon as={icons.tests} />}
          isDisabled={!pendents.length}
          isLoading={loading('tot')}
          onClick={confirmTot.onOpen}
        >
          {t('tests.repas.repassa_tot', { defaultValue: 'Repassa-les totes ja' })}
        </Button>
        <Button
          size='md'
          flex={{ base: '1 1 100%', sm: 1 }}
          variant='ghost'
          as={RouterLink}
          to={ROUTES.TESTS.ESTADISTIQUES}
          leftIcon={<Icon as={icons.reset} />}
        >
          {t('tests.repas.historial', { defaultValue: 'Tests fets' })}
        </Button>
      </Flex>

      {!pendents.length ? (
        <ElementNotFound
          icon={icons.encert}
          title={t('tests.repas.errors_buit', { defaultValue: 'No tens errors per repassar' })}
          desc={t('tests.repas.errors_buit_desc', {
            defaultValue:
              'Quan fallis una pregunta en un test, apareixerà aquí i te la tornarem a portar fins que la consolidis.',
          })}
        />
      ) : (
        <>
          <Stack spacing={3}>
            <Heading as='h3' size='sm'>
              {t('tests.repas.per_tema', { defaultValue: 'Errors pendents per tema' })}
            </Heading>
            <Card p={2}>
              {perTema.map(({ tema, total, ara: n, proper }) => (
                <Flex key={tema.id} gap={3} px={3} py={2.5} align='center' borderRadius='sm'>
                  <Box flex={1} minW={0}>
                    <Text fontWeight={600} noOfLines={1}>
                      {temaShortCode(tema)} · {tema.nom}
                    </Text>
                    <Flex gap={2} mt={0.5} align='center' wrap='wrap'>
                      <Text fontSize='sm' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {t('tests.repas.tema_pendents', {
                          defaultValue: '{{count}} pendents',
                          defaultValue_one: '1 pendent',
                          count: total,
                        })}
                      </Text>
                      <DiaBadge dia={proper} avui={avui} />
                    </Flex>
                  </Box>
                  <Button
                    variant='outline'
                    isDisabled={!n}
                    isLoading={loading(tema.id)}
                    onClick={() => start(tema.id, { abast: { tipus: 'temes', ids: [tema.id] }, nombre: n })}
                  >
                    {n
                      ? t('tests.repas.practica', { defaultValue: 'Practica ({{count}})', count: n })
                      : t('tests.repas.practica_cap', { defaultValue: 'Practica' })}
                  </Button>
                </Flex>
              ))}
            </Card>
          </Stack>
          <Stack spacing={3}>
            <Heading as='h3' size='sm'>
              {t('tests.repas.preguntes', { defaultValue: 'Preguntes' })}
            </Heading>
            <LlistaPreguntes files={files} avui={avui} />
          </Stack>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmTot.isOpen}
        onClose={confirmTot.onClose}
        title={t('tests.repas.tot_titol', { defaultValue: 'Repassar tots els errors ara?' })}
        body={t('tests.repas.tot_desc', {
          defaultValue:
            'Et sortiran ara totes les preguntes pendents, encara que no els toqui. Les que encertis quedaran consolidades directament i no tornaran; les que fallis tornaran a començar.',
        })}
        confirmLabel={t('tests.repas.tot_ok', { defaultValue: 'Repassa-les totes' })}
        onConfirm={() => {
          confirmTot.onClose()
          start('tot', { abast: GENERAL, nombre: pendents.length, repas_tot: true })
        }}
      />
    </Stack>
  )
}

const Xifra = ({ icon, tone, label, value }: { icon: ElementType; tone: string; label: string; value: number }) => (
  <Card p={{ base: 4, md: 5 }}>
    <Flex direction='column' align='center' textAlign='center' gap={1}>
      <Icon as={icon} boxSize={6} color={tone} />
      <Text fontSize='sm' color='textMuted'>
        {label}
      </Text>
      <Text fontSize='3xl' fontWeight={800} lineHeight={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Text>
    </Flex>
  </Card>
)

const BAR_H = 48

/** One column per day with the reviews it has; scrolls sideways on narrow screens */
const Grafic = ({ dies, avui }: { dies: { dia: DayString; n: number }[]; avui: DayString }) => {
  const { t } = useTranslation()
  const max = Math.max(1, ...dies.map((d) => d.n))
  return (
    <Flex
      gap={1}
      overflowX='auto'
      pb={2}
      role='img'
      aria-label={t('tests.repas.grafic_aria', {
        defaultValue: 'Repassos dels pròxims dies: {{llista}}',
        llista: dies
          .filter((d) => d.n)
          .map((d) => `${formatShort(d.dia)} ${d.n}`)
          .join(', '),
      })}
    >
      {dies.map(({ dia, n }) => {
        const i = daysBetween(avui, dia)
        const label =
          i === 0
            ? t('tests.repas.avui', { defaultValue: 'Avui' })
            : i === 1
              ? t('tests.repas.dema', { defaultValue: 'Demà' })
              : `${shortDayName(dia)} ${Number(dia.slice(8))}`
        return (
          <Flex
            key={dia}
            direction='column'
            align='center'
            justify='flex-end'
            flexShrink={0}
            minW='44px'
            w='44px'
            pt={1}
            pb={1.5}
            borderRadius='sm'
            bg={i === 0 ? 'nota.tint' : undefined}
            aria-hidden
          >
            <Text fontSize='xs' fontWeight={700} h={4} lineHeight={4} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {n || ''}
            </Text>
            <Flex h={`${BAR_H}px`} w='full' align='flex-end' justify='center' mb={1}>
              <Box
                w={3.5}
                h={n ? `${Math.max(6, Math.round((n / max) * BAR_H))}px` : '2px'}
                borderTopRadius={n ? '4px' : 0}
                bg={n ? 'accent' : 'border'}
                opacity={n && i > 0 ? 0.7 : 1}
              />
            </Flex>
            <Text
              fontSize='2xs'
              whiteSpace='nowrap'
              fontWeight={i === 0 ? 700 : 500}
              color={i === 0 ? 'accent' : 'textMuted'}
            >
              {label}
            </Text>
          </Flex>
        )
      })}
    </Flex>
  )
}

/** When a failed question (or the first of a tema) comes back */
const DiaBadge = ({ dia, avui }: { dia: DayString; avui: DayString }) => {
  const { t } = useTranslation()
  const i = daysBetween(avui, dia)
  return (
    <Badge
      bg={i <= 0 ? 'resposta.ko.bg' : 'nota.tint'}
      color={i <= 0 ? 'resposta.ko' : 'accent'}
      textTransform='none'
      borderRadius='full'
      px={2}
      sx={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {i <= 0
        ? t('tests.repas.avui', { defaultValue: 'Avui' })
        : i === 1
          ? t('tests.repas.dema', { defaultValue: 'Demà' })
          : formatShort(dia)}
    </Badge>
  )
}

const LlistaPreguntes = ({ files, avui }: { files: Fila[]; avui: DayString }) => {
  const { t } = useTranslation()
  const { structure, apartatOf } = useStudyData()
  const temaById = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])
  return (
    <Card p={2}>
      {files.map(({ pregunta, tema_id, row_id, errors: n, proper }) => {
        const tema = tema_id ? temaById[tema_id] : undefined
        const apartat = row_id ? apartatOf(row_id) : undefined
        return (
          <Flex
            key={pregunta.id}
            gap={3}
            px={3}
            py={2.5}
            align='flex-start'
            borderRadius='sm'
            _hover={{ bg: 'rowHover' }}
          >
            <Box flex={1} minW={0}>
              <Text fontSize='sm' noOfLines={3} whiteSpace='pre-wrap'>
                {pregunta.enunciat}
              </Text>
              <Flex gap={2} mt={1} align='center' wrap='wrap'>
                {tema && (
                  <Badge bg='nota.tint' color='accent' textTransform='none' borderRadius='full' px={2}>
                    {temaShortCode(tema)}
                    {apartat ? ` · ${apartat.num.replace(/\.$/, '')}` : ''}
                  </Badge>
                )}
                {proper && <DiaBadge dia={proper} avui={avui} />}
                {n !== undefined && (
                  <Text fontSize='xs' color='resposta.ko'>
                    {t('tests.repas.cops', {
                      defaultValue: 'fallada {{count}} cops',
                      defaultValue_one: 'fallada 1 cop',
                      count: n,
                    })}
                  </Text>
                )}
              </Flex>
            </Box>
            <DesaButton pregunta={pregunta} size='xs' />
          </Flex>
        )
      })}
    </Card>
  )
}

/**
 * The saved questions, to review them in a test
 */
const DesadesPanel = () => {
  const { t } = useTranslation()
  const { structure, avui } = useStudyData()
  const desades = useDesades()
  const { comenca, crear } = useComencaRepas()
  const [temaId, setTemaId] = useState('')
  const [nombre, setNombre] = useState<number>(TESTS.NOMBRE_DEFAULT)

  const files: Fila[] = useMemo(
    () => (desades.data ?? []).map((q) => ({ pregunta: q, tema_id: q.lloc.tema_id, row_id: q.lloc.row_id })),
    [desades.data]
  )
  const temes = useMemo(() => {
    const amb = new Set(files.map((f) => f.tema_id))
    return structure.temes.filter((tm) => amb.has(tm.id))
  }, [files, structure])
  const visibles = temaId ? files.filter((f) => f.tema_id === temaId) : files

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <Card p={{ base: 4, md: 5 }}>
        <Stack spacing={4}>
          <Text fontSize='sm' color='textMuted'>
            {t('tests.repas.desades_desc', {
              defaultValue: 'Les preguntes que has desat amb el marcador mentre feies un test o en revisaves un.',
            })}
          </Text>
          {files.length > 0 && (
            <>
              <Flex gap={3} wrap='wrap' align='flex-end'>
                <TemaSelect
                  temes={temes}
                  value={temaId}
                  onChange={setTemaId}
                  extraOptions={[{ value: '', label: t('tests.repas.tots', { defaultValue: 'Tots els temes' }) }]}
                  size='sm'
                  maxW='280px'
                  borderRadius='md'
                  aria-label={t('tests.repas.tema', { defaultValue: 'Tema' })}
                />
                <Segmented<number>
                  id='tests-repas-nombre'
                  label={t('tests.nombre', { defaultValue: 'Preguntes' })}
                  value={nombre}
                  onChange={setNombre}
                  options={TESTS.NOMBRE_CHOICES.slice(0, 4).map((n) => ({ value: n, label: String(n) }))}
                />
              </Flex>
              <Button
                alignSelf='flex-start'
                leftIcon={<Icon as={icons.tests} />}
                onClick={() =>
                  comenca({
                    abast: temaId ? { tipus: 'temes', ids: [temaId] } : GENERAL,
                    nombre: Math.min(nombre, visibles.length),
                    origen: 'desades',
                  })
                }
                isLoading={crear.isPending}
                isDisabled={!visibles.length}
              >
                {t('tests.repas.comenca', {
                  defaultValue: 'Repassa’n {{count}}',
                  count: Math.min(nombre, visibles.length),
                })}
              </Button>
            </>
          )}
        </Stack>
      </Card>

      {desades.isLoading ? (
        <LoadingSpinner minH='200px' />
      ) : !visibles.length ? (
        <ElementNotFound
          icon={icons.desar}
          title={t('tests.repas.desades_buit', { defaultValue: 'Encara no has desat cap pregunta' })}
          desc={t('tests.repas.desades_buit_desc', {
            defaultValue: 'Toca el marcador d’una pregunta mentre fas un test per tenir-la aquí.',
          })}
        />
      ) : (
        <LlistaPreguntes files={visibles} avui={avui} />
      )}
    </Stack>
  )
}
