import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Stack,
  Switch,
  Text,
  useToast,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Diccionari, imatgesDeCliche, sortCliches, sortLlistes } from './cliches'
import { renderTira } from './export/tira'
import { ImatgesView, SegmentsView } from './FraseView'
import { LectorInput } from './LectorInput'
import { inFilter, SENSE_LLISTA } from './Llistes'
import { useCliches, useMemoria } from './queries'
import { Cliche } from './types'
import { useDiccionari, useFrase } from './useFrase'

const ClicheOption = ({ cliche, dic, onPick }: { cliche: Cliche; dic: Diccionari; onPick: () => void }) => {
  const { t } = useTranslation()
  const imatges = useMemo(() => imatgesDeCliche(cliche, dic), [cliche, dic])
  return (
    <Flex
      as='button'
      type='button'
      onClick={onPick}
      w='full'
      textAlign='left'
      gap={3}
      align='center'
      px={3}
      py={2}
      borderRadius='sm'
      _hover={{ bg: 'surfaceMuted' }}
      _focusVisible={{ boxShadow: 'outline', outline: 'none' }}
    >
      <Box minW={0} flex='0 0 40%'>
        <Text fontSize='sm' fontWeight={700} noOfLines={1}>
          {cliche.clau}
        </Text>
        {cliche.nota && (
          <Text fontSize='xs' color='textMuted' noOfLines={1}>
            {cliche.nota}
          </Text>
        )}
      </Box>
      <Box flex={1} minW={0} overflow='hidden' maxH={10}>
        {!imatges.length ? (
          <Text fontSize='xs' color='textMuted'>
            {t('memoria.picker_text_only', { defaultValue: 'Només text' })}
          </Text>
        ) : (
          <ImatgesView imatges={imatges.slice(0, 8)} size='sm' />
        )}
      </Box>
    </Flex>
  )
}

/** What goes into a place that writes the text itself, apart from the pictures (a mind map) */
export interface MemoriaInsert {
  // The phrase read
  frase: string
  // Its pictures alone, on a see-through background (null when it gives none)
  imatge: Blob | null
  // The phrase is exactly this cliché
  cliche: Cliche | null
  // The text and the description (of the cliché) go under the pictures
  ambText: boolean
  ambNota: boolean
}

type MemoriaPickerProps = {
  isOpen: boolean
  onClose: () => void
  // Receives the phrase as one picture
  onInsert: (blob: Blob) => void | Promise<void>
  // Used instead of onInsert when given
  onInsertMemoria?: (p: MemoriaInsert) => void | Promise<void>
  // Receives a cliché to add as text linked to it (only where text can be linked, like a mind map), and
  // what of it shows: its text, its description or both
  onInsertText?: (cliche: Cliche, show: { ambText: boolean; ambNota: boolean }) => void
}

/**
 * Builds a row of pictures with the reader (or takes a saved one) and inserts it as one picture in a
 * mind map or a PDF
 */
export const MemoriaPicker = ({ isOpen, onClose, onInsert, onInsertMemoria, onInsertText }: MemoriaPickerProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { data: memoria } = useMemoria()
  const { data: cliches } = useCliches()
  const [text, setText] = useState('')
  const [withText, setWithText] = useState(true)
  const [withNota, setWithNota] = useState(false)
  const [llista, setLlista] = useState('')
  const [busy, setBusy] = useState(false)
  const dic = useDiccionari(memoria, cliches)
  const { segments, imatges } = useFrase(text, dic)

  const llistes = sortLlistes(cliches?.llistes ?? [])
  const items = useMemo(
    () => sortCliches((cliches?.cliches ?? []).filter((c) => inFilter(llista, c.llista_id))),
    [cliches, llista]
  )
  // The typed text is one of your clichés: it can go in as text linked to it, and with its description
  const exact = text.trim() ? cliches?.cliches.find((c) => c.clau === text.trim()) : undefined
  const linkable = onInsertText ? exact : undefined
  const nota = exact?.nota.trim() ?? ''
  const ambNota = withNota && !!nota
  const canInsert = imatges.length > 0 || (withText && !!text.trim()) || ambNota
  // As text it needs something to write: the text of the cliché, its description or both
  const canInsertText = withText || ambNota
  // It has no picture at all: text is the only way in
  const textOnly = !!linkable && imatgesDeCliche(linkable, dic).length === 0

  const insertText = () => {
    if (!linkable || !onInsertText || !canInsertText) return
    onInsertText(linkable, { ambText: withText, ambNota })
    onClose()
  }

  const insert = async () => {
    setBusy(true)
    try {
      if (onInsertMemoria) {
        await onInsertMemoria({
          frase: text.trim(),
          imatge: imatges.length ? await renderTira(imatges, null, null, true) : null,
          cliche: exact ?? null,
          ambText: withText,
          ambNota,
        })
      } else {
        await onInsert(await renderTira(imatges, withText ? text : null, ambNota ? nota : null))
      }
      onClose()
    } catch {
      toast({
        title: t('memoria.insert_error', { defaultValue: 'No s’ha pogut afegir' }),
        description: t('memoria.insert_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat en preparar la imatge. Torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'xl' }} scrollBehavior='inside'>
      <ModalOverlay backdropFilter='blur(2px)' />
      {/* Keys typed here must not reach the shortcuts of the editor behind */}
      <ModalContent
        borderRadius={{ base: 0, sm: 'sheet' }}
        mx={{ sm: 4 }}
        onKeyDown={(e) => e.stopPropagation()}
        onPaste={(e) => e.stopPropagation()}
      >
        <ModalHeader>{t('memoria.picker_title', { defaultValue: 'Afegeix des de Memòria' })}</ModalHeader>
        <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
        <ModalBody>
          <Stack spacing={5}>
            <Box>
              <Text color='textMuted' fontSize='sm' mb={3}>
                {t('memoria.picker_desc2', {
                  defaultValue: 'Escriu una fórmula, paraules o números, o tria un dels teus clichés.',
                })}
              </Text>
              <LectorInput text={text} onChange={setText} cliches={cliches} dic={dic} autoFocus />
              {text.trim() && (
                <Stack spacing={3} mt={4}>
                  <SegmentsView segments={segments} />
                  {imatges.length > 0 ? (
                    <ImatgesView imatges={imatges} />
                  ) : (
                    !textOnly && (
                      <Text fontSize='sm' color='textMuted'>
                        {t('memoria.picker_no_images', {
                          defaultValue: 'Encara no hi ha cap imatge: afegeix clichés o imatges al fitxer mental.',
                        })}
                      </Text>
                    )
                  )}
                </Stack>
              )}
              {/* A text-only cliché can still leave its text out when its description goes in */}
              {(!textOnly || !!nota) && (
                <FormControl display='flex' alignItems='center' gap={3} mt={4}>
                  <Switch id='memoria-with-text' isChecked={withText} onChange={(e) => setWithText(e.target.checked)} />
                  <FormLabel htmlFor='memoria-with-text' mb={0} fontWeight={500}>
                    {textOnly
                      ? t('memoria.picker_with_clau', { defaultValue: 'Amb el text del cliché' })
                      : t('memoria.picker_with_text', { defaultValue: 'Amb el text a sota de les imatges' })}
                  </FormLabel>
                </FormControl>
              )}
              {nota && (
                <FormControl display='flex' alignItems='flex-start' gap={3} mt={3}>
                  <Switch
                    id='memoria-with-nota'
                    isChecked={withNota}
                    onChange={(e) => setWithNota(e.target.checked)}
                    mt={0.5}
                  />
                  <FormLabel htmlFor='memoria-with-nota' mb={0} fontWeight={500} minW={0}>
                    {t('memoria.picker_with_nota', { defaultValue: 'Amb la descripció' })}
                    <Text as='span' display='block' fontSize='sm' fontWeight={400} color='textMuted' noOfLines={2}>
                      {nota}
                    </Text>
                  </FormLabel>
                </FormControl>
              )}
              {linkable && (
                <Text fontSize='sm' color='textMuted' mt={3}>
                  {textOnly
                    ? t('memoria.picker_text_only_desc', {
                        defaultValue:
                          'És un cliché només de text: s’afegeix com a idea enllaçada, i si el canvies, al mapa també canvia.',
                      })
                    : onInsertMemoria
                      ? t('memoria.picker_linked_desc', {
                          defaultValue:
                            'Queda enllaçat al cliché: si en canvies la imatge, el text o la descripció, al mapa també canvia. També el pots afegir només com a text.',
                        })
                      : t('memoria.picker_as_text_desc', {
                          defaultValue:
                            'També el pots afegir com a text: queda enllaçat al cliché, i si el canvies, al mapa també canvia.',
                        })}
                </Text>
              )}
            </Box>

            {cliches && cliches.cliches.length > 0 && (
              <Box>
                <Flex justify='space-between' align='center' gap={3} mb={2}>
                  <Text fontWeight={700} fontSize='sm'>
                    {t('memoria.picker_cliches', { defaultValue: 'Els teus clichés' })}
                  </Text>
                  <Select
                    size='sm'
                    maxW='52'
                    value={llista}
                    onChange={(e) => setLlista(e.target.value)}
                    borderRadius='sm'
                  >
                    <option value=''>{t('memoria.all_lists', { defaultValue: 'Tot' })}</option>
                    {llistes.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nom}
                      </option>
                    ))}
                    <option value={SENSE_LLISTA}>{t('memoria.no_list', { defaultValue: 'Sense llista' })}</option>
                  </Select>
                </Flex>
                <Stack spacing={0.5} maxH='40vh' overflowY='auto' mx={-3}>
                  {items.map((c) => (
                    <ClicheOption key={c.id} cliche={c} dic={dic} onPick={() => setText(c.clau)} />
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        </ModalBody>
        <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          {linkable && (
            <Button variant={textOnly ? 'solid' : 'outline'} onClick={insertText} isDisabled={!canInsertText}>
              {t('memoria.picker_insert_text', { defaultValue: 'Afegeix com a text' })}
            </Button>
          )}
          {!textOnly && (
            <Button onClick={insert} isLoading={busy} isDisabled={!canInsert}>
              {t('memoria.picker_insert', { defaultValue: 'Afegeix' })}
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
