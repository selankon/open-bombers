import { Box, Button, Divider, Stack, Text, useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { icons } from '~theme/icons'
import { SyncModal } from './SyncModal'
import { useSync } from './SyncContext'
import { errorCodeOf, useSyncLabels } from './useSyncLabels'

type DisconnectDialogProps = {
  isOpen: boolean
  onClose: () => void
}

type Action = 'this' | 'everywhere' | 'cloud'

/**
 * Disconnect this device, every device (revokes the credentials) or delete the cloud data
 */
export const DisconnectDialog = ({ isOpen, onClose }: DisconnectDialogProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { disconnect, deleteCloudData, provider } = useSync()
  const { errorText, providerName } = useSyncLabels()
  const [pending, setPending] = useState<Action | null>(null)
  const [confirm, setConfirm] = useState<Exclude<Action, 'this'> | null>(null)

  const run = async (action: Action) => {
    setPending(action)
    try {
      if (action === 'cloud') await deleteCloudData()
      else await disconnect(action === 'everywhere')
      toast({
        title:
          action === 'cloud'
            ? t('sync.disconnect.cloud_done', { defaultValue: 'Dades del núvol esborrades' })
            : t('sync.disconnect.done', { defaultValue: 'Dispositiu desconnectat' }),
        status: 'success',
        duration: 3000,
      })
      setConfirm(null)
      onClose()
    } catch (e) {
      toast({
        title: t('sync.disconnect.error', { defaultValue: 'No s’ha pogut completar' }),
        description: errorText(errorCodeOf(e) as never),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
    setPending(null)
  }

  const service = providerName(provider)

  return (
    <>
      <SyncModal
        isOpen={isOpen && !confirm}
        onClose={onClose}
        title={t('sync.disconnect.title', { defaultValue: 'Desconnectar' })}
        footer={
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
        }
      >
        <Stack spacing={5}>
          <Box>
            <Text fontSize='sm' color='textMuted' mb={3}>
              {t('sync.disconnect.this_desc', {
                defaultValue:
                  'Aquest dispositiu deixa de sincronitzar i oblida la clau. Les teves dades es queden en aquest dispositiu, i els altres dispositius continuen sincronitzant.',
              })}
            </Text>
            <Button
              variant='outline'
              colorScheme='gray'
              leftIcon={<icons.disconnect />}
              onClick={() => run('this')}
              isLoading={pending === 'this'}
            >
              {t('sync.disconnect.this', { defaultValue: 'Desconnectar aquest dispositiu' })}
            </Button>
          </Box>
          <Box>
            <Text fontSize='sm' color='textMuted' mb={3}>
              {t('sync.disconnect.everywhere_desc', {
                defaultValue:
                  'Revoca l’accés de l’app a {{ service }}: tots els dispositius deixen de sincronitzar i caldrà tornar-los a connectar. Les dades del núvol i les de cada dispositiu es mantenen.',
                service,
              })}
            </Text>
            <Button
              variant='outline'
              colorScheme='red'
              leftIcon={<icons.disconnect />}
              onClick={() => setConfirm('everywhere')}
            >
              {t('sync.disconnect.everywhere', { defaultValue: 'Desconnectar tots els dispositius' })}
            </Button>
          </Box>
          <Divider borderColor='border' />
          <Box>
            <Text fontSize='sm' fontWeight={700} mb={1}>
              {t('sync.disconnect.advanced', { defaultValue: 'Opcions avançades' })}
            </Text>
            <Text fontSize='sm' color='textMuted' mb={3}>
              {t('sync.disconnect.cloud_desc', {
                defaultValue:
                  'Esborra els fitxers de l’app a {{ service }}. Les dades d’aquest dispositiu no es toquen. Si altres dispositius encara sincronitzen, hi tornaran a pujar les seves.',
                service,
              })}
            </Text>
            <Button variant='outline' colorScheme='red' leftIcon={<icons.delete />} onClick={() => setConfirm('cloud')}>
              {t('sync.disconnect.cloud', { defaultValue: 'Esborrar les dades del núvol' })}
            </Button>
          </Box>
        </Stack>
      </SyncModal>

      <ConfirmDialog
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        title={
          confirm === 'cloud'
            ? t('sync.disconnect.confirm_cloud_title', { defaultValue: 'Esborrar les dades del núvol?' })
            : t('sync.disconnect.confirm_everywhere_title', { defaultValue: 'Desconnectar tots els dispositius?' })
        }
        body={
          confirm === 'cloud'
            ? t('sync.disconnect.confirm_cloud_body', {
                defaultValue:
                  'S’esborraran totes les dades de l’app a {{ service }}, també el calendari publicat. Les dades d’aquest dispositiu es mantenen. Aquesta acció no es pot desfer.',
                service,
              })
            : t('sync.disconnect.confirm_everywhere_body', {
                defaultValue:
                  'Tots els dispositius connectats deixaran de sincronitzar fins que els tornis a connectar amb un codi nou. No s’esborra cap dada.',
              })
        }
        confirmLabel={
          confirm === 'cloud'
            ? t('sync.disconnect.cloud', { defaultValue: 'Esborrar les dades del núvol' })
            : t('sync.disconnect.everywhere', { defaultValue: 'Desconnectar tots els dispositius' })
        }
        onConfirm={() => confirm && run(confirm)}
        isLoading={!!pending}
        isDestructive
      />
    </>
  )
}
