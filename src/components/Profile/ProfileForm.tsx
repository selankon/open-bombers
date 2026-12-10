import {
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
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { ChangeEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PalettePicker } from '~components/Settings/PalettePicker'
import { icons } from '~theme/icons'
import { PERFIL } from '~utils/constants'
import { squareImage } from '~utils/images'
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
  const fileRef = useRef<HTMLInputElement>(null)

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

  const pickFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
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
      <Flex
        direction={{ base: 'column', sm: 'row' }}
        align={{ base: 'stretch', sm: 'center' }}
        gap={{ base: 4, sm: 6 }}
      >
        <Flex align='center' gap={4}>
          <SkeletonCircle size='20' isLoaded={!isLoading} flexShrink={0}>
            <ProfileAvatar perfil={perfil} boxSize={20} fontSize='2xl' />
          </SkeletonCircle>
          <Stack spacing={2} display={{ base: 'flex', sm: 'none' }}>
            <FotoButtons
              hasFoto={!!perfil?.foto}
              isLoading={isReading}
              isDisabled={isLoading || isPending}
              onPick={() => fileRef.current?.click()}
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
          <HStack spacing={2} display={{ base: 'none', sm: 'flex' }}>
            <FotoButtons
              hasFoto={!!perfil?.foto}
              isLoading={isReading}
              isDisabled={isLoading || isPending}
              onPick={() => fileRef.current?.click()}
              onRemove={removeFoto}
            />
          </HStack>
        </Stack>
        <input ref={fileRef} type='file' accept='image/*' hidden onChange={pickFoto} />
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
  isLoading,
  isDisabled,
  onPick,
  onRemove,
}: {
  hasFoto: boolean
  isLoading: boolean
  isDisabled: boolean
  onPick: () => void
  onRemove: () => void
}) => {
  const { t } = useTranslation()
  return (
    <>
      <Button
        variant='outline'
        colorScheme='gray'
        leftIcon={<Icon as={icons.camera} />}
        onClick={onPick}
        isLoading={isLoading}
        isDisabled={isDisabled}
      >
        {hasFoto
          ? t('perfil.foto_change', { defaultValue: 'Canvia la foto' })
          : t('perfil.foto_add', { defaultValue: 'Posa una foto' })}
      </Button>
      {hasFoto && (
        <Button variant='ghost' colorScheme='gray' onClick={onRemove} isDisabled={isDisabled || isLoading}>
          {t('perfil.foto_remove', { defaultValue: 'Treu la foto' })}
        </Button>
      )}
    </>
  )
}
