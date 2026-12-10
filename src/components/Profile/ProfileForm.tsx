import {
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Icon,
  Input,
  Skeleton,
  SkeletonCircle,
  Spinner,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PalettePicker } from '~components/Settings/PalettePicker'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { PERFIL } from '~utils/constants'
import { imageFromData, squareImage } from '~utils/images'
import { ProfileAvatar } from './ProfileAvatar'
import { usePerfil, useSavePerfil } from './queries'
import { cleanNom } from './types'

/**
 * Name, picture and accent color of the active profile
 */
export const ProfileForm = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data: perfil, isLoading } = usePerfil()
  const { mutateAsync: save, isPending } = useSavePerfil()
  const [nom, setNom] = useState('')
  const [isReading, setIsReading] = useState(false)
  const [isOver, setIsOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)

  // Show the stored name once loaded, and again when it changes from another tab or device
  useEffect(() => {
    if (perfil) setNom(perfil.nom)
  }, [perfil?.nom])

  const errorToast = (title: string, description: string) =>
    toast({ title, description, status: 'error', duration: 5000, isClosable: true })

  const saveNom = async () => {
    const next = cleanNom(nom)
    setNom(next)
    if (!perfil || next === perfil.nom) return
    try {
      await save({ nom: next })
      toast({ title: t('perfil.nom_saved', { defaultValue: 'Nom desat' }), status: 'success', duration: 3000 })
    } catch {
      errorToast(
        t('perfil.save_error', { defaultValue: 'No s’ha pogut desar' }),
        t('perfil.save_error_desc', { defaultValue: 'Potser el dispositiu no té espai. Torna-ho a provar.' })
      )
    }
  }

  const pickFoto = async (file: Blob | null | undefined) => {
    if (!file) return
    setIsReading(true)
    try {
      const foto = await squareImage(file, PERFIL.FOTO_PX, PERFIL.FOTO_QUALITY)
      await save({ foto })
      toast({ title: t('perfil.foto_saved', { defaultValue: 'Foto actualitzada' }), status: 'success', duration: 3000 })
    } catch {
      errorToast(
        t('perfil.foto_error', { defaultValue: 'No s’ha pogut posar la foto' }),
        t('perfil.foto_error_desc', { defaultValue: 'Prova amb una altra imatge (JPG, PNG o WebP).' })
      )
    } finally {
      setIsReading(false)
    }
  }

  // Latest pickFoto for the paste listener, which is added once
  const pickRef = useRef(pickFoto)
  pickRef.current = pickFoto

  // Paste a picture from the clipboard while the form is on screen (like the pictures of Memòria)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromData(e.clipboardData)
      if (!file) return
      e.preventDefault()
      pickRef.current(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    pickFoto(e.target.files?.[0])
    e.target.value = ''
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setIsOver(false)
    pickFoto(imageFromData(e.dataTransfer))
  }

  const isBusy = isLoading || isPending || isReading

  const removeFoto = async () => {
    try {
      await save({ foto: null })
      toast({ title: t('perfil.foto_removed', { defaultValue: 'Foto treta' }), status: 'success', duration: 3000 })
    } catch {
      errorToast(
        t('perfil.save_error', { defaultValue: 'No s’ha pogut desar' }),
        t('perfil.save_error_desc', { defaultValue: 'Potser el dispositiu no té espai. Torna-ho a provar.' })
      )
    }
  }

  return (
    <Stack spacing={6}>
      {/* The whole row takes a dropped picture; the avatar shows it */}
      <Flex
        direction={{ base: 'column', sm: 'row' }}
        align={{ base: 'stretch', sm: 'center' }}
        gap={{ base: 4, sm: 6 }}
        onDragOver={(e) => {
          e.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOver(false)
        }}
        onDrop={onDrop}
      >
        <Flex align='center' gap={4}>
          <SkeletonCircle size='20' isLoaded={!isLoading} flexShrink={0}>
            <Box
              as={motion.button}
              type='button'
              position='relative'
              display='block'
              borderRadius='full'
              onClick={() => fileRef.current?.click()}
              disabled={isBusy}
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
              <ProfileAvatar perfil={perfil} boxSize={20} fontSize='2xl' />
              {isReading && (
                <Flex
                  position='absolute'
                  inset={0}
                  align='center'
                  justify='center'
                  borderRadius='full'
                  bg='surfaceGlass'
                >
                  <Spinner color='accent' thickness='3px' />
                </Flex>
              )}
            </Box>
          </SkeletonCircle>
          <Stack spacing={2} display={{ base: 'flex', sm: 'none' }}>
            <FotoButtons
              hasFoto={!!perfil?.foto}
              isDisabled={isBusy}
              onPick={() => fileRef.current?.click()}
              onCamera={() => cameraRef.current?.click()}
              onRemove={removeFoto}
            />
          </Stack>
        </Flex>
        <Stack spacing={3} flex={1}>
          <Skeleton isLoaded={!isLoading} borderRadius='sm'>
            <FormControl>
              <FormLabel fontSize='sm'>{t('perfil.nom', { defaultValue: 'Nom' })}</FormLabel>
              <Input
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                onBlur={saveNom}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                maxLength={PERFIL.NOM_MAX}
                placeholder={t('perfil.nom_placeholder', { defaultValue: 'Com et diuen?' })}
                autoComplete='nickname'
              />
              <FormHelperText>
                {t('perfil.nom_help', {
                  defaultValue: 'Es veu a la barra de dalt. Si sincronitzes, arriba també als altres dispositius.',
                })}
              </FormHelperText>
            </FormControl>
          </Skeleton>
          <HStack spacing={2} display={{ base: 'none', sm: 'flex' }} wrap='wrap'>
            <FotoButtons
              hasFoto={!!perfil?.foto}
              isDisabled={isBusy}
              onPick={() => fileRef.current?.click()}
              onCamera={() => cameraRef.current?.click()}
              onRemove={removeFoto}
            />
          </HStack>
          {/* Dropping and pasting are for computers; phones get the camera button instead */}
          <Text fontSize='xs' color='textMuted' display={{ base: 'none', md: 'block' }}>
            {t('perfil.foto_hint', {
              defaultValue: 'També pots enganxar una imatge o arrossegar-la sobre la foto.',
            })}
          </Text>
        </Stack>
        <input ref={fileRef} type='file' accept='image/*' hidden onChange={onInput} />
        <input ref={cameraRef} type='file' accept='image/*' capture='user' hidden onChange={onInput} />
      </Flex>

      <Stack spacing={3}>
        <Stack spacing={1}>
          <Text fontSize='sm' fontWeight={600}>
            {t('settings.palette', { defaultValue: 'Color principal' })}
          </Text>
          <Text fontSize='sm' color='textMuted'>
            {t('perfil.palette_desc', {
              defaultValue: 'Cada perfil pot tenir el seu color, així veus d’un cop d’ull on ets.',
            })}
          </Text>
        </Stack>
        <PalettePicker />
      </Stack>
    </Stack>
  )
}

const FotoButtons = ({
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
