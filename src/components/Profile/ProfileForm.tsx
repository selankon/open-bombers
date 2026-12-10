import {
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Icon,
  Input,
  Skeleton,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PalettePicker } from '~components/Settings/PalettePicker'
import { icons } from '~theme/icons'
import { PERFIL } from '~utils/constants'
import { ImatgeData } from '~utils/images'
import { AvatarPickButton, FotoDialog } from './FotoInput'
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
  const fotoDialog = useDisclosure()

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

  const saveFoto = async (foto: ImatgeData | null) => {
    try {
      await save({ foto })
      toast({
        title: foto
          ? t('perfil.foto_saved', { defaultValue: 'Foto actualitzada' })
          : t('perfil.foto_removed', { defaultValue: 'Foto treta' }),
        status: 'success',
        duration: 3000,
      })
    } catch {
      errorToast(
        t('perfil.save_error', { defaultValue: 'No s’ha pogut desar' }),
        t('perfil.save_error_desc', { defaultValue: 'Potser el dispositiu no té espai. Torna-ho a provar.' })
      )
    }
  }

  const fotoButton = (
    <Button
      variant='outline'
      colorScheme='gray'
      leftIcon={<Icon as={icons.image} />}
      onClick={fotoDialog.onOpen}
      isDisabled={isLoading}
      alignSelf='flex-start'
    >
      {perfil?.foto
        ? t('perfil.foto_change', { defaultValue: 'Canvia la foto' })
        : t('perfil.foto_add', { defaultValue: 'Posa una foto' })}
    </Button>
  )

  return (
    <Stack spacing={6}>
      <Flex
        direction={{ base: 'column', sm: 'row' }}
        align={{ base: 'stretch', sm: 'center' }}
        gap={{ base: 4, sm: 6 }}
      >
        <Flex align='center' gap={4}>
          <AvatarPickButton perfil={perfil} isLoading={isLoading} isDisabled={isLoading} onClick={fotoDialog.onOpen} />
          <Box display={{ base: 'block', sm: 'none' }}>{fotoButton}</Box>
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
          <Box display={{ base: 'none', sm: 'block' }}>{fotoButton}</Box>
        </Stack>
      </Flex>
      <FotoDialog
        isOpen={fotoDialog.isOpen}
        onClose={fotoDialog.onClose}
        value={perfil?.foto ?? null}
        onSave={saveFoto}
        isSaving={isPending}
      />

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
