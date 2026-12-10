import {
  Button,
  Flex,
  FormControl,
  FormLabel,
  Icon,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react'
import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { icons } from '~theme/icons'
import { MEMORIA } from '~utils/constants'
import { ImatgeField } from './ImatgeField'
import { EncaixMessage, LecturaParaula } from './LecturaParaula'
import { llegeix, suggerimentOf, Taula } from './logic'
import { useSaveEntrada } from './queries'
import { CodiDigit, FitxerEntrada, Imatge } from './types'

type EntradaSheetProps = {
  isOpen: boolean
  numero: number
  fitxer: Record<number, FitxerEntrada>
  codi: CodiDigit[]
  taula: Taula
  onClose: () => void
  onMove: (numero: number) => void
}

/**
 * Edits one number of the mental file: its word (checked against the code), picture and note.
 * The arrows save and go to the previous or next number, to fill the file in one go.
 */
export const EntradaSheet = ({ isOpen, numero, fitxer, codi, taula, onClose, onMove }: EntradaSheetProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const current = fitxer[numero]
  const [paraula, setParaula] = useState('')
  const [nota, setNota] = useState('')
  const [imatge, setImatge] = useState<Imatge | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const { mutateAsync: save, isPending } = useSaveEntrada()

  // Load the number when the sheet opens or moves to another number
  useEffect(() => {
    if (!isOpen) return
    setParaula(current?.paraula ?? '')
    setNota(current?.nota ?? '')
    setImatge(current?.imatge ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, numero])

  const lectura = useMemo(() => llegeix(paraula, taula), [paraula, taula])
  const suggeriment = suggerimentOf(numero)
  const isDirty =
    paraula.trim() !== (current?.paraula ?? '') ||
    nota.trim() !== (current?.nota ?? '') ||
    (imatge?.src ?? null) !== (current?.imatge?.src ?? null)

  const errorToast = () =>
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

  // Saves only when something changed. False when it failed.
  const persist = async () => {
    if (!isDirty) return true
    try {
      await save({ numero, paraula: paraula.trim(), nota: nota.trim(), imatge })
      return true
    } catch {
      errorToast()
      return false
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const changed = isDirty
    if (!(await persist())) return
    onClose()
    if (changed)
      toast({ title: t('memoria.saved', { defaultValue: 'Canvis desats' }), status: 'success', duration: 3000 })
  }

  const move = async (delta: number) => {
    const next = numero + delta
    if (next < 0 || next > MEMORIA.FITXER_MAX) return
    if (await persist()) onMove(next)
  }

  // Alt + arrows go to the previous / next number (plain arrows move the caret in the fields)
  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
    e.preventDefault()
    move(e.key === 'ArrowLeft' ? -1 : 1)
  }

  const confirmDelete = async () => {
    try {
      await save({ numero, paraula: '', nota: '', imatge: null })
      setIsDeleteOpen(false)
      onClose()
      toast({ title: t('memoria.deleted', { defaultValue: 'Número buidat' }), status: 'success', duration: 3000 })
    } catch {
      errorToast()
    }
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'md' }} scrollBehavior='inside'>
        <ModalOverlay backdropFilter='blur(2px)' />
        <ModalContent
          as='form'
          onSubmit={submit}
          onKeyDown={onKeyDown}
          noValidate
          borderRadius={{ base: 0, sm: 'sheet' }}
          mx={{ sm: 4 }}
        >
          <ModalHeader pr={14}>
            <Flex align='center' gap={2}>
              <IconButton
                aria-label={t('memoria.prev_number', { defaultValue: 'Número anterior' })}
                icon={<Icon as={icons.prev} />}
                variant='ghost'
                colorScheme='gray'
                borderRadius='full'
                onClick={() => move(-1)}
                isDisabled={numero === 0 || isPending}
              />
              <Text
                fontSize='3xl'
                fontWeight={700}
                lineHeight={1}
                minW={12}
                textAlign='center'
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {numero}
              </Text>
              <IconButton
                aria-label={t('memoria.next_number', { defaultValue: 'Número següent' })}
                icon={<Icon as={icons.next} />}
                variant='ghost'
                colorScheme='gray'
                borderRadius='full'
                onClick={() => move(1)}
                isDisabled={numero === MEMORIA.FITXER_MAX || isPending}
              />
            </Flex>
          </ModalHeader>
          <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
          <ModalBody>
            <Stack spacing={5}>
              <FormControl>
                <FormLabel>{t('memoria.field_word', { defaultValue: 'Paraula' })}</FormLabel>
                <Input
                  value={paraula}
                  onChange={(e) => setParaula(e.target.value)}
                  placeholder={
                    suggeriment
                      ? t('memoria.word_placeholder', { defaultValue: 'Per exemple: {{ word }}', word: suggeriment })
                      : undefined
                  }
                  borderRadius='sm'
                  autoComplete='off'
                  autoFocus={!current?.paraula}
                />
                {suggeriment && suggeriment !== paraula.trim() && (
                  <Button
                    mt={2}
                    size='xs'
                    variant='ghost'
                    leftIcon={<Icon as={icons.suggest} />}
                    onClick={() => setParaula(suggeriment)}
                  >
                    {t('memoria.use_suggestion', { defaultValue: 'Suggeriment: {{ word }}', word: suggeriment })}
                  </Button>
                )}
                {paraula.trim() && (
                  <Stack spacing={3} mt={3}>
                    <LecturaParaula lectura={lectura.lectura} />
                    <EncaixMessage digits={lectura.digits} numero={numero} />
                  </Stack>
                )}
              </FormControl>

              <FormControl>
                <FormLabel>{t('memoria.field_image', { defaultValue: 'La teva imatge' })}</FormLabel>
                <ImatgeField
                  value={imatge}
                  onChange={setImatge}
                  alt={paraula || t('memoria.number_image_alt', { defaultValue: 'Imatge del {{ numero }}', numero })}
                  copyFrom={{
                    // Only 0–9 are digits of the code
                    imatge: codi[numero]?.imatge ?? null,
                    label: t('memoria.image_from_codi', { defaultValue: 'Fes servir la del codi fonètic' }),
                  }}
                />
              </FormControl>

              <FormControl>
                <FormLabel>{t('memoria.field_note', { defaultValue: 'Nota' })}</FormLabel>
                <Textarea
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder={t('memoria.number_note_placeholder', {
                    defaultValue: 'Una escena o un detall que t’ajudi a recordar-la',
                  })}
                  rows={2}
                  borderRadius='sm'
                />
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
            {current && (
              <Button
                variant='ghost'
                colorScheme='red'
                leftIcon={<Icon as={icons.delete} />}
                onClick={() => setIsDeleteOpen(true)}
                mr='auto'
              >
                {t('memoria.delete', { defaultValue: 'Buida' })}
              </Button>
            )}
            <Button variant='ghost' colorScheme='gray' onClick={onClose}>
              {t('common.cancel', { defaultValue: 'Cancel·lar' })}
            </Button>
            <Button type='submit' isLoading={isPending}>
              {t('common.save', { defaultValue: 'Desar' })}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={t('memoria.delete_title', { defaultValue: 'Buidar el {{ numero }}?', numero })}
        body={t('memoria.delete_body', {
          defaultValue: 'S’esborraran la paraula, la imatge i la nota d’aquest número. No es pot desfer.',
        })}
        confirmLabel={t('memoria.delete', { defaultValue: 'Buida' })}
        onConfirm={confirmDelete}
        isLoading={isPending}
        isDestructive
      />
    </>
  )
}
