import { Box, Button, Flex, Icon, Image, Spinner, Text, useToast } from '@chakra-ui/react'
import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { MEMORIA } from '~utils/constants'
import { downscaleImage, imageFromData } from '~utils/images'
import { Imatge } from './types'

type ImatgeFieldProps = {
  value: Imatge | null
  onChange: (imatge: Imatge | null) => void
  alt: string
  // The same picture saved elsewhere (the digit in the code or in the mental file), to reuse it
  copyFrom?: { imatge: Imatge | null; label: string }
  // How a picked file becomes the picture (default: downscaled for Memòria; the profile crops it square)
  process?: (file: Blob) => Promise<Imatge>
  // Camera of the "take a photo" button on phones (default: the back one; the profile uses the front one)
  capture?: 'user' | 'environment'
}

const downscaleMemoria = (file: Blob) => downscaleImage(file, MEMORIA.IMAGE_MAX_PX, MEMORIA.IMAGE_QUALITY)

/**
 * A picture (of a digit, a number, a cliché or the profile): pick a file, take a photo, paste it or drop it.
 * While it's on screen, pasting a picture anywhere sets it.
 */
export const ImatgeField = ({
  value,
  onChange,
  alt,
  copyFrom,
  process = downscaleMemoria,
  capture = 'environment',
}: ImatgeFieldProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isOver, setIsOver] = useState(false)

  const pick = useCallback(
    async (file: Blob | null | undefined) => {
      if (!file) return
      setIsProcessing(true)
      try {
        onChange(await process(file))
      } catch {
        toast({
          title: t('memoria.image_error', { defaultValue: 'No hem pogut obrir la imatge' }),
          description: t('memoria.image_error_desc', {
            defaultValue: 'Ho sentim. Prova amb una altra imatge, per exemple en format JPG o PNG.',
          }),
          status: 'error',
          duration: 5000,
          isClosable: true,
        })
      } finally {
        setIsProcessing(false)
      }
    },
    [onChange, process, t, toast]
  )

  // Paste a picture from the clipboard while the field is on screen
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromData(e.clipboardData)
      if (!file) return
      e.preventDefault()
      pick(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [pick])

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setIsOver(false)
    pick(imageFromData(e.dataTransfer))
  }

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    pick(e.target.files?.[0])
    e.target.value = ''
  }

  return (
    <Box>
      <input ref={fileRef} type='file' accept='image/*' hidden onChange={onInput} />
      <input ref={cameraRef} type='file' accept='image/*' capture={capture} hidden onChange={onInput} />
      <Flex
        position='relative'
        h={{ base: 44, sm: 48 }}
        align='center'
        justify='center'
        borderWidth='1px'
        borderStyle={value ? 'solid' : 'dashed'}
        borderColor={isOver ? 'accent' : 'border'}
        borderRadius='md'
        bg={isOver ? 'memoria.tint' : 'surfaceMuted'}
        overflow='hidden'
        onDragOver={(e) => {
          e.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={onDrop}
      >
        {value ? (
          <Image src={value.src} alt={alt} maxH='full' maxW='full' objectFit='contain' />
        ) : (
          <Flex direction='column' align='center' gap={1} px={4} textAlign='center' color='textMuted'>
            <Icon as={icons.image} boxSize={7} />
            <Text fontSize='sm'>
              {t('memoria.image_empty', {
                defaultValue: 'Tria una imatge, enganxa-la o arrossega-la aquí',
              })}
            </Text>
          </Flex>
        )}
        {isProcessing && (
          <Flex position='absolute' inset={0} align='center' justify='center' bg='surfaceGlass'>
            <Spinner color='accent' thickness='3px' />
          </Flex>
        )}
      </Flex>
      <Flex gap={2} mt={2} wrap='wrap'>
        <Button
          variant='outline'
          colorScheme='gray'
          leftIcon={<Icon as={icons.upload} />}
          onClick={() => fileRef.current?.click()}
          isDisabled={isProcessing}
        >
          {value
            ? t('memoria.image_change', { defaultValue: 'Canvia la imatge' })
            : t('memoria.image_choose', { defaultValue: 'Tria una imatge' })}
        </Button>
        <Button
          variant='outline'
          colorScheme='gray'
          leftIcon={<Icon as={icons.camera} />}
          onClick={() => cameraRef.current?.click()}
          isDisabled={isProcessing}
          display={{ base: 'inline-flex', md: 'none' }}
        >
          {t('memoria.image_camera', { defaultValue: 'Fes una foto' })}
        </Button>
        {copyFrom?.imatge && copyFrom.imatge.src !== value?.src && (
          <Button
            variant='outline'
            colorScheme='gray'
            leftIcon={<Icon as={icons.copy} />}
            onClick={() => onChange(copyFrom.imatge)}
            isDisabled={isProcessing}
          >
            {copyFrom.label}
          </Button>
        )}
        {value && (
          <Button
            variant='ghost'
            colorScheme='gray'
            leftIcon={<Icon as={icons.delete} />}
            onClick={() => onChange(null)}
            isDisabled={isProcessing}
          >
            {t('memoria.image_remove', { defaultValue: 'Treu-la' })}
          </Button>
        )}
      </Flex>
    </Box>
  )
}
