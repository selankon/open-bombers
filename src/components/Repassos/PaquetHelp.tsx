import { Box, Button, Flex, Heading, ListItem, Stack, Text, Tooltip, UnorderedList } from '@chakra-ui/react'
import { motion, useReducedMotion } from 'framer-motion'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { Card } from '~components/Layout/LayoutComponents'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { duration, spring } from '~theme/motion'
import { isoDayName } from '~utils/dates'
import { intervalOf, maxCaixa } from './paquet'
import { RepasConfig } from './types'

/** Dots showing how consolidated a tema is (its Leitner box) */
export const CaixaMeter = ({ caixa, max }: { caixa: number; max: number }) => {
  const { t } = useTranslation()
  return (
    <Tooltip label={t('repassos.caixa_tooltip', { defaultValue: 'Consolidació: {{ n }} de {{ max }}', n: caixa, max })}>
      <Flex gap={1} aria-hidden>
        {Array.from({ length: max }, (_, i) => (
          <Box key={i} w={1.5} h={1.5} borderRadius='full' bg={i < caixa ? 'kind.test' : 'border'} />
        ))}
      </Flex>
    </Tooltip>
  )
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <Box>
    <Heading size='xs' mb={2} textTransform='uppercase' letterSpacing='0.06em' color='textMuted'>
      {title}
    </Heading>
    {children}
  </Box>
)

/** "a, b i c" */
const joinCa = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`

/**
 * Static help of the study package, with the values of the user's own configuration
 */
export const PaquetHelp = ({ config }: { config: RepasConfig }) => {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const max = maxCaixa(config)
  const caixes = Array.from({ length: max + 1 }, (_, k) => k)
  const dies = joinCa([...config.dies_test].sort().map(isoDayName))
  const minTemes = Math.min(config.temes_per_test_min, config.temes_per_test_max)

  return (
    <Box
      as={motion.div}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={reduce ? { duration: duration.fast } : spring.smooth}
    >
      <Card p={{ base: 4, md: 6 }}>
        <Stack spacing={6} fontSize='sm' lineHeight={1.6} maxW='2xl'>
          <Block title={t('paquet_help.what_title', { defaultValue: 'Per a què serveix' })}>
            <Text>
              {t('paquet_help.what', {
                defaultValue:
                  'Després del repàs mensual, un tema ja no té més repassos teòrics. Perquè no s’oblidi, el mantens viu fent tests a l’App: respondre preguntes consolida més que rellegir, i els temes que domines es testegen cada vegada menys sovint.',
              })}
            </Text>
          </Block>

          <Block title={t('paquet_help.enter_title', { defaultValue: 'Quan hi entra un tema' })}>
            <UnorderedList spacing={1.5}>
              <ListItem>
                {t('paquet_help.enter_auto', {
                  defaultValue:
                    'Automàticament, quan tots els apartats que n’has estudiat tenen el repàs mensual fet. Primer surt a «Per afegir a l’App»: crea’l al teu paquet de l’App i prem «Ja l’he afegit».',
                })}
              </ListItem>
              <ListItem>
                {t('paquet_help.enter_manual', {
                  defaultValue:
                    'A mà, a «Afegir un tema a mà», per als temes que vas estudiar abans de fer servir l’app.',
                })}
              </ListItem>
              <ListItem>
                {t('paquet_help.enter_remove', {
                  defaultValue: 'Amb la ✕ d’un tema el treus del paquet i ja no se’t programen tests d’aquell tema.',
                })}
              </ListItem>
            </UnorderedList>
          </Block>

          <Block title={t('paquet_help.when_title', { defaultValue: 'Quan toca fer test' })}>
            <UnorderedList spacing={1.5}>
              <ListItem>
                {t('paquet_help.when_days', {
                  defaultValue:
                    'Els dies de test són {{ dies }}. Aquell dia, a Avui i al calendari, veuràs quins temes et toquen (com a molt {{ max }}).',
                  dies,
                  max: config.temes_per_test_max,
                })}
              </ListItem>
              {minTemes > 0 && (
                <ListItem>
                  {t('paquet_help.when_min', {
                    defaultValue:
                      'Si en toquen menys de {{ min }}, s’hi avancen uns dies els temes que vindrien aviat, perquè cada test barregi temes.',
                    min: minTemes,
                  })}
                </ListItem>
              )}
              {config.test_avis_espera_dies > 0 && (
                <ListItem>
                  {t('paquet_help.when_full', {
                    defaultValue:
                      'Si en toquen més dels que caben i algun tema ha d’esperar més de {{ dies }} dies, t’avisarem aquí perquè afegeixis un dia de test o més temes per test.',
                    dies: config.test_avis_espera_dies,
                  })}
                </ListItem>
              )}
              <ListItem>
                {t('paquet_help.when_skip', {
                  defaultValue:
                    'Si un dia no pots fer el test, no passa res: no queda endarrerit, els seus temes passen al següent dia de test.',
                })}
              </ListItem>
            </UnorderedList>
          </Block>

          <Block title={t('paquet_help.do_title', { defaultValue: 'Què has de fer' })}>
            <Text>
              {t('paquet_help.do', {
                defaultValue:
                  'Fes a l’App un test amb els temes del dia. Després, a Avui, marca cada tema com a fet i, si vols, escriu-hi el percentatge d’encerts: és el que decideix quan tornarà a tocar.',
              })}
            </Text>
          </Block>

          <Block title={t('paquet_help.boxes_title', { defaultValue: 'Com s’espaien els tests' })}>
            <Text mb={3}>
              {t('paquet_help.boxes', {
                defaultValue:
                  'Cada tema té un nivell de consolidació (els punts verds). Com més alt, més temps entre tests:',
              })}
            </Text>
            <Stack spacing={1.5} mb={3} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {caixes.map((k) => (
                <Flex key={k} align='center' gap={3}>
                  <Box w={16}>
                    <CaixaMeter caixa={k} max={max} />
                  </Box>
                  <Text>
                    {t('paquet_help.box_interval', {
                      defaultValue: 'Cada {{ count }} setmanes',
                      defaultValue_one: 'Cada setmana',
                      count: intervalOf(k, config),
                    })}
                  </Text>
                </Flex>
              ))}
            </Stack>
            <UnorderedList spacing={1.5}>
              <ListItem>
                {t('paquet_help.result_high', {
                  defaultValue: '{{ alt }} % o més: puja un nivell, i el proper test trigarà més.',
                  alt: config.test_llindar_alt,
                })}
              </ListItem>
              <ListItem>
                {t('paquet_help.result_mid', {
                  defaultValue: 'Entre {{ baix }} % i {{ alt }} %, o sense percentatge: es queda al mateix nivell.',
                  baix: config.test_llindar_baix,
                  alt: config.test_llindar_alt,
                })}
              </ListItem>
              <ListItem>
                {t('paquet_help.result_low', {
                  defaultValue:
                    'Menys del {{ baix }} %: torna a començar (cada {{ count }} setm.) i et preguntarem quins apartats tens borrosos per programar-te’n un repàs avui mateix.',
                  baix: config.test_llindar_baix,
                  count: intervalOf(0, config),
                })}
              </ListItem>
            </UnorderedList>
          </Block>

          <Block title={t('paquet_help.config_title', { defaultValue: 'Com es configura' })}>
            <Text mb={3}>
              {t('paquet_help.config', {
                defaultValue:
                  'A Ajustos, a «Tests del paquet d’estudi», pots canviar els dies de test, quants temes entren a cada test, quan t’avisem si no hi caben, cada quantes setmanes es comença i el màxim, i els percentatges per pujar o tornar a començar. També pots desactivar els tests.',
              })}
            </Text>
            <Button as={RouterLink} to={ROUTES.SETTINGS} variant='outline' leftIcon={<icons.settings />}>
              {t('repassos.paquet_off_action', { defaultValue: 'Anar a Ajustos' })}
            </Button>
          </Block>
        </Stack>
      </Card>
    </Box>
  )
}
