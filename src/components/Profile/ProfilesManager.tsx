import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Skeleton,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ProfileSummary } from '~src/services/profiles'
import { icons } from '~theme/icons'
import { profileName } from './names'
import { NewProfileModal } from './NewProfileModal'
import { ProfileAvatar } from './ProfileAvatar'
import { useProfileSwitch } from './ProfileSwitchContext'
import { useProfiles, useRemoveProfile } from './queries'

/**
 * Every profile of this device: open one, add one or delete one (with all its data on this device)
 */
export const ProfilesManager = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data: profiles, isLoading } = useProfiles()
  const { switchTo, switchingTo } = useProfileSwitch()
  const { mutateAsync: remove, isPending: isRemoving } = useRemoveProfile()
  const newProfile = useDisclosure()
  const [toDelete, setToDelete] = useState<ProfileSummary | null>(null)

  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await remove(toDelete.id)
      toast({
        title: t('perfil.deleted', { defaultValue: 'Perfil esborrat' }),
        status: 'success',
        duration: 3000,
      })
      setToDelete(null)
    } catch {
      toast({
        title: t('perfil.delete_error', { defaultValue: 'No s’ha pogut esborrar el perfil' }),
        description: t('perfil.delete_error_desc', {
          defaultValue: 'Ho sentim. Tanca les altres pestanyes de l’app i torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  }

  return (
    <Stack spacing={4}>
      <Stack spacing={1} mx={-2}>
        {isLoading
          ? [0, 1].map((i) => <Skeleton key={i} h={14} borderRadius='sm' />)
          : profiles?.map((p) => (
              <Flex key={p.id} align='center' gap={3} px={2} py={2} borderRadius='sm' _hover={{ bg: 'surfaceMuted' }}>
                <ProfileAvatar perfil={p.perfil} palette={p.actiu ? undefined : p.palette} size='md' />
                <Box flex={1} minW={0}>
                  <Text fontWeight={600} noOfLines={1}>
                    {profileName(t, p)}
                  </Text>
                  <HStack spacing={1} mt={0.5}>
                    {p.actiu && (
                      <Badge colorScheme='primary' borderRadius='full' fontSize='2xs'>
                        {t('perfil.badge_active', { defaultValue: 'Obert ara' })}
                      </Badge>
                    )}
                    {p.principal && (
                      <Badge colorScheme='gray' borderRadius='full' fontSize='2xs'>
                        {t('perfil.badge_main', { defaultValue: 'Principal' })}
                      </Badge>
                    )}
                  </HStack>
                </Box>
                {!p.actiu && (
                  <Button
                    variant='outline'
                    colorScheme='gray'
                    leftIcon={<Icon as={icons.switchProfile} />}
                    onClick={() => switchTo(p.id)}
                    isLoading={switchingTo === p.id}
                  >
                    {t('perfil.open', { defaultValue: 'Obre’l' })}
                  </Button>
                )}
                {!p.actiu && !p.principal && (
                  <IconButton
                    aria-label={t('perfil.delete_named', {
                      defaultValue: 'Esborra el perfil {{nom}}',
                      nom: profileName(t, p),
                    })}
                    icon={<Icon as={icons.delete} boxSize={5} />}
                    variant='ghost'
                    colorScheme='gray'
                    onClick={() => setToDelete(p)}
                  />
                )}
              </Flex>
            ))}
      </Stack>

      <Button leftIcon={<Icon as={icons.add} />} onClick={newProfile.onOpen} alignSelf='flex-start'>
        {t('perfil.add', { defaultValue: 'Afegeix un perfil' })}
      </Button>
      <Text fontSize='xs' color='textMuted'>
        {t('perfil.manager_note', {
          defaultValue:
            'Per canviar el nom o la foto d’un perfil, obre’l. El perfil principal no es pot esborrar, ni el que tens obert.',
        })}
      </Text>

      <NewProfileModal isOpen={newProfile.isOpen} onClose={newProfile.onClose} />
      <ConfirmDialog
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        isDestructive
        isLoading={isRemoving}
        onConfirm={confirmDelete}
        title={t('perfil.delete_title', {
          defaultValue: 'Esborrar «{{nom}}»?',
          nom: toDelete ? profileName(t, toDelete) : '',
        })}
        body={t('perfil.delete_body', {
          defaultValue:
            'S’esborraran d’aquest dispositiu totes les dades d’aquest perfil: planificació, repassos, mapes, memòria i recursos. Si el sincronitzaves, el que hi ha al núvol no es toca. Si no en tens una còpia, no es pot desfer.',
        })}
        confirmLabel={t('perfil.delete_confirm', { defaultValue: 'Esborra el perfil' })}
      />
    </Stack>
  )
}
