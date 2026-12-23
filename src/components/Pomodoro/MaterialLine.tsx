import { Badge, Flex, HStack, Icon, Stack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { useOpenTabs } from './presence'
import { useCurrentMaterial } from './store'
import { MaterialTipus } from './types'

export const MATERIAL_ICONS: Record<MaterialTipus, typeof icons.pdf> = {
  pdf: icons.pdf,
  mapa: icons.mapes,
  nota: icons.notes,
  test: icons.tests,
}

/**
 * What the timer sees open: in this tab, plus how many materials other tabs have open
 */
export const MaterialLine = () => {
  const { t } = useTranslation()
  const material = useCurrentMaterial()
  const altres = useOpenTabs().filter((tab) => !tab.aquesta && tab.material).length
  return (
    <HStack spacing={2} fontSize='sm' color='textMuted' minW={0}>
      <Icon as={material ? MATERIAL_ICONS[material.tipus] : icons.study} boxSize={4} flexShrink={0} />
      <Text noOfLines={1} title={material?.titol}>
        {material
          ? t('pomodoro.material.ara', { defaultValue: 'Ara: {{titol}}', titol: material.titol })
          : altres
            ? t('pomodoro.material.altres', {
                defaultValue: 'Res aquí · {{count}} en altres pestanyes',
                count: altres,
              })
            : t('pomodoro.material.cap', { defaultValue: 'Cap PDF, mapa o nota oberts aquí' })}
      </Text>
    </HStack>
  )
}

/**
 * Every PDF, map and note open in some tab of the app, marking the one that counts now (the tab in front of you)
 */
export const OpenMaterials = () => {
  const { t } = useTranslation()
  const tabs = useOpenTabs().filter((tab) => tab.material)
  const davant = useOpenTabs().find((tab) => tab.davant)

  if (!tabs.length)
    return (
      <HStack spacing={2} fontSize='sm' color='textMuted'>
        <Icon as={icons.study} boxSize={4} flexShrink={0} />
        <Text>{t('pomodoro.material.cap_obert', { defaultValue: 'No tens cap PDF, mapa o nota oberts.' })}</Text>
      </HStack>
    )

  return (
    <Stack spacing={2}>
      {tabs.map((tab) => (
        <Flex key={tab.id} align='center' gap={2} fontSize='sm' minW={0}>
          <Icon as={MATERIAL_ICONS[tab.material!.tipus]} boxSize={4} color='textMuted' flexShrink={0} />
          <Text noOfLines={1} title={tab.material!.titol} flex={1}>
            {tab.material!.titol}
          </Text>
          {tab.davant ? (
            <Badge bg='fase.pomodoro.bg' color='fase.pomodoro' textTransform='none' borderRadius='full' px={2}>
              {t('pomodoro.material.compta', { defaultValue: 'Compta ara' })}
            </Badge>
          ) : (
            <Text fontSize='xs' color='textMuted' flexShrink={0}>
              {tab.aquesta
                ? t('pomodoro.material.aquesta', { defaultValue: 'Aquesta pestanya' })
                : t('pomodoro.material.altra', { defaultValue: 'Una altra pestanya' })}
            </Text>
          )}
        </Flex>
      ))}
      {(!davant || !davant.material) && (
        <Text fontSize='xs' color='textMuted'>
          {t('pomodoro.material.davant_help', {
            defaultValue:
              'Compta la pestanya que tens davant. Quan tornis a la del material, el temps hi anirà; mentrestant va als temes que triïs.',
          })}
        </Text>
      )}
    </Stack>
  )
}
