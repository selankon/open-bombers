import {
  Box,
  Button,
  Checkbox,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  Heading,
  Icon,
  NumberDecrementStepper,
  NumberIncrementStepper,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  Skeleton,
  Stack,
  Switch,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { Segmented } from '~components/Layout/Segmented'
import { TemesPicker } from '~components/Notes/TemesPicker'
import { TestProviderError } from '~src/services/tests/types'
import { ferTestPath, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { ApartatsPicker } from './ApartatsPicker'
import { testObert } from './logic'
import { useCrearTest, useDisponibles, useIntents, useRemoveIntent, useTestsConfig } from './queries'
import { Abast, AbastTipus, Intent, ModeTest, ProveidorId, TestsConfig } from './types'
import { useTestsLabels } from './useTestsLabels'

const GENERAL: Abast = { tipus: 'general', ids: [] }

/**
 * Sets up a new test (scope, providers, number of questions, mode and time) and offers to resume an unfinished one
 */
export const NouTest = () => {
  const { data: config, isLoading, isError } = useTestsConfig()
  const { data: intents } = useIntents()
  const { t } = useTranslation()
  if (isLoading) return <LoadingSpinner />
  if (isError || !config) {
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('tests.load_error', { defaultValue: 'No s’han pogut carregar els tests' })}
        desc={t('tests.load_error_desc', {
          defaultValue: 'Ho sentim. Torna a carregar la pàgina per provar-ho de nou.',
        })}
        action={
          <Button onClick={() => window.location.reload()}>
            {t('common.reload', { defaultValue: 'Torna a carregar' })}
          </Button>
        }
      />
    )
  }
  const obert = intents ? testObert(intents) : null
  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      {obert && <TestObert intent={obert} />}
      <NouTestForm config={config} />
    </Stack>
  )
}

/** Scope and length asked through the address (?temes=a,b&nombre=15), the length rounded up to a choice */
const presetOf = (params: URLSearchParams): { abast: Abast; nombre?: number } | null => {
  const temes = (params.get('temes') ?? '').split(',').filter(Boolean)
  if (!temes.length) return null
  const asked = Number(params.get('nombre'))
  const nombre =
    asked > 0
      ? (TESTS.NOMBRE_CHOICES.find((n) => n >= asked) ?? TESTS.NOMBRE_CHOICES[TESTS.NOMBRE_CHOICES.length - 1])
      : undefined
  return { abast: { tipus: 'temes', ids: temes }, nombre }
}

const NouTestForm = ({ config }: { config: TestsConfig }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { proveidorNom, errorText } = useTestsLabels()
  const last = config.ultima_config
  // Temes chosen from elsewhere (a test session of the paquet, a tema of the Planificació)
  const [params] = useSearchParams()
  const preset = useMemo(() => presetOf(params), [params])
  const [abast, setAbast] = useState<Abast>(preset?.abast ?? last?.abast ?? GENERAL)
  const [nombre, setNombre] = useState<number>(preset?.nombre ?? last?.nombre ?? TESTS.NOMBRE_DEFAULT)
  const [mode, setMode] = useState<ModeTest>(last?.mode ?? 'test')
  const [ambTemps, setAmbTemps] = useState(last ? last.temps_s !== null : true)
  // Minutes chosen by hand (null: one minute per question)
  const [minuts, setMinuts] = useState<number | null>(null)
  // Providers left out by the user
  const [fora, setFora] = useState<ProveidorId[]>([])

  const { data: general, isLoading: loadingGeneral } = useDisponibles(GENERAL)
  const { data: disp, isFetching } = useDisponibles(abast)
  const crear = useCrearTest()

  const proveidors = useMemo(
    () => Object.keys({ ...general?.preguntes, ...general?.errors }) as ProveidorId[],
    [general]
  )
  const triats = proveidors.filter((p) => !fora.includes(p))
  const disponibles = triats.reduce((s, p) => s + (disp?.preguntes[p] ?? 0), 0)
  const totalGeneral = Object.values(general?.preguntes ?? {}).reduce((s, n) => s + (n ?? 0), 0)
  const minutsEfectius = minuts ?? Math.ceil((nombre * TESTS.SEGONS_PER_PREGUNTA) / 60)
  const senseSeleccio = abast.tipus !== 'general' && !abast.ids.length

  if (loadingGeneral) return <Skeleton h='320px' borderRadius='card' />

  if (!totalGeneral && !Object.keys(general?.errors ?? {}).length) {
    return (
      <Card>
        <ElementNotFound
          icon={icons.tests}
          title={t('tests.empty.title', { defaultValue: 'Encara no tens preguntes' })}
          desc={t('tests.empty.desc', {
            defaultValue:
              'Escriu o importa les teves preguntes, o connecta un proveïdor com Òptim a Ajustos. Aquí podràs fer tests amb totes.',
          })}
          action={
            <Flex gap={2} wrap='wrap' justify='center'>
              <Button as={RouterLink} to={ROUTES.TESTS.PREGUNTES} leftIcon={<Icon as={icons.add} />}>
                {t('tests.empty.escriu', { defaultValue: 'Escriu preguntes' })}
              </Button>
              <Button
                as={RouterLink}
                to={`${ROUTES.SETTINGS}#tests`}
                variant='outline'
                colorScheme='gray'
                leftIcon={<Icon as={icons.proveidor} />}
              >
                {t('tests.empty.connecta', { defaultValue: 'Connecta un proveïdor' })}
              </Button>
            </Flex>
          }
        />
      </Card>
    )
  }

  const setTipus = (tipus: AbastTipus) => setAbast({ tipus, ids: [] })

  const start = () =>
    crear.mutate(
      {
        abast,
        nombre: Math.min(nombre, disponibles),
        mode,
        temps_s: ambTemps ? minutsEfectius * 60 : null,
        proveidors: triats,
      },
      {
        onSuccess: (intent) => navigate(ferTestPath(intent.id)),
        onError: (e) =>
          toast({
            title: t('tests.crear_error', { defaultValue: 'No s’ha pogut començar el test' }),
            description: errorText(e instanceof TestProviderError ? e.code : 'no_questions'),
            status: 'error',
            duration: 5000,
            isClosable: true,
          }),
      }
    )

  return (
    <Grid
      templateColumns={{ base: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }}
      gap={{ base: 4, md: 6 }}
      alignItems='start'
    >
      <Stack spacing={{ base: 4, md: 6 }}>
        <Section title={t('tests.abast.title', { defaultValue: 'Què vols repassar?' })}>
          <Stack spacing={4}>
            <Segmented
              id='tests-abast'
              label={t('tests.abast.title', { defaultValue: 'Què vols repassar?' })}
              value={abast.tipus}
              onChange={setTipus}
              options={[
                { value: 'general', label: t('tests.abast.general', { defaultValue: 'Tot' }) },
                { value: 'temes', label: t('tests.abast.temes', { defaultValue: 'Temes' }) },
                { value: 'apartats', label: t('tests.abast.apartats', { defaultValue: 'Apartats' }) },
              ]}
            />
            {abast.tipus === 'general' && (
              <Text fontSize='sm' color='textMuted'>
                {t('tests.abast.general_help', { defaultValue: 'Preguntes barrejades de tot el temari.' })}
              </Text>
            )}
            {abast.tipus === 'temes' && (
              <TemesPicker
                value={abast.ids}
                onChange={(ids) => setAbast({ tipus: 'temes', ids })}
                addLabel={t('tests.abast.tria_temes', { defaultValue: 'Tria els temes' })}
                changeLabel={t('tests.abast.canvia_temes', { defaultValue: 'Canvia els temes' })}
              />
            )}
            {abast.tipus === 'apartats' && (
              <ApartatsPicker value={abast.ids} onChange={(ids) => setAbast({ tipus: 'apartats', ids })} />
            )}
          </Stack>
        </Section>

        <Section
          title={t('tests.proveidors.title', { defaultValue: 'D’on surten les preguntes' })}
          right={
            <Button
              as={RouterLink}
              to={`${ROUTES.SETTINGS}#tests`}
              size='xs'
              variant='ghost'
              colorScheme='gray'
              leftIcon={<Icon as={icons.settings} />}
            >
              {t('tests.proveidors.gestiona', { defaultValue: 'Proveïdors' })}
            </Button>
          }
        >
          <Stack spacing={3}>
            {proveidors.map((p) => {
              const error = disp?.errors[p] ?? general?.errors[p]
              const n = disp?.preguntes[p] ?? 0
              return (
                <Checkbox
                  key={p}
                  isChecked={!fora.includes(p)}
                  isDisabled={!!error}
                  onChange={(e) => setFora((prev) => (e.target.checked ? prev.filter((x) => x !== p) : [...prev, p]))}
                  alignItems='flex-start'
                >
                  <Text fontWeight={600} fontSize='sm'>
                    {proveidorNom(p)}
                  </Text>
                  <Text
                    fontSize='xs'
                    color={error ? 'resposta.ko' : 'textMuted'}
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {error
                      ? errorText(error)
                      : t('tests.proveidors.n', { defaultValue: '{{count}} preguntes per a la selecció', count: n })}
                  </Text>
                </Checkbox>
              )
            })}
          </Stack>
        </Section>
      </Stack>

      <Stack spacing={{ base: 4, md: 6 }}>
        <Section title={t('tests.config.title', { defaultValue: 'Com és el test' })}>
          <Stack spacing={5}>
            <FormControl>
              <FormLabel fontSize='sm'>{t('tests.config.nombre', { defaultValue: 'Preguntes' })}</FormLabel>
              <Segmented<number>
                id='tests-nombre'
                label={t('tests.config.nombre', { defaultValue: 'Preguntes' })}
                value={nombre}
                onChange={setNombre}
                options={TESTS.NOMBRE_CHOICES.map((n) => ({ value: n, label: String(n) }))}
              />
              {!isFetching && !senseSeleccio && disponibles < nombre && (
                <Text fontSize='xs' color='textMuted' mt={2}>
                  {disponibles
                    ? t('tests.config.nomes', {
                        defaultValue: 'Només n’hi ha {{count}} per a aquesta selecció: el test en tindrà {{count}}.',
                        count: disponibles,
                      })
                    : t('tests.config.cap', { defaultValue: 'No hi ha preguntes per a aquesta selecció.' })}
                </Text>
              )}
            </FormControl>

            <FormControl>
              <FormLabel fontSize='sm'>{t('tests.config.mode', { defaultValue: 'Mode' })}</FormLabel>
              <Segmented<ModeTest>
                id='tests-mode'
                label={t('tests.config.mode', { defaultValue: 'Mode' })}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'test', label: t('tests.mode.test', { defaultValue: 'Test' }) },
                  { value: 'practica', label: t('tests.mode.practica', { defaultValue: 'Pràctica' }) },
                ]}
              />
              <Text fontSize='xs' color='textMuted' mt={2}>
                {mode === 'test'
                  ? t('tests.mode.test_help', {
                      defaultValue: 'Com a l’examen: pots canviar les respostes i veus la correcció en acabar.',
                    })
                  : t('tests.mode.practica_help', {
                      defaultValue: 'Veus si l’has encertada i l’explicació just després de respondre cada pregunta.',
                    })}
              </Text>
            </FormControl>

            <FormControl as={Flex} justify='space-between' align='center' gap={4} flexWrap='wrap'>
              <Flex align='center' gap={3}>
                <Switch
                  id='tests-temps'
                  colorScheme='primary'
                  isChecked={ambTemps}
                  onChange={(e) => setAmbTemps(e.target.checked)}
                />
                <FormLabel htmlFor='tests-temps' fontSize='sm' mb={0}>
                  {t('tests.config.temps', { defaultValue: 'Amb límit de temps' })}
                </FormLabel>
              </Flex>
              {ambTemps && (
                <Flex align='center' gap={2}>
                  <NumberInput
                    size='sm'
                    maxW='88px'
                    min={1}
                    max={600}
                    value={minutsEfectius}
                    onChange={(_, v) => setMinuts(Number.isFinite(v) ? v : null)}
                    aria-label={t('tests.config.minuts_label', { defaultValue: 'Minuts del test' })}
                  >
                    <NumberInputField borderRadius='md' />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Text fontSize='sm' color='textMuted'>
                    {t('tests.config.minuts', { defaultValue: 'minuts' })}
                  </Text>
                </Flex>
              )}
            </FormControl>
          </Stack>
        </Section>

        <Button
          size='lg'
          leftIcon={<Icon as={icons.play} />}
          onClick={start}
          isLoading={crear.isPending}
          isDisabled={senseSeleccio || !triats.length || (!isFetching && !disponibles)}
        >
          {t('tests.start', { defaultValue: 'Comença el test' })}
        </Button>
        {senseSeleccio && (
          <Text fontSize='sm' color='textMuted' textAlign='center' mt={-2}>
            {abast.tipus === 'temes'
              ? t('tests.start_temes', { defaultValue: 'Tria almenys un tema per començar.' })
              : t('tests.start_apartats', { defaultValue: 'Tria almenys un apartat per començar.' })}
          </Text>
        )}
      </Stack>
    </Grid>
  )
}

/**
 * An unfinished test: resume it or throw it away
 */
const TestObert = ({ intent }: { intent: Intent }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { abastLabel } = useTestsLabels()
  const confirm = useDisclosure()
  const remove = useRemoveIntent({
    onSuccess: () => {
      confirm.onClose()
      toast({
        title: t('tests.obert.descartat', { defaultValue: 'Test descartat' }),
        status: 'success',
        duration: 3000,
      })
    },
  })
  const respostes = intent.respostes.filter((r) => r.triada !== null).length
  return (
    <Card p={{ base: 4, md: 5 }} bg='resposta.triada.bg'>
      <Flex gap={4} align={{ base: 'stretch', md: 'center' }} direction={{ base: 'column', md: 'row' }}>
        <Box flex={1}>
          <Heading size='sm'>{t('tests.obert.title', { defaultValue: 'Tens un test a mitges' })}</Heading>
          <Text fontSize='sm' color='textMuted' mt={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {t('tests.obert.desc', {
              defaultValue: '{{abast}} · {{respostes}} de {{total}} respostes',
              abast: abastLabel(intent.abast),
              respostes,
              total: intent.respostes.length,
            })}
          </Text>
        </Box>
        <Flex gap={2}>
          <Button variant='ghost' colorScheme='gray' onClick={confirm.onOpen}>
            {t('tests.obert.descarta', { defaultValue: 'Descarta’l' })}
          </Button>
          <Button leftIcon={<Icon as={icons.play} />} onClick={() => navigate(ferTestPath(intent.id))}>
            {t('tests.obert.continua', { defaultValue: 'Continua' })}
          </Button>
        </Flex>
      </Flex>
      <ConfirmDialog
        isOpen={confirm.isOpen}
        onClose={confirm.onClose}
        title={t('tests.obert.confirm_title', { defaultValue: 'Vols descartar el test?' })}
        body={t('tests.obert.confirm_body', {
          defaultValue: 'Se’n perdran les respostes i no comptarà a les estadístiques.',
        })}
        confirmLabel={t('tests.obert.descarta', { defaultValue: 'Descarta’l' })}
        isDestructive
        isLoading={remove.isPending}
        onConfirm={() => remove.mutate(intent.id)}
      />
    </Card>
  )
}

const Section = ({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) => (
  <Card p={{ base: 4, md: 5 }}>
    <Flex justify='space-between' align='center' mb={4} gap={2}>
      <Heading size='sm'>{title}</Heading>
      {right}
    </Flex>
    {children}
  </Card>
)
