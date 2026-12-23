import {
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Grid,
  Heading,
  Icon,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card, PageHeader } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { Segmented } from '~components/Layout/Segmented'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { PaquetResultat } from './PaquetResultat'
import { AvisaErrorButton, DesaButton } from './PreguntaAccions'
import { temaShortCode } from '~components/Planificacio/structure'
import { TestProviderError } from '~src/services/tests/types'
import { ferTestPath, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { spring, STAGGER_MAX, STAGGER_STEP } from '~theme/motion'
import { formatNota, formatPercent, notaOf, respostesPerTema } from './logic'
import { useCrearTest, useIntent, usePreguntesOf, useReenvia, useRemoveIntent, useTestsConfig } from './queries'
import { Intent, PreguntaDesada, ProveidorId, Puntuacio, Resposta } from './types'
import { useTestsLabels } from './useTestsLabels'

const MotionBox = motion(Box)

type Filtre = 'totes' | 'errors' | 'blancs'

export const formatDurada = (ms: number) => {
  const s = Math.round(ms / 1000)
  const m = Math.floor(s / 60)
  return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

export const formatData = (iso: string) =>
  new Date(iso).toLocaleString('ca', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/**
 * The result of a finished test: mark, breakdown by tema and every question with its correction
 */
export const Resultat = ({ id }: { id: string }) => {
  const { t } = useTranslation()
  const { data: intent, isLoading } = useIntent(id)
  const { data: config } = useTestsConfig()
  const { data: preguntes, isLoading: loadingPreguntes } = usePreguntesOf(intent)

  if (isLoading || (intent && loadingPreguntes) || !config) return <LoadingSpinner />
  if (!intent) {
    return (
      <ElementNotFound
        icon={icons.tests}
        title={t('tests.resultat.not_found', { defaultValue: 'No trobem aquest test' })}
        desc={t('tests.resultat.not_found_desc', {
          defaultValue: 'Potser s’ha esborrat en un altre dispositiu. Els altres tests són a Estadístiques.',
        })}
        action={
          <Button as={RouterLink} to={ROUTES.TESTS.ESTADISTIQUES}>
            {t('tests.resultat.estadistiques', { defaultValue: 'Veure les estadístiques' })}
          </Button>
        }
      />
    )
  }
  if (!intent.fi) return <Navigate to={ferTestPath(id)} replace />
  return <ResultatView intent={intent} preguntes={preguntes ?? []} puntuacio={config.puntuacio} />
}

const ResultatView = ({
  intent,
  preguntes,
  puntuacio,
}: {
  intent: Intent
  preguntes: PreguntaDesada[]
  puntuacio: Puntuacio
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { intentLabel, errorText } = useTestsLabels()
  const { structure } = useStudyData()
  const [filtre, setFiltre] = useState<Filtre>('totes')
  const confirm = useDisclosure()
  const nota = notaOf(intent.respostes, puntuacio)
  const durada = intent.respostes.reduce((s, r) => s + r.ms, 0)
  const byId = useMemo(() => Object.fromEntries(preguntes.map((q) => [q.id, q])), [preguntes])
  const temaOrder = useMemo(() => Object.fromEntries(structure.temes.map((tm, i) => [tm.id, i])), [structure])
  const temes = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])

  const remove = useRemoveIntent({
    onSuccess: () => {
      toast({
        title: t('tests.resultat.esborrat', { defaultValue: 'Test esborrat' }),
        status: 'success',
        duration: 3000,
      })
      navigate(ROUTES.TESTS.ESTADISTIQUES, { replace: true })
    },
  })
  const crear = useCrearTest({
    onSuccess: (nou) => navigate(ferTestPath(nou.id)),
    onError: (e) =>
      toast({
        title: t('tests.crear_error', { defaultValue: 'No s’ha pogut començar el test' }),
        description: errorText(e instanceof TestProviderError ? e.code : 'no_questions'),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const tornaHi = () =>
    crear.mutate({
      abast: intent.abast,
      nombre: intent.respostes.length,
      mode: intent.mode,
      temps_s: intent.temps_s,
      proveidors: intent.proveidors,
      ...(intent.origen ? { origen: intent.origen } : {}),
      ...(intent.repas_tot ? { repas_tot: true as const } : {}),
    })

  const llista = intent.respostes
    .map((r, i) => ({ r, i }))
    .filter(({ r }) =>
      filtre === 'totes' ? true : filtre === 'blancs' ? r.triada === null : r.triada !== null && r.triada !== r.correcta
    )

  return (
    <Container maxW='3xl' px={{ base: 4, md: 6 }} py={{ base: 4, md: 6 }}>
      <PageHeader
        title={t('tests.resultat.title', { defaultValue: 'Resultat del test' })}
        subtitle={`${formatData(intent.fi as string)} · ${intentLabel(intent)}`}
      />
      <Stack spacing={{ base: 4, md: 6 }}>
        <Card p={{ base: 5, md: 6 }}>
          <Flex gap={6} align='center' direction={{ base: 'column', sm: 'row' }}>
            <Box textAlign={{ base: 'center', sm: 'left' }}>
              <Text fontSize='sm' color='textMuted'>
                {t('tests.resultat.nota', { defaultValue: 'Nota' })}
              </Text>
              <Text fontSize='5xl' fontWeight={700} lineHeight={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNota(nota.nota)}
              </Text>
              <Text fontSize='sm' color='textMuted' mt={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {t('tests.resultat.encerts_pct', {
                  defaultValue: '{{pct}} d’encerts · {{durada}}',
                  pct: formatPercent(nota.percent),
                  durada: formatDurada(durada),
                })}
              </Text>
            </Box>
            <Grid templateColumns='repeat(3, minmax(0, 1fr))' gap={3} flex={1} w='full'>
              <Comptador
                icon={icons.encert}
                tone='resposta.ok'
                n={nota.encerts}
                label={t('tests.encerts', { defaultValue: 'Encerts' })}
              />
              <Comptador
                icon={icons.error}
                tone='resposta.ko'
                n={nota.errors}
                label={t('tests.errors', { defaultValue: 'Errors' })}
              />
              <Comptador
                icon={icons.blanc}
                tone='resposta.blanc'
                n={nota.blancs}
                label={t('tests.blancs', { defaultValue: 'En blanc' })}
              />
            </Grid>
          </Flex>
          <Enviament intent={intent} />
          <Flex gap={2} mt={6} wrap='wrap'>
            <Button leftIcon={<Icon as={icons.reset} />} onClick={tornaHi} isLoading={crear.isPending}>
              {t('tests.resultat.torna_hi', { defaultValue: 'Un altre d’igual' })}
            </Button>
            <Button as={RouterLink} to={ROUTES.TESTS.NOU} variant='outline' colorScheme='gray'>
              {t('tests.resultat.nou', { defaultValue: 'Nou test' })}
            </Button>
            <Box flex={1} />
            <Button variant='ghost' colorScheme='gray' leftIcon={<Icon as={icons.delete} />} onClick={confirm.onOpen}>
              {t('tests.resultat.esborra_curt', { defaultValue: 'Esborra' })}
            </Button>
          </Flex>
        </Card>

        <PaquetResultat intent={intent} />

        <Card p={{ base: 4, md: 5 }}>
          <Heading size='sm' mb={3}>
            {t('tests.resultat.per_tema', { defaultValue: 'Per tema' })}
          </Heading>
          <Stack spacing={2.5}>
            {respostesPerTema(intent.respostes, temaOrder).map(([temaId, rs]) => {
              const tm = temes[temaId]
              const n = notaOf(rs, puntuacio)
              return (
                <Flex key={temaId || 'sense'} align='center' gap={3} fontSize='sm'>
                  <Badge
                    bg='nota.tint'
                    color='accent'
                    textTransform='none'
                    borderRadius='full'
                    px={2}
                    minW='44px'
                    textAlign='center'
                  >
                    {tm ? temaShortCode(tm) : '—'}
                  </Badge>
                  <Text flex={1} noOfLines={1} title={tm?.nom}>
                    {tm?.nom ?? t('tests.resultat.sense_tema', { defaultValue: 'Sense tema' })}
                  </Text>
                  <Text color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }} whiteSpace='nowrap'>
                    {n.encerts}/{n.total} · {formatPercent(n.percent)}
                  </Text>
                </Flex>
              )
            })}
          </Stack>
        </Card>

        <Box>
          <Flex justify='space-between' align='center' mb={3} gap={3} wrap='wrap'>
            <Heading size='sm'>{t('tests.resultat.preguntes', { defaultValue: 'Preguntes' })}</Heading>
            <Segmented<Filtre>
              id='tests-resultat-filtre'
              label={t('tests.resultat.filtre', { defaultValue: 'Quines preguntes vols veure' })}
              value={filtre}
              onChange={setFiltre}
              options={[
                { value: 'totes', label: t('tests.resultat.totes', { defaultValue: 'Totes' }) },
                { value: 'errors', label: t('tests.resultat.fallades', { defaultValue: 'Fallades' }) },
                { value: 'blancs', label: t('tests.blancs', { defaultValue: 'En blanc' }) },
              ]}
            />
          </Flex>
          <Stack spacing={3}>
            {llista.map(({ r, i }, k) => (
              <MotionBox
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                // @ts-ignore framer-motion transition prop through Chakra
                transition={{ ...spring.smooth, delay: Math.min(k, STAGGER_MAX) * STAGGER_STEP }}
              >
                <PreguntaCorregida n={i + 1} resposta={r} pregunta={byId[r.pregunta]} />
              </MotionBox>
            ))}
            {!llista.length && (
              <Text color='textMuted' fontSize='sm' textAlign='center' py={6}>
                {filtre === 'errors'
                  ? t('tests.resultat.cap_error', { defaultValue: 'Cap pregunta fallada. Molt bé!' })
                  : t('tests.resultat.cap_blanc', { defaultValue: 'No n’has deixat cap en blanc.' })}
              </Text>
            )}
          </Stack>
        </Box>
      </Stack>
      <ConfirmDialog
        isOpen={confirm.isOpen}
        onClose={confirm.onClose}
        title={t('tests.resultat.confirm_title', { defaultValue: 'Vols esborrar aquest test?' })}
        body={t('tests.resultat.confirm_body', {
          defaultValue: 'Deixarà de comptar a les estadístiques, en aquest i en els altres dispositius.',
        })}
        confirmLabel={t('tests.resultat.esborra', { defaultValue: 'Esborra el test' })}
        isDestructive
        isLoading={remove.isPending}
        onConfirm={() => remove.mutate(intent.id)}
      />
    </Container>
  )
}

/**
 * Whether the result reached the providers that want it, with a way to send it again when it failed
 */
const Enviament = ({ intent }: { intent: Intent }) => {
  const { t } = useTranslation()
  const { proveidorNom, errorText } = useTestsLabels()
  const reenvia = useReenvia()
  const entries = Object.entries(intent.enviament ?? {}) as [
    ProveidorId,
    NonNullable<Intent['enviament']>[ProveidorId],
  ][]
  if (!entries.length) return null
  return (
    <Stack spacing={1.5} mt={5}>
      {entries.map(([p, e]) => {
        if (!e) return null
        const nom = proveidorNom(p)
        const tone = e.estat === 'fet' ? 'resposta.ok' : e.estat === 'error' ? 'resposta.ko' : 'textMuted'
        return (
          <Flex key={p} align='center' gap={2} fontSize='sm' color={tone} wrap='wrap'>
            <Icon as={e.estat === 'fet' ? icons.syncOk : e.estat === 'error' ? icons.syncError : icons.saving} />
            <Text>
              {e.estat === 'fet'
                ? t('tests.enviament.fet', { defaultValue: 'Enviat a {{nom}}', nom })
                : e.estat === 'error'
                  ? t('tests.enviament.error', {
                      defaultValue: 'No s’ha pogut enviar a {{nom}}. {{motiu}}',
                      nom,
                      motiu: errorText(e.error as never) ?? '',
                    })
                  : t('tests.enviament.pendent', {
                      defaultValue: 'Pendent d’enviar a {{nom}}: s’enviarà quan es pugui.',
                      nom,
                    })}
            </Text>
            {e.estat === 'error' && (
              <Button size='xs' variant='ghost' onClick={() => reenvia.mutate(intent.id)} isLoading={reenvia.isPending}>
                {t('tests.enviament.reenvia', { defaultValue: 'Torna-ho a enviar' })}
              </Button>
            )}
          </Flex>
        )
      })}
    </Stack>
  )
}

const Comptador = ({ icon, tone, n, label }: { icon: typeof icons.encert; tone: string; n: number; label: string }) => (
  <Flex direction='column' align='center' gap={1} p={3} borderRadius='md' bg={`${tone}.bg`}>
    <Icon as={icon} boxSize={5} color={tone} />
    <Text fontSize='xl' fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {n}
    </Text>
    <Text fontSize='xs' color='textMuted'>
      {label}
    </Text>
  </Flex>
)

/**
 * One question of a finished test: your answer, the right one and the explanation
 */
const PreguntaCorregida = ({ n, resposta, pregunta }: { n: number; resposta: Resposta; pregunta?: PreguntaDesada }) => {
  const { t } = useTranslation()
  const ok = resposta.triada === resposta.correcta
  const blanc = resposta.triada === null
  const tone = blanc ? 'resposta.blanc' : ok ? 'resposta.ok' : 'resposta.ko'
  return (
    <Card p={{ base: 4, md: 5 }}>
      <Flex gap={3} align='flex-start'>
        <Flex
          flexShrink={0}
          w={7}
          h={7}
          borderRadius='full'
          align='center'
          justify='center'
          bg={`${tone}.bg`}
          color={tone}
          aria-label={
            blanc
              ? t('tests.blancs', { defaultValue: 'En blanc' })
              : ok
                ? t('tests.resultat.ok', { defaultValue: 'Encertada' })
                : t('tests.resultat.ko', { defaultValue: 'Fallada' })
          }
        >
          <Icon as={blanc ? icons.blanc : ok ? icons.encert : icons.error} boxSize={4} />
        </Flex>
        <Box flex={1} minW={0}>
          <Text fontWeight={600} whiteSpace='pre-wrap'>
            <Text as='span' color='textMuted' mr={2} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {n}.
            </Text>
            {pregunta?.enunciat ??
              t('tests.resultat.sense_pregunta', { defaultValue: 'Aquesta pregunta ja no és en aquest dispositiu.' })}
          </Text>
          {pregunta && (
            <Stack spacing={1.5} mt={3}>
              {pregunta.opcions.map((o) => {
                const correcta = o.clau === resposta.correcta
                const triada = o.clau === resposta.triada
                return (
                  <Flex
                    key={o.clau}
                    gap={2}
                    fontSize='sm'
                    px={3}
                    py={1.5}
                    borderRadius='sm'
                    bg={correcta ? 'resposta.ok.bg' : triada ? 'resposta.ko.bg' : 'transparent'}
                    color={correcta ? 'resposta.ok' : triada ? 'resposta.ko' : 'textPrimary'}
                    fontWeight={correcta || triada ? 600 : 400}
                  >
                    <Text as='span' flexShrink={0}>
                      {o.clau}.
                    </Text>
                    <Text as='span' flex={1}>
                      {o.text}
                    </Text>
                    {triada && (
                      <Text as='span' fontSize='xs' flexShrink={0}>
                        {t('tests.resultat.la_teva', { defaultValue: 'la teva' })}
                      </Text>
                    )}
                  </Flex>
                )
              })}
            </Stack>
          )}
          {pregunta?.explicacio && (
            <Text mt={3} fontSize='sm' color='lightText' whiteSpace='pre-wrap'>
              {pregunta.explicacio}
            </Text>
          )}
          {pregunta && (
            <Flex justify='flex-end' mt={2} mb={-2} mr={-2}>
              <AvisaErrorButton pregunta={pregunta} />
            </Flex>
          )}
        </Box>
        {pregunta && <DesaButton pregunta={pregunta} size='xs' />}
      </Flex>
    </Card>
  )
}
