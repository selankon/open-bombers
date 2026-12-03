import { Box, Button, Flex, Heading, Icon, Text, useDisclosure } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '~components/Layout/LayoutComponents'
import { icons } from '~theme/icons'
import { ClicheSheet } from './ClicheSheet'
import { duplicatsOf } from './cliches'
import { ImatgesView, SegmentsView } from './FraseView'
import { LectorInput } from './LectorInput'
import { Cliche, ClichesState, MemoriaState } from './types'
import { useDiccionari, useFrase } from './useFrase'

type LectorProps = {
  text: string
  onChange: (text: string) => void
  memoria: MemoriaState
  cliches: ClichesState | undefined
  // The list being looked at, where new clichés go
  llista?: string | null
}

/**
 * Reads anything you type: clichés (the longest first), numbers with the mental file and words with the
 * phonetic code. Its pictures go one after the other, and the text can be added as a cliché.
 */
export const Lector = ({ text, onChange, memoria, cliches, llista = null }: LectorProps) => {
  const { t } = useTranslation()
  const sheet = useDisclosure()
  const [selected, setSelected] = useState<Cliche | null>(null)
  const dic = useDiccionari(memoria, cliches)
  const { segments, imatges } = useFrase(text, dic)
  // What you typed is already a cliché: the button edits it
  const existing = duplicatsOf(text, cliches?.cliches ?? [])[0] ?? null

  const open = () => {
    setSelected(existing)
    sheet.onOpen()
  }

  return (
    <Card p={{ base: 4, md: 6 }}>
      <Heading size='sm' mb={1}>
        {t('memoria.reader_title', { defaultValue: 'Llegeix una paraula o un número' })}
      </Heading>
      <Text color='textMuted' fontSize='sm' mb={4} maxW='2xl'>
        {t('memoria.reader_desc_merged', {
          defaultValue:
            'Escriu paraules, números, fórmules… Els números surten amb el fitxer mental, les paraules amb el codi fonètic i els teus clichés amb la seva imatge. Toca «Afegeix» per guardar-ho com a cliché.',
        })}
      </Text>
      <Flex gap={2} align='flex-start' wrap={{ base: 'wrap', sm: 'nowrap' }}>
        <Box flex={1} minW={0} maxW='md'>
          <LectorInput text={text} onChange={onChange} cliches={cliches} dic={dic} />
        </Box>
        <Button
          leftIcon={<Icon as={existing ? icons.edit : icons.add} />}
          onClick={open}
          isDisabled={!text.trim()}
          size='md'
          flexShrink={0}
          variant={existing ? 'outline' : 'solid'}
          colorScheme={existing ? 'gray' : 'primary'}
        >
          {existing
            ? t('memoria.cliche_edit_short', { defaultValue: 'Edita el cliché' })
            : t('memoria.cliche_add', { defaultValue: 'Afegeix' })}
        </Button>
      </Flex>

      {text.trim() && (
        <Flex mt={4} gap={6} align='flex-end' wrap='wrap'>
          <SegmentsView segments={segments} />
          {imatges.length > 0 && <ImatgesView imatges={imatges} />}
        </Flex>
      )}

      <ClicheSheet
        isOpen={sheet.isOpen}
        onClose={sheet.onClose}
        cliche={selected}
        initialText={text}
        defaultLlista={llista}
        onOpenOther={setSelected}
      />
    </Card>
  )
}
