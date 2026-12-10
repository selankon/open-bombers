import { Box, Button, Flex, Icon, Stack, Text, Textarea, useClipboard, useToast } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { QrCode } from './QrCode'
import { SyncModal } from './SyncModal'
import { useSync } from './SyncContext'

type PairingDialogProps = {
  isOpen: boolean
  onClose: () => void
}

/**
 * Shows the pairing code of this device (after a warning), to connect another device with it
 */
export const PairingDialog = ({ isOpen, onClose }: PairingDialogProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { getPairingCode } = useSync()
  const [code, setCode] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { onCopy, hasCopied, setValue } = useClipboard('')

  // Forget the code when the dialog closes, so it is never left on screen
  useEffect(() => {
    if (isOpen) return
    setCode(null)
    setValue('')
  }, [isOpen, setValue])

  const reveal = async () => {
    setIsLoading(true)
    try {
      const generated = await getPairingCode()
      setCode(generated)
      setValue(generated)
    } catch {
      toast({
        title: t('sync.pair.error_title', { defaultValue: 'No s’ha pogut generar el codi' }),
        description: t('sync.pair.error_desc', {
          defaultValue: 'Ho sentim. Torna-ho a provar d’aquí a un moment.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
    setIsLoading(false)
  }

  const copy = () => {
    onCopy()
    toast({ title: t('sync.pair.copied', { defaultValue: 'Codi copiat' }), status: 'success', duration: 3000 })
  }

  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('sync.pair.title', { defaultValue: 'Emparellar un altre dispositiu' })}
      footer={
        <Button variant='ghost' colorScheme='gray' onClick={onClose}>
          {t('common.close', { defaultValue: 'Tancar' })}
        </Button>
      }
    >
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.pair.desc', {
            defaultValue:
              'A l’altre dispositiu, obre Ajustos → Sincronització → «Connectar amb un codi» i enganxa-hi aquest codi. Quedarà connectat al mateix núvol, amb la mateixa clau.',
          })}
        </Text>
        <Flex gap={3} p={3} borderRadius='md' bg='sync.warn.bg' color='sync.warn' align='flex-start'>
          <Icon as={icons.warning} boxSize={5} mt={0.5} flexShrink={0} />
          <Text fontSize='sm'>
            {t('sync.pair.warning', {
              defaultValue:
                'Qui tingui aquest codi pot llegir i modificar les teves dades. No l’enviïs per xat ni el desis on altres el puguin veure, i vigila amb l’historial del porta-retalls.',
            })}
          </Text>
        </Flex>

        {!code ? (
          <Button alignSelf='flex-start' leftIcon={<icons.key />} onClick={reveal} isLoading={isLoading}>
            {t('sync.pair.reveal', { defaultValue: 'Mostrar el codi' })}
          </Button>
        ) : (
          <Box>
            <QrCode value={code} label={t('sync.pair.qr_label', { defaultValue: 'Codi QR d’emparellament' })} mb={3} />
            <Textarea
              value={code}
              readOnly
              fontFamily='mono'
              fontSize='xs'
              rows={4}
              borderRadius='sm'
              aria-label={t('sync.pair.code_label', { defaultValue: 'Codi d’emparellament' })}
              onFocus={(e) => e.target.select()}
            />
            <Button mt={2} size='sm' leftIcon={<icons.copy />} onClick={copy}>
              {hasCopied
                ? t('sync.pair.copied_short', { defaultValue: 'Copiat!' })
                : t('sync.pair.copy', { defaultValue: 'Copiar el codi' })}
            </Button>
          </Box>
        )}
      </Stack>
    </SyncModal>
  )
}
