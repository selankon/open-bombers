import {
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Grid,
  Icon,
  IconButton,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Progress,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { GlassSurface } from '~components/Layout/Glass/GlassSurface'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { resultatPath, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { daysBetween, formatShort } from '~utils/dates'
import { duration, PRESS_SCALE, spring } from '~theme/motion'
import { useAcabar, useErrors, useIntent, useMoure, usePreguntesOf, useRespondre, useTestsConfig } from './queries'
import { seguentPas } from './logic'
import { Intent, PreguntaDesada, Resposta } from './types'
import { DesaButton } from './PreguntaAccions'
import { useTestsLabels } from './useTestsLabels'

const FULL_H = 'calc(100dvh - 56px - env(safe-area-inset-top))'

const MotionBox = motion(Box)

const formatClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const vibrate = (pattern: number | number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern)
}

/**
 * A test being done: loads it and its questions. A finished test goes to its result.
 */
export const TestRunner = ({ id }: { id: string }) => {
  const { t } = useTranslation()
  const { data: intent, isLoading } = useIntent(id)
  const { data: preguntes, isLoading: loadingPreguntes, isError } = usePreguntesOf(intent)

  if (isLoading || (intent && loadingPreguntes)) return <LoadingSpinner minH={FULL_H} />
  if (intent?.fi) return <Navigate to={resultatPath(id)} replace />
  if (!intent || isError || !preguntes || preguntes.length < intent.respostes.length) {
    return (
      <ElementNotFound
        icon={icons.tests}
        title={t('tests.runner.not_found', { defaultValue: 'No trobem aquest test' })}
        desc={t('tests.runner.not_found_desc', {
          defaultValue: 'Potser s’ha descartat en un altre dispositiu. Pots començar-ne un de nou.',
        })}
        action={
          <Button as={RouterLink} to={ROUTES.TESTS.NOU}>
            {t('tests.runner.nou', { defaultValue: 'Nou test' })}
          </Button>
        }
      />
    )
  }
  return <Runner intent={intent} preguntes={preguntes} />
}

const Runner = ({ intent, preguntes }: { intent: Intent; preguntes: PreguntaDesada[] }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { proveidorNom } = useTestsLabels()
  const { structure, avui } = useStudyData()
  const { data: config } = useTestsConfig()
  // State of the errors before this test (it counts once finished), to say when a reviewed one comes back
  const errors = useErrors()
  const [index, setIndex] = useState(intent.actual)
  // Direction of the last move, for the slide of the question
  const [dir, setDir] = useState(1)
  const shownAt = useRef(Date.now())
  const finishing = useRef(false)
  const mapa = useDisclosure()
  const confirmFi = useDisclosure()
  const respondre = useRespondre()
  const moure = useMoure()
  const acabar = useAcabar()

  const n = intent.respostes.length
  const practica = intent.mode === 'practica'
  const byId = useMemo(() => Object.fromEntries(preguntes.map((q) => [q.id, q])), [preguntes])
  const temes = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])
  const resposta = intent.respostes[index]
  const pregunta = byId[resposta.pregunta]
  const bloquejada = practica && resposta.triada !== null
  const blancs = intent.respostes.filter((r) => r.triada === null).length

  // Time on the current question since it was shown (or since the last answer), and restart the count
  const elapsed = () => {
    const now = Date.now()
    const ms = now - shownAt.current
    shownAt.current = now
    return ms
  }

  const triar = (clau: string) => {
    if (bloquejada) return
    // In a test, choosing the same option again leaves the question blank
    const triada = !practica && resposta.triada === clau ? null : clau
    respondre.mutate({ id: intent.id, index, triada, ms: elapsed() })
    if (practica) vibrate(triada === resposta.correcta ? 15 : [30, 40, 30])
  }

  const anar = (to: number) => {
    if (to < 0 || to >= n || to === index) return
    moure.mutate({ id: intent.id, index: to, ms: elapsed(), desde: index })
    setDir(to > index ? 1 : -1)
    setIndex(to)
  }

  const finish = useCallback(async () => {
    if (finishing.current) return
    finishing.current = true
    try {
      await moure.mutateAsync({ id: intent.id, index, ms: elapsed(), desde: index })
      await acabar.mutateAsync(intent.id)
      vibrate(20)
      navigate(resultatPath(intent.id), { replace: true })
    } catch {
      finishing.current = false
      toast({
        title: t('tests.runner.acabar_error', { defaultValue: 'No s’ha pogut acabar el test' }),
        description: t('tests.runner.acabar_error_desc', {
          defaultValue: 'Ho sentim. Les respostes estan desades: torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  }, [intent.id, index])

  const sortir = () => {
    moure.mutate({ id: intent.id, index, ms: elapsed(), desde: index })
    toast({
      title: t('tests.runner.desat', { defaultValue: 'Test desat' }),
      description: t('tests.runner.desat_desc', { defaultValue: 'El pots continuar quan vulguis des de Tests.' }),
      status: 'success',
      duration: 3000,
    })
    navigate(ROUTES.TESTS.NOU)
  }

  const demanaFi = () => (!practica && blancs > 0 ? confirmFi.onOpen() : finish())

  // Time limit: what is left, from the time spent on the questions (not the clock: a paused test doesn't count)
  const limitMs = intent.temps_s !== null ? intent.temps_s * 1000 : null
  const usat = intent.respostes.reduce((s, r) => s + r.ms, 0)
  const [ara, setAra] = useState(Date.now())
  const restant = limitMs !== null ? limitMs - usat - (ara - shownAt.current) : null

  // Tick the countdown every second while the test has a limit
  useEffect(() => {
    if (limitMs === null) return
    const timer = window.setInterval(() => setAra(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [limitMs])

  // When the time runs out, the test ends by itself
  useEffect(() => {
    if (restant !== null && restant <= 0) finish()
  }, [restant, finish])

  // Keyboard: 1-6 or A-F choose, arrows move, Enter goes on (or ends on the last question)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || mapa.isOpen || confirmFi.isOpen) return
      if ((e.target as HTMLElement)?.closest('input, textarea, [contenteditable=true]')) return
      const key = e.key.toUpperCase()
      const byNumber = /^[1-6]$/.test(key) ? pregunta?.opcions[Number(key) - 1] : undefined
      const byLetter = pregunta?.opcions.find((o) => o.clau === key)
      const opcio = byNumber ?? byLetter
      if (opcio) {
        e.preventDefault()
        triar(opcio.clau)
      } else if (e.key === 'ArrowRight') anar(index + 1)
      else if (e.key === 'ArrowLeft') anar(index - 1)
      else if (e.key === 'Enter' && !(e.target as HTMLElement)?.closest('button')) {
        e.preventDefault()
        if (index === n - 1) demanaFi()
        else anar(index + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const tema = resposta.tema_id ? temes[resposta.tema_id] : undefined
  const apartat = tema?.apartats.find((a) => a.row_id === resposta.row_id)
  const esUltima = index === n - 1

  return (
    <Flex direction='column' h={FULL_H}>
      <Flex align='center' gap={2} px={{ base: 2, md: 4 }} py={2} borderBottomWidth='1px' borderColor='border'>
        <IconButton
          aria-label={t('tests.runner.sortir', { defaultValue: 'Surt del test (queda desat)' })}
          title={t('tests.runner.sortir', { defaultValue: 'Surt del test (queda desat)' })}
          icon={<Icon as={icons.close} boxSize={5} />}
          variant='ghost'
          colorScheme='gray'
          onClick={sortir}
        />
        <Box flex={1} minW={0}>
          <Text fontSize='sm' fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {t('tests.runner.progress', { defaultValue: 'Pregunta {{n}} de {{total}}', n: index + 1, total: n })}
          </Text>
          <Progress
            value={((index + 1) / n) * 100}
            size='xs'
            colorScheme='primary'
            borderRadius='full'
            mt={1}
            bg='surfaceMuted'
            aria-hidden
          />
        </Box>
        {restant !== null && (
          <Flex
            align='center'
            gap={1}
            px={2.5}
            py={1}
            borderRadius='full'
            bg={restant < 60_000 ? 'resposta.ko.bg' : 'surfaceMuted'}
            color={restant < 60_000 ? 'resposta.ko' : 'textPrimary'}
            fontSize='sm'
            fontWeight={600}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
            role='timer'
            aria-label={t('tests.runner.temps', { defaultValue: 'Temps que queda' })}
          >
            <Icon as={icons.tempsLimit} />
            {formatClock(restant)}
          </Flex>
        )}
        <IconButton
          aria-label={t('tests.runner.mapa', { defaultValue: 'Totes les preguntes' })}
          title={t('tests.runner.mapa', { defaultValue: 'Totes les preguntes' })}
          icon={<Icon as={icons.mapaPreguntes} boxSize={5} />}
          variant='ghost'
          colorScheme='gray'
          onClick={mapa.onOpen}
        />
      </Flex>

      <Box flex={1} overflowY='auto' overflowX='hidden'>
        <Container maxW='3xl' px={{ base: 4, md: 6 }} py={{ base: 5, md: 8 }}>
          <AnimatePresence mode='wait' initial={false} custom={dir}>
            <MotionBox
              key={index}
              custom={dir}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24 }}
              // @ts-ignore framer-motion transition prop through Chakra
              transition={spring.smooth}
            >
              <Flex gap={2} mb={3} wrap='wrap'>
                {tema && (
                  <Badge bg='nota.tint' color='accent' textTransform='none' borderRadius='full' px={2} title={tema.nom}>
                    {temaShortCode(tema)}
                    {apartat ? ` · ${apartat.num.replace(/\.$/, '')}` : ''}
                  </Badge>
                )}
                <Badge bg='surfaceMuted' color='textMuted' textTransform='none' borderRadius='full' px={2}>
                  {proveidorNom(pregunta.proveidor)}
                </Badge>
                <Box flex={1} />
                <DesaButton pregunta={pregunta} size='xs' />
              </Flex>
              <Text
                fontSize={{ base: 'lg', md: 'xl' }}
                fontWeight={600}
                lineHeight='short'
                mb={5}
                whiteSpace='pre-wrap'
              >
                {pregunta.enunciat}
              </Text>
              <Flex
                direction='column'
                gap={2.5}
                role='group'
                aria-label={t('tests.runner.opcions', { defaultValue: 'Respostes' })}
              >
                {pregunta.opcions.map((o, i) => (
                  <Opcio
                    key={o.clau}
                    clau={o.clau}
                    text={o.text}
                    tecla={i + 1}
                    resposta={resposta}
                    practica={practica}
                    onClick={() => triar(o.clau)}
                  />
                ))}
              </Flex>
              {bloquejada && (
                <Correccio
                  resposta={resposta}
                  pregunta={pregunta}
                  repas={
                    intent.origen === 'errors'
                      ? seguentPas(
                          errors.data?.pendents.find((e) => e.pregunta.id === resposta.pregunta)?.fallada,
                          resposta.triada === resposta.correcta,
                          avui,
                          config?.errors_passos ?? TESTS.ERRORS_PASSOS,
                          !!intent.repas_tot
                        )
                      : undefined
                  }
                  avui={avui}
                />
              )}
            </MotionBox>
          </AnimatePresence>
        </Container>
      </Box>

      <GlassSurface borderTopWidth='1px' borderColor='border' pb='env(safe-area-inset-bottom)'>
        <Container maxW='3xl' px={{ base: 3, md: 6 }} py={3}>
          <Flex gap={2} align='center'>
            <Button
              variant='ghost'
              colorScheme='gray'
              leftIcon={<Icon as={icons.prev} />}
              onClick={() => anar(index - 1)}
              isDisabled={index === 0}
            >
              {t('tests.runner.anterior', { defaultValue: 'Anterior' })}
            </Button>
            <Box flex={1} />
            {esUltima ? (
              <Button size='md' onClick={demanaFi} isLoading={acabar.isPending} leftIcon={<Icon as={icons.done} />}>
                {t('tests.runner.acaba', { defaultValue: 'Acaba el test' })}
              </Button>
            ) : (
              <Button
                size='md'
                rightIcon={<Icon as={icons.next} />}
                onClick={() => anar(index + 1)}
                variant={resposta.triada === null && !practica ? 'outline' : 'solid'}
              >
                {resposta.triada === null
                  ? t('tests.runner.salta', { defaultValue: 'Deixa-la en blanc' })
                  : t('tests.runner.seguent', { defaultValue: 'Següent' })}
              </Button>
            )}
          </Flex>
        </Container>
      </GlassSurface>

      <MapaPreguntes
        isOpen={mapa.isOpen}
        onClose={mapa.onClose}
        respostes={intent.respostes}
        actual={index}
        practica={practica}
        onGo={(i) => {
          mapa.onClose()
          anar(i)
        }}
        onFinish={() => {
          mapa.onClose()
          demanaFi()
        }}
      />
      <ConfirmDialog
        isOpen={confirmFi.isOpen}
        onClose={confirmFi.onClose}
        title={t('tests.runner.confirm_title', { defaultValue: 'Vols acabar el test?' })}
        body={t('tests.runner.confirm_body', {
          defaultValue: 'Encara tens {{count}} preguntes en blanc. Les en blanc no resten, però tampoc sumen.',
          count: blancs,
        })}
        confirmLabel={t('tests.runner.acaba', { defaultValue: 'Acaba el test' })}
        isLoading={acabar.isPending}
        onConfirm={() => {
          confirmFi.onClose()
          finish()
        }}
      />
    </Flex>
  )
}

/**
 * One option of a question. In practice mode, once answered, the right one and the wrong choice are marked.
 */
const Opcio = ({
  clau,
  text,
  tecla,
  resposta,
  practica,
  onClick,
}: {
  clau: string
  text: string
  tecla: number
  resposta: Resposta
  practica: boolean
  onClick: () => void
}) => {
  const triada = resposta.triada === clau
  const corregida = practica && resposta.triada !== null
  const correcta = corregida && resposta.correcta === clau
  const errada = corregida && triada && !correcta
  const tone = correcta ? 'resposta.ok' : errada ? 'resposta.ko' : triada ? 'accent' : null
  return (
    <MotionBox
      as='button'
      type='button'
      onClick={onClick}
      aria-pressed={triada}
      aria-keyshortcuts={`${tecla} ${clau}`}
      whileTap={corregida ? undefined : { scale: PRESS_SCALE }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.snappy}
      display='flex'
      alignItems='flex-start'
      gap={3}
      w='full'
      textAlign='left'
      px={4}
      py={3}
      borderRadius='md'
      borderWidth={tone ? '2px' : '1px'}
      borderColor={tone ?? 'border'}
      bg={correcta ? 'resposta.ok.bg' : errada ? 'resposta.ko.bg' : triada ? 'resposta.triada.bg' : 'surface'}
      cursor={corregida ? 'default' : 'pointer'}
      _hover={corregida ? undefined : { borderColor: tone ?? 'textMuted' }}
      _focusVisible={{ boxShadow: 'outline' }}
      sx={{ transitionProperty: 'border-color, background-color', transitionDuration: `${duration.fast}s` }}
    >
      <Flex
        flexShrink={0}
        w={7}
        h={7}
        borderRadius='full'
        align='center'
        justify='center'
        fontSize='sm'
        fontWeight={700}
        bg={tone ?? 'surfaceMuted'}
        color={tone ? 'surface' : 'textMuted'}
      >
        {correcta ? <Icon as={icons.check} /> : errada ? <Icon as={icons.close} /> : clau}
      </Flex>
      <Text pt={0.5} whiteSpace='pre-wrap'>
        {text}
      </Text>
    </MotionBox>
  )
}

/**
 * Practice mode: right or wrong, and the explanation
 */
const Correccio = ({
  resposta,
  pregunta,
  repas,
  avui,
}: {
  resposta: Resposta
  pregunta: PreguntaDesada
  // In a review of errors: what this answer does to the question
  repas?: ReturnType<typeof seguentPas>
  avui: string
}) => {
  const { t } = useTranslation()
  const ok = resposta.triada === resposta.correcta
  const dies = repas && repas !== 'consolidada' ? daysBetween(avui, repas.proper) : 0
  const avisRepas = !repas
    ? null
    : repas === 'consolidada'
      ? t('tests.runner.repas_consolidada', { defaultValue: 'Consolidada: ja no tornarà als errors.' })
      : dies <= 0
        ? t('tests.runner.repas_avui', { defaultValue: 'Continua als errors: la tornaràs a veure avui.' })
        : dies === 1
          ? t('tests.runner.repas_dema', { defaultValue: 'Ben fet! Tornarà demà.' })
          : t('tests.runner.repas_dies', {
              defaultValue: 'Ben fet! Tornarà d’aquí {{count}} dies ({{dia}}).',
              count: dies,
              dia: formatShort(repas.proper),
            })
  return (
    <MotionBox
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.smooth}
      mt={5}
      p={4}
      borderRadius='md'
      bg={ok ? 'resposta.ok.bg' : 'resposta.ko.bg'}
      role='status'
    >
      <Flex align='center' gap={2} fontWeight={700} color={ok ? 'resposta.ok' : 'resposta.ko'}>
        <Icon as={ok ? icons.encert : icons.error} boxSize={5} />
        {ok
          ? t('tests.runner.ok', { defaultValue: 'Correcta!' })
          : t('tests.runner.ko', { defaultValue: 'No és correcta: la bona és la {{clau}}.', clau: resposta.correcta })}
      </Flex>
      {pregunta.explicacio && (
        <Text mt={2} fontSize='sm' whiteSpace='pre-wrap'>
          {pregunta.explicacio}
        </Text>
      )}
      {avisRepas && (
        <Flex mt={3} align='center' gap={2} fontSize='sm' color='textMuted'>
          <Icon as={icons.calendar} />
          {avisRepas}
        </Flex>
      )}
    </MotionBox>
  )
}

/**
 * Every question of the test at a glance, to jump to one
 */
const MapaPreguntes = ({
  isOpen,
  onClose,
  respostes,
  actual,
  practica,
  onGo,
  onFinish,
}: {
  isOpen: boolean
  onClose: () => void
  respostes: Resposta[]
  actual: number
  practica: boolean
  onGo: (i: number) => void
  onFinish: () => void
}) => {
  const { t } = useTranslation()
  const respostesFetes = respostes.filter((r) => r.triada !== null).length
  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'md' }} scrollBehavior='inside'>
      <ModalOverlay />
      <ModalContent borderRadius={{ base: 0, md: 'sheet' }}>
        <ModalHeader pb={1}>{t('tests.runner.mapa', { defaultValue: 'Totes les preguntes' })}</ModalHeader>
        <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tanca' })} />
        <ModalBody pb='calc(24px + env(safe-area-inset-bottom))'>
          <Text fontSize='sm' color='textMuted' mb={4} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {t('tests.runner.mapa_desc', {
              defaultValue: '{{fetes}} respostes de {{total}}',
              fetes: respostesFetes,
              total: respostes.length,
            })}
          </Text>
          <Grid templateColumns='repeat(auto-fill, minmax(44px, 1fr))' gap={2}>
            {respostes.map((r, i) => {
              const feta = r.triada !== null
              const tone = practica && feta ? (r.triada === r.correcta ? 'resposta.ok' : 'resposta.ko') : null
              return (
                <Button
                  key={i}
                  h='44px'
                  minW={0}
                  px={0}
                  borderRadius='sm'
                  variant='unstyled'
                  display='flex'
                  onClick={() => onGo(i)}
                  bg={tone ? `${tone}.bg` : feta ? 'resposta.triada.bg' : 'surfaceMuted'}
                  color={tone ?? (feta ? 'accent' : 'textMuted')}
                  borderWidth='2px'
                  borderColor={i === actual ? 'accent' : 'transparent'}
                  fontWeight={600}
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                  aria-current={i === actual ? 'step' : undefined}
                  aria-label={t('tests.runner.anar', { defaultValue: 'Pregunta {{n}}', n: i + 1 })}
                >
                  {i + 1}
                </Button>
              )
            })}
          </Grid>
          <Button mt={6} w='full' onClick={onFinish} leftIcon={<Icon as={icons.done} />}>
            {t('tests.runner.acaba', { defaultValue: 'Acaba el test' })}
          </Button>
        </ModalBody>
      </ModalContent>
    </Modal>
  )
}
