import {
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PalettePicker } from '~components/Settings/PalettePicker'
import { DEFAULT_PALETTE, PaletteId } from '~theme/palettes'
import { PERFIL } from '~utils/constants'
import { ImatgeData } from '~utils/images'
import { AvatarPickButton, FotoButtons, useFotoInput } from './FotoInput'
import { useProfileSwitch } from './ProfileSwitchContext'
import { useCreateProfile, useSuggestedPalette } from './queries'
import { cleanNom } from './types'

/**
 * Creates a new, empty profile (name, picture and color) and opens it
 */
export const NewProfileModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
  <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'md' }}>
    <ModalOverlay backdropFilter='blur(2px)' />
    {/* Mounted only while open, so every time it starts empty */}
    {isOpen && <NewProfileForm onClose={onClose} />}
  </Modal>
)

const NewProfileForm = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { switchTo } = useProfileSwitch()
  const { data: suggested } = useSuggestedPalette()
  const { mutateAsync: create, isPending } = useCreateProfile()
  const [nom, setNom] = useState('')
  const [foto, setFoto] = useState<ImatgeData | null>(null)
  const [palette, setPalette] = useState<PaletteId | null>(null)
  const rootRef = useRef<HTMLFormElement>(null)
  const fotoInput = useFotoInput({ onFoto: setFoto, rootRef, isDisabled: isPending })

  // Start with a color no other profile uses
  useEffect(() => {
    if (suggested) setPalette((p) => p ?? suggested)
  }, [suggested])

  const chosenPalette = palette ?? suggested ?? DEFAULT_PALETTE
  const isValid = cleanNom(nom).length > 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isValid) return
    try {
      const id = await create({ nom: cleanNom(nom), foto, palette: chosenPalette })
      await switchTo(id)
    } catch {
      toast({
        title: t('perfil.create_error', { defaultValue: 'No s’ha pogut crear el perfil' }),
        description: t('perfil.save_error_desc', {
          defaultValue: 'Potser el dispositiu no té espai. Torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  }

  return (
    <ModalContent
      as='form'
      ref={rootRef}
      onSubmit={submit}
      borderRadius={{ base: 0, sm: 'sheet' }}
      mx={{ sm: 4 }}
      {...fotoInput.dropProps}
    >
      <ModalHeader>{t('perfil.new_title', { defaultValue: 'Nou perfil' })}</ModalHeader>
      <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
      <ModalBody>
        <Stack spacing={5}>
          <Text fontSize='sm' color='textMuted'>
            {t('perfil.new_desc', {
              defaultValue:
                'Un perfil és un espai a part, amb les seves pròpies dades i sense sincronitzar fins que tu ho activis. Ideal per a coses personals.',
            })}
          </Text>
          <Flex align='center' gap={4}>
            <AvatarPickButton
              perfil={{ nom, foto }}
              palette={chosenPalette}
              isOver={fotoInput.isOver}
              isReading={fotoInput.isReading}
              isDisabled={isPending}
              onClick={fotoInput.openFile}
            />
            <Stack spacing={2} align='flex-start'>
              <FotoButtons
                hasFoto={!!foto}
                isDisabled={isPending || fotoInput.isReading}
                onPick={fotoInput.openFile}
                onCamera={fotoInput.openCamera}
                onRemove={() => setFoto(null)}
              />
            </Stack>
            {fotoInput.inputs}
          </Flex>
          <FormControl isRequired>
            <FormLabel fontSize='sm'>{t('perfil.nom', { defaultValue: 'Nom' })}</FormLabel>
            <Input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              maxLength={PERFIL.NOM_MAX}
              placeholder={t('perfil.new_nom_placeholder', { defaultValue: 'Per exemple: Personal' })}
              autoFocus
            />
            <FormHelperText>
              {t('perfil.new_nom_help', { defaultValue: 'Pots enganxar o arrossegar una imatge per a la foto.' })}
            </FormHelperText>
          </FormControl>
          <Stack spacing={2}>
            <Text fontSize='sm' fontWeight={600}>
              {t('settings.palette', { defaultValue: 'Color principal' })}
            </Text>
            <PalettePicker value={chosenPalette} onChange={setPalette} columns={3} />
          </Stack>
        </Stack>
      </ModalBody>
      <ModalFooter pb='calc(var(--chakra-space-6) + env(safe-area-inset-bottom))'>
        <HStack spacing={2}>
          <Button variant='ghost' colorScheme='gray' onClick={onClose} isDisabled={isPending}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button type='submit' isDisabled={!isValid} isLoading={isPending}>
            {t('perfil.create', { defaultValue: 'Crea’l i obre’l' })}
          </Button>
        </HStack>
      </ModalFooter>
    </ModalContent>
  )
}
