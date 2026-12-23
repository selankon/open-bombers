import {
  Box,
  Button,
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
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { PROVEIDORS } from '~src/services/tests/registry'
import { TestProvider } from '~src/services/tests/types'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { CorrespondenciaModal } from './CorrespondenciaModal'
import { ExamensAccions } from './ExamensAccions'
import { formatNota } from './logic'
import { ConnectaModal, DesconnectaModal } from './ProveidorDialogs'
import { useComptes, useExamens, usePropies, useSaveTestsConfig, useTestsConfig } from './queries'
import { Puntuacio, TestsConfig } from './types'
import { useTestsLabels } from './useTestsLabels'

/**
 * Ajustos → Tests: the providers (connect, use them in the tests) and the scoring rule
 */
export const TestsSettings = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data: config } = useTestsConfig()
  const save = useSaveTestsConfig({
    onError: () =>
      toast({
        id: 'tests-config-error',
        title: t('tests.settings.error', { defaultValue: 'No s’ha pogut desar l’ajust' }),
        description: t('tests.settings.error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  if (!config) return <Skeleton h='200px' borderRadius='card' />
  const set = (changes: Partial<TestsConfig>) => save.mutate(changes)

  return (
    <Stack spacing={6}>
      <Stack spacing={3}>
        {PROVEIDORS.map((p) => (
          <ProveidorCard key={p.id} proveidor={p} config={config} onChange={set} />
        ))}
      </Stack>
      <PuntuacioFields value={config.puntuacio} onChange={(puntuacio) => set({ puntuacio })} />
      <NombreAjust
        id='tests-min-tema'
        label={t('tests.settings.min_tema', { defaultValue: 'Preguntes per comptar al paquet' })}
        desc={t('tests.settings.min_tema_desc', {
          defaultValue:
            'Un test compta com el test del dia d’un tema del paquet si té almenys aquestes preguntes del tema.',
        })}
        value={config.min_preguntes_tema}
        onChange={(v) => set({ min_preguntes_tema: v })}
      />
      <NombreAjust
        id='tests-consolidacio'
        label={t('tests.settings.passos', { defaultValue: 'Repassos per consolidar un error' })}
        desc={t('tests.settings.passos_desc', {
          defaultValue:
            'Una pregunta fallada torna cada cop més espaiada (l’endemà, als 3 dies, als 7…) i queda consolidada quan l’encertes aquests cops.',
        })}
        value={config.errors_passos}
        onChange={(v) => set({ errors_passos: v })}
        max={TESTS.ERRORS_PASSOS_MAX}
      />
    </Stack>
  )
}

const ProveidorCard = ({
  proveidor,
  config,
  onChange,
}: {
  proveidor: TestProvider
  config: TestsConfig
  onChange: (changes: Partial<TestsConfig>) => void
}) => {
  const { t } = useTranslation()
  const { proveidorNom } = useTestsLabels()
  const { data: comptes } = useComptes()
  const { data: propies } = usePropies()
  const { data: examens } = useExamens()
  const conn = useDisclosure()
  const desc = useDisclosure()
  const corr = useDisclosure()
  const pc = config.proveidors[proveidor.id] ?? { actiu: false, enviar_resultats: false }
  const compte = comptes?.[proveidor.id]
  // A provider fed by a file is usable once something is imported
  const connectat = proveidor.capacitats.importable ? !!examens : proveidor.auth === 'none' || !!compte

  const estat = proveidor.capacitats.propi
    ? t('tests.settings.propies_n', {
        defaultValue: '{{count}} preguntes escrites o importades',
        count: propies?.length ?? 0,
      })
    : proveidor.capacitats.importable
      ? examens
        ? t('tests.settings.examens_n', {
            defaultValue: '{{count}} preguntes per fer tests',
            count: examens.preguntables,
          })
        : t('tests.settings.examens_buit', { defaultValue: 'Encara no has importat les preguntes' })
      : compte
        ? t('tests.settings.connectat', { defaultValue: 'Connectat com a {{nom}}', nom: compte.compte.nom })
        : t('tests.settings.no_connectat', { defaultValue: 'No connectat' })

  const setPc = (changes: Partial<typeof pc>) =>
    onChange({ proveidors: { ...config.proveidors, [proveidor.id]: { ...pc, ...changes } } })

  return (
    <Box borderWidth='1px' borderColor='border' borderRadius='md' p={4}>
      <Flex gap={3} align='flex-start'>
        <Flex
          flexShrink={0}
          w={9}
          h={9}
          borderRadius='full'
          align='center'
          justify='center'
          bg={connectat ? 'sync.ok.bg' : 'surfaceMuted'}
          color={connectat ? 'sync.ok' : 'textMuted'}
        >
          <Icon as={connectat ? icons.connectat : icons.proveidor} boxSize={5} />
        </Flex>
        <Box flex={1} minW={0}>
          <Heading size='xs'>{proveidorNom(proveidor.id)}</Heading>
          <Text fontSize='sm' color='textMuted'>
            {estat}
          </Text>
          {proveidor.capacitats.noOficial && (
            <Text fontSize='xs' color='textMuted' mt={1}>
              {t('tests.settings.no_oficial', {
                defaultValue: 'Integració no oficial: {{nom}} la pot canviar en qualsevol moment.',
                nom: proveidorNom(proveidor.id),
              })}
            </Text>
          )}
        </Box>
        <Switch
          colorScheme='primary'
          isChecked={pc.actiu && connectat}
          isDisabled={!connectat}
          onChange={(e) => setPc({ actiu: e.target.checked })}
          aria-label={t('tests.settings.actiu', {
            defaultValue: 'Fes servir {{nom}} als tests',
            nom: proveidorNom(proveidor.id),
          })}
          mt={1}
        />
      </Flex>
      {proveidor.capacitats.importable ? (
        <ExamensAccions resum={examens ?? null} onTemari={corr.onOpen} />
      ) : proveidor.capacitats.propi ? (
        <Button
          as={RouterLink}
          to={ROUTES.TESTS.PREGUNTES}
          size='sm'
          variant='ghost'
          mt={2}
          ml={10}
          leftIcon={<Icon as={icons.preguntes} />}
        >
          {t('tests.settings.gestiona_propies', { defaultValue: 'Gestiona les preguntes' })}
        </Button>
      ) : connectat ? (
        <Stack spacing={3} mt={3} pl={12}>
          {proveidor.capacitats.enviarResultats && (
            <FormControl as={Flex} align='center' gap={3}>
              <Switch
                id={`tests-enviar-${proveidor.id}`}
                size='sm'
                colorScheme='primary'
                isChecked={pc.enviar_resultats}
                onChange={(e) => setPc({ enviar_resultats: e.target.checked })}
              />
              <FormLabel htmlFor={`tests-enviar-${proveidor.id}`} fontSize='sm' mb={0} fontWeight={400}>
                {t('tests.connecta.enviar', {
                  defaultValue: 'Envia també els resultats a {{nom}}',
                  nom: proveidorNom(proveidor.id),
                })}
              </FormLabel>
            </FormControl>
          )}
          <Flex gap={2} wrap='wrap'>
            <Button
              size='sm'
              variant='outline'
              colorScheme='gray'
              leftIcon={<Icon as={icons.temari} />}
              onClick={corr.onOpen}
            >
              {t('tests.settings.temari', { defaultValue: 'Temari' })}
            </Button>
            <Button
              size='sm'
              variant='ghost'
              colorScheme='gray'
              leftIcon={<Icon as={icons.disconnect} />}
              onClick={desc.onOpen}
            >
              {t('tests.settings.desconnecta', { defaultValue: 'Desconnecta' })}
            </Button>
          </Flex>
        </Stack>
      ) : (
        <Button size='sm' mt={3} ml={12} leftIcon={<Icon as={icons.connectat} />} onClick={conn.onOpen}>
          {t('tests.settings.connecta', { defaultValue: 'Connecta' })}
        </Button>
      )}
      {conn.isOpen && <ConnectaModal proveidor={proveidor} isOpen={conn.isOpen} onClose={conn.onClose} />}
      <DesconnectaModal proveidor={proveidor} isOpen={desc.isOpen} onClose={desc.onClose} />
      {corr.isOpen && <CorrespondenciaModal proveidor={proveidor} isOpen={corr.isOpen} onClose={corr.onClose} />}
    </Box>
  )
}

const PuntuacioFields = ({ value, onChange }: { value: Puntuacio; onChange: (p: Puntuacio) => void }) => {
  const { t } = useTranslation()
  const isDefault =
    value.encert === TESTS.PUNTUACIO_DEFAULT.encert &&
    value.error === TESTS.PUNTUACIO_DEFAULT.error &&
    value.blanc === TESTS.PUNTUACIO_DEFAULT.blanc
  const field = (key: keyof Puntuacio, label: string, min: number, max: number) => (
    <FormControl>
      <FormLabel fontSize='sm'>{label}</FormLabel>
      <NumberInput
        size='sm'
        step={0.05}
        precision={2}
        min={min}
        max={max}
        value={value[key]}
        onChange={(_, v) => Number.isFinite(v) && onChange({ ...value, [key]: v })}
      >
        <NumberInputField borderRadius='md' />
        <NumberInputStepper>
          <NumberIncrementStepper />
          <NumberDecrementStepper />
        </NumberInputStepper>
      </NumberInput>
    </FormControl>
  )
  return (
    <Box>
      <Flex justify='space-between' align='center' mb={1} gap={2}>
        <Heading size='xs'>{t('tests.settings.puntuacio', { defaultValue: 'Com es puntua' })}</Heading>
        {!isDefault && (
          <Button size='xs' variant='ghost' colorScheme='gray' onClick={() => onChange({ ...TESTS.PUNTUACIO_DEFAULT })}>
            {t('tests.settings.per_defecte', { defaultValue: 'Torna als valors per defecte' })}
          </Button>
        )}
      </Flex>
      <Text fontSize='sm' color='textMuted' mb={3}>
        {t('tests.settings.puntuacio_desc', {
          defaultValue:
            'Punts de cada resposta. La nota sobre 10 es calcula amb aquests valors, i es recalculen totes les notes si els canvies. Ara, un test amb 10 preguntes, 8 encerts i 2 errors té un {{nota}}.',
          nota: formatNota(Math.max(0, ((8 * value.encert + 2 * value.error) / (10 * value.encert || 1)) * 10)),
        })}
      </Text>
      <Grid templateColumns='repeat(3, minmax(0, 1fr))' gap={3}>
        {field('encert', t('tests.settings.encert', { defaultValue: 'Encert' }), 0.05, 10)}
        {field('error', t('tests.settings.error_p', { defaultValue: 'Error' }), -10, 0)}
        {field('blanc', t('tests.settings.blanc', { defaultValue: 'En blanc' }), -10, 0)}
      </Grid>
    </Box>
  )
}

/** A whole number setting with its explanation */
const NombreAjust = ({
  id,
  label,
  desc,
  value,
  onChange,
  max = 50,
}: {
  id: string
  label: string
  desc: string
  value: number
  onChange: (v: number) => void
  max?: number
}) => (
  <FormControl>
    <Flex align='center' gap={3} justify='space-between'>
      <Box>
        <FormLabel htmlFor={id} fontSize='sm' mb={0.5}>
          {label}
        </FormLabel>
        <Text fontSize='xs' color='textMuted'>
          {desc}
        </Text>
      </Box>
      <NumberInput
        id={id}
        size='sm'
        w='84px'
        flexShrink={0}
        min={1}
        max={max}
        value={value}
        onChange={(_, v) => Number.isInteger(v) && v >= 1 && v <= max && onChange(v)}
      >
        <NumberInputField borderRadius='md' />
        <NumberInputStepper>
          <NumberIncrementStepper />
          <NumberDecrementStepper />
        </NumberInputStepper>
      </NumberInput>
    </Flex>
  </FormControl>
)
