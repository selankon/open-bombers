import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Icon,
  Select,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { formatDistanceToNow } from 'date-fns'
import { ca } from 'date-fns/locale/ca'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { SYNC } from '~utils/constants'
import { ConnectCodeDialog } from './ConnectCodeDialog'
import { DevicesList } from './DevicesList'
import { DisconnectDialog } from './DisconnectDialog'
import { FirstSyncDialog } from './FirstSyncDialog'
import { PairingDialog } from './PairingDialog'
import { ShowKeyDialog } from './ShowKeyDialog'
import { useSync } from './SyncContext'
import { SyncPhaseIcon } from './SyncStatusIndicator'
import { errorCodeOf, useSyncLabels } from './useSyncLabels'

type Dialog = 'code' | 'pair' | 'key' | 'disconnect' | 'first' | null

// How often the "last sync" relative time is refreshed (ms)
const RELATIVE_TIME_TICK = 30_000

/**
 * Body of the "Sincronització" section of Ajustos: connect a cloud storage, its state and the device actions
 */
export const SyncPanel = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const sync = useSync()
  const { phaseInfo, errorText, providerName, providerIcon, intervalLabel } = useSyncLabels()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [, setTick] = useState(0)
  const close = () => setDialog(null)

  // Refresh the relative "last sync" time while the panel is shown
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), RELATIVE_TIME_TICK)
    return () => window.clearInterval(id)
  }, [])

  const errorToast = (title: string, e: unknown) =>
    toast({
      title,
      description: errorText(errorCodeOf(e) as never),
      status: 'error',
      duration: 5000,
      isClosable: true,
    })

  const connectDropbox = async () => {
    setIsConnecting(true)
    try {
      // Leaves the app: Dropbox sends the user back to the callback page
      await sync.connectDropbox()
    } catch (e) {
      errorToast(t('sync.connect_error', { defaultValue: 'No s’ha pogut obrir Dropbox' }), e)
      setIsConnecting(false)
    }
  }

  const syncNow = async () => {
    setIsSyncing(true)
    try {
      await sync.syncNow()
      toast({ title: t('sync.synced', { defaultValue: 'Sincronitzat' }), status: 'success', duration: 3000 })
    } catch (e) {
      errorToast(t('sync.sync_error', { defaultValue: 'No s’ha pogut sincronitzar' }), e)
    }
    setIsSyncing(false)
  }

  const dialogs = (
    <>
      <ConnectCodeDialog isOpen={dialog === 'code'} onClose={close} />
      <PairingDialog isOpen={dialog === 'pair'} onClose={close} />
      <ShowKeyDialog isOpen={dialog === 'key'} onClose={close} />
      <DisconnectDialog isOpen={dialog === 'disconnect'} onClose={close} />
      <FirstSyncDialog isOpen={dialog === 'first'} onClose={close} />
    </>
  )

  if (!sync.connected) {
    return (
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.intro', {
            defaultValue:
              'Fes servir les teves dades a tots els teus dispositius. Cada persona connecta el seu propi espai al núvol, i les dades es xifren abans de sortir del dispositiu: el servei només veu dades il·legibles.',
          })}
        </Text>
        <Flex gap={2} wrap='wrap'>
          {sync.dropboxAvailable && (
            <Button leftIcon={<icons.dropbox />} onClick={connectDropbox} isLoading={isConnecting}>
              {t('sync.connect_dropbox', { defaultValue: 'Connectar amb Dropbox' })}
            </Button>
          )}
          <Button variant='outline' colorScheme='gray' leftIcon={<icons.pair />} onClick={() => setDialog('code')}>
            {t('sync.connect_code', { defaultValue: 'Connectar amb un codi' })}
          </Button>
        </Flex>
        <Text fontSize='xs' color='textMuted'>
          {sync.dropboxAvailable
            ? t('sync.code_hint', {
                defaultValue:
                  'Si ja sincronitzes en un altre dispositiu, fes servir «Connectar amb un codi» per fer servir el mateix núvol i la mateixa clau.',
              })
            : t('sync.no_dropbox', {
                defaultValue:
                  'Aquesta versió de l’app no té Dropbox configurat. Pots connectar-te amb el codi d’un dispositiu que ja sincronitzi.',
              })}
        </Text>
        {dialogs}
      </Stack>
    )
  }

  const { status } = sync
  const info = phaseInfo(status.phase)
  const ProviderIcon = providerIcon(sync.provider)
  const lastSync = status.last_sync
    ? t('sync.last_sync', {
        defaultValue: 'Última sincronització {{ when }}',
        when: formatDistanceToNow(new Date(status.last_sync), { addSuffix: true, locale: ca }),
      })
    : t('sync.never', { defaultValue: 'Encara no s’ha sincronitzat' })

  // What went wrong and the way out, for the states that need the user
  const problem = (() => {
    switch (status.phase) {
      case 'reauth':
        return {
          text: errorText('auth'),
          action:
            sync.provider === 'dropbox' && sync.dropboxAvailable ? (
              <Button size='sm' leftIcon={<icons.dropbox />} onClick={connectDropbox} isLoading={isConnecting}>
                {t('sync.reconnect', { defaultValue: 'Tornar a connectar' })}
              </Button>
            ) : (
              <Button size='sm' leftIcon={<icons.pair />} onClick={() => setDialog('code')}>
                {t('sync.connect_code', { defaultValue: 'Connectar amb un codi' })}
              </Button>
            ),
        }
      case 'bad_key':
        return {
          text: errorText('bad_key'),
          action: (
            <Button size='sm' leftIcon={<icons.pair />} onClick={() => setDialog('code')}>
              {t('sync.connect_code', { defaultValue: 'Connectar amb un codi' })}
            </Button>
          ),
        }
      case 'error':
        return {
          text: errorText(status.error),
          action: (
            <Button size='sm' leftIcon={<icons.syncing />} onClick={syncNow} isLoading={isSyncing}>
              {t('sync.retry', { defaultValue: 'Tornar-ho a provar' })}
            </Button>
          ),
        }
      case 'offline':
        return {
          text: t('sync.offline_desc', {
            defaultValue:
              'No tens connexió. Els canvis es guarden en aquest dispositiu i se sincronitzaran en tornar-hi.',
          }),
          action: null,
        }
      case 'first_sync':
        return {
          text: t('sync.first_desc_short', {
            defaultValue: 'Aquest dispositiu i el núvol ja tenen dades. Tria com vols començar per sincronitzar.',
          }),
          action: (
            <Button size='sm' onClick={() => setDialog('first')}>
              {t('sync.first.choose', { defaultValue: 'Triar com començar' })}
            </Button>
          ),
        }
      default:
        return null
    }
  })()

  const isBlocked = ['reauth', 'bad_key', 'first_sync'].includes(status.phase)

  return (
    <Stack spacing={5}>
      <Flex gap={3} align='center' wrap='wrap'>
        <Flex boxSize={10} borderRadius='sm' bg='surfaceMuted' align='center' justify='center' flexShrink={0}>
          <Icon as={ProviderIcon} boxSize={5} color='accent' />
        </Flex>
        <Box flex={1} minW={0}>
          <Text fontWeight={700} fontSize='sm'>
            {providerName(sync.provider)}
          </Text>
          <Text fontSize='xs' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {lastSync}
          </Text>
        </Box>
        <HStack
          spacing={1.5}
          px={2.5}
          py={1}
          borderRadius='full'
          bg={info.bg}
          color={info.color}
          fontSize='xs'
          fontWeight={600}
          role='status'
          aria-live='polite'
        >
          <SyncPhaseIcon phase={status.phase} boxSize={4} />
          <Text>{info.label}</Text>
        </HStack>
      </Flex>

      {problem && (
        <Box p={3} borderRadius='md' bg={info.bg}>
          <Text fontSize='sm' color={info.color}>
            {problem.text}
          </Text>
          {problem.action && <Box mt={3}>{problem.action}</Box>}
        </Box>
      )}

      {status.phase === 'idle' && status.skipped > 0 && (
        <Text fontSize='xs' color='sync.warn'>
          {errorText('corrupt')}
        </Text>
      )}

      <Flex gap={4} wrap='wrap' align='flex-end'>
        <Button
          leftIcon={<icons.syncing />}
          onClick={syncNow}
          isLoading={isSyncing || status.phase === 'syncing'}
          isDisabled={isBlocked || status.phase === 'offline'}
        >
          {t('sync.sync_now', { defaultValue: 'Sincronitzar ara' })}
        </Button>
        <FormControl w='auto'>
          <FormLabel fontSize='xs' color='textMuted' mb={1}>
            {t('sync.interval.label', { defaultValue: 'Sincronització automàtica' })}
          </FormLabel>
          <Select
            size='sm'
            borderRadius='sm'
            value={sync.interval_min}
            onChange={(e) => sync.setIntervalMin(Number(e.target.value))}
          >
            {SYNC.INTERVAL_CHOICES_MIN.map((min) => (
              <option key={min} value={min}>
                {intervalLabel(min)}
              </option>
            ))}
          </Select>
        </FormControl>
      </Flex>
      <Text fontSize='xs' color='textMuted' mt={-2}>
        {t('sync.when_desc', {
          defaultValue:
            'També se sincronitza en obrir l’app, en tornar-hi i uns segons després de cada canvi, sempre que l’app estigui oberta.',
        })}
      </Text>

      <DevicesList />

      <Flex gap={2} wrap='wrap'>
        <Button variant='outline' colorScheme='gray' leftIcon={<icons.pair />} onClick={() => setDialog('pair')}>
          {t('sync.pair_device', { defaultValue: 'Emparellar un altre dispositiu' })}
        </Button>
        <Button variant='outline' colorScheme='gray' leftIcon={<icons.key />} onClick={() => setDialog('key')}>
          {t('sync.show_key', { defaultValue: 'Mostrar la clau' })}
        </Button>
        <Button
          variant='ghost'
          colorScheme='gray'
          leftIcon={<icons.disconnect />}
          onClick={() => setDialog('disconnect')}
        >
          {t('sync.disconnect_open', { defaultValue: 'Desconnectar…' })}
        </Button>
      </Flex>

      {dialogs}
    </Stack>
  )
}
