import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
} from '@chakra-ui/react'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type SyncModalProps = {
  isOpen: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  // Hide the close button and ignore clicks outside (the user must pick an option)
  isBlocking?: boolean
}

/**
 * Shell shared by the sync dialogs: a centered sheet on every size
 */
export const SyncModal = ({ isOpen, onClose, title, children, footer, isBlocking }: SyncModalProps) => {
  const { t } = useTranslation()
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      isCentered
      size={{ base: 'full', sm: 'lg' }}
      closeOnOverlayClick={!isBlocking}
      closeOnEsc={!isBlocking}
      scrollBehavior='inside'
    >
      <ModalOverlay backdropFilter='blur(2px)' />
      <ModalContent
        borderRadius={{ base: 0, sm: 'sheet' }}
        mx={{ base: 0, sm: 4 }}
        pb='env(safe-area-inset-bottom)'
        pt={{ base: 'env(safe-area-inset-top)', sm: 0 }}
      >
        <ModalHeader fontSize='lg' pr={12}>
          {title}
        </ModalHeader>
        {!isBlocking && <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />}
        <ModalBody>{children}</ModalBody>
        {footer && <ModalFooter gap={2}>{footer}</ModalFooter>}
      </ModalContent>
    </Modal>
  )
}
