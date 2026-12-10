import { Box, Button, Flex, Icon, SkeletonCircle, Spinner, useToast } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { ChangeEvent, DragEvent, RefObject, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { PaletteId } from '~theme/palettes'
import { PERFIL } from '~utils/constants'
import { ImatgeData, imageFromData, squareImage } from '~utils/images'
import { ProfileAvatar } from './ProfileAvatar'
import { PerfilState } from './types'

/**
 * Picking a profile picture: choose a file, take a selfie, paste it or drop it (like the pictures of Memòria).
 * The picture is cropped square and made small before `onFoto` gets it.
 * `rootRef` is the element of the form: pasting only counts when no other dialog is in front of it.
 */
export const useFotoInput = ({
  onFoto,
  rootRef,
  isDisabled,
}: {
  onFoto: (foto: ImatgeData) => void | Promise<void>
  rootRef: RefObject<HTMLElement>
  isDisabled?: boolean
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [isReading, setIsReading] = useState(false)
  const [isOver, setIsOver] = useState(false)

  const pick = async (file: Blob | null | undefined) => {
    if (!file || isDisabled) return
    setIsReading(true)
    try {
      await onFoto(await squareImage(file, PERFIL.FOTO_PX, PERFIL.FOTO_QUALITY))
    } catch {
      toast({
        title: t('perfil.foto_error', { defaultValue: 'No s’ha pogut posar la foto' }),
        description: t('perfil.foto_error_desc', { defaultValue: 'Prova amb una altra imatge (JPG, PNG o WebP).' }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    } finally {
      setIsReading(false)
    }
  }

  // Latest pick for the paste listener, which is added once
  const pickRef = useRef(pick)
  pickRef.current = pick

  // Paste a picture from the clipboard while the form is on screen, unless another dialog is in front of it
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const dialog = (e.target as Element | null)?.closest?.('[role="dialog"], [role="alertdialog"]')
      if (dialog && !(rootRef.current && dialog.contains(rootRef.current))) return
      const file = imageFromData(e.clipboardData)
      if (!file) return
      e.preventDefault()
      pickRef.current(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [rootRef])

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    pick(e.target.files?.[0])
    e.target.value = ''
  }

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      setIsOver(true)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOver(false)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      setIsOver(false)
      pick(imageFromData(e.dataTransfer))
    },
  }

  const inputs = (
    <>
      <input ref={fileRef} type='file' accept='image/*' hidden onChange={onInput} />
      <input ref={cameraRef} type='file' accept='image/*' capture='user' hidden onChange={onInput} />
    </>
  )

  return {
    inputs,
    dropProps,
    isReading,
    isOver,
    openFile: () => fileRef.current?.click(),
    openCamera: () => cameraRef.current?.click(),
  }
}

/** The big avatar of a profile form: tap it to pick a picture, it grows while a picture is dragged over */
export const AvatarPickButton = ({
  perfil,
  palette,
  isOver,
  isReading,
  isLoading,
  isDisabled,
  onClick,
}: {
  perfil?: PerfilState
  // Color of a profile that isn't the active one yet (a new profile)
  palette?: PaletteId
  isOver: boolean
  isReading: boolean
  isLoading?: boolean
  isDisabled?: boolean
  onClick: () => void
}) => {
  const { t } = useTranslation()
  return (
    <SkeletonCircle size='20' isLoaded={!isLoading} flexShrink={0}>
      <Box
        as={motion.button}
        type='button'
        position='relative'
        display='block'
        borderRadius='full'
        onClick={onClick}
        disabled={isDisabled}
        aria-label={t('perfil.foto_pick', { defaultValue: 'Tria una foto de perfil' })}
        animate={{ scale: isOver ? 1.06 : 1 }}
        whileTap={{ scale: PRESS_SCALE }}
        // @ts-ignore framer-motion transition prop through Chakra
        transition={spring.snappy}
        outline='2px dashed'
        outlineColor={isOver ? 'accent' : 'transparent'}
        outlineOffset='3px'
        _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '3px' }}
      >
        <ProfileAvatar perfil={perfil} palette={palette} boxSize={20} fontSize='2xl' />
        {isReading && (
          <Flex position='absolute' inset={0} align='center' justify='center' borderRadius='full' bg='surfaceGlass'>
            <Spinner color='accent' thickness='3px' />
          </Flex>
        )}
      </Box>
    </SkeletonCircle>
  )
}

/** Choose / take / remove buttons of the profile picture */
export const FotoButtons = ({
  hasFoto,
  isDisabled,
  onPick,
  onCamera,
  onRemove,
}: {
  hasFoto: boolean
  isDisabled: boolean
  onPick: () => void
  onCamera: () => void
  onRemove: () => void
}) => {
  const { t } = useTranslation()
  return (
    <>
      <Button
        variant='outline'
        colorScheme='gray'
        leftIcon={<Icon as={icons.upload} />}
        onClick={onPick}
        isDisabled={isDisabled}
      >
        {hasFoto
          ? t('perfil.foto_change', { defaultValue: 'Canvia la foto' })
          : t('perfil.foto_add', { defaultValue: 'Posa una foto' })}
      </Button>
      {/* Phones open the front camera; desktops pick files above */}
      <Button
        variant='outline'
        colorScheme='gray'
        leftIcon={<Icon as={icons.camera} />}
        onClick={onCamera}
        isDisabled={isDisabled}
        display={{ base: 'inline-flex', md: 'none' }}
      >
        {t('perfil.foto_camera', { defaultValue: 'Fes-te una foto' })}
      </Button>
      {hasFoto && (
        <Button variant='ghost' colorScheme='gray' onClick={onRemove} isDisabled={isDisabled}>
          {t('perfil.foto_remove', { defaultValue: 'Treu la foto' })}
        </Button>
      )}
    </>
  )
}
