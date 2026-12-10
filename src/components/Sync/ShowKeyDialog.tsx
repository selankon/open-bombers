import { Box, Button, Flex, Icon, Stack, Text, Textarea, useClipboard, useToast } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { SyncModal } from './SyncModal'
import { useSync } from './SyncContext'

type ShowKeyDialogProps = {
  isOpen: boolean
  onClose: () => void
}

/**
 * Shows the encryption key (after a warning) so it can be kept somewhere safe
 */
export const ShowKeyDialog = ({ isOpen, onClose }: ShowKeyDialogProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { getMasterKey } = useSync()
  const [key, setKey] = useState<string | null>(null)
  const { onCopy, hasCopied, setValue } = useClipboard('')

  // Hide the key again when the dialog closes
  useEffect(() => {
    if (isOpen) return
    setKey(null)
    setValue('')
  }, [isOpen, setValue])

  const reveal = () => {
    const value = getMasterKey()
    setKey(value)
    setValue(value ?? '')
  }

  const copy = () => {
    onCopy()
    toast({ title: t('sync.key.copied', { defaultValue: 'Clau copiada' }), status: 'success', duration: 3000 })
  }

  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('sync.key.title', { defaultValue: 'Clau de xifratge' })}
      footer={
        <Button variant='ghost' colorScheme='gray' onClick={onClose}>
          {t('common.close', { defaultValue: 'Tancar' })}
        </Button>
      }
    >
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.key.desc', {
            defaultValue:
              'Les teves dades es xifren amb aquesta clau abans de sortir del dispositiu: el servei del núvol només veu dades il·legibles. Desa-la en un lloc segur (un gestor de contrasenyes, per exemple).',
          })}
        </Text>
        <Flex gap={3} p={3} borderRadius='md' bg='sync.warn.bg' color='sync.warn' align='flex-start'>
          <Icon as={icons.warning} boxSize={5} mt={0.5} flexShrink={0} />
          <Text fontSize='sm'>
            {t('sync.key.warning', {
              defaultValue:
                'Si la perds i no tens cap dispositiu connectat, les dades del núvol no es podran llegir. Les dades de cada dispositiu no es perden mai: sempre les pots tornar a pujar amb una clau nova.',
            })}
          </Text>
        </Flex>
        {!key ? (
          <Button alignSelf='flex-start' leftIcon={<icons.key />} onClick={reveal}>
            {t('sync.key.reveal', { defaultValue: 'Mostrar la clau' })}
          </Button>
        ) : (
          <Box>
            <Textarea
              value={key}
              readOnly
              fontFamily='mono'
              fontSize='sm'
              rows={2}
              borderRadius='sm'
              aria-label={t('sync.key.title', { defaultValue: 'Clau de xifratge' })}
              onFocus={(e) => e.target.select()}
            />
            <Button mt={2} size='sm' leftIcon={<icons.copy />} onClick={copy}>
              {hasCopied
                ? t('sync.pair.copied_short', { defaultValue: 'Copiat!' })
                : t('sync.key.copy', { defaultValue: 'Copiar la clau' })}
            </Button>
          </Box>
        )}
      </Stack>
    </SyncModal>
  )
}
