import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Icon,
  IconButton,
  Input,
  Skeleton,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import { ca } from 'date-fns/locale/ca'
import { FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { DeviceEntry } from '~src/services/sync/devices'
import { icons } from '~theme/icons'
import { SYNC } from '~utils/constants'
import { useSync } from './SyncContext'
import { errorCodeOf, useSyncLabels } from './useSyncLabels'

const DAY_MS = 24 * 60 * 60 * 1000

const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ca })

/**
 * The devices connected to the same cloud: name, last sync, rename this one, remove old ones from the list
 */
export const DevicesList = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const sync = useSync()
  const { errorText } = useSyncLabels()
  const [editing, setEditing] = useState(false)
  const [nom, setNom] = useState('')
  const [toRemove, setToRemove] = useState<DeviceEntry | null>(null)

  const ready = sync.connected && !['reauth', 'bad_key', 'first_sync'].includes(sync.status.phase)
  // Read again after every sync, so new devices and last syncs show up
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['sync', 'devices', sync.status.last_sync],
    queryFn: () => sync.listDevices(),
    enabled: ready && !!sync.status.last_sync,
    retry: false,
  })

  const errorToast = (title: string, e: unknown) =>
    toast({ title, description: errorText(errorCodeOf(e) as never), status: 'error', duration: 5000, isClosable: true })

  const rename = useMutation({
    mutationFn: (value: string) => sync.renameDevice(value),
    onSuccess: () => {
      setEditing(false)
      void refetch()
      toast({ title: t('sync.devices.renamed', { defaultValue: 'Nom canviat' }), status: 'success', duration: 3000 })
    },
    onError: (e) => errorToast(t('sync.devices.rename_error', { defaultValue: "No s'ha pogut canviar el nom" }), e),
  })

  const remove = useMutation({
    mutationFn: (device: DeviceEntry) => sync.removeDevice(device.path),
    onSuccess: () => {
      setToRemove(null)
      void refetch()
      toast({
        title: t('sync.devices.removed', { defaultValue: 'Tret de la llista' }),
        status: 'success',
        duration: 3000,
      })
    },
    onError: (e) =>
      errorToast(t('sync.devices.remove_error', { defaultValue: "No s'ha pogut treure de la llista" }), e),
  })

  const startEditing = () => {
    setNom(sync.deviceName)
    setEditing(true)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    rename.mutate(nom)
  }

  if (!ready) return null

  const devices = data ?? []

  return (
    <Box>
      <Flex align='center' gap={2} mb={2}>
        <Heading size='xs'>{t('sync.devices.title', { defaultValue: 'Dispositius connectats' })}</Heading>
        {data && (
          <Badge borderRadius='full' px={2} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {devices.length}
          </Badge>
        )}
      </Flex>

      {(isLoading || !sync.status.last_sync) && !isError && (
        <Stack spacing={2}>
          <Skeleton h={12} borderRadius='md' />
          <Skeleton h={12} borderRadius='md' />
        </Stack>
      )}

      {isError && (
        <Flex gap={3} align='center' wrap='wrap'>
          <Text fontSize='sm' color='textMuted'>
            {t('sync.devices.error', {
              defaultValue:
                "No s'ha pogut carregar la llista de dispositius. Ho sentim: torna-ho a provar d'aquí a una estona.",
            })}
          </Text>
          <Button size='sm' variant='outline' colorScheme='gray' onClick={() => refetch()} isLoading={isRefetching}>
            {t('sync.devices.retry', { defaultValue: 'Tornar-ho a provar' })}
          </Button>
        </Flex>
      )}

      {data && (
        <Stack spacing={2}>
          {devices.map((device) => {
            const last = device.actual ? (sync.status.last_sync ?? device.darrera_sync) : device.darrera_sync
            const stale = Date.now() - Date.parse(last) > SYNC.DEVICE_STALE_DAYS * DAY_MS
            return (
              <Flex
                key={device.path}
                gap={3}
                align='center'
                p={3}
                borderRadius='md'
                bg='surfaceMuted'
                opacity={stale ? 0.6 : 1}
              >
                <Icon as={icons.pair} boxSize={5} color={device.actual ? 'accent' : 'textMuted'} flexShrink={0} />
                <Box flex={1} minW={0}>
                  {device.actual && editing ? (
                    <Flex as='form' onSubmit={submit} gap={2}>
                      <Input
                        size='sm'
                        borderRadius='sm'
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        maxLength={40}
                        autoFocus
                        aria-label={t('sync.devices.name_label', { defaultValue: "Nom d'aquest dispositiu" })}
                      />
                      <Button size='sm' type='submit' isLoading={rename.isPending}>
                        {t('sync.devices.save', { defaultValue: 'Desar' })}
                      </Button>
                      <Button size='sm' variant='ghost' colorScheme='gray' onClick={() => setEditing(false)}>
                        {t('common.cancel', { defaultValue: 'Cancel·lar' })}
                      </Button>
                    </Flex>
                  ) : (
                    <Flex align='center' gap={2} wrap='wrap'>
                      <Text fontSize='sm' fontWeight={600} noOfLines={1}>
                        {device.actual ? sync.deviceName : device.nom}
                      </Text>
                      {device.actual && (
                        <Badge colorScheme='primary' borderRadius='full' px={2} fontSize='2xs'>
                          {t('sync.devices.this', { defaultValue: 'Aquest dispositiu' })}
                        </Badge>
                      )}
                    </Flex>
                  )}
                  <Text fontSize='xs' color='textMuted' sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {stale
                      ? t('sync.devices.stale', {
                          defaultValue: 'Fa temps que no sincronitza (últim cop {{ when }})',
                          when: ago(last),
                        })
                      : t('sync.devices.last', { defaultValue: 'Última sincronització {{ when }}', when: ago(last) })}
                  </Text>
                </Box>
                {device.actual ? (
                  !editing && (
                    <IconButton
                      size='sm'
                      variant='ghost'
                      colorScheme='gray'
                      icon={<icons.edit />}
                      onClick={startEditing}
                      aria-label={t('sync.devices.rename', { defaultValue: "Canviar el nom d'aquest dispositiu" })}
                    />
                  )
                ) : (
                  <IconButton
                    size='sm'
                    variant='ghost'
                    colorScheme='gray'
                    icon={<icons.delete />}
                    onClick={() => setToRemove(device)}
                    aria-label={t('sync.devices.remove', {
                      defaultValue: 'Treure {{ name }} de la llista',
                      name: device.nom,
                    })}
                  />
                )}
              </Flex>
            )
          })}
          <Text fontSize='xs' color='textMuted'>
            {t('sync.devices.note', {
              defaultValue:
                "Cada dispositiu s'hi apunta quan sincronitza. Per desconnectar de debò un dispositiu perdut, fes servir «Desconnectar tots els dispositius» i torna a emparellar els teus.",
            })}
          </Text>
        </Stack>
      )}

      <ConfirmDialog
        isOpen={!!toRemove}
        onClose={() => setToRemove(null)}
        title={t('sync.devices.remove_title', { defaultValue: 'Treure de la llista?' })}
        body={t('sync.devices.remove_body', {
          defaultValue:
            '«{{ name }}» desapareixerà de la llista, però no es desconnecta: si torna a sincronitzar, hi tornarà a sortir. Per desconnectar-lo de debò, fes servir «Desconnectar tots els dispositius» i torna a emparellar els teus.',
          name: toRemove?.nom ?? '',
        })}
        confirmLabel={t('sync.devices.remove_confirm', { defaultValue: 'Treure de la llista' })}
        onConfirm={() => toRemove && remove.mutate(toRemove)}
        isLoading={remove.isPending}
        isDestructive
      />
    </Box>
  )
}
