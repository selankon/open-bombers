import {
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  Grid,
  Heading,
  Icon,
  LinkBox,
  LinkOverlay,
  Stack,
  Switch,
  Text,
  useDisclosure,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { Tema } from '~components/Planificacio/types'
import { resultatPath, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { estadistiquesOf, Estadistica, formatNota, formatPercent, notaOf, testsFets } from './logic'
import { useIntents, useTestsConfig } from './queries'
import { Puntuacio } from './types'
import { formatData } from './Resultat'
import { useTestsLabels } from './useTestsLabels'

/**
 * Statistics of every test done, whatever the provider: totals, by tema and apartat, and the list of tests
 */
export const Estadistiques = () => {
  const { t } = useTranslation()
  const { data: intents, isLoading, isError } = useIntents()
  const { data: config } = useTestsConfig()
  const { structure } = useStudyData()
  const { abastLabel } = useTestsLabels()
  const [nomesAmbTests, setNomesAmbTests] = useState(true)
  const stats = useMemo(() => (intents ? estadistiquesOf(intents) : null), [intents])
  const fets = useMemo(() => (intents ? testsFets(intents) : []), [intents])

  if (isLoading || !config) return <LoadingSpinner />
  if (isError || !stats) {
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('tests.load_error', { defaultValue: 'No s’han pogut carregar els tests' })}
        desc={t('tests.load_error_desc', {
          defaultValue: 'Ho sentim. Torna a carregar la pàgina per provar-ho de nou.',
        })}
      />
    )
  }
  if (!stats.tests) {
    return (
      <Card>
        <ElementNotFound
          icon={icons.estadistiques}
          title={t('tests.stats.empty', { defaultValue: 'Encara no has fet cap test' })}
          desc={t('tests.stats.empty_desc', {
            defaultValue: 'Quan acabis el primer, aquí veuràs els encerts per tema i apartat i com evolucionen.',
          })}
          action={
            <Button as={RouterLink} to={ROUTES.TESTS.NOU} leftIcon={<Icon as={icons.play} />}>
              {t('tests.stats.fes', { defaultValue: 'Fes un test' })}
            </Button>
          }
        />
      </Card>
    )
  }

  const total = notaOf(stats.total.respostes, config.puntuacio)
  const temes = nomesAmbTests ? structure.temes.filter((tm) => stats.perTema[tm.id]) : structure.temes

  return (
    <Stack spacing={{ base: 4, md: 6 }}>
      <Grid
        templateColumns={{ base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }}
        gap={{ base: 3, md: 4 }}
      >
        <Xifra label={t('tests.stats.tests', { defaultValue: 'Tests fets' })} value={String(stats.tests)} />
        <Xifra
          label={t('tests.stats.preguntes', { defaultValue: 'Preguntes respostes' })}
          value={String(total.total)}
        />
        <Xifra label={t('tests.stats.encerts', { defaultValue: 'Encerts' })} value={formatPercent(total.percent)} />
        <Xifra label={t('tests.stats.nota', { defaultValue: 'Nota mitjana' })} value={formatNota(total.nota)} />
      </Grid>

      <Grid templateColumns={{ base: 'minmax(0, 1fr)', lg: '3fr 2fr' }} gap={{ base: 4, md: 6 }} alignItems='start'>
        <Card p={{ base: 4, md: 5 }}>
          <Flex justify='space-between' align='center' mb={4} gap={3} wrap='wrap'>
            <Heading size='sm'>{t('tests.stats.per_tema', { defaultValue: 'Per tema' })}</Heading>
            <Flex as='label' align='center' gap={2} fontSize='sm' color='textMuted' cursor='pointer'>
              <Switch
                size='sm'
                colorScheme='primary'
                isChecked={nomesAmbTests}
                onChange={(e) => setNomesAmbTests(e.target.checked)}
              />
              {t('tests.stats.nomes', { defaultValue: 'Només els que tenen tests' })}
            </Flex>
          </Flex>
          <Stack spacing={1}>
            {temes.map((tm) => (
              <TemaStats
                key={tm.id}
                tema={tm}
                stats={stats.perTema[tm.id]}
                perRow={stats.perRow}
                puntuacio={config.puntuacio}
              />
            ))}
          </Stack>
        </Card>

        <Card p={{ base: 4, md: 5 }}>
          <Heading size='sm' mb={4}>
            {t('tests.stats.historial', { defaultValue: 'Tests fets' })}
          </Heading>
          <Stack spacing={1}>
            {fets.map((intent) => {
              const n = notaOf(intent.respostes, config.puntuacio)
              return (
                <LinkBox
                  key={intent.id}
                  as={Flex}
                  align='center'
                  gap={3}
                  px={2}
                  py={2}
                  mx={-2}
                  borderRadius='sm'
                  _hover={{ bg: 'rowHover' }}
                >
                  <Box flex={1} minW={0}>
                    <LinkOverlay
                      as={RouterLink}
                      to={resultatPath(intent.id)}
                      fontSize='sm'
                      fontWeight={600}
                      noOfLines={1}
                    >
                      {abastLabel(intent.abast)}
                    </LinkOverlay>
                    <Text fontSize='xs' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatData(intent.fi as string)} ·{' '}
                      {t('tests.stats.n_preguntes', { defaultValue: '{{count}} preguntes', count: n.total })}
                    </Text>
                  </Box>
                  <Text fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNota(n.nota)}
                  </Text>
                </LinkBox>
              )
            })}
          </Stack>
        </Card>
      </Grid>
    </Stack>
  )
}

const Xifra = ({ label, value }: { label: string; value: string }) => (
  <Card p={{ base: 4, md: 5 }}>
    <Text fontSize='xs' color='textMuted'>
      {label}
    </Text>
    <Text fontSize='2xl' fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {value}
    </Text>
  </Card>
)

// Bar of right answers, with its share as text for screen readers
const Barra = ({ percent }: { percent: number }) => (
  <Box h='6px' w='full' bg='surfaceMuted' borderRadius='full' overflow='hidden' aria-hidden>
    <Box
      h='full'
      w='full'
      bg={percent >= 75 ? 'resposta.ok' : percent >= 50 ? 'nm.border' : 'resposta.ko'}
      borderRadius='full'
      transform={`scaleX(${percent / 100})`}
      transformOrigin='left'
    />
  </Box>
)

const TemaStats = ({
  tema,
  stats,
  perRow,
  puntuacio,
}: {
  tema: Tema
  stats?: Estadistica
  perRow: Record<string, Estadistica>
  puntuacio: Puntuacio
}) => {
  const { t } = useTranslation()
  const { isOpen, onToggle } = useDisclosure()
  const n = stats ? notaOf(stats.respostes, puntuacio) : null
  return (
    <Box>
      <Flex
        as='button'
        type='button'
        onClick={onToggle}
        aria-expanded={isOpen}
        w='full'
        textAlign='left'
        align='center'
        gap={3}
        px={2}
        py={2}
        mx={-2}
        borderRadius='sm'
        _hover={{ bg: 'rowHover' }}
      >
        <Badge
          bg='nota.tint'
          color='accent'
          textTransform='none'
          borderRadius='full'
          px={2}
          minW='44px'
          textAlign='center'
        >
          {temaShortCode(tema)}
        </Badge>
        <Box flex={1} minW={0}>
          <Text fontSize='sm' noOfLines={1} title={tema.nom}>
            {tema.nom}
          </Text>
          {n && (
            <Box mt={1.5}>
              <Barra percent={n.percent} />
            </Box>
          )}
        </Box>
        <Text
          fontSize='sm'
          color={n ? 'textPrimary' : 'textMuted'}
          whiteSpace='nowrap'
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {n ? `${formatPercent(n.percent)} · ${n.total}` : t('tests.stats.sense', { defaultValue: 'sense tests' })}
        </Text>
        <Icon
          as={icons.down}
          color='textMuted'
          transform={isOpen ? 'rotate(180deg)' : undefined}
          transition='transform 0.2s'
        />
      </Flex>
      <Collapse in={isOpen} animateOpacity>
        <Stack spacing={1.5} pl={{ base: 3, md: 14 }} pr={2} pb={3} pt={1}>
          {tema.apartats.map((a) => {
            const s = perRow[a.row_id]
            const na = s ? notaOf(s.respostes, puntuacio) : null
            return (
              <Flex key={a.row_id} align='center' gap={3} fontSize='xs'>
                <Text flex={1} noOfLines={1} color={na ? 'textPrimary' : 'textMuted'} title={a.titol}>
                  {a.num} {a.titol}
                </Text>
                <Text color='textMuted' whiteSpace='nowrap' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {na
                    ? `${na.encerts}/${na.total} · ${formatPercent(na.percent)}`
                    : t('tests.stats.sense', { defaultValue: 'sense tests' })}
                </Text>
              </Flex>
            )
          })}
          {stats?.darrer && (
            <Text fontSize='xs' color='textMuted' pt={1}>
              {t('tests.stats.darrer', { defaultValue: 'Darrer test: {{data}}', data: formatData(stats.darrer) })}
            </Text>
          )}
        </Stack>
      </Collapse>
    </Box>
  )
}
