import {
  Box,
  Button,
  Checkbox,
  Code,
  FormControl,
  FormLabel,
  Input,
  Link,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react'
import { FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SyncModal } from '~components/Sync/SyncModal'
import { TestProvider, TestProviderError } from '~src/services/tests/types'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { useConnecta, useDesconnecta } from './queries'
import { useTestsLabels } from './useTestsLabels'

/**
 * Connects a provider: email and password (only the session is kept), or a pasted session code
 */
export const ConnectaModal = ({
  proveidor,
  isOpen,
  onClose,
}: {
  proveidor: TestProvider
  isOpen: boolean
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { proveidorNom, errorText } = useTestsLabels()
  const nom = proveidorNom(proveidor.id)
  const [ambToken, setAmbToken] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [enviar, setEnviar] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const connecta = useConnecta({
    onSuccess: (compte) => {
      toast({
        title: t('tests.connecta.fet', { defaultValue: 'Connectat com a {{nom}}', nom: compte.nom }),
        status: 'success',
        duration: 3000,
      })
      setPassword('')
      onClose()
    },
    onError: (e) => setError(errorText(e instanceof TestProviderError ? e.code : 'unknown')),
  })
  const potToken = !!proveidor.connectaAmbToken
  const potPassword = !!proveidor.login && !ambToken

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    connecta.mutate(
      potPassword ? { proveidor: proveidor.id, email, password, enviar } : { proveidor: proveidor.id, token, enviar }
    )
  }

  const valid = potPassword ? !!email.trim() && !!password : !!token.trim()

  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('tests.connecta.title', { defaultValue: 'Connecta {{nom}}', nom })}
      footer={
        <>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button type='submit' form='tests-connecta' isLoading={connecta.isPending} isDisabled={!valid}>
            {potPassword
              ? t('tests.connecta.inicia', { defaultValue: 'Inicia sessió' })
              : t('tests.connecta.connecta', { defaultValue: 'Connecta' })}
          </Button>
        </>
      }
    >
      <Stack as='form' id='tests-connecta' spacing={4} onSubmit={submit}>
        {potPassword ? (
          <>
            <Text fontSize='sm' color='textMuted'>
              {t('tests.connecta.desc', {
                defaultValue:
                  'Entra amb el teu compte de {{nom}}. La contrasenya només s’envia a {{nom}}: aquí només guardem la sessió, xifrada a la sincronització i mai a les còpies de seguretat.',
                nom,
              })}
            </Text>
            <FormControl isRequired>
              <FormLabel fontSize='sm'>{t('tests.connecta.email', { defaultValue: 'Correu' })}</FormLabel>
              <Input
                type='email'
                autoComplete='username'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                borderRadius='md'
              />
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize='sm'>{t('tests.connecta.password', { defaultValue: 'Contrasenya' })}</FormLabel>
              <Input
                type='password'
                autoComplete='current-password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                borderRadius='md'
              />
            </FormControl>
          </>
        ) : (
          <>
            <Text fontSize='sm' color='textMuted'>
              {t('tests.connecta.token_desc', {
                defaultValue:
                  'Si entres a {{nom}} amb Google o el correu no funciona, pots enganxar el codi de la sessió. Obre aquesta adreça amb la sessió de {{nom}} iniciada i copia el valor de «token»:',
                nom,
              })}
            </Text>
            {proveidor.id === 'optim' && (
              <Code fontSize='xs' p={2} borderRadius='sm' wordBreak='break-all'>
                {TESTS.OPTIM_API}auth.php?action=check
              </Code>
            )}
            <FormControl isRequired>
              <FormLabel fontSize='sm'>{t('tests.connecta.token', { defaultValue: 'Codi de la sessió' })}</FormLabel>
              <Input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete='off'
                spellCheck={false}
                fontFamily='mono'
                borderRadius='md'
              />
            </FormControl>
          </>
        )}
        {proveidor.capacitats.enviarResultats && (
          <Checkbox isChecked={enviar} onChange={(e) => setEnviar(e.target.checked)} alignItems='flex-start'>
            <Text fontSize='sm'>
              {t('tests.connecta.enviar', { defaultValue: 'Envia també els resultats a {{nom}}', nom })}
            </Text>
            <Text fontSize='xs' color='textMuted'>
              {t('tests.connecta.enviar_desc', {
                defaultValue: 'Així les teves estadístiques a {{nom}} també estan al dia.',
                nom,
              })}
            </Text>
          </Checkbox>
        )}
        {error && (
          <Box role='alert' fontSize='sm' color='resposta.ko' bg='resposta.ko.bg' borderRadius='md' px={3} py={2}>
            {error}
          </Box>
        )}
        {potToken && proveidor.login && (
          <Link
            as='button'
            type='button'
            fontSize='sm'
            color='accent'
            alignSelf='flex-start'
            onClick={() => {
              setError(null)
              setAmbToken((v) => !v)
            }}
          >
            {ambToken
              ? t('tests.connecta.amb_password', { defaultValue: 'Entra amb correu i contrasenya' })
              : t('tests.connecta.amb_token', { defaultValue: 'Entres amb Google? Fes servir el codi de la sessió' })}
          </Link>
        )}
        {proveidor.capacitats.noOficial && (
          <Text fontSize='xs' color='textMuted'>
            {t('tests.settings.no_oficial', {
              defaultValue: 'Integració no oficial: {{nom}} la pot canviar en qualsevol moment.',
              nom,
            })}
          </Text>
        )}
      </Stack>
    </SyncModal>
  )
}

/**
 * Disconnects a provider here only (the other devices keep it) or on every device
 */
export const DesconnectaModal = ({
  proveidor,
  isOpen,
  onClose,
}: {
  proveidor: TestProvider
  isOpen: boolean
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { proveidorNom } = useTestsLabels()
  const nom = proveidorNom(proveidor.id)
  const [pending, setPending] = useState<'aqui' | 'arreu' | null>(null)
  const desconnecta = useDesconnecta({
    onSuccess: () => {
      toast({
        title: t('tests.desconnecta.fet', { defaultValue: '{{nom}} desconnectat', nom }),
        status: 'success',
        duration: 3000,
      })
      onClose()
    },
    onSettled: () => setPending(null),
  })
  const run = (arreu: boolean) => {
    setPending(arreu ? 'arreu' : 'aqui')
    desconnecta.mutate({ proveidor: proveidor.id, arreu })
  }
  return (
    <SyncModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('tests.desconnecta.title', { defaultValue: 'Desconnecta {{nom}}', nom })}
      footer={
        <Button variant='ghost' colorScheme='gray' onClick={onClose}>
          {t('common.cancel', { defaultValue: 'Cancel·lar' })}
        </Button>
      }
    >
      <Stack spacing={5}>
        <Box>
          <Text fontSize='sm' color='textMuted' mb={3}>
            {t('tests.desconnecta.aqui_desc', {
              defaultValue:
                'Aquest dispositiu deixa de fer servir {{nom}}. Els altres dispositius el continuen tenint connectat.',
              nom,
            })}
          </Text>
          <Button
            variant='outline'
            colorScheme='gray'
            leftIcon={<icons.disconnect />}
            onClick={() => run(false)}
            isLoading={pending === 'aqui'}
            isDisabled={!!pending}
          >
            {t('tests.desconnecta.aqui', { defaultValue: 'Només aquest dispositiu' })}
          </Button>
        </Box>
        <Box>
          <Text fontSize='sm' color='textMuted' mb={3}>
            {t('tests.desconnecta.arreu_desc', {
              defaultValue:
                'Tanca la sessió a {{nom}} i la treu de tots els dispositius. Els tests que ja has fet i les estadístiques es queden.',
              nom,
            })}
          </Text>
          <Button
            colorScheme='red'
            leftIcon={<icons.disconnect />}
            onClick={() => run(true)}
            isLoading={pending === 'arreu'}
            isDisabled={!!pending}
          >
            {t('tests.desconnecta.arreu', { defaultValue: 'A tots els dispositius' })}
          </Button>
        </Box>
      </Stack>
    </SyncModal>
  )
}
