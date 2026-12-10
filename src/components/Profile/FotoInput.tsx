import {
  Box,
  Button,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SkeletonCircle,
  Text,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImatgeField } from '~components/Memoria/ImatgeField'
import { PRESS_SCALE, spring } from '~theme/motion'
import { PaletteId } from '~theme/palettes'
import { PERFIL } from '~utils/constants'
import { ImatgeData, squareImage } from '~utils/images'
import { ProfileAvatar } from './ProfileAvatar'
import { PerfilState } from './types'

// Profile pictures are cropped square and kept small
const squareFoto = (file: Blob) => squareImage(file, PERFIL.FOTO_PX, PERFIL.FOTO_QUALITY)

/**
 * Dialog to set the profile picture, with the same picture field as Memòria: choose a file, take a selfie, paste it
 * or drop it, or remove it. Nothing changes until "Desar".
 */
export const FotoDialog = ({
  isOpen,
  onClose,
  value,
  onSave,
  isSaving,
}: {
  isOpen: boolean
  onClose: () => void
  value: ImatgeData | null
  onSave: (foto: ImatgeData | null) => void | Promise<void>
  isSaving?: boolean
}) => (
  <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'md' }}>
    <ModalOverlay backdropFilter='blur(2px)' />
    {/* Mounted only while open, so every time it starts from the saved picture */}
    {isOpen && <FotoDialogContent value={value} onClose={onClose} onSave={onSave} isSaving={isSaving} />}
  </Modal>
)

const FotoDialogContent = ({
  value,
  onClose,
  onSave,
  isSaving,
}: {
  value: ImatgeData | null
  onClose: () => void
  onSave: (foto: ImatgeData | null) => void | Promise<void>
  isSaving?: boolean
}) => {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<ImatgeData | null>(value)
  return (
    <ModalContent borderRadius={{ base: 0, sm: 'sheet' }} mx={{ sm: 4 }}>
      <ModalHeader>{t('perfil.foto_title', { defaultValue: 'Foto de perfil' })}</ModalHeader>
      <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
      <ModalBody>
        <ImatgeField
          value={draft}
          onChange={setDraft}
          alt={t('perfil.foto_alt', { defaultValue: 'Foto de perfil' })}
          process={squareFoto}
          capture='user'
        />
        <Text fontSize='xs' color='textMuted' mt={3}>
          {t('perfil.foto_square', { defaultValue: 'Es retalla quadrada pel centre.' })}
        </Text>
      </ModalBody>
      <ModalFooter gap={2} pb='calc(var(--chakra-space-6) + env(safe-area-inset-bottom))'>
        <Button variant='ghost' colorScheme='gray' onClick={onClose} isDisabled={isSaving}>
          {t('common.cancel', { defaultValue: 'Cancel·lar' })}
        </Button>
        <Button
          onClick={async () => {
            await onSave(draft)
            onClose()
          }}
          isLoading={isSaving}
          isDisabled={draft?.src === value?.src}
        >
          {t('common.save', { defaultValue: 'Desar' })}
        </Button>
      </ModalFooter>
    </ModalContent>
  )
}

/** The big avatar of a profile form: tap it to change the picture */
export const AvatarPickButton = ({
  perfil,
  palette,
  isLoading,
  isDisabled,
  onClick,
}: {
  perfil?: PerfilState
  // Color of a profile that isn't the active one yet (a new profile)
  palette?: PaletteId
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
        display='block'
        borderRadius='full'
        onClick={onClick}
        disabled={isDisabled}
        aria-label={t('perfil.foto_pick', { defaultValue: 'Tria una foto de perfil' })}
        whileTap={{ scale: PRESS_SCALE }}
        // @ts-ignore framer-motion transition prop through Chakra
        transition={spring.snappy}
        _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '3px' }}
      >
        <ProfileAvatar perfil={perfil} palette={palette} boxSize={20} fontSize='2xl' />
      </Box>
    </SkeletonCircle>
  )
}
