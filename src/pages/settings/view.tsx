import { Box, Stack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { BackupPanel } from '~components/Backup/BackupPanel'
import { MainContainer } from '~components/Layout/LayoutComponents'
import { BlockedDaysEditor } from '~components/Repassos/BlockedDaysEditor'
import { IcsOptionsFields } from '~components/Repassos/IcsOptionsFields'
import { ProfileForm } from '~components/Profile/ProfileForm'
import { NewProfileButton } from '~components/Profile/NewProfileButton'
import { ProfilesManager } from '~components/Profile/ProfilesManager'
import { useProfiles } from '~components/Profile/queries'
import { RepasSettingsForm } from '~components/Repassos/SettingsForm'
import { SettingsLayout, SettingsSectionDef } from '~components/Settings/SettingsLayout'
import { CalendarPublishPanel } from '~components/Sync/CalendarPublishPanel'
import { SyncPanel } from '~components/Sync/SyncPanel'
import { TestsSettings } from '~components/Tests/TestsSettings'
import { icons } from '~theme/icons'

export const View = () => {
  const { t } = useTranslation()
  // The list of profiles only matters once there is more than one
  const { data: profiles } = useProfiles()
  const hasOtherProfiles = (profiles?.length ?? 0) > 1

  const sections: SettingsSectionDef[] = [
    {
      id: 'perfil',
      title: t('settings.profile', { defaultValue: 'Perfil' }),
      desc: t('settings.profile_desc', { defaultValue: 'El teu nom, la foto i el color de l’app.' }),
      icon: icons.user,
      content: <ProfileForm />,
    },
    {
      id: 'sincronitzacio',
      title: t('settings.sync_title', { defaultValue: 'Sincronització' }),
      desc: t('settings.sync_desc', { defaultValue: 'Les mateixes dades a tots els teus dispositius.' }),
      icon: icons.sync,
      content: <SyncPanel />,
    },
    {
      id: 'copia',
      title: t('settings.backup', { defaultValue: 'Còpia de seguretat i transferència' }),
      short: t('settings.backup_short', { defaultValue: 'Còpia de seguretat' }),
      desc: t('settings.backup_desc', {
        defaultValue: 'Desa les teves dades en un fitxer o passa-les a un altre lloc.',
      }),
      icon: icons.download,
      content: <BackupPanel />,
    },
    {
      id: 'tests',
      title: t('settings.tests', { defaultValue: 'Tests' }),
      desc: t('settings.tests_desc', { defaultValue: 'D’on surten les preguntes dels tests i com es puntuen.' }),
      icon: icons.tests,
      content: <TestsSettings />,
    },
    {
      id: 'repassos',
      title: t('settings.repassos', { defaultValue: 'Repassos' }),
      desc: t('settings.repassos_desc', { defaultValue: 'Quan i com es programen els repassos.' }),
      icon: icons.repassos,
      content: <RepasSettingsForm />,
    },
    {
      id: 'bloquejats',
      title: t('settings.blocked', { defaultValue: 'Dies bloquejats' }),
      desc: t('settings.blocked_desc', { defaultValue: 'Festius, vacances o dies en què no pots repassar.' }),
      icon: icons.blocked,
      content: <BlockedDaysEditor />,
    },
    {
      id: 'calendari',
      title: t('settings.ics', { defaultValue: 'Exportació al calendari (.ics)' }),
      short: t('settings.ics_short', { defaultValue: 'Calendari' }),
      desc: t('settings.ics_desc', { defaultValue: 'Els repassos al calendari del mòbil o de l’ordinador.' }),
      icon: icons.calendar,
      content: (
        <>
          <IcsOptionsFields />
          <CalendarPublishPanel />
        </>
      ),
    },
    {
      id: 'perfils',
      title: t('settings.profiles', { defaultValue: 'Perfils d’aquest dispositiu' }),
      short: t('settings.profiles_short', { defaultValue: 'Perfils' }),
      desc: t('settings.profiles_desc', {
        defaultValue:
          'Cada perfil té les seves pròpies dades i la seva sincronització. Fes-ne servir un per a coses personals que no vols al mòbil.',
      }),
      icon: icons.switchProfile,
      content: (
        <Stack spacing={4}>
          {hasOtherProfiles && <ProfilesManager />}
          <Box>
            <NewProfileButton />
          </Box>
        </Stack>
      ),
    },
  ]

  return (
    <MainContainer maxW='container.lg'>
      <SettingsLayout
        sections={sections}
        footer={
          <Text textAlign='center' color='textMuted' fontSize='xs' py={6}>
            {t('app.name', { defaultValue: 'Open Bombers' })} · {import.meta.env.COMMIT} ·{' '}
            {t('settings.local_only', { defaultValue: 'Totes les dades es guarden només en aquest dispositiu.' })}
          </Text>
        }
      />
    </MainContainer>
  )
}
