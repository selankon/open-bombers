import {
  Box,
  Button,
  ButtonGroup,
  Checkbox,
  Flex,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Image,
  SimpleGrid,
  Stack,
  Text,
  useDisclosure,
} from '@chakra-ui/react'
import { formatDistanceToNow } from 'date-fns'
import { ca } from 'date-fns/locale'
import { motion } from 'framer-motion'
import { FormEvent, ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card, MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { FadeIn } from '~components/Memoria/FadeIn'
import { useMemoriaToasts } from '~components/Memoria/useToasts'
import { temaShortCode } from '~components/Planificacio/structure'
import { notaPath, novaNotaPath } from '~src/router/routes'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { formatShort } from '~utils/dates'
import {
  dibuixosOf,
  matchesCerca,
  matchesTema,
  portadaOf,
  resumOf,
  SENSE_TEMA,
  sortFetes,
  sortNotes,
  sortPendents,
  vencimentOf,
} from './logic'
import { TascaModal } from './TascaModal'
import { useNotes, useRemoveFetes, useSaveNota, useSetFet } from './queries'
import { TemaBadges } from './TemesPicker'
import { Nota } from './types'

type Vista = 'tasques' | 'notes'

const vibrate = () => navigator.vibrate?.(10)

const DueBadge = ({ nota }: { nota: Nota }) => {
  const { t } = useTranslation()
  const { avui } = useStudyData()
  const venciment = vencimentOf(nota, avui)
  if (!nota.data) return null
  const color = venciment === 'passat' ? 'nota.vencuda' : venciment === 'avui' ? 'nota.avui' : 'textMuted'
  return (
    <Flex align='center' gap={1} fontSize='xs' color={color} fontWeight={venciment === 'futur' ? 400 : 600}>
      <Icon as={icons.calendar} />
      <Text as='span' sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {venciment === 'avui' ? t('notes.today', { defaultValue: 'Avui' }) : formatShort(nota.data)}
      </Text>
    </Flex>
  )
}

const TascaRow = ({ nota, onOpen }: { nota: Nota; onOpen: (n: Nota) => void }) => {
  const { t } = useTranslation()
  const { error } = useMemoriaToasts()
  const setFet = useSetFet({ onError: error })
  const meta = !!nota.temes.length || !!nota.data || nota.fixada

  return (
    <Flex align='flex-start' gap={3} px={4} py={3} _hover={{ bg: 'rowHover' }}>
      <Checkbox
        mt={0.5}
        size='lg'
        isChecked={nota.fet}
        isDisabled={setFet.isPending}
        onChange={(e) => {
          if (e.target.checked) vibrate()
          setFet.mutate({ id: nota.id, fet: e.target.checked })
        }}
        aria-label={
          nota.fet
            ? t('notes.mark_pending', { defaultValue: 'Marca “{{titol}}” com a pendent', titol: nota.titol })
            : t('notes.mark_done', { defaultValue: 'Marca “{{titol}}” com a feta', titol: nota.titol })
        }
      />
      <Box
        as='button'
        type='button'
        onClick={() => onOpen(nota)}
        flex={1}
        minW={0}
        textAlign='left'
        borderRadius='sm'
        _focusVisible={{ boxShadow: 'outline', outline: 'none' }}
      >
        <Text
          fontWeight={500}
          color={nota.fet ? 'textMuted' : 'textPrimary'}
          textDecoration={nota.fet ? 'line-through' : undefined}
          noOfLines={2}
        >
          {nota.titol}
        </Text>
        {!!nota.text.trim() && !nota.fet && (
          <Text fontSize='sm' color='textMuted' noOfLines={1}>
            {nota.text}
          </Text>
        )}
        {meta && !nota.fet && (
          <Flex mt={1.5} gap={2} wrap='wrap' align='center'>
            {nota.fixada && <Icon as={icons.pin} color='accent' boxSize={3.5} />}
            <DueBadge nota={nota} />
            <TemaBadges temes={nota.temes} />
          </Flex>
        )}
      </Box>
    </Flex>
  )
}

const NotaCard = ({ nota }: { nota: Nota }) => {
  const { t } = useTranslation()
  const edited = formatDistanceToNow(new Date(nota.modificat), { addSuffix: true, locale: ca })
  const resum = resumOf(nota)
  const portada = portadaOf(nota)
  const dibuixos = dibuixosOf(nota)
  return (
    <Card
      as={motion.div}
      whileTap={{ scale: PRESS_SCALE }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.snappy}
      _hover={{ boxShadow: 'raised' }}
      h='full'
      overflow='hidden'
    >
      <Flex
        as={RouterLink}
        to={notaPath(nota.id)}
        direction='column'
        h='full'
        borderRadius='card'
        _focusVisible={{ boxShadow: 'outline', outline: 'none' }}
      >
        {portada && (
          <Box h={28} bg='surfaceMuted' borderBottomWidth='1px' borderColor='border' flexShrink={0}>
            <Image src={portada} alt='' w='full' h='full' objectFit='cover' />
          </Box>
        )}
        <Flex direction='column' gap={2} p={4} flex={1}>
          <Flex gap={2} align='flex-start' w='full'>
            <Text fontWeight={700} noOfLines={2} flex={1} color={nota.titol ? 'textPrimary' : 'textMuted'}>
              {nota.titol || t('notes.untitled', { defaultValue: 'Nota sense títol' })}
            </Text>
            {nota.fixada && <Icon as={icons.pin} color='accent' mt={1} flexShrink={0} />}
          </Flex>
          {!!resum && (
            <Text fontSize='sm' color='lightText' noOfLines={portada ? 3 : 6} whiteSpace='pre-line'>
              {resum}
            </Text>
          )}
          {!!dibuixos && (
            <Flex align='center' gap={1} fontSize='xs' color='textMuted'>
              <Icon as={icons.pen} />
              {t('notes.drawings', { defaultValue: '{{count}} traços', count: dibuixos })}
            </Flex>
          )}
          <Flex mt='auto' pt={1} gap={2} wrap='wrap' align='center' w='full'>
            <TemaBadges temes={nota.temes} />
            <Text fontSize='xs' color='textMuted' ml='auto'>
              {t('notes.edited', { defaultValue: 'editada {{when}}', when: edited })}
            </Text>
          </Flex>
        </Flex>
      </Flex>
    </Card>
  )
}

// Quick way to add a task: write and press Enter
const QuickTask = ({ temes }: { temes: string[] }) => {
  const { t } = useTranslation()
  const { error } = useMemoriaToasts()
  const [titol, setTitol] = useState('')
  const save = useSaveNota({ onError: error })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!titol.trim()) return
    save.mutate(
      { tipus: 'tasca', titol, text: '', temes, data: null, fixada: false },
      {
        // The new row in the list is the feedback
        onSuccess: () => setTitol(''),
      }
    )
  }

  return (
    <Flex as='form' onSubmit={submit} gap={2} px={4} py={3} borderBottomWidth='1px' borderColor='border'>
      <Input
        value={titol}
        onChange={(e) => setTitol(e.target.value)}
        placeholder={t('notes.quick_placeholder', { defaultValue: 'Afegeix una tasca i prem Enter…' })}
        aria-label={t('notes.quick_label', { defaultValue: 'Nova tasca' })}
        variant='unstyled'
        px={1}
      />
      <IconButton
        type='submit'
        icon={<Icon as={icons.add} />}
        aria-label={t('notes.add_task', { defaultValue: 'Afegeix la tasca' })}
        isLoading={save.isPending}
        isDisabled={!titol.trim()}
        borderRadius='full'
      />
    </Flex>
  )
}

/**
 * Notes and tasks, each one maybe linked to temes. Filterable by tema (`?tema=`), with the tasks and the
 * notes in two views (`?vista=`).
 */
export const NotesView = () => {
  const { t } = useTranslation()
  const { structure } = useStudyData()
  const { ok, error } = useMemoriaToasts()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const vista: Vista = params.get('vista') === 'notes' ? 'notes' : 'tasques'
  const filter = params.get('tema') ?? ''
  const [cerca, setCerca] = useState('')
  const [showFetes, setShowFetes] = useState(false)
  const { data: notes, isLoading, isError, refetch } = useNotes()
  const modal = useDisclosure()
  const [editing, setEditing] = useState<Nota | null>(null)
  const confirmFetes = useDisclosure()
  const removeFetes = useRemoveFetes({ onError: error })

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const filterTema = filter && filter !== SENSE_TEMA ? filter : null
  const temesNous = useMemo(() => (filterTema ? [filterTema] : []), [filterTema])

  const openNewTasca = () => {
    setEditing(null)
    modal.onOpen()
  }
  // A new note opens straight in its editor
  const openNewNota = () => navigate(novaNotaPath(filterTema))
  const openEdit = (nota: Nota) => {
    setEditing(nota)
    modal.onOpen()
  }

  const visible = useMemo(
    () => (notes ?? []).filter((n) => matchesTema(n, filter) && matchesCerca(n, cerca)),
    [notes, filter, cerca]
  )
  const pendents = useMemo(() => visible.filter((n) => n.tipus === 'tasca' && !n.fet).sort(sortPendents), [visible])
  const fetes = useMemo(() => visible.filter((n) => n.tipus === 'tasca' && n.fet).sort(sortFetes), [visible])
  const notesList = useMemo(() => visible.filter((n) => n.tipus === 'nota').sort(sortNotes), [visible])
  const totalFetes = useMemo(() => (notes ?? []).filter((n) => n.tipus === 'tasca' && n.fet).length, [notes])

  // Temes that have notes, for the filter (plus the one filtered, even without notes yet)
  const temesAmbNotes = useMemo(() => {
    const ids = new Set((notes ?? []).flatMap((n) => n.temes))
    return structure.temes.filter((tm) => ids.has(tm.id) || tm.id === filter)
  }, [notes, structure, filter])

  const isFiltered = !!filter || !!cerca.trim()
  const clearFilters = () => {
    setCerca('')
    setParam('tema', '')
  }

  const newButton =
    vista === 'tasques' ? (
      <Button leftIcon={<Icon as={icons.add} />} onClick={openNewTasca} size='md'>
        {t('notes.new_task', { defaultValue: 'Nova tasca' })}
      </Button>
    ) : (
      <Button leftIcon={<Icon as={icons.add} />} onClick={openNewNota} size='md'>
        {t('notes.new_note', { defaultValue: 'Nova nota' })}
      </Button>
    )

  const filteredEmpty = (
    <ElementNotFound
      icon={icons.filter}
      title={t('notes.empty_filter_title', { defaultValue: 'No hi ha res amb aquest filtre' })}
      desc={t('notes.empty_filter_desc', {
        defaultValue: 'Prova una altra cerca o un altre tema, o crea’n una de nova.',
      })}
      action={
        <Flex gap={2} wrap='wrap' justify='center'>
          <Button variant='outline' colorScheme='gray' onClick={clearFilters}>
            {t('notes.show_all', { defaultValue: 'Mostra-ho tot' })}
          </Button>
          {newButton}
        </Flex>
      }
    />
  )

  let body: ReactNode
  if (isLoading) body = <LoadingSpinner />
  else if (isError)
    body = (
      <ElementNotFound
        icon={icons.warning}
        title={t('notes.load_error', { defaultValue: 'No hem pogut obrir les notes' })}
        desc={t('notes.load_error_desc', {
          defaultValue:
            'Pot ser que el navegador bloquegi l’emmagatzematge (per exemple, en mode privat). Torna-ho a provar.',
        })}
        action={
          <Button variant='outline' colorScheme='gray' onClick={() => refetch()}>
            {t('common.retry', { defaultValue: 'Torna-ho a provar' })}
          </Button>
        }
      />
    )
  else if (vista === 'tasques')
    body = (
      <Stack spacing={4}>
        <Card overflow='hidden'>
          <QuickTask temes={temesNous} />
          {pendents.length ? (
            <Box>
              {pendents.map((n, i) => (
                <FadeIn key={n.id} index={i}>
                  <Box borderTopWidth={i ? '1px' : 0} borderColor='border'>
                    <TascaRow nota={n} onOpen={openEdit} />
                  </Box>
                </FadeIn>
              ))}
            </Box>
          ) : (
            <Box px={4} py={8} textAlign='center'>
              <Icon as={icons.done} boxSize={8} color='textMuted' />
              <Text fontWeight={600} mt={2}>
                {isFiltered
                  ? t('notes.no_pending_filter', { defaultValue: 'Cap tasca pendent amb aquest filtre' })
                  : t('notes.no_pending', { defaultValue: 'No tens cap tasca pendent' })}
              </Text>
              <Text fontSize='sm' color='textMuted' mt={1} maxW='sm' mx='auto'>
                {t('notes.no_pending_desc', {
                  defaultValue:
                    'Apunta aquí el que hagis de fer: repassar un apartat, buscar una norma, fer un test… Pots relacionar cada tasca amb un tema.',
                })}
              </Text>
            </Box>
          )}
        </Card>

        {!!fetes.length && (
          <Box>
            <Flex align='center' justify='space-between' gap={2} mb={2}>
              <Button
                variant='ghost'
                colorScheme='gray'
                size='sm'
                rightIcon={
                  <Icon
                    as={icons.down}
                    transform={showFetes ? 'rotate(180deg)' : undefined}
                    transition='transform 0.2s'
                  />
                }
                onClick={() => setShowFetes((v) => !v)}
                aria-expanded={showFetes}
              >
                {t('notes.done_count', { defaultValue: 'Fetes ({{count}})', count: fetes.length })}
              </Button>
              {showFetes && (
                <Button
                  variant='ghost'
                  colorScheme='red'
                  size='sm'
                  leftIcon={<Icon as={icons.delete} />}
                  onClick={confirmFetes.onOpen}
                >
                  {t('notes.delete_done', { defaultValue: 'Esborra les fetes' })}
                </Button>
              )}
            </Flex>
            {showFetes && (
              <Card overflow='hidden'>
                {fetes.map((n, i) => (
                  <FadeIn key={n.id} index={i}>
                    <Box borderTopWidth={i ? '1px' : 0} borderColor='border'>
                      <TascaRow nota={n} onOpen={openEdit} />
                    </Box>
                  </FadeIn>
                ))}
              </Card>
            )}
          </Box>
        )}
      </Stack>
    )
  else if (!notesList.length)
    body = isFiltered ? (
      filteredEmpty
    ) : (
      <ElementNotFound
        icon={icons.notes}
        title={t('notes.empty_title', { defaultValue: 'Encara no tens cap nota' })}
        desc={t('notes.empty_desc', {
          defaultValue:
            'Apunta dubtes, trucs per recordar o el que t’han dit a classe. Relaciona cada nota amb els seus temes i la trobaràs també des de la taula de planificació.',
        })}
        action={newButton}
      />
    )
  else
    body = (
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} spacing={4}>
        {notesList.map((n, i) => (
          <FadeIn key={n.id} index={i}>
            <NotaCard nota={n} />
          </FadeIn>
        ))}
      </SimpleGrid>
    )

  const pendentsTotal = (notes ?? []).filter((n) => n.tipus === 'tasca' && !n.fet && matchesTema(n, filter)).length
  const notesTotal = (notes ?? []).filter((n) => n.tipus === 'nota' && matchesTema(n, filter)).length

  return (
    <MainContainer maxW='container.lg'>
      <PageHeader
        title={t('notes.title', { defaultValue: 'Notes i tasques' })}
        subtitle={t('notes.subtitle', {
          defaultValue: 'El que has de fer i el que vols recordar, relacionat amb els temes que estudies.',
        })}
        right={newButton}
      />

      <Flex mb={4} gap={3} direction={{ base: 'column', md: 'row' }} align={{ base: 'stretch', md: 'center' }}>
        <ButtonGroup size='sm' isAttached variant='outline' colorScheme='gray' flexShrink={0}>
          <Button
            flex={{ base: 1, md: 'initial' }}
            leftIcon={<Icon as={icons.done} />}
            isActive={vista === 'tasques'}
            aria-pressed={vista === 'tasques'}
            onClick={() => setParam('vista', '')}
          >
            {t('notes.tab_tasks', { defaultValue: 'Tasques' })}
            {!!pendentsTotal && (
              <Text as='span' ml={1.5} color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {pendentsTotal}
              </Text>
            )}
          </Button>
          <Button
            flex={{ base: 1, md: 'initial' }}
            leftIcon={<Icon as={icons.note} />}
            isActive={vista === 'notes'}
            aria-pressed={vista === 'notes'}
            onClick={() => setParam('vista', 'notes')}
          >
            {t('notes.tab_notes', { defaultValue: 'Notes' })}
            {!!notesTotal && (
              <Text as='span' ml={1.5} color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {notesTotal}
              </Text>
            )}
          </Button>
        </ButtonGroup>
        <Flex gap={3} flex={1} justify={{ md: 'flex-end' }}>
          <InputGroup size='sm' maxW={{ md: '2xs' }}>
            <InputLeftElement pointerEvents='none' color='textMuted'>
              <Icon as={icons.search} />
            </InputLeftElement>
            <Input
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              placeholder={t('notes.search', { defaultValue: 'Cerca' })}
              aria-label={t('notes.search_label', { defaultValue: 'Cerca a les notes i tasques' })}
              borderRadius='sm'
              bg='surface'
            />
          </InputGroup>
          <Select
            value={filter}
            onChange={(e) => setParam('tema', e.target.value)}
            maxW={{ base: '45%', md: '2xs' }}
            size='sm'
            borderRadius='sm'
            bg='surface'
            aria-label={t('notes.filter_label', { defaultValue: 'Filtra per tema' })}
          >
            <option value=''>{t('notes.filter_all', { defaultValue: 'Tots els temes' })}</option>
            <option value={SENSE_TEMA}>{t('notes.filter_none', { defaultValue: 'Sense tema' })}</option>
            {temesAmbNotes.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {temaShortCode(tm)} · {tm.nom}
              </option>
            ))}
          </Select>
        </Flex>
      </Flex>

      {body}

      <TascaModal isOpen={modal.isOpen} onClose={modal.onClose} nota={editing} temesNous={temesNous} />
      <ConfirmDialog
        isOpen={confirmFetes.isOpen}
        onClose={confirmFetes.onClose}
        isDestructive
        isLoading={removeFetes.isPending}
        title={t('notes.delete_done_title', { defaultValue: 'Vols esborrar les tasques fetes?' })}
        body={t('notes.delete_done_body', {
          defaultValue:
            'S’esborraran les {{count}} tasques fetes, de tots els temes. Les pendents i les notes no es toquen.',
          count: totalFetes,
        })}
        confirmLabel={t('notes.delete', { defaultValue: 'Esborrar' })}
        onConfirm={() =>
          removeFetes.mutate(undefined, {
            onSuccess: () => {
              ok(t('notes.done_deleted', { defaultValue: 'Tasques fetes esborrades' }))
              confirmFetes.onClose()
              setShowFetes(false)
            },
          })
        }
      />
    </MainContainer>
  )
}
