import { Box, Button, Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { CalendarHelpContent } from '~components/Repassos/CalendarHelp'
import { CalendarSubscribeButton } from '~components/Sync/CalendarSubscribeSheet'
import { icons } from '~theme/icons'

export const CalendarHelp = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <MainContainer maxW='container.md'>
      <PageHeader
        title={t('help.title', { defaultValue: 'Com afegir-ho al meu calendari' })}
        subtitle={t('help.subtitle', {
          defaultValue: 'Dues maneres de fer servir el fitxer .ics: subscripció (recomanada) o importació puntual.',
        })}
        right={
          <Button variant='ghost' colorScheme='gray' leftIcon={<icons.prev />} onClick={() => navigate(-1)}>
            {t('common.back', { defaultValue: 'Tornar' })}
          </Button>
        }
      />
      <Box mb={4} p={{ base: 3, md: 4 }} borderRadius='card' bg='surfaceMuted'>
        <Text fontSize='sm' fontWeight={700} mb={1}>
          {t('sync.calendar.help_title', { defaultValue: 'Més fàcil: enllaç de subscripció' })}
        </Text>
        <Text fontSize='sm' color='textMuted' mb={3}>
          {t('sync.calendar.help_desc', {
            defaultValue:
              'Si tens connectat un espai al núvol (Ajustos → Sincronització), l’app pot publicar el calendari i donar-te un enllaç per subscriure-t’hi directament des de Google Calendar, Apple Calendar o Thunderbird, sense exportar ni pujar cap fitxer.',
          })}
        </Text>
        <Flex>
          <CalendarSubscribeButton withLabel />
        </Flex>
      </Box>
      <CalendarHelpContent />
    </MainContainer>
  )
}
