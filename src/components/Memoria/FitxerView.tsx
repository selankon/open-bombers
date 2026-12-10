import {
  Box,
  Button,
  Flex,
  Heading,
  Icon,
  Image,
  SimpleGrid,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { CopiaImatgesButton } from './CopiaImatgesButton'
import { EntradaSheet } from './EntradaSheet'
import { FadeIn } from './FadeIn'
import { DESENES, encaixOf, NUMEROS, suggerimentOf, Taula, taulaOf } from './logic'
import { useFillSuggeriments, useMemoria } from './queries'
import { FitxerEntrada } from './types'

const NumeroTile = ({
  numero,
  entrada,
  taula,
  onOpen,
}: {
  numero: number
  entrada: FitxerEntrada | undefined
  taula: Taula
  onOpen: () => void
}) => {
  const { t } = useTranslation()
  const paraula = entrada?.paraula ?? ''
  const isEmpty = !entrada
  const diferent = encaixOf(paraula, numero, taula) === 'diferent'

  return (
    <Box
      as={motion.button}
      type='button'
      onClick={onOpen}
      whileTap={{ scale: PRESS_SCALE }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.snappy}
      aria-label={
        paraula
          ? t('memoria.edit_number_word', { defaultValue: '{{ numero }}: {{ paraula }}', numero, paraula })
          : t('memoria.edit_number', { defaultValue: 'Omple el {{ numero }}', numero })
      }
      w='full'
      h='full'
      display='flex'
      flexDirection='column'
      textAlign='left'
      bg={isEmpty ? 'transparent' : 'surface'}
      borderWidth='1px'
      borderStyle={isEmpty ? 'dashed' : 'solid'}
      borderColor='border'
      borderRadius='card'
      boxShadow={isEmpty ? 'none' : 'card'}
      overflow='hidden'
      _hover={{ boxShadow: 'raised', borderColor: isEmpty ? 'accent' : 'border' }}
      _focusVisible={{ boxShadow: 'outline', outline: 'none' }}
    >
      <Flex
        position='relative'
        w='full'
        sx={{ aspectRatio: '1' }}
        align='center'
        justify='center'
        bg={entrada?.imatge ? 'surfaceMuted' : 'transparent'}
      >
        {entrada?.imatge ? (
          <>
            <Image src={entrada.imatge.src} alt='' maxW='86%' maxH='86%' objectFit='contain' loading='lazy' />
            <Text
              position='absolute'
              top={1.5}
              left={1.5}
              px={1.5}
              borderRadius='full'
              bg='surface'
              boxShadow='card'
              fontSize='xs'
              fontWeight={700}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {numero}
            </Text>
          </>
        ) : (
          <Text
            fontSize='2xl'
            fontWeight={700}
            color={isEmpty ? 'textMuted' : 'textPrimary'}
            opacity={isEmpty ? 0.6 : 1}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {numero}
          </Text>
        )}
      </Flex>
      <Flex align='center' gap={1.5} px={2.5} py={2} borderTopWidth='1px' borderColor='border' minH={9}>
        <Text fontSize='sm' color={paraula ? 'textPrimary' : 'textMuted'} noOfLines={1} flex={1} minW={0}>
          {paraula || '—'}
        </Text>
        {diferent && (
          <Icon
            as={icons.warning}
            boxSize={3.5}
            color='memoria.warn'
            flexShrink={0}
            aria-label={t('memoria.tile_not_fits', { defaultValue: 'La paraula no fa aquest número' })}
          />
        )}
      </Flex>
    </Box>
  )
}

/**
 * The mental file: a word and a picture for every number from 0 to 99, grouped by tens
 */
export const FitxerView = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data, isLoading, isError, refetch } = useMemoria()
  const sheet = useDisclosure()
  const [numero, setNumero] = useState(0)
  const { mutateAsync: fill, isPending: isFilling } = useFillSuggeriments()

  const taula = useMemo(() => (data ? taulaOf(data.codi) : {}), [data])
  const stats = useMemo(() => {
    const entrades = Object.values(data?.fitxer ?? {})
    return {
      paraules: entrades.filter((e) => e.paraula.trim()).length,
      imatges: entrades.filter((e) => e.imatge).length,
    }
  }, [data])
  const senseParaula = useMemo(
    () => NUMEROS.filter((n) => !data?.fitxer[n]?.paraula.trim() && suggerimentOf(n)),
    [data]
  )

  if (isLoading) return <LoadingSpinner />
  if (isError || !data)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('memoria.fitxer_load_error', { defaultValue: 'No hem pogut obrir el fitxer mental' })}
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

  const open = (n: number) => {
    setNumero(n)
    sheet.onOpen()
  }

  const fillAll = async () => {
    try {
      const added = await fill(senseParaula)
      toast({
        title: t('memoria.filled', { defaultValue: '{{ count }} paraules afegides', count: added.length }),
        status: 'success',
        duration: 3000,
      })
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
      <Card p={{ base: 4, md: 5 }}>
        <Flex direction={{ base: 'column', md: 'row' }} gap={4} align={{ md: 'center' }} justify='space-between'>
          <Box>
            <Text fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {t('memoria.progress', {
                defaultValue: '{{ paraules }} de {{ total }} números amb paraula · {{ imatges }} amb imatge',
                paraules: stats.paraules,
                imatges: stats.imatges,
                total: NUMEROS.length,
              })}
            </Text>
            <Text color='textMuted' fontSize='sm' mt={1} maxW='2xl'>
              {t('memoria.fitxer_intro', {
                defaultValue:
                  'Per a cada número, una paraula que el faci amb el codi fonètic i una imatge ben clara. Toca un número per omplir-lo.',
              })}
            </Text>
          </Box>
          <Flex gap={2} wrap='wrap' flexShrink={0} alignSelf={{ base: 'flex-start', md: 'center' }}>
            <CopiaImatgesButton state={data} cap='fitxer' />
            {senseParaula.length > 0 && (
              <Button
                variant='outline'
                colorScheme='gray'
                leftIcon={<Icon as={icons.suggest} />}
                onClick={fillAll}
                isLoading={isFilling}
                flexShrink={0}
                alignSelf={{ base: 'flex-start', md: 'center' }}
              >
                {t('memoria.fill_suggestions', { defaultValue: 'Omple els buits amb suggeriments' })}
              </Button>
            )}
          </Flex>
        </Flex>
      </Card>

      {DESENES.map((desena, i) => (
        <Box as='section' key={desena[0]} aria-labelledby={`desena-${desena[0]}`}>
          <Heading
            id={`desena-${desena[0]}`}
            size='xs'
            color='textMuted'
            mb={3}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`${desena[0]}–${desena[desena.length - 1]}`}
          </Heading>
          <SimpleGrid columns={{ base: 3, sm: 5, lg: 10 }} spacing={{ base: 2, sm: 3 }}>
            {desena.map((n, j) => (
              <FadeIn key={n} index={i * 10 + j}>
                <NumeroTile numero={n} entrada={data.fitxer[n]} taula={taula} onOpen={() => open(n)} />
              </FadeIn>
            ))}
          </SimpleGrid>
        </Box>
      ))}

      <EntradaSheet
        isOpen={sheet.isOpen}
        numero={numero}
        fitxer={data.fitxer}
        codi={data.codi}
        taula={taula}
        onClose={sheet.onClose}
        onMove={setNumero}
      />
    </Stack>
  )
}
