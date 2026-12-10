import { Badge, Box, Button, Flex, Icon, Stack, Text, useToast } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { ComponentType, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { FirstSyncChoice } from '~src/services/sync/types'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { SyncModal } from './SyncModal'
import { useSync } from './SyncContext'
import { errorCodeOf, useSyncLabels } from './useSyncLabels'

type FirstSyncDialogProps = {
  // Controlled from the panel (to reopen it after "later"). Without props it opens by itself on first_sync.
  isOpen?: boolean
  onClose?: () => void
}

type Option = {
  choice: FirstSyncChoice
  icon: ComponentType
  title: string
  desc: string
  recommended?: boolean
}

/**
 * Both this device and the cloud have data: asks how to start (merge, keep this device, keep the cloud)
 */
export const FirstSyncDialog = ({ isOpen: controlledOpen, onClose: controlledClose }: FirstSyncDialogProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { status, resolveFirstSync } = useSync()
  const { errorText } = useSyncLabels()
  const isFirstSync = status.phase === 'first_sync'
  const [dismissed, setDismissed] = useState(false)
  const [pending, setPending] = useState<FirstSyncChoice | null>(null)
  const [confirm, setConfirm] = useState<FirstSyncChoice | null>(null)

  // Ask again the next time a first sync is waiting
  useEffect(() => {
    if (!isFirstSync) setDismissed(false)
  }, [isFirstSync])

  const isControlled = controlledOpen !== undefined
  const isOpen = isFirstSync && (isControlled ? controlledOpen : !dismissed)
  const close = () => (isControlled ? controlledClose?.() : setDismissed(true))

  const resolve = async (choice: FirstSyncChoice) => {
    setPending(choice)
    try {
      await resolveFirstSync(choice)
      toast({
        title: t('sync.first.done', { defaultValue: 'Sincronització iniciada' }),
        status: 'success',
        duration: 3000,
      })
      setConfirm(null)
      close()
    } catch (e) {
      toast({
        title: t('sync.first.error', { defaultValue: 'No s’ha pogut començar a sincronitzar' }),
        description: errorText(errorCodeOf(e) as never),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
    setPending(null)
  }

  const options: Option[] = [
    {
      choice: 'merge',
      icon: icons.syncing,
      recommended: true,
      title: t('sync.first.merge', { defaultValue: 'Combinar' }),
      desc: t('sync.first.merge_desc', {
        defaultValue:
          'Ajunta les dades d’aquest dispositiu i les del núvol. Si una mateixa cosa és diferent als dos llocs, es queda la versió més recent.',
      }),
    },
    {
      choice: 'local',
      icon: icons.upload,
      title: t('sync.first.local', { defaultValue: 'Quedar-me amb aquest dispositiu' }),
      desc: t('sync.first.local_desc', {
        defaultValue: 'Les dades del núvol se substitueixen per les d’aquest dispositiu.',
      }),
    },
    {
      choice: 'remote',
      icon: icons.download,
      title: t('sync.first.remote', { defaultValue: 'Quedar-me amb el núvol' }),
      desc: t('sync.first.remote_desc', {
        defaultValue: 'Les dades d’aquest dispositiu se substitueixen per les del núvol.',
      }),
    },
  ]

  const pick = (choice: FirstSyncChoice) => (choice === 'merge' ? resolve(choice) : setConfirm(choice))

  return (
    <>
      <SyncModal
        isOpen={isOpen && !confirm}
        onClose={close}
        title={t('sync.first.title', { defaultValue: 'Com vols començar?' })}
        footer={
          <Button variant='ghost' colorScheme='gray' onClick={close}>
            {t('sync.first.later', { defaultValue: 'Decidir-ho més tard' })}
          </Button>
        }
      >
        <Stack spacing={3}>
          <Text fontSize='sm' color='textMuted'>
            {t('sync.first.desc', {
              defaultValue:
                'Tant aquest dispositiu com el núvol ja tenen dades. Tria què vols fer abans de sincronitzar. Mentrestant, no es puja ni es baixa res.',
            })}
          </Text>
          {options.map((o) => (
            <Box
              key={o.choice}
              as={motion.button}
              type='button'
              onClick={() => pick(o.choice)}
              disabled={!!pending}
              whileTap={{ scale: PRESS_SCALE }}
              // @ts-ignore framer-motion transition prop through Chakra
              transition={spring.snappy}
              textAlign='left'
              w='full'
              p={4}
              borderRadius='card'
              borderWidth='1px'
              borderColor={o.recommended ? 'accent' : 'border'}
              bg='surface'
              _hover={{ bg: 'surfaceMuted' }}
              _disabled={{ opacity: 0.6, cursor: 'not-allowed' }}
            >
              <Flex gap={3} align='flex-start'>
                <Icon as={o.icon} boxSize={5} mt={0.5} color={o.recommended ? 'accent' : 'textMuted'} />
                <Box flex={1}>
                  <Flex gap={2} align='center' wrap='wrap'>
                    <Text fontWeight={700} fontSize='sm'>
                      {o.title}
                    </Text>
                    {o.recommended && (
                      <Badge colorScheme='primary' borderRadius='full' px={2} textTransform='none'>
                        {t('sync.first.recommended', { defaultValue: 'Recomanat' })}
                      </Badge>
                    )}
                  </Flex>
                  <Text fontSize='sm' color='textMuted' mt={1}>
                    {o.desc}
                  </Text>
                </Box>
                {pending === o.choice && <Icon as={icons.syncing} boxSize={4} color='accent' />}
              </Flex>
            </Box>
          ))}
        </Stack>
      </SyncModal>

      <ConfirmDialog
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        title={
          confirm === 'local'
            ? t('sync.first.confirm_local_title', { defaultValue: 'Substituir les dades del núvol?' })
            : t('sync.first.confirm_remote_title', { defaultValue: 'Substituir les dades d’aquest dispositiu?' })
        }
        body={
          confirm === 'local'
            ? t('sync.first.confirm_local_body', {
                defaultValue:
                  'Les dades que hi ha ara al núvol s’esborraran i s’hi pujaran les d’aquest dispositiu. Els altres dispositius connectats rebran aquestes dades. Aquesta acció no es pot desfer.',
              })
            : t('sync.first.confirm_remote_body', {
                defaultValue:
                  'Les dades d’aquest dispositiu (planificació, repassos, mapes, anotacions, memòria…) se substituiran per les del núvol. Si vols conservar-les, fes abans una còpia de seguretat. Aquesta acció no es pot desfer.',
              })
        }
        confirmLabel={t('sync.first.confirm', { defaultValue: 'Substituir' })}
        onConfirm={() => confirm && resolve(confirm)}
        isLoading={!!pending}
        isDestructive
      />
    </>
  )
}
