import { Box, Button, Icon, Text, VStack } from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'

type QrScannerProps = {
  // Called once with the text of the first QR code found
  onResult: (text: string) => void
  onCancel: () => void
}

// Native detector (Chromium, Safari 17+ on some devices); jsQR is the fallback everywhere else
type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorConstructor = new (options: { formats: string[] }) => Detector

export const canScanQr = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/**
 * Reads a QR code with the camera (the back one on phones)
 */
export const QrScanner = ({ onResult, onCancel }: QrScannerProps) => {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<'denied' | 'unavailable' | null>(null)
  const done = useRef(false)
  const resultRef = useRef(onResult)
  resultRef.current = onResult

  // Open the camera and look for a code on every frame until one is found
  useEffect(() => {
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      } catch (e) {
        setError((e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unavailable')
        return
      }
      if (stopped || !video.current) return stream.getTracks().forEach((tr) => tr.stop())
      video.current.srcObject = stream
      await video.current.play().catch(() => undefined)

      const Native = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector
      const detector = Native ? new Native({ formats: ['qr_code'] }) : null
      const jsQR = detector ? null : (await import('jsqr')).default

      const tick = async () => {
        if (stopped || done.current || !video.current) return
        const v = video.current
        if (v.readyState >= v.HAVE_ENOUGH_DATA && ctx) {
          let text: string | null = null
          if (detector) {
            text = (await detector.detect(v).catch(() => []))[0]?.rawValue ?? null
          } else if (jsQR) {
            canvas.width = v.videoWidth
            canvas.height = v.videoHeight
            ctx.drawImage(v, 0, 0)
            const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
            text = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data ?? null
          }
          if (text && !done.current) {
            done.current = true
            navigator.vibrate?.(30)
            resultRef.current(text)
            return
          }
        }
        frame = requestAnimationFrame(() => void tick())
      }
      frame = requestAnimationFrame(() => void tick())
    }
    void start()

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [])

  if (error) {
    return (
      <VStack spacing={3} py={6} textAlign='center'>
        <Icon as={icons.camera} boxSize={8} color='textMuted' />
        <Text fontSize='sm' color='textMuted' maxW='sm'>
          {error === 'denied'
            ? t('sync.scan.denied', {
                defaultValue:
                  'No tenim permís per fer servir la càmera. Pots donar-lo a la configuració del navegador, o enganxar el codi a mà.',
              })
            : t('sync.scan.unavailable', {
                defaultValue: "No s'ha pogut obrir la càmera. Enganxa el codi a mà.",
              })}
        </Text>
        <Button size='sm' variant='outline' colorScheme='gray' onClick={onCancel}>
          {t('sync.scan.back', { defaultValue: 'Enganxar el codi' })}
        </Button>
      </VStack>
    )
  }

  return (
    <VStack spacing={3}>
      <Box w='full' maxW='sm' mx='auto' borderRadius='md' overflow='hidden' bg='surfaceMuted' sx={{ aspectRatio: '1' }}>
        <Box
          as='video'
          ref={video}
          muted
          playsInline
          w='full'
          h='full'
          objectFit='cover'
          aria-label={t('sync.scan.video', { defaultValue: 'Imatge de la càmera' })}
        />
      </Box>
      <Text fontSize='sm' color='textMuted' textAlign='center'>
        {t('sync.scan.hint', { defaultValue: "Apunta la càmera al codi QR de l'altre dispositiu." })}
      </Text>
      <Button size='sm' variant='ghost' colorScheme='gray' onClick={onCancel}>
        {t('sync.scan.cancel', { defaultValue: 'Enganxar el codi a mà' })}
      </Button>
    </VStack>
  )
}
