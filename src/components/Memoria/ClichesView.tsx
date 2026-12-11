import { Box, Button, Flex, Icon, SimpleGrid, Stack, Text, useDisclosure } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { Card } from '~components/Layout/LayoutComponents'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { ClicheSheet } from './ClicheSheet'
import { Diccionari, imatgesDeCliche, sortCliches } from './cliches'
import { FadeIn } from './FadeIn'
import { ClicheImatge } from './FraseView'
import { inFilter, LlistaBar, SENSE_LLISTA, useLlistaFilter } from './Llistes'
import { useCliches, useMemoria } from './queries'
import { Cliche } from './types'
import { useDiccionari } from './useFrase'

const ClicheCard = ({ cliche, dic, onOpen }: { cliche: Cliche; dic: Diccionari; onOpen: () => void }) => {
  const { t } = useTranslation()
  const imatges = useMemo(() => imatgesDeCliche(cliche, dic), [cliche, dic])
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
      aria-label={t('memoria.cliche_edit', { defaultValue: 'Edita «{{ clau }}»', clau: cliche.clau })}
      w='full'
      h='full'
      overflow='hidden'
      display='flex'
      flexDirection='column'
      textAlign='left'
    >
      <Flex w='full' sx={{ aspectRatio: '4 / 3' }} align='center' justify='center' bg='surfaceMuted'>
        {imatges.length ? (
          <ClicheImatge imatges={imatges} />
        ) : (
          <Icon as={cliche.nomes_text ? icons.lineText : icons.image} boxSize={6} color='textMuted' />
        )}
      </Flex>
      <Box px={3} py={2.5} borderTopWidth='1px' borderColor='border' w='full'>
        <Text fontSize='lg' fontWeight={800} color='accent' lineHeight='short' noOfLines={2} wordBreak='break-word'>
          {cliche.clau}
        </Text>
        {cliche.nota && (
          <Text fontSize='xs' color='textMuted' noOfLines={1} mt={0.5}>
            {cliche.nota}
          </Text>
        )}
      </Box>
    </Card>
  )
}

/**
 * Your clichés (words, symbols, numbers, formulas… with their picture), grouped in your lists
 */
export const ClichesView = () => {
  const { t } = useTranslation()
  const { data: memoria } = useMemoria()
  const { data, isLoading, isError, refetch } = useCliches()
  const dic = useDiccionari(memoria, data)
  const [filter, setFilter] = useLlistaFilter()
  const sheet = useDisclosure()
  const [selected, setSelected] = useState<Cliche | null>(null)

  const visible = useMemo(
    () => sortCliches((data?.cliches ?? []).filter((c) => inFilter(filter, c.llista_id))),
    [data, filter]
  )

  if (isLoading) return <LoadingSpinner />
  if (isError || !data)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('memoria.cliches_load_error', { defaultValue: 'No hem pogut obrir els clichés' })}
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

  const open = (c: Cliche | null) => {
    setSelected(c)
    sheet.onOpen()
  }

  const newButton = (
    <Button leftIcon={<Icon as={icons.add} />} onClick={() => open(null)} size='md'>
      {t('memoria.cliche_new', { defaultValue: 'Nou cliché' })}
    </Button>
  )

  return (
    <Stack spacing={5}>
      <Flex
        gap={4}
        justify='space-between'
        align={{ base: 'stretch', md: 'center' }}
        direction={{ base: 'column', md: 'row' }}
      >
        <Text color='textMuted' fontSize='sm' maxW='2xl'>
          {t('memoria.cliches_intro_merged', {
            defaultValue:
              'Un cliché és una imatge per a qualsevol cosa: una paraula, un símbol, un número o una fórmula. Escriu-lo al lector de dalt i toca «Afegeix». El lector els reconeix quan escrius.',
          })}
        </Text>
        {data.cliches.length > 0 && <Box flexShrink={0}>{newButton}</Box>}
      </Flex>

      {data.cliches.length === 0 ? (
        <ElementNotFound
          icon={icons.memoria}
          title={t('memoria.cliches_empty_title', { defaultValue: 'Encara no tens cap cliché' })}
          desc={t('memoria.cliches_empty_desc_merged', {
            defaultValue:
              'Escriu al lector una paraula, un símbol o una fórmula, com Ec = 1/2 m v^2, i toca «Afegeix». Agafarà les imatges del codi fonètic i del fitxer mental, o hi poses la teva. Després els agrupes en llistes.',
          })}
          action={newButton}
        />
      ) : (
        <>
          <LlistaBar llistes={data.llistes} items={data.cliches} filter={filter} onFilter={setFilter} />
          {visible.length === 0 ? (
            <ElementNotFound
              icon={icons.filter}
              title={t('memoria.list_empty_title', { defaultValue: 'Aquesta llista és buida' })}
              desc={t('memoria.list_empty_cliches2', {
                defaultValue: 'Afegeix-hi un cliché des del lector, o mou-n’hi un altre des del seu full d’edició.',
              })}
              action={newButton}
            />
          ) : (
            <SimpleGrid columns={{ base: 2, sm: 3, md: 4, lg: 6 }} spacing={{ base: 3, md: 4 }}>
              {visible.map((c, i) => (
                <FadeIn key={c.id} index={i}>
                  <ClicheCard cliche={c} dic={dic} onOpen={() => open(c)} />
                </FadeIn>
              ))}
            </SimpleGrid>
          )}
        </>
      )}

      <ClicheSheet
        isOpen={sheet.isOpen}
        onClose={sheet.onClose}
        cliche={selected}
        defaultLlista={filter && filter !== SENSE_LLISTA ? filter : null}
        onOpenOther={setSelected}
      />
    </Stack>
  )
}
