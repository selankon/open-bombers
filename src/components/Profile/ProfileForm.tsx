import {
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  Skeleton,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PalettePicker } from '~components/Settings/PalettePicker'
import { PERFIL } from '~utils/constants'
import { ImatgeData } from '~utils/images'
import { AvatarPickButton, FotoButtons, useFotoInput } from './FotoInput'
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
  const rootRef = useRef<HTMLDivElement>(null)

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

  const savePickedFoto = async (foto: ImatgeData) => {
    await save({ foto })
    toast({ title: t('perfil.foto_saved', { defaultValue: 'Foto actualitzada' }), status: 'success', duration: 3000 })
  }
  const foto = useFotoInput({ onFoto: savePickedFoto, rootRef, isDisabled: isLoading || isPending })
  const isBusy = isLoading || isPending || foto.isReading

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
    <Stack spacing={6} ref={rootRef}>
      {/* The whole row takes a dropped picture; the avatar shows it */}
      <Flex
        direction={{ base: 'column', sm: 'row' }}
        align={{ base: 'stretch', sm: 'center' }}
        gap={{ base: 4, sm: 6 }}
        {...foto.dropProps}
      >
        <Flex align='center' gap={4}>
          <AvatarPickButton
            perfil={perfil}
            isOver={foto.isOver}
            isReading={foto.isReading}
            isLoading={isLoading}
            isDisabled={isBusy}
            onClick={foto.openFile}
          />
          <Stack spacing={2} display={{ base: 'flex', sm: 'none' }}>
            <FotoButtons
              hasFoto={!!perfil?.foto}
              isDisabled={isBusy}
              onPick={foto.openFile}
              onCamera={foto.openCamera}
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
              onPick={foto.openFile}
              onCamera={foto.openCamera}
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
        {foto.inputs}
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
