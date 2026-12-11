import {
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Switch,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { icons } from '~theme/icons'
import { duplicatsOf, imatgesPerDefecte, isExactKey, llegeixFrase } from './cliches'
import { ImatgesView, SegmentsView } from './FraseView'
import { ImatgeField } from './ImatgeField'
import { LlistaSelect } from './Llistes'
import { useCliches, useMemoria, useRemoveCliche, useSaveCliche } from './queries'
import { Cliche, Imatge } from './types'
import { useDiccionari } from './useFrase'
import { useMemoriaToasts } from './useToasts'

type ClicheSheetProps = {
  isOpen: boolean
  onClose: () => void
  // Edit this one, or add a new one with `initialText` (what was typed in the reader)
  cliche: Cliche | null
  initialText?: string
  defaultLlista?: string | null
  // When the typed text is already a cliché, to open that one instead
  onOpenOther?: (cliche: Cliche) => void
}

/**
 * Adds what you typed in the reader as a cliché, or edits one. Its picture is, by default, the one that
 * the phonetic code, the mental file and your other clichés give to the text; you can swap it for yours.
 */
export const ClicheSheet = ({
  isOpen,
  onClose,
  cliche,
  initialText = '',
  defaultLlista = null,
  onOpenOther,
}: ClicheSheetProps) => {
  const { t } = useTranslation()
  const { ok, error } = useMemoriaToasts()
  const { data: memoria } = useMemoria()
  const { data: state } = useCliches()
  const dic = useDiccionari(memoria, state)
  const [clau, setClau] = useState('')
  const [imatge, setImatge] = useState<Imatge | null>(null)
  // Your own picture instead of the default ones
  const [propia, setPropia] = useState(false)
  // Just the text, without any picture
  const [nomesText, setNomesText] = useState(false)
  const [nota, setNota] = useState('')
  const [llista, setLlista] = useState<string | null>(null)
  const [triedSubmit, setTriedSubmit] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const { mutateAsync: save, isPending } = useSaveCliche()
  const { mutateAsync: remove, isPending: isRemoving } = useRemoveCliche()

  // Load the cliché (or the typed text) every time the sheet opens
  useEffect(() => {
    if (!isOpen) return
    setClau(cliche?.clau ?? initialText.trim())
    setImatge(cliche?.imatge ?? null)
    setPropia(!!cliche?.imatge)
    setNomesText(!!cliche?.nomes_text)
    setNota(cliche?.nota ?? '')
    setLlista(cliche ? cliche.llista_id : defaultLlista)
    setTriedSubmit(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, cliche])

  const key = clau.trim()
  const duplicats = duplicatsOf(key, state?.cliches ?? [], cliche?.id)
  const perDefecte = useMemo(() => imatgesPerDefecte(key, dic), [key, dic])
  // How the text is read without this cliché, to see where the default pictures come from
  const segments = useMemo(
    () => llegeixFrase(key, { cliches: dic.index.cliches.filter((c) => c.clau.length < key.length) }, dic.taula),
    [key, dic]
  )
  // Nothing to show by default: your own picture is the only option
  const ownOnly = propia || perDefecte.length === 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTriedSubmit(true)
    if (!key) return
    try {
      await save({
        id: cliche?.id,
        clau: key,
        imatge: !nomesText && ownOnly ? imatge : null,
        nomes_text: nomesText,
        nota: nota.trim(),
        llista_id: llista,
      })
      onClose()
      ok(
        cliche
          ? t('memoria.saved', { defaultValue: 'Canvis desats' })
          : t('memoria.cliche_added', { defaultValue: 'Cliché afegit' })
      )
    } catch {
      error()
    }
  }

  const confirmDelete = async () => {
    if (!cliche) return
    try {
      await remove(cliche.id)
      setIsDeleteOpen(false)
      onClose()
      ok(t('memoria.cliche_deleted', { defaultValue: 'Cliché esborrat' }))
    } catch {
      error()
    }
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'lg' }} scrollBehavior='inside'>
        <ModalOverlay backdropFilter='blur(2px)' />
        <ModalContent as='form' onSubmit={submit} noValidate borderRadius={{ base: 0, sm: 'sheet' }} mx={{ sm: 4 }}>
          <ModalHeader>
            {cliche
              ? t('memoria.cliche_edit_title', { defaultValue: 'Edita el cliché' })
              : t('memoria.cliche_add_title', { defaultValue: 'Afegeix un cliché' })}
          </ModalHeader>
          <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
          <ModalBody>
            <Stack spacing={6}>
              <FormControl isRequired isInvalid={triedSubmit && !key}>
                <FormLabel>{t('memoria.cliche_text', { defaultValue: 'Paraula, símbol, número o fórmula' })}</FormLabel>
                <Input
                  value={clau}
                  onChange={(e) => setClau(e.target.value)}
                  placeholder={t('memoria.cliche_text_placeholder', {
                    defaultValue: 'Per exemple: DEFINICIÓ, +, 112 o Ec = 1/2 m v^2',
                  })}
                  borderRadius='sm'
                  fontSize='xl'
                  fontWeight={700}
                  autoComplete='off'
                  autoCapitalize='off'
                  spellCheck={false}
                  autoFocus={!cliche && !initialText}
                />
                <FormHelperText>
                  {key && isExactKey(key)
                    ? t('memoria.cliche_exact', {
                        defaultValue:
                          'És curt, així que es distingeixen majúscules i minúscules: «C» i «c» són clichés diferents.',
                      })
                    : t('memoria.cliche_loose', {
                        defaultValue: 'Es reconeix amb majúscules o minúscules i amb accents o sense.',
                      })}
                </FormHelperText>
                {duplicats.length > 0 && (
                  <Flex mt={2} gap={2} align='center' color='memoria.warn' fontSize='sm' wrap='wrap'>
                    <Icon as={icons.warning} boxSize={4} />
                    <Text>
                      {t('memoria.cliche_duplicate', {
                        defaultValue: 'Ja tens un cliché «{{ clau }}». El lector només en farà servir un.',
                        clau: duplicats[0].clau,
                      })}
                    </Text>
                    {onOpenOther && (
                      <Button size='xs' variant='link' onClick={() => onOpenOther(duplicats[0])}>
                        {t('memoria.cliche_open_existing', { defaultValue: 'Edita aquell' })}
                      </Button>
                    )}
                  </Flex>
                )}
              </FormControl>

              <FormControl>
                <Flex justify='space-between' align='center' gap={3} mb={2}>
                  <FormLabel mb={0}>{t('memoria.cliche_image', { defaultValue: 'Imatge' })}</FormLabel>
                  <Flex as='label' align='center' gap={2} fontSize='sm' color='textMuted' cursor='pointer'>
                    {t('memoria.cliche_text_only', { defaultValue: 'Només text' })}
                    <Switch
                      id='cliche-text-only'
                      isChecked={nomesText}
                      onChange={(e) => setNomesText(e.target.checked)}
                    />
                  </Flex>
                </Flex>
                {nomesText ? (
                  <Text fontSize='sm' color='textMuted' borderWidth='1px' borderColor='border' borderRadius='md' p={4}>
                    {t('memoria.cliche_text_only_desc', {
                      defaultValue:
                        'Sense cap imatge: el lector el reconeix, però només en mostra el text. Pots afegir-lo a un mapa mental com a idea, i si el canvies aquí, al mapa també canvia.',
                    })}
                  </Text>
                ) : ownOnly ? (
                  <Stack spacing={3}>
                    <ImatgeField value={imatge} onChange={setImatge} alt={key} />
                    {perDefecte.length > 0 ? (
                      <Button
                        alignSelf='flex-start'
                        variant='ghost'
                        colorScheme='gray'
                        leftIcon={<Icon as={icons.undo} />}
                        onClick={() => {
                          setPropia(false)
                          setImatge(null)
                        }}
                      >
                        {t('memoria.cliche_use_default', { defaultValue: 'Torna a les imatges del codi' })}
                      </Button>
                    ) : (
                      key && (
                        <Text fontSize='sm' color='textMuted'>
                          {t('memoria.cliche_no_default', {
                            defaultValue:
                              'El codi fonètic i el fitxer mental no donen cap imatge per a aquest text. Posa-hi la teva.',
                          })}
                        </Text>
                      )
                    )}
                  </Stack>
                ) : (
                  <Box borderWidth='1px' borderColor='border' borderRadius='md' p={4} bg='surfaceMuted'>
                    <SegmentsView segments={segments} />
                    <Box mt={3}>
                      <ImatgesView imatges={perDefecte} />
                    </Box>
                    <Text fontSize='sm' color='textMuted' mt={3}>
                      {t('memoria.cliche_default_desc', {
                        defaultValue:
                          'Són les imatges del codi fonètic, del fitxer mental i dels teus clichés. Si les canvies allà, aquí també canvien.',
                      })}
                    </Text>
                    <Button
                      mt={3}
                      variant='outline'
                      colorScheme='gray'
                      bg='surface'
                      leftIcon={<Icon as={icons.image} />}
                      onClick={() => setPropia(true)}
                    >
                      {t('memoria.cliche_use_own', { defaultValue: 'Treu-les i posa una imatge teva' })}
                    </Button>
                  </Box>
                )}
              </FormControl>

              <LlistaSelect llistes={state?.llistes ?? []} value={llista} onChange={setLlista} />

              <FormControl>
                <FormLabel>{t('memoria.field_note', { defaultValue: 'Nota' })}</FormLabel>
                <Textarea
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder={t('memoria.cliche_note_placeholder2', {
                    defaultValue: 'La història que lliga les imatges. Per exemple: el dofí defineix el mar',
                  })}
                  rows={2}
                  borderRadius='sm'
                />
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
            {cliche && (
              <Button
                variant='ghost'
                colorScheme='red'
                leftIcon={<Icon as={icons.delete} />}
                onClick={() => setIsDeleteOpen(true)}
                mr='auto'
              >
                {t('memoria.delete_short', { defaultValue: 'Esborra' })}
              </Button>
            )}
            <Button variant='ghost' colorScheme='gray' onClick={onClose}>
              {t('common.cancel', { defaultValue: 'Cancel·lar' })}
            </Button>
            <Button type='submit' isLoading={isPending}>
              {cliche
                ? t('common.save', { defaultValue: 'Desar' })
                : t('memoria.cliche_add', { defaultValue: 'Afegeix' })}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={t('memoria.cliche_delete_title', { defaultValue: 'Esborrar «{{ clau }}»?', clau: cliche?.clau ?? '' })}
        body={t('memoria.cliche_delete_body2', {
          defaultValue:
            'El lector deixarà de reconèixer-lo i els clichés que el fan servir es quedaran sense aquesta imatge. No es pot desfer.',
        })}
        confirmLabel={t('memoria.delete_short', { defaultValue: 'Esborra' })}
        onConfirm={confirmDelete}
        isLoading={isRemoving}
        isDestructive
      />
    </>
  )
}
