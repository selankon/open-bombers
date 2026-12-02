import {
  Box,
  Button,
  Flex,
  Heading,
  Icon,
  Image,
  Input,
  SimpleGrid,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { DigitSheet } from './DigitSheet'
import { FadeIn } from './FadeIn'
import { LecturaParaula } from './LecturaParaula'
import { llegeix, SO_LABEL, taulaOf } from './logic'
import { useMemoria, useResetSons } from './queries'
import { CodiDigit } from './types'

const DigitCard = ({ d, onOpen }: { d: CodiDigit; onOpen: () => void }) => {
  const { t } = useTranslation()
  return (
    <Card
      as={motion.button}
      type='button'
      onClick={onOpen}
      whileTap={{ scale: PRESS_SCALE }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.snappy}
      _hover={{ boxShadow: 'raised' }}
      _focusVisible={{ boxShadow: 'outline', outline: 'none' }}
      aria-label={t('memoria.edit_digit', { defaultValue: 'Edita el {{ digit }}', digit: d.digit })}
      textAlign='left'
      w='full'
      h='full'
      p={4}
      display='flex'
      flexDirection='column'
      gap={3}
    >
      <Flex justify='space-between' align='flex-start' gap={2} w='full'>
        <Text fontSize='4xl' fontWeight={700} lineHeight={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {d.digit}
        </Text>
        <Flex
          w={14}
          h={14}
          flexShrink={0}
          align='center'
          justify='center'
          borderRadius='sm'
          bg='surfaceMuted'
          borderWidth='1px'
          borderStyle={d.imatge ? 'solid' : 'dashed'}
          borderColor='border'
          overflow='hidden'
        >
          {d.imatge ? (
            <Image src={d.imatge.src} alt='' maxW='full' maxH='full' objectFit='contain' />
          ) : (
            <Icon as={icons.image} boxSize={5} color='textMuted' />
          )}
        </Flex>
      </Flex>
      {/* The letters are the hero: they have to stick through visual memory */}
      <Flex columnGap={{ base: 3, md: 2, lg: 4 }} rowGap={1} wrap='wrap' align='baseline'>
        {d.sons.length ? (
          d.sons.map((s) => (
            <Text
              key={s}
              fontSize={{ base: '3xl', md: '2xl', lg: '4xl' }}
              fontWeight={800}
              lineHeight={1.1}
              letterSpacing='-0.02em'
              color='accent'
            >
              {SO_LABEL[s]}
            </Text>
          ))
        ) : (
          <Text fontSize='sm' color='textMuted'>
            {t('memoria.no_sounds_digit', { defaultValue: 'Sense sons' })}
          </Text>
        )}
      </Flex>
      {d.nota && (
        <Text fontSize='sm' color='textMuted' noOfLines={2}>
          {d.nota}
        </Text>
      )}
    </Card>
  )
}

/**
 * The 10 digits of the phonetic code, with your pictures, and a tester to read any word
 */
export const CodiView = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data, isLoading, isError, refetch } = useMemoria()
  const sheet = useDisclosure()
  const [selected, setSelected] = useState<number | null>(null)
  const [prova, setProva] = useState('')
  const [isResetOpen, setIsResetOpen] = useState(false)
  const { mutateAsync: resetSons, isPending: isResetting } = useResetSons()

  const taula = useMemo(() => (data ? taulaOf(data.codi) : {}), [data])
  const lectura = useMemo(() => llegeix(prova, taula), [prova, taula])

  if (isLoading) return <LoadingSpinner />
  if (isError || !data)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('memoria.load_error', { defaultValue: 'No hem pogut obrir el codi' })}
        desc={t('memoria.load_error_desc', {
          defaultValue:
            'Pot ser que el navegador bloquegi l’emmagatzematge (per exemple, en mode privat). Torna-ho a provar.',
        })}
        action={
          <Button variant='outline' colorScheme='gray' onClick={() => refetch()}>
            {t('common.retry', { defaultValue: 'Torna-ho a provar' })}
          </Button>
        }
      />
    )

  const open = (digit: number) => {
    setSelected(digit)
    sheet.onOpen()
  }

  const confirmReset = async () => {
    try {
      await resetSons()
      setIsResetOpen(false)
      toast({ title: t('memoria.reset_done', { defaultValue: 'Codi restaurat' }), status: 'success', duration: 3000 })
    } catch {
      toast({
        title: t('memoria.save_error', { defaultValue: 'No s’ha pogut desar' }),
        description: t('memoria.save_error_desc', {
          defaultValue:
            'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure: allibera’n una mica i torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  }

  return (
    <Stack spacing={8}>
      <Box>
        <Text color='textMuted' fontSize='sm' mb={4} maxW='2xl'>
          {t('memoria.codi_intro', {
            defaultValue:
              'Cada xifra són unes consonants. Les vocals no compten, així pots fer paraules amb qualsevol número. Toca una xifra per posar-hi la teva imatge.',
          })}
        </Text>
        <SimpleGrid columns={{ base: 2, md: 5 }} spacing={{ base: 3, md: 4 }}>
          {data.codi.map((d, i) => (
            <FadeIn key={d.digit} index={i}>
              <DigitCard d={d} onOpen={() => open(d.digit)} />
            </FadeIn>
          ))}
        </SimpleGrid>
      </Box>

      <Card p={{ base: 4, md: 6 }}>
        <Heading size='sm' mb={1}>
          {t('memoria.tester_title', { defaultValue: 'Llegeix una paraula' })}
        </Heading>
        <Text color='textMuted' fontSize='sm' mb={4}>
          {t('memoria.tester_desc', {
            defaultValue: 'Escriu una paraula i mira quin número fa amb el teu codi.',
          })}
        </Text>
        <Input
          value={prova}
          onChange={(e) => setProva(e.target.value)}
          placeholder={t('memoria.tester_placeholder', { defaultValue: 'Per exemple: bombers' })}
          borderRadius='sm'
          maxW='sm'
          autoComplete='off'
          autoCapitalize='off'
          spellCheck={false}
        />
        {prova.trim() && (
          <Flex mt={4} gap={6} align='flex-end' wrap='wrap'>
            <LecturaParaula lectura={lectura.lectura} />
            <Text fontSize='3xl' fontWeight={700} lineHeight={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {lectura.digits || '—'}
            </Text>
          </Flex>
        )}
      </Card>

      <Flex justify='center'>
        <Button
          variant='ghost'
          colorScheme='gray'
          leftIcon={<Icon as={icons.reset} />}
          onClick={() => setIsResetOpen(true)}
        >
          {t('memoria.reset', { defaultValue: 'Restaura els sons originals' })}
        </Button>
      </Flex>

      <DigitSheet isOpen={sheet.isOpen} digit={selected} codi={data.codi} onClose={sheet.onClose} />
      <ConfirmDialog
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        title={t('memoria.reset_title', { defaultValue: 'Restaurar els sons?' })}
        body={t('memoria.reset_body', {
          defaultValue:
            'Cada xifra tornarà a tenir els sons del material del curs. Les teves imatges i notes es mantenen.',
        })}
        confirmLabel={t('memoria.reset_confirm', { defaultValue: 'Restaura' })}
        onConfirm={confirmReset}
        isLoading={isResetting}
      />
    </Stack>
  )
}
