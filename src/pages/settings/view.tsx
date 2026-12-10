import { Box, Button, Heading, Stack, Text } from '@chakra-ui/react'
import { ReactNode, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { BackupPanel } from '~components/Backup/BackupPanel'
import { Card, MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { BlockedDaysEditor } from '~components/Repassos/BlockedDaysEditor'
import { IcsOptionsFields } from '~components/Repassos/IcsOptionsFields'
import { ProfileForm } from '~components/Profile/ProfileForm'
import { NewProfileButton } from '~components/Profile/NewProfileButton'
import { ProfilesManager } from '~components/Profile/ProfilesManager'
import { useProfiles } from '~components/Profile/queries'
import { RepasSettingsForm } from '~components/Repassos/SettingsForm'
import { CalendarPublishPanel } from '~components/Sync/CalendarPublishPanel'
import { SyncPanel } from '~components/Sync/SyncPanel'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'

const SettingsSection = ({
  id,
  title,
  desc,
  children,
}: {
  id: string
  title: string
  desc?: string
  children: ReactNode
}) => (
  // The scroll margin keeps the title clear of the sticky navbar when jumping to a section (#perfil…)
  <Card as='section' id={id} p={{ base: 4, md: 6 }} scrollMarginTop='calc(env(safe-area-inset-top) + 72px)'>
    <Heading size='sm' mb={desc ? 1 : 4}>
      {title}
    </Heading>
    {desc && (
      <Text fontSize='sm' color='textMuted' mb={4}>
        {desc}
      </Text>
    )}
    {children}
  </Card>
)

export const View = () => {
  const { t } = useTranslation()
  const { hash } = useLocation()
  // The list of profiles only matters once there is more than one
  const { data: profiles } = useProfiles()
  const hasOtherProfiles = (profiles?.length ?? 0) > 1

  // Scroll to the section named in the URL hash (e.g. the sync indicator links to #sincronitzacio)
  useEffect(() => {
    if (!hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <MainContainer maxW='container.lg'>
      <PageHeader title={t('settings.title', { defaultValue: 'Ajustos' })} />
      <Stack spacing={4}>
        <SettingsSection id='perfil' title={t('settings.profile', { defaultValue: 'Perfil' })}>
          <ProfileForm />
        </SettingsSection>
        <SettingsSection id='sincronitzacio' title={t('settings.sync_title', { defaultValue: 'Sincronització' })}>
          <SyncPanel />
        </SettingsSection>
        <SettingsSection
          id='copia'
          title={t('settings.backup', { defaultValue: 'Còpia de seguretat i transferència' })}
        >
          <BackupPanel />
        </SettingsSection>
        <SettingsSection id='repassos' title={t('settings.repassos', { defaultValue: 'Repassos' })}>
          <RepasSettingsForm />
        </SettingsSection>
        <SettingsSection
          id='bloquejats'
          title={t('settings.blocked', { defaultValue: 'Dies bloquejats' })}
          desc={t('settings.blocked_desc', { defaultValue: 'Festius, vacances o dies en què no pots repassar.' })}
        >
          <BlockedDaysEditor />
        </SettingsSection>
        <SettingsSection id='calendari' title={t('settings.ics', { defaultValue: 'Exportació al calendari (.ics)' })}>
          <IcsOptionsFields />
          <Button
            as={RouterLink}
            to={ROUTES.HELP.CALENDAR}
            mt={5}
            variant='outline'
            colorScheme='gray'
            leftIcon={<icons.help />}
          >
            {t('ics.help_link', { defaultValue: 'Com afegir-ho al meu calendari?' })}
          </Button>
          <CalendarPublishPanel />
        </SettingsSection>
        {hasOtherProfiles && (
          <SettingsSection
            id='perfils'
            title={t('settings.profiles', { defaultValue: 'Perfils d’aquest dispositiu' })}
            desc={t('settings.profiles_desc', {
              defaultValue:
                'Cada perfil té les seves pròpies dades i la seva sincronització. Fes-ne servir un per a coses personals que no vols al mòbil.',
            })}
          >
            <ProfilesManager />
          </SettingsSection>
        )}
        <Box id='nou-perfil' pt={4} scrollMarginTop='calc(env(safe-area-inset-top) + 72px)'>
          <NewProfileButton />
        </Box>
        <Box textAlign='center' color='textMuted' fontSize='xs' py={4}>
          {t('app.name', { defaultValue: 'Open Bombers' })} · {import.meta.env.COMMIT} ·{' '}
          {t('settings.local_only', { defaultValue: 'Totes les dades es guarden només en aquest dispositiu.' })}
        </Box>
      </Stack>
    </MainContainer>
  )
}
