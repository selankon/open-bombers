import { Button, Flex, Icon, Text, useDisclosure } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { NewProfileModal } from './NewProfileModal'

/**
 * Quiet entry point to make another profile, at the end of Ajustos: most people only ever need one
 */
export const NewProfileButton = () => {
  const { t } = useTranslation()
  const modal = useDisclosure()
  return (
    <Flex direction='column' align='center' gap={1} textAlign='center' px={4}>
      <Button variant='ghost' colorScheme='gray' leftIcon={<Icon as={icons.add} />} onClick={modal.onOpen}>
        {t('perfil.create_new', { defaultValue: 'Crea un perfil nou' })}
      </Button>
      <Text fontSize='xs' color='textMuted' maxW='md'>
        {t('perfil.create_new_desc', {
          defaultValue:
            'Un espai a part, amb les seves pròpies dades i sincronització. Per exemple, per a coses personals.',
        })}
      </Text>
      <NewProfileModal isOpen={modal.isOpen} onClose={modal.onClose} />
    </Flex>
  )
}
