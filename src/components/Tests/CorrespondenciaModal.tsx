import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Badge,
  Box,
  Button,
  Flex,
  Select,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { SyncModal } from '~components/Sync/SyncModal'
import { Node, TestProvider, TestProviderError } from '~src/services/tests/types'
import { icons } from '~theme/icons'
import { useArbre, useSaveCorrespondencia } from './queries'
import { Correspondencia } from './types'
import { useTestsLabels } from './useTestsLabels'

const encode = (c: Correspondencia | null | undefined) =>
  c === null ? 'fora' : !c ? 'cap' : c.row_id ? `row:${c.row_id}` : 'tema'

/**
 * Where each section of a provider goes in our syllabus. It is proposed by number; here the user fixes the odd ones.
 */
export const CorrespondenciaModal = ({
  proveidor,
  isOpen,
  onClose,
}: {
  proveidor: TestProvider
  isOpen: boolean
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { structure } = useStudyData()
  const { proveidorNom, errorText } = useTestsLabels()
  const { data, isLoading, error, refetch } = useArbre(proveidor.id, isOpen)
  const save = useSaveCorrespondencia({
    onError: () =>
      toast({
        title: t('tests.settings.error', { defaultValue: 'No s’ha pogut desar l’ajust' }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const temes = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])

  const grups = useMemo(() => {
    if (!data) return []
    const fills: Record<string, Node[]> = {}
    for (const n of data.nodes) if (n.nivell === 'apartat' && n.pare) (fills[n.pare] ??= []).push(n)
    return data.nodes
      .filter((n) => n.nivell === 'tema' && fills[n.id])
      .map((tema) => ({ tema, seccions: fills[tema.id] }))
  }, [data])

  const onChange = (nodeId: string, temaId: string | undefined, value: string) => {
    const v =
      value === 'auto'
        ? ('auto' as const)
        : value === 'fora'
          ? null
          : value === 'tema' && temaId
            ? { tema_id: temaId }
            : value.startsWith('row:') && temaId
              ? { tema_id: temaId, row_id: value.slice(4) }
              : ('auto' as const)
    save.mutate({ proveidor: proveidor.id, nodeId, value: v })
  }

  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('tests.corr.title', { defaultValue: 'Temari de {{nom}}', nom: proveidorNom(proveidor.id) })}
      footer={<Button onClick={onClose}>{t('common.done', { defaultValue: 'Fet' })}</Button>}
    >
      <Text fontSize='sm' color='textMuted' mb={4}>
        {t('tests.corr.desc', {
          defaultValue:
            'Cada secció de {{nom}} compta per a un tema i, si pot ser, un apartat del teu temari. Es proposa pel número; aquí pots canviar les que no encaixin.',
          nom: proveidorNom(proveidor.id),
        })}
      </Text>
      {isLoading && <LoadingSpinner minH='200px' />}
      {error && (
        <ElementNotFound
          icon={icons.warning}
          title={t('tests.corr.error', { defaultValue: 'No s’ha pogut llegir el temari' })}
          desc={errorText(error instanceof TestProviderError ? error.code : 'unknown')}
          action={<Button onClick={() => refetch()}>{t('common.retry', { defaultValue: 'Torna-ho a provar' })}</Button>}
          py={6}
        />
      )}
      {data && (
        <Accordion allowMultiple>
          {grups.map(({ tema, seccions }) => {
            const nostre = seccions.map((s) => data.correspondencia[s.id]?.tema_id).find(Boolean)
            const tm = nostre ? temes[nostre] : undefined
            const manuals = seccions.filter(
              (s) => data.correspondencia[s.id]?.manual || data.correspondencia[s.id] === null
            ).length
            return (
              <AccordionItem key={tema.id} borderColor='border'>
                <AccordionButton px={1} py={3}>
                  <Flex flex={1} align='center' gap={2} textAlign='left' minW={0}>
                    <Badge bg='nota.tint' color='accent' textTransform='none' borderRadius='full' px={2}>
                      {tm ? temaShortCode(tm) : '—'}
                    </Badge>
                    <Text fontSize='sm' fontWeight={600} noOfLines={1} flex={1}>
                      {tema.codi}. {tema.nom}
                    </Text>
                    <Text fontSize='xs' color='textMuted' whiteSpace='nowrap'>
                      {manuals
                        ? t('tests.corr.manuals', {
                            defaultValue: '{{count}} canviades',
                            defaultValue_one: '1 canviada',
                            count: manuals,
                          })
                        : t('tests.corr.seccions', {
                            defaultValue: '{{count}} seccions',
                            defaultValue_one: '1 secció',
                            count: seccions.length,
                          })}
                    </Text>
                  </Flex>
                  <AccordionIcon ml={2} />
                </AccordionButton>
                <AccordionPanel px={1} pb={4}>
                  <Stack spacing={3}>
                    {seccions.map((s) => {
                      const c = data.correspondencia[s.id]
                      const temaId = c?.tema_id ?? nostre
                      const opcionsTema = temaId ? temes[temaId] : undefined
                      const manual = c === null || !!c?.manual
                      return (
                        <Box key={s.id}>
                          <Text fontSize='sm' mb={1}>
                            <Text as='span' color='textMuted' mr={1.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                              {s.codi}
                            </Text>
                            {s.nom}
                            <Text as='span' color='textMuted' fontSize='xs' ml={1.5}>
                              ({s.preguntes})
                            </Text>
                          </Text>
                          <Select
                            size='sm'
                            borderRadius='md'
                            bg='surface'
                            value={manual ? encode(c) : 'auto'}
                            onChange={(e) => onChange(s.id, temaId, e.target.value)}
                            aria-label={t('tests.corr.on', { defaultValue: 'On compta «{{seccio}}»', seccio: s.nom })}
                          >
                            <option value='auto'>
                              {manual
                                ? t('tests.corr.auto_sol', { defaultValue: 'Automàtic' })
                                : t('tests.corr.auto', {
                                    defaultValue: 'Automàtic: {{actual}}',
                                    actual: labelOf(c, temes, t),
                                  })}
                            </option>
                            {opcionsTema?.apartats.map((a) => (
                              <option key={a.row_id} value={`row:${a.row_id}`}>
                                {a.num} {a.titol}
                              </option>
                            ))}
                            {opcionsTema && (
                              <option value='tema'>
                                {t('tests.corr.nomes_tema', { defaultValue: 'Només el tema, sense apartat' })}
                              </option>
                            )}
                            <option value='fora'>{t('tests.corr.fora', { defaultValue: 'No l’utilitzis' })}</option>
                          </Select>
                        </Box>
                      )
                    })}
                  </Stack>
                </AccordionPanel>
              </AccordionItem>
            )
          })}
        </Accordion>
      )}
    </SyncModal>
  )
}

const labelOf = (
  c: Correspondencia | null | undefined,
  temes: Record<string, { apartats: { row_id: string; num: string; titol: string }[] }>,
  t: (key: string, options: { defaultValue: string }) => string
) => {
  if (c === null) return t('tests.corr.fora', { defaultValue: 'No l’utilitzis' })
  if (!c) return t('tests.corr.cap', { defaultValue: 'cap tema' })
  const a = temes[c.tema_id]?.apartats.find((x) => x.row_id === c.row_id)
  return a ? `${a.num} ${a.titol}` : t('tests.corr.nomes_tema', { defaultValue: 'Només el tema, sense apartat' })
}
