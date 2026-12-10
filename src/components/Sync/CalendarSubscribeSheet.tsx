import {
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputRightElement,
  Stack,
  Switch,
  Text,
  useClipboard,
  useToast,
} from '@chakra-ui/react'
import { formatDistanceToNow } from 'date-fns'
import { ca } from 'date-fns/locale/ca'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { QrCode } from './QrCode'
import { SyncModal } from './SyncModal'
import { useSync } from './SyncContext'
import { useCalendariPublicat } from './useCalendariPublicat'

type Publicat = ReturnType<typeof useCalendariPublicat>

/**
 * Toasts of the publish / unpublish actions, shared by the sheet and the settings block
 */
export const usePublishActions = (cal: Publicat) => {
  const { t } = useTranslation()
  const toast = useToast()

  const publish = () =>
    cal.publish.mutate(undefined, {
      onSuccess: () =>
        toast({
          title: t('sync.calendar.published', { defaultValue: 'Calendari publicat' }),
          status: 'success',
          duration: 3000,
        }),
      onError: () =>
        toast({
          title: t('sync.calendar.publish_error', { defaultValue: 'No s’ha pogut publicar el calendari' }),
          description: t('sync.calendar.publish_error_desc', {
            defaultValue: 'Ho sentim. Comprova la connexió i torna-ho a provar d’aquí a un moment.',
          }),
          status: 'error',
          duration: 5000,
          isClosable: true,
        }),
    })

  const unpublish = (onDone?: () => void) =>
    cal.unpublish.mutate(undefined, {
      onSuccess: () => {
        toast({
          title: t('sync.calendar.unpublished', { defaultValue: 'Calendari despublicat' }),
          status: 'success',
          duration: 3000,
        })
        onDone?.()
      },
      onError: () =>
        toast({
          title: t('sync.calendar.unpublish_error', { defaultValue: 'No s’ha pogut despublicar el calendari' }),
          description: t('sync.calendar.unpublish_error_desc', {
            defaultValue: 'Ho sentim. L’enllaç continua actiu: torna-ho a provar d’aquí a un moment.',
          }),
          status: 'error',
          duration: 5000,
          isClosable: true,
        }),
    })

  const setAmagarNoms = (value: boolean) =>
    cal.setAmagarNoms.mutate(value, {
      onError: () =>
        toast({
          title: t('sync.calendar.names_error', { defaultValue: 'No s’ha pogut desar l’opció' }),
          description: t('sync.calendar.names_error_desc', { defaultValue: 'Ho sentim. Torna-ho a provar.' }),
          status: 'error',
          duration: 5000,
          isClosable: true,
        }),
    })

  return { publish, unpublish, setAmagarNoms }
}

/**
 * Switch "hide the names of the temes" of the published calendar
 */
export const AmagarNomsSwitch = ({ cal }: { cal: Publicat }) => {
  const { t } = useTranslation()
  const { setAmagarNoms } = usePublishActions(cal)
  return (
    <FormControl display='flex' alignItems='flex-start' gap={3}>
      <Switch
        id='calendari-amagar-noms'
        mt={0.5}
        isChecked={!!cal.publicacio?.amagar_noms}
        isDisabled={cal.setAmagarNoms.isPending}
        onChange={(e) => setAmagarNoms(e.target.checked)}
      />
      <Box>
        <FormLabel htmlFor='calendari-amagar-noms' mb={0} fontSize='sm'>
          {t('sync.calendar.hide_names', { defaultValue: 'Amagar els noms dels temes' })}
        </FormLabel>
        <FormHelperText mt={0.5} fontSize='xs' color='textMuted'>
          {t('sync.calendar.hide_names_desc', {
            defaultValue: 'Els esdeveniments diran només «Repàs», «Test» o «Estudi», sense el tema ni l’apartat.',
          })}
        </FormHelperText>
      </Box>
    </FormControl>
  )
}

type CalendarSubscribeSheetProps = {
  isOpen: boolean
  onClose: () => void
}

/**
 * Link of the published calendar and the ways to subscribe to it (spec §7.1)
 */
export const CalendarSubscribeSheet = ({ isOpen, onClose }: CalendarSubscribeSheetProps) => {
  const { t } = useTranslation()
  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('sync.calendar.sheet_title', { defaultValue: 'Subscriure’s al calendari' })}
      footer={
        <Button variant='ghost' colorScheme='gray' onClick={onClose}>
          {t('common.close', { defaultValue: 'Tancar' })}
        </Button>
      }
    >
      {/* The modal only renders its body while open, so the calendar is only built then */}
      <SubscribeContent onClose={onClose} />
    </SyncModal>
  )
}

const SubscribeContent = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const cal = useCalendariPublicat()
  const { publish } = usePublishActions(cal)
  const { onCopy, hasCopied } = useClipboard(cal.url ?? '')

  const copy = () => {
    onCopy()
    toast({ title: t('sync.calendar.copied', { defaultValue: 'Enllaç copiat' }), status: 'success', duration: 3000 })
  }

  const isPublished = !!cal.url
  const updated = cal.publicacio?.actualitzat_el
    ? formatDistanceToNow(new Date(cal.publicacio.actualitzat_el), { addSuffix: true, locale: ca })
    : null

  if (!cal.canPublish && !isPublished) {
    return (
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.calendar.need_sync', {
            defaultValue:
              'Per publicar el calendari cal tenir connectat un espai al núvol (per exemple, Dropbox). L’app hi desa el fitxer del calendari i te’n dona un enllaç per subscriure-t’hi.',
          })}
        </Text>
        <Button
          as={RouterLink}
          to={{ pathname: ROUTES.SETTINGS, hash: '#sincronitzacio' }}
          onClick={onClose}
          alignSelf='flex-start'
          leftIcon={<icons.sync />}
        >
          {t('sync.calendar.go_sync', { defaultValue: 'Connectar un espai al núvol' })}
        </Button>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.calendar.manual_alt', {
            defaultValue:
              'També pots exportar el fitxer .ics a mà i importar-lo al teu calendari, des d’Ajustos → Exportació al calendari.',
          })}
        </Text>
        <Button
          as={RouterLink}
          to={{ pathname: ROUTES.SETTINGS, hash: '#calendari' }}
          onClick={onClose}
          alignSelf='flex-start'
          variant='outline'
          colorScheme='gray'
          leftIcon={<icons.download />}
        >
          {t('sync.calendar.go_export', { defaultValue: 'Anar a l’exportació .ics' })}
        </Button>
      </Stack>
    )
  }

  if (!isPublished) {
    return (
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.calendar.publish_desc', {
            defaultValue:
              'Publica el calendari de repassos com un enllaç al qual et pots subscriure des de Google Calendar, Apple Calendar, Thunderbird… Es manté al dia sol cada vegada que l’app sincronitza.',
          })}
        </Text>
        <AmagarNomsSwitch cal={cal} />
        {cal.publish.isError && (
          <Box p={3} borderRadius='md' bg='sync.warn.bg'>
            <Text fontSize='sm' color='sync.warn'>
              {t('sync.calendar.publish_failed', {
                defaultValue: 'No hem pogut publicar el calendari. Ho sentim: torna-ho a provar.',
              })}
            </Text>
          </Box>
        )}
        <Button
          alignSelf='flex-start'
          leftIcon={<icons.calendar />}
          onClick={publish}
          isLoading={cal.publish.isPending}
        >
          {cal.publish.isError
            ? t('sync.calendar.retry', { defaultValue: 'Tornar-ho a provar' })
            : t('sync.calendar.publish', { defaultValue: 'Publicar el calendari' })}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack spacing={5}>
      <FormControl>
        <FormLabel fontSize='sm'>{t('sync.calendar.url_label', { defaultValue: 'Enllaç de subscripció' })}</FormLabel>
        <InputGroup size='md'>
          <Input
            value={cal.url ?? ''}
            readOnly
            fontFamily='mono'
            fontSize='xs'
            borderRadius='sm'
            pr={12}
            onFocus={(e) => e.target.select()}
          />
          <InputRightElement>
            <IconButton
              aria-label={t('sync.calendar.copy', { defaultValue: 'Copiar l’enllaç' })}
              icon={<Icon as={hasCopied ? icons.check : icons.copy} />}
              size='sm'
              variant='ghost'
              colorScheme='gray'
              onClick={copy}
            />
          </InputRightElement>
        </InputGroup>
        {updated && (
          <FormHelperText fontSize='xs' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {t('sync.calendar.updated', { defaultValue: 'Actualitzat {{ when }}', when: updated })}
          </FormHelperText>
        )}
      </FormControl>

      {cal.webcalUrl && (
        <Box>
          <QrCode
            value={cal.webcalUrl}
            label={t('sync.calendar.qr_label', { defaultValue: 'Codi QR per subscriure-t’hi des del mòbil' })}
            maxW='48'
          />
          <Text fontSize='xs' color='textMuted' textAlign='center' mt={2}>
            {t('sync.calendar.qr_hint', {
              defaultValue: 'Escaneja’l amb la càmera del mòbil per afegir el calendari allà.',
            })}
          </Text>
        </Box>
      )}

      <Flex gap={2} wrap='wrap'>
        {cal.googleUrl && (
          <Button as='a' href={cal.googleUrl} target='_blank' rel='noopener noreferrer' leftIcon={<icons.external />}>
            {t('sync.calendar.add_google', { defaultValue: 'Afegir a Google Calendar' })}
          </Button>
        )}
        {cal.webcalUrl && (
          <Button as='a' href={cal.webcalUrl} variant='outline' colorScheme='gray' leftIcon={<icons.calendar />}>
            {t('sync.calendar.open_device', { defaultValue: 'Obrir al calendari del dispositiu' })}
          </Button>
        )}
      </Flex>

      <Stack spacing={2}>
        <Flex gap={3} p={3} borderRadius='md' bg='surfaceMuted' align='flex-start'>
          <Icon as={icons.info} boxSize={5} mt={0.5} flexShrink={0} color='textMuted' />
          <Text fontSize='sm' color='textMuted'>
            {t('sync.calendar.refresh_note', {
              defaultValue:
                'Cada calendari decideix cada quan el torna a llegir: Google Calendar ho fa cada 12–24 hores (no es pot canviar); Apple Calendar i Thunderbird et deixen triar l’interval.',
            })}
          </Text>
        </Flex>
        <Flex gap={3} p={3} borderRadius='md' bg='sync.warn.bg' color='sync.warn' align='flex-start'>
          <Icon as={icons.warning} boxSize={5} mt={0.5} flexShrink={0} />
          <Text fontSize='sm'>
            {t('sync.calendar.public_note', {
              defaultValue:
                'Qui tingui l’enllaç pot veure el calendari. Si no vols que s’hi vegin els temes, activa «Amagar els noms dels temes».',
            })}
          </Text>
        </Flex>
      </Stack>
    </Stack>
  )
}

/**
 * Button that opens the subscription sheet (calendar header, help page)
 */
export const CalendarSubscribeButton = ({
  withLabel,
  onlyWhenSyncing,
}: {
  withLabel?: boolean
  // Hidden while no cloud storage is connected (the calendar can't be published without one)
  onlyWhenSyncing?: boolean
}) => {
  const { t } = useTranslation()
  const { connected } = useSync()
  const [isOpen, setIsOpen] = useState(false)
  const label = t('sync.calendar.subscribe', { defaultValue: 'Subscriure-t’hi' })
  if (onlyWhenSyncing && !connected) return null
  return (
    <>
      {withLabel ? (
        <Button
          size='sm'
          variant='outline'
          colorScheme='gray'
          leftIcon={<icons.calendar />}
          onClick={() => setIsOpen(true)}
        >
          {label}
        </Button>
      ) : (
        <IconButton
          aria-label={t('sync.calendar.subscribe_aria', { defaultValue: 'Subscriure’s al calendari' })}
          icon={<icons.calendar />}
          size='sm'
          variant='ghost'
          colorScheme='gray'
          onClick={() => setIsOpen(true)}
        />
      )}
      <CalendarSubscribeSheet isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
