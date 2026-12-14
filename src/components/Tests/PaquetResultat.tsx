import { Badge, Button, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { Card } from '~components/Layout/LayoutComponents'
import { temaShortCode } from '~components/Planificacio/structure'
import { Tema } from '~components/Planificacio/types'
import { isFluix } from '~components/Repassos/paquet'
import { FluixModal } from '~components/Repassos/TestSession'
import { dayOfTimestamp } from '~utils/dates'
import { apartatsFluixos, resultatsDeTests } from './logic'
import { useTestsConfig } from './queries'
import { Intent } from './types'

/**
 * What a test done today means for the temes of the paquet: each tema with enough questions counts as its test of
 * the day. A weak one offers to review the apartats that went worst, already checked.
 */
export const PaquetResultat = ({ intent }: { intent: Intent }) => {
  const { t } = useTranslation()
  const { avui, paquet, structure, repassos } = useStudyData()
  const { data: config } = useTestsConfig()
  const [fluix, setFluix] = useState<{ tema: Tema; rows: string[] } | null>(null)
  const llindars = repassos.config

  const temes = useMemo(() => {
    if (!config || !intent.fi || dayOfTimestamp(intent.fi) !== avui || !llindars.tests_actius) return []
    const propis = resultatsDeTests([intent], config.min_preguntes_tema)
    const enPaquet = new Set(paquet.map((p) => p.temaId))
    return structure.temes
      .filter((tm) => enPaquet.has(tm.id) && propis[tm.id])
      .map((tema) => ({ tema, ...propis[tema.id][0] }))
  }, [config, intent, avui, paquet, structure, llindars.tests_actius])

  if (!temes.length) return null

  return (
    <Card p={{ base: 4, md: 5 }}>
      <Heading size='sm' mb={1}>
        {t('tests.paquet.title', { defaultValue: 'Paquet d’estudi' })}
      </Heading>
      <Text fontSize='sm' color='textMuted' mb={3}>
        {t('tests.paquet.desc', { defaultValue: 'Aquest test compta com el test d’avui d’aquests temes.' })}
      </Text>
      <Stack spacing={2}>
        {temes.map(({ tema, percent, preguntes }) => {
          const weak = isFluix(percent, llindars)
          const be = percent >= llindars.test_llindar_alt
          return (
            <Flex key={tema.id} align='center' gap={3} wrap='wrap'>
              <Text fontSize='sm' flex={1} minW='160px'>
                <Text as='span' fontWeight={800} color='accent'>
                  {temaShortCode(tema)}
                </Text>
                {' · '}
                {tema.nom}
                <Text as='span' color='textMuted' fontSize='xs'>
                  {' '}
                  {t('tests.paquet.preguntes', {
                    defaultValue: '({{count}} preguntes)',
                    defaultValue_one: '(1 pregunta)',
                    count: preguntes,
                  })}
                </Text>
              </Text>
              <Badge
                textTransform='none'
                borderRadius='full'
                px={2}
                bg={be ? 'na.bg' : weak ? 'nb.bg' : 'nm.bg'}
                color={be ? 'na.fg' : weak ? 'nb.fg' : 'nm.fg'}
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {percent} % ·{' '}
                {be
                  ? t('tests.paquet.be', { defaultValue: 'bé' })
                  : weak
                    ? t('tests.paquet.fluix', { defaultValue: 'fluix' })
                    : t('tests.paquet.regular', { defaultValue: 'es manté' })}
              </Badge>
              {weak && (
                <Button
                  size='xs'
                  variant='outline'
                  onClick={() => setFluix({ tema, rows: apartatsFluixos(intent, tema.id, llindars.test_llindar_baix) })}
                >
                  {t('tests.paquet.repassa', { defaultValue: 'Repassa els apartats' })}
                </Button>
              )}
            </Flex>
          )
        })}
      </Stack>
      <FluixModal tema={fluix?.tema ?? null} preseleccio={fluix?.rows} onClose={() => setFluix(null)} />
    </Card>
  )
}
