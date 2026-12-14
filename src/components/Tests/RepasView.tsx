import { Badge, Box, Button, Flex, Icon, Select, Stack, Text, useToast } from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { Segmented } from '~components/Layout/Segmented'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { ferTestPath } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { DesaButton } from './PreguntaAccions'
import { useCrearTest, useDesades, useErrors, useTestsConfig } from './queries'
import { Abast, OrigenTest, PreguntaDesada } from './types'

type Fila = { pregunta: PreguntaDesada; tema_id: string | null; row_id?: string; errors?: number }

/**
 * «Errors i desades»: the questions failed until they are learned, and the ones saved, to review them in a test
 */
export const RepasView = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { structure, apartatOf } = useStudyData()
  const { data: config } = useTestsConfig()
  const errors = useErrors()
  const desades = useDesades()
  const [origen, setOrigen] = useState<OrigenTest>('errors')
  const [temaId, setTemaId] = useState('')
  const [nombre, setNombre] = useState<number>(TESTS.NOMBRE_DEFAULT)

  const files: Fila[] = useMemo(
    () =>
      origen === 'errors'
        ? (errors.data ?? []).map(({ fallada, pregunta }) => ({
            pregunta,
            tema_id: fallada.tema_id,
            row_id: fallada.row_id,
            errors: fallada.errors,
          }))
        : (desades.data ?? []).map((q) => ({ pregunta: q, tema_id: q.lloc.tema_id, row_id: q.lloc.row_id })),
    [origen, errors.data, desades.data]
  )
  const temes = useMemo(() => {
    const amb = new Set(files.map((f) => f.tema_id))
    return structure.temes.filter((tm) => amb.has(tm.id))
  }, [files, structure])
  const temaById = useMemo(() => Object.fromEntries(structure.temes.map((tm) => [tm.id, tm])), [structure])
  const visibles = temaId ? files.filter((f) => f.tema_id === temaId) : files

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
  const comenca = () => {
    const abast: Abast = temaId ? { tipus: 'temes', ids: [temaId] } : { tipus: 'general', ids: [] }
    const n = Math.min(nombre, visibles.length)
    crear.mutate({
      abast,
      nombre: n,
      // A review shows each correction at once: the point is learning them
      mode: 'practica',
      temps_s: null,
      proveidors: [],
      origen,
    })
  }

  const loading = origen === 'errors' ? errors.isLoading : desades.isLoading
  const count = (o: OrigenTest) => (o === 'errors' ? errors.data?.length : desades.data?.length)

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <Card p={{ base: 4, md: 5 }}>
        <Stack spacing={4}>
          <Segmented<OrigenTest>
            id='tests-repas-origen'
            label={t('tests.repas.quines', { defaultValue: 'Quines preguntes' })}
            value={origen}
            onChange={(o) => {
              setOrigen(o)
              setTemaId('')
            }}
            options={[
              {
                value: 'errors',
                label: t('tests.repas.errors', { defaultValue: 'Errors ({{count}})', count: count('errors') ?? 0 }),
              },
              {
                value: 'desades',
                label: t('tests.repas.desades', { defaultValue: 'Desades ({{count}})', count: count('desades') ?? 0 }),
              },
            ]}
          />
          <Text fontSize='sm' color='textMuted'>
            {origen === 'errors'
              ? t('tests.repas.errors_desc', {
                  defaultValue:
                    'Les preguntes que has fallat o deixat en blanc. Surten d’aquí quan les encertes {{count}} cops seguits.',
                  defaultValue_one:
                    'Les preguntes que has fallat o deixat en blanc. Surten d’aquí quan les encertes un cop.',
                  count: config?.errors_consolidacio ?? TESTS.ERRORS_CONSOLIDACIO,
                })
              : t('tests.repas.desades_desc', {
                  defaultValue: 'Les preguntes que has desat amb el marcador mentre feies un test o en revisaves un.',
                })}
          </Text>
          {files.length > 0 && (
            <>
              <Flex gap={3} wrap='wrap' align='flex-end'>
                <Select
                  size='sm'
                  maxW='280px'
                  borderRadius='md'
                  value={temaId}
                  onChange={(e) => setTemaId(e.target.value)}
                  aria-label={t('tests.repas.tema', { defaultValue: 'Tema' })}
                >
                  <option value=''>{t('tests.repas.tots', { defaultValue: 'Tots els temes' })}</option>
                  {temes.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {temaShortCode(tm)} · {tm.nom}
                    </option>
                  ))}
                </Select>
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
                onClick={comenca}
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

      {loading ? (
        <LoadingSpinner minH='200px' />
      ) : !visibles.length ? (
        <ElementNotFound
          icon={origen === 'errors' ? icons.encert : icons.desar}
          title={
            origen === 'errors'
              ? t('tests.repas.errors_buit', { defaultValue: 'No tens errors per repassar' })
              : t('tests.repas.desades_buit', { defaultValue: 'Encara no has desat cap pregunta' })
          }
          desc={
            origen === 'errors'
              ? t('tests.repas.errors_buit_desc', {
                  defaultValue: 'Quan fallis una pregunta en un test, apareixerà aquí fins que l’encertis.',
                })
              : t('tests.repas.desades_buit_desc', {
                  defaultValue: 'Toca el marcador d’una pregunta mentre fas un test per tenir-la aquí.',
                })
          }
        />
      ) : (
        <Card p={2}>
          {visibles.map(({ pregunta, tema_id, row_id, errors: n }) => {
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
      )}
    </Stack>
  )
}
