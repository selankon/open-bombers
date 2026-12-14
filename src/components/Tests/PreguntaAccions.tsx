import { Button, Icon, IconButton, Stack, Text, Textarea, Tooltip, useDisclosure, useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SyncModal } from '~components/Sync/SyncModal'
import { proveidorById } from '~src/services/tests/registry'
import { TestProviderError } from '~src/services/tests/types'
import { icons } from '~theme/icons'
import { useAvisarError, useComptes, useDesar } from './queries'
import { PreguntaDesada } from './types'
import { useTestsLabels } from './useTestsLabels'

/**
 * Saves a question to go over it again (or forgets it)
 */
export const DesaButton = ({ pregunta, size = 'sm' }: { pregunta: PreguntaDesada; size?: 'xs' | 'sm' }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const desar = useDesar({
    onError: () =>
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('common.save_error_desc', {
          defaultValue: "No s'ha pogut desar al dispositiu. Torna-ho a provar.",
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const desada = !!pregunta.desada
  const label = desada
    ? t('tests.desades.treu', { defaultValue: 'Treu-la de les desades' })
    : t('tests.desades.desa', { defaultValue: 'Desa-la per repassar-la' })
  return (
    <Tooltip label={label} hasArrow>
      <IconButton
        aria-label={label}
        aria-pressed={desada}
        icon={<Icon as={desada ? icons.desada : icons.desar} />}
        size={size}
        variant='ghost'
        colorScheme={desada ? 'primary' : 'gray'}
        color={desada ? 'accent' : 'textMuted'}
        isLoading={desar.isPending}
        onClick={() => desar.mutate({ id: pregunta.id, valor: !desada })}
      />
    </Tooltip>
  )
}

/**
 * Tells the provider of a question that it is wrong (only providers that take reports, when connected)
 */
export const AvisaErrorButton = ({ pregunta }: { pregunta: PreguntaDesada }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { proveidorNom, errorText } = useTestsLabels()
  const { data: comptes } = useComptes()
  const modal = useDisclosure()
  const [comentari, setComentari] = useState('')
  const avisa = useAvisarError({
    onSuccess: () => {
      toast({
        title: t('tests.avisa.fet', {
          defaultValue: 'Avís enviat a {{nom}}. Gràcies!',
          nom: proveidorNom(pregunta.proveidor),
        }),
        status: 'success',
        duration: 3000,
      })
      setComentari('')
      modal.onClose()
    },
    onError: (e) =>
      toast({
        title: t('tests.avisa.error', { defaultValue: 'No s’ha pogut enviar l’avís' }),
        description: errorText(e instanceof TestProviderError ? e.code : 'unknown'),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  if (!proveidorById(pregunta.proveidor)?.avisarError || !comptes?.[pregunta.proveidor]) return null
  const nom = proveidorNom(pregunta.proveidor)
  return (
    <>
      <Button
        size='xs'
        variant='ghost'
        colorScheme='gray'
        color='textMuted'
        leftIcon={<Icon as={icons.avisaError} />}
        onClick={modal.onOpen}
      >
        {t('tests.avisa.boto', { defaultValue: 'Avisa d’un error' })}
      </Button>
      <SyncModal
        isOpen={modal.isOpen}
        onClose={modal.onClose}
        title={t('tests.avisa.title', { defaultValue: 'Avisa {{nom}} d’un error', nom })}
        footer={
          <>
            <Button variant='ghost' colorScheme='gray' onClick={modal.onClose}>
              {t('common.cancel', { defaultValue: 'Cancel·lar' })}
            </Button>
            <Button
              onClick={() => avisa.mutate({ id: pregunta.id, comentari })}
              isDisabled={!comentari.trim()}
              isLoading={avisa.isPending}
            >
              {t('tests.avisa.envia', { defaultValue: 'Envia l’avís' })}
            </Button>
          </>
        }
      >
        <Stack spacing={3}>
          <Text fontSize='sm' fontWeight={600} whiteSpace='pre-wrap'>
            {pregunta.enunciat}
          </Text>
          <Textarea
            value={comentari}
            onChange={(e) => setComentari(e.target.value)}
            placeholder={t('tests.avisa.placeholder', {
              defaultValue: 'Què hi falla? Per exemple: la resposta correcta és la C, segons l’article 12.',
            })}
            borderRadius='md'
            rows={4}
            aria-label={t('tests.avisa.comentari', { defaultValue: 'Comentari' })}
          />
          <Text fontSize='xs' color='textMuted'>
            {t('tests.avisa.desc', {
              defaultValue: 'L’avís arriba a {{nom}}, que és qui pot corregir la pregunta.',
              nom,
            })}
          </Text>
        </Stack>
      </SyncModal>
    </>
  )
}
