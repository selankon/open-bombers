import {
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Icon,
  Stack,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PairingPayload } from '~src/services/sync/types'
import { canScanQr, QrScanner } from './QrScanner'
import { SyncModal } from './SyncModal'
import { icons } from '~theme/icons'
import { useSync } from './SyncContext'
import { errorCodeOf, useSyncLabels } from './useSyncLabels'

type ConnectCodeDialogProps = {
  isOpen: boolean
  onClose: () => void
}

/**
 * Connects this device with the pairing code of another one (pasted text)
 */
export const ConnectCodeDialog = ({ isOpen, onClose }: ConnectCodeDialogProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { peekCode, connectWithCode } = useSync()
  const { pairingErrorText, errorText, providerName, providerIcon } = useSyncLabels()
  const [code, setCode] = useState('')
  const [payload, setPayload] = useState<PairingPayload | null>(null)
  // PairingError code of the pasted text
  const [codeError, setCodeError] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [scanning, setScanning] = useState(false)
  // Only the answer to the latest text counts
  const check = useRef(0)

  // Start empty every time the dialog opens
  useEffect(() => {
    if (!isOpen) return
    setCode('')
    setPayload(null)
    setCodeError(null)
    setScanning(false)
  }, [isOpen])

  // Validate the pasted code as it changes
  useEffect(() => {
    const text = code.trim()
    const id = ++check.current
    setPayload(null)
    setCodeError(null)
    if (!text) return
    peekCode(text).then(
      (p) => id === check.current && setPayload(p),
      (e) => id === check.current && setCodeError(errorCodeOf(e) ?? 'format')
    )
  }, [code, peekCode])

  const connect = async () => {
    setIsConnecting(true)
    try {
      await connectWithCode(code.trim())
      toast({
        title: t('sync.code.connected', { defaultValue: 'Dispositiu connectat' }),
        status: 'success',
        duration: 3000,
      })
      onClose()
    } catch (e) {
      const errCode = errorCodeOf(e)
      const isPairing = ['format', 'checksum', 'version', 'provider'].includes(errCode ?? '')
      toast({
        title: t('sync.code.connect_error', { defaultValue: 'No s’ha pogut connectar' }),
        description: isPairing ? pairingErrorText(errCode) : errorText(errCode as never),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
    setIsConnecting(false)
  }

  const ProviderIcon = payload ? providerIcon(payload.p) : null

  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('sync.code.title', { defaultValue: 'Connectar amb un codi' })}
      footer={
        <>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button onClick={connect} isDisabled={!payload} isLoading={isConnecting}>
            {t('sync.code.connect', { defaultValue: 'Connectar' })}
          </Button>
        </>
      }
    >
      <Stack spacing={4}>
        <Text fontSize='sm' color='textMuted'>
          {t('sync.code.desc', {
            defaultValue:
              'Al dispositiu que ja sincronitza, obre Ajustos → Sincronització → «Emparellar un altre dispositiu», copia el codi i enganxa’l aquí.',
          })}
        </Text>
        {scanning ? (
          <QrScanner
            onResult={(text) => {
              setCode(text)
              setScanning(false)
            }}
            onCancel={() => setScanning(false)}
          />
        ) : (
          canScanQr() && (
            <Button
              alignSelf='flex-start'
              variant='outline'
              colorScheme='gray'
              leftIcon={<icons.qr />}
              onClick={() => setScanning(true)}
            >
              {t('sync.code.scan', { defaultValue: 'Escanejar el codi QR' })}
            </Button>
          )
        )}
        {!scanning && (
          <FormControl isInvalid={!!codeError}>
            <FormLabel fontSize='sm'>{t('sync.code.label', { defaultValue: 'Codi d’emparellament' })}</FormLabel>
            <Textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t('sync.code.placeholder', { defaultValue: 'Enganxa aquí el codi (OBSYNC1:…)' })}
              fontFamily='mono'
              fontSize='xs'
              rows={4}
              borderRadius='sm'
              autoComplete='off'
              spellCheck={false}
            />
            {codeError && <FormErrorMessage>{pairingErrorText(codeError)}</FormErrorMessage>}
          </FormControl>
        )}
        {payload && ProviderIcon && (
          <Flex gap={3} p={3} borderRadius='md' bg='sync.ok.bg' color='sync.ok' align='center'>
            <Icon as={ProviderIcon} boxSize={5} flexShrink={0} />
            <Text fontSize='sm'>
              {t('sync.code.valid', {
                defaultValue: 'Codi correcte: es connectarà a {{ provider }}.',
                provider: providerName(payload.p),
              })}
            </Text>
          </Flex>
        )}
      </Stack>
    </SyncModal>
  )
}
