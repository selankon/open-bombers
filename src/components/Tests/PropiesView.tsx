import {
  Badge,
  Box,
  Button,
  Code,
  Collapse,
  Flex,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { ChangeEvent, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { TemaSelect } from '~components/Layout/TemaSelect'
import { temaShortCode } from '~components/Planificacio/structure'
import { Tema } from '~components/Planificacio/types'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { CsvMotiu, preguntesToCsv } from './csv'
import { PreguntaModal } from './PreguntaModal'
import { useImportCsv, usePropies, useRemovePropia } from './queries'
import { PreguntaDesada } from './types'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * «Les meves preguntes»: the questions written or imported by the user, a provider like any other
 */
export const PropiesView = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { structure } = useStudyData()
  const { data: propies, isLoading, isError } = usePropies()
  const [temaId, setTemaId] = useState('')
  const [cerca, setCerca] = useState('')
  const [editant, setEditant] = useState<PreguntaDesada | null>(null)
  const [esborrant, setEsborrant] = useState<PreguntaDesada | null>(null)
  const modal = useDisclosure()
  const ajuda = useDisclosure()
  const fileRef = useRef<HTMLInputElement>(null)

  const motiuText = (motiu: string) =>
    ({
      columnes: t('tests.csv.columnes', { defaultValue: 'falten columnes (tema, enunciat, correcta)' }),
      tema: t('tests.csv.tema', { defaultValue: 'no trobem el tema' }),
      apartat: t('tests.csv.apartat', { defaultValue: 'no trobem l’apartat dins del tema' }),
      enunciat: t('tests.csv.enunciat', { defaultValue: 'no hi ha pregunta' }),
      opcions: t('tests.csv.opcions', { defaultValue: 'calen almenys dues respostes, sense buits entremig' }),
      correcta: t('tests.csv.correcta', { defaultValue: 'la correcta no és cap de les respostes' }),
    })[motiu as CsvMotiu] ?? motiu

  const importa = useImportCsv({
    onSuccess: ({ importades, errors }) =>
      toast({
        title: t('tests.csv.importades', { defaultValue: '{{count}} preguntes importades', count: importades }),
        description: errors.length
          ? t('tests.csv.amb_errors', {
              defaultValue: '{{count}} files no s’han pogut llegir: {{detall}}',
              count: errors.length,
              detall: errors
                .slice(0, TESTS.CSV_ERRORS_MAX)
                .map((e) =>
                  t('tests.csv.fila', {
                    defaultValue: 'fila {{fila}} ({{motiu}})',
                    fila: e.fila,
                    motiu: motiuText(e.motiu),
                  })
                )
                .join(', '),
            })
          : undefined,
        status: errors.length ? (importades ? 'warning' : 'error') : 'success',
        duration: errors.length ? 9000 : 3000,
        isClosable: true,
      }),
    onError: () =>
      toast({
        title: t('tests.csv.error', { defaultValue: 'No s’ha pogut importar el fitxer' }),
        description: t('tests.csv.error_desc', {
          defaultValue: 'Ho sentim. Comprova que és un CSV i torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const remove = useRemovePropia({
    onSuccess: () => {
      setEsborrant(null)
      toast({
        title: t('tests.propies.esborrada', { defaultValue: 'Pregunta esborrada' }),
        status: 'success',
        duration: 3000,
      })
    },
  })

  const llista = useMemo(() => {
    const q = norm(cerca.trim())
    const order = Object.fromEntries(structure.temes.map((tm, i) => [tm.id, i]))
    return (propies ?? [])
      .filter((p) => !temaId || p.tema_id === temaId)
      .filter((p) => !q || norm(`${p.enunciat} ${p.opcions.map((o) => o.text).join(' ')}`).includes(q))
      .sort(
        (a, b) => (order[a.tema_id ?? ''] ?? 1e9) - (order[b.tema_id ?? ''] ?? 1e9) || a.creat.localeCompare(b.creat)
      )
  }, [propies, temaId, cerca, structure])

  const temes = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])

  // Questions per tema, for the filter (only the temes that have some)
  const { temesAmbPropies, hintTema } = useMemo(() => {
    const perTema: Record<string, number> = {}
    for (const p of propies ?? []) if (p.tema_id) perTema[p.tema_id] = (perTema[p.tema_id] ?? 0) + 1
    return {
      temesAmbPropies: structure.temes.filter((tm) => perTema[tm.id]),
      hintTema: (tm: Tema) => String(perTema[tm.id]),
    }
  }, [propies, structure])

  const obre = (p: PreguntaDesada | null) => {
    setEditant(p)
    modal.onOpen()
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) importa.mutate(await file.text())
  }

  const exporta = () => {
    const blob = new Blob([preguntesToCsv(propies ?? [], structure)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = TESTS.CSV_FILE_NAME
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) return <LoadingSpinner />
  if (isError) {
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('tests.propies.load_error', { defaultValue: 'No s’han pogut carregar les preguntes' })}
        desc={t('tests.load_error_desc', {
          defaultValue: 'Ho sentim. Torna a carregar la pàgina per provar-ho de nou.',
        })}
      />
    )
  }

  const total = propies?.length ?? 0

  return (
    <Stack spacing={4}>
      <Flex gap={2} wrap='wrap' align='center'>
        <Button leftIcon={<Icon as={icons.add} />} onClick={() => obre(null)}>
          {t('tests.propies.nova', { defaultValue: 'Nova pregunta' })}
        </Button>
        <Button
          variant='outline'
          colorScheme='gray'
          leftIcon={<Icon as={icons.importa} />}
          onClick={() => fileRef.current?.click()}
          isLoading={importa.isPending}
        >
          {t('tests.csv.importa', { defaultValue: 'Importa un CSV' })}
        </Button>
        {!!total && (
          <Button variant='ghost' colorScheme='gray' leftIcon={<Icon as={icons.exporta} />} onClick={exporta}>
            {t('tests.csv.exporta', { defaultValue: 'Exporta' })}
          </Button>
        )}
        <Button
          variant='ghost'
          colorScheme='gray'
          leftIcon={<Icon as={icons.help} />}
          onClick={ajuda.onToggle}
          aria-expanded={ajuda.isOpen}
        >
          {t('tests.csv.format', { defaultValue: 'Format del CSV' })}
        </Button>
        <input ref={fileRef} type='file' accept='.csv,text/csv' hidden onChange={onFile} />
      </Flex>

      <Collapse in={ajuda.isOpen} animateOpacity>
        <Card p={4} fontSize='sm'>
          <Text mb={2}>
            {t('tests.csv.ajuda', {
              defaultValue:
                'Una pregunta per fila, amb les columnes separades per punt i coma. La primera fila pot ser la capçalera. Hi pot haver fins a sis respostes (A–F).',
            })}
          </Text>
          <Code display='block' whiteSpace='pre-wrap' p={3} borderRadius='sm' fontSize='xs'>
            tema;apartat;enunciat;A;B;C;D;correcta;explicacio{'\n'}
            10;2;Quin és el símbol del sodi?;S;Na;So;N;B;Del llatí natrium
          </Code>
          <Text mt={2} color='textMuted'>
            {t('tests.csv.ajuda2', {
              defaultValue: 'El tema i l’apartat van pel número (10, 2). L’apartat i l’explicació poden quedar buits.',
            })}
          </Text>
        </Card>
      </Collapse>

      {!total ? (
        <Card>
          <ElementNotFound
            icon={icons.preguntes}
            title={t('tests.propies.empty', { defaultValue: 'Encara no has escrit cap pregunta' })}
            desc={t('tests.propies.empty_desc', {
              defaultValue:
                'Escriu preguntes dels temes que et costen, o importa-les d’un CSV. Sortiran als teus tests barrejades amb les dels altres proveïdors.',
            })}
          />
        </Card>
      ) : (
        <>
          <Flex gap={2} direction={{ base: 'column', md: 'row' }}>
            <TemaSelect
              temes={temesAmbPropies}
              value={temaId}
              onChange={setTemaId}
              extraOptions={[
                {
                  value: '',
                  label: t('tests.propies.tots', { defaultValue: 'Tots els temes ({{count}})', count: total }),
                },
              ]}
              hint={hintTema}
              bg='surface'
              borderRadius='md'
              maxW={{ md: '320px' }}
              aria-label={t('tests.propies.filtre_tema', { defaultValue: 'Filtra per tema' })}
            />
            <InputGroup>
              <InputLeftElement pointerEvents='none'>
                <Icon as={icons.search} color='textMuted' />
              </InputLeftElement>
              <Input
                value={cerca}
                onChange={(e) => setCerca(e.target.value)}
                placeholder={t('tests.propies.cerca', { defaultValue: 'Cerca a les preguntes' })}
                bg='surface'
                borderRadius='md'
              />
            </InputGroup>
          </Flex>
          <Stack spacing={2}>
            {llista.map((p) => {
              const tm = p.tema_id ? temes[p.tema_id] : undefined
              const apartat = tm?.apartats.find((a) => a.row_id === p.row_id)
              const correcta = p.opcions.find((o) => o.clau === p.correcta)
              return (
                <Card key={p.id} p={{ base: 3, md: 4 }}>
                  <Flex gap={3} align='flex-start'>
                    <Box flex={1} minW={0}>
                      <Flex gap={2} mb={1} wrap='wrap'>
                        {tm && (
                          <Badge
                            bg='nota.tint'
                            color='accent'
                            textTransform='none'
                            borderRadius='full'
                            px={2}
                            title={tm.nom}
                          >
                            {temaShortCode(tm)}
                            {apartat ? ` · ${apartat.num.replace(/\.$/, '')}` : ''}
                          </Badge>
                        )}
                      </Flex>
                      <Text fontWeight={600} noOfLines={2}>
                        {p.enunciat}
                      </Text>
                      <Text fontSize='sm' color='resposta.ok' noOfLines={1} mt={1}>
                        {p.correcta}. {correcta?.text}
                      </Text>
                    </Box>
                    <IconButton
                      aria-label={t('tests.propies.edita', { defaultValue: 'Edita la pregunta' })}
                      icon={<Icon as={icons.edit} />}
                      variant='ghost'
                      colorScheme='gray'
                      size='sm'
                      onClick={() => obre(p)}
                    />
                    <IconButton
                      aria-label={t('tests.propies.esborra', { defaultValue: 'Esborra la pregunta' })}
                      icon={<Icon as={icons.delete} />}
                      variant='ghost'
                      colorScheme='gray'
                      size='sm'
                      onClick={() => setEsborrant(p)}
                    />
                  </Flex>
                </Card>
              )
            })}
            {!llista.length && (
              <Text color='textMuted' fontSize='sm' textAlign='center' py={6}>
                {t('tests.propies.cap', { defaultValue: 'Cap pregunta coincideix amb el filtre.' })}
              </Text>
            )}
          </Stack>
        </>
      )}

      {modal.isOpen && (
        <PreguntaModal
          key={editant?.id ?? 'nova'}
          isOpen={modal.isOpen}
          onClose={modal.onClose}
          pregunta={editant}
          temaId={temaId || undefined}
        />
      )}
      <ConfirmDialog
        isOpen={!!esborrant}
        onClose={() => setEsborrant(null)}
        title={t('tests.propies.confirm_title', { defaultValue: 'Vols esborrar la pregunta?' })}
        body={t('tests.propies.confirm_body', {
          defaultValue: 'Deixarà de sortir als tests. Els resultats dels tests que ja has fet no canvien.',
        })}
        confirmLabel={t('tests.propies.esborra', { defaultValue: 'Esborra la pregunta' })}
        isDestructive
        isLoading={remove.isPending}
        onConfirm={() => esborrant && remove.mutate(esborrant.id)}
      />
    </Stack>
  )
}
