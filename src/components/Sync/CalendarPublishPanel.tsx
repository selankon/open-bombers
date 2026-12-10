import { Box, Button, FormControl, FormHelperText, FormLabel, Stack, Switch, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { AmagarNomsSwitch, CalendarSubscribeSheet, usePublishActions } from './CalendarSubscribeSheet'
import { useCalendariPublicat } from './useCalendariPublicat'

/**
 * "Publicar com a subscripció" block of the calendar section of Ajustos
 */
export const CalendarPublishPanel = () => {
  const { t } = useTranslation()
  const cal = useCalendariPublicat()
  const { publish, unpublish } = usePublishActions(cal)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const isPublished = !!cal.url
  const isBusy = cal.publish.isPending || cal.unpublish.isPending

  return (
    <Box pt={5} mt={5} borderTopWidth='1px' borderColor='border'>
      <Text fontSize='sm' fontWeight={700} mb={1}>
        {t('sync.calendar.settings_title', { defaultValue: 'Publicar com a subscripció' })}
      </Text>
      <Text fontSize='sm' color='textMuted' mb={4}>
        {t('sync.calendar.settings_desc', {
          defaultValue:
            'En lloc d’exportar el fitxer cada vegada, l’app el desa al teu espai al núvol i te’n dona un enllaç. El teu calendari s’hi subscriu i es manté al dia sol.',
        })}
      </Text>

      {!cal.canPublish && !isPublished ? (
        <Stack spacing={3} align='flex-start'>
          <Text fontSize='sm' color='textMuted'>
            {t('sync.calendar.settings_need_sync', {
              defaultValue: 'Per fer-ho cal connectar primer un espai al núvol a «Sincronització».',
            })}
          </Text>
          <Button
            as={RouterLink}
            to={{ pathname: ROUTES.SETTINGS, hash: '#sincronitzacio' }}
            size='sm'
            variant='outline'
            colorScheme='gray'
            leftIcon={<icons.sync />}
          >
            {t('sync.calendar.go_sync', { defaultValue: 'Connectar un espai al núvol' })}
          </Button>
        </Stack>
      ) : (
        <Stack spacing={4}>
          <FormControl display='flex' alignItems='flex-start' gap={3}>
            <Switch
              id='calendari-publicat'
              mt={0.5}
              isChecked={isPublished}
              isDisabled={isBusy}
              onChange={(e) => (e.target.checked ? publish() : setIsConfirmOpen(true))}
            />
            <Box>
              <FormLabel htmlFor='calendari-publicat' mb={0} fontSize='sm'>
                {t('sync.calendar.publish_switch', { defaultValue: 'Publicar el calendari' })}
              </FormLabel>
              <FormHelperText mt={0.5} fontSize='xs' color='textMuted'>
                {cal.publish.isPending
                  ? t('sync.calendar.publishing', { defaultValue: 'Publicant…' })
                  : isPublished
                    ? t('sync.calendar.is_published', { defaultValue: 'Publicat: qui tingui l’enllaç el pot veure.' })
                    : t('sync.calendar.not_published', { defaultValue: 'No publicat.' })}
              </FormHelperText>
            </Box>
          </FormControl>
          <AmagarNomsSwitch cal={cal} />
          {cal.publish.isError && !isPublished && (
            <Box p={3} borderRadius='md' bg='sync.warn.bg'>
              <Text fontSize='sm' color='sync.warn' mb={2}>
                {t('sync.calendar.publish_failed', {
                  defaultValue: 'No hem pogut publicar el calendari. Ho sentim: torna-ho a provar.',
                })}
              </Text>
              <Button size='sm' onClick={publish} isLoading={cal.publish.isPending}>
                {t('sync.calendar.retry', { defaultValue: 'Tornar-ho a provar' })}
              </Button>
            </Box>
          )}
          {isPublished && (
            <Button
              alignSelf='flex-start'
              variant='outline'
              colorScheme='gray'
              leftIcon={<icons.link />}
              onClick={() => setIsSheetOpen(true)}
            >
              {t('sync.calendar.show_link', { defaultValue: 'Veure l’enllaç i subscriure-m’hi' })}
            </Button>
          )}
        </Stack>
      )}

      <CalendarSubscribeSheet isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)} />
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        title={t('sync.calendar.confirm_unpublish_title', { defaultValue: 'Despublicar el calendari?' })}
        body={t('sync.calendar.confirm_unpublish_body', {
          defaultValue:
            'L’enllaç deixarà de funcionar per a tots els calendaris subscrits, i el fitxer s’esborrarà del núvol. Si el tornes a publicar, tindrà un enllaç nou i t’hi hauràs de tornar a subscriure.',
        })}
        confirmLabel={t('sync.calendar.unpublish', { defaultValue: 'Despublicar' })}
        onConfirm={() => unpublish(() => setIsConfirmOpen(false))}
        isLoading={cal.unpublish.isPending}
        isDestructive
      />
    </Box>
  )
}
