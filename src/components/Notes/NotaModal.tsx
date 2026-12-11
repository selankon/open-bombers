import {
  Button,
  ButtonGroup,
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
  Textarea,
  useDisclosure,
} from '@chakra-ui/react'
import { FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { useMemoriaToasts } from '~components/Memoria/useToasts'
import { icons } from '~theme/icons'
import { DayString } from '~utils/dates'
import { useRemoveNota, useSaveNota } from './queries'
import { TemesPicker } from './TemesPicker'
import { Nota, NotaTipus } from './types'

export type NotaModalInitial = { tipus: NotaTipus; temes: string[] }

type NotaModalProps = {
  isOpen: boolean
  onClose: () => void
  // The note or task to edit; without it, a new one
  nota: Nota | null
  initial: NotaModalInitial
}

/**
 * Creates or edits a note or a task: title, text, the temes it is about and, for tasks, a due day
 */
export const NotaModal = ({ isOpen, onClose, nota, initial }: NotaModalProps) => {
  const { t } = useTranslation()
  const { ok, error } = useMemoriaToasts()
  const confirm = useDisclosure()
  const [tipus, setTipus] = useState<NotaTipus>('nota')
  const [titol, setTitol] = useState('')
  const [text, setText] = useState('')
  const [temes, setTemes] = useState<string[]>([])
  const [data, setData] = useState<DayString | ''>('')
  const [fixada, setFixada] = useState(false)

  const save = useSaveNota({ onError: error })
  const remove = useRemoveNota({ onError: error })

  // Fill the fields every time the modal opens
  useEffect(() => {
    if (!isOpen) return
    setTipus(nota?.tipus ?? initial.tipus)
    setTitol(nota?.titol ?? '')
    setText(nota?.text ?? '')
    setTemes(nota?.temes ?? initial.temes)
    setData(nota?.data ?? '')
    setFixada(nota?.fixada ?? false)
  }, [isOpen, nota, initial])

  const isTasca = tipus === 'tasca'
  // A task needs a title; a note, a title or some text
  const canSave = isTasca ? !!titol.trim() : !!(titol.trim() || text.trim())

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    save.mutate(
      { id: nota?.id, tipus, titol, text, temes, data: isTasca && data ? data : null, fixada },
      {
        onSuccess: () => {
          ok(
            nota
              ? t('notes.saved', { defaultValue: 'Canvis desats' })
              : isTasca
                ? t('notes.task_created', { defaultValue: 'Tasca afegida' })
                : t('notes.note_created', { defaultValue: 'Nota creada' })
          )
          onClose()
        },
      }
    )
  }

  const onDelete = () => {
    if (!nota) return
    remove.mutate(nota.id, {
      onSuccess: () => {
        ok(
          isTasca
            ? t('notes.task_deleted', { defaultValue: 'Tasca esborrada' })
            : t('notes.note_deleted', { defaultValue: 'Nota esborrada' })
        )
        confirm.onClose()
        onClose()
      },
    })
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'lg' }} scrollBehavior='inside'>
        <ModalOverlay backdropFilter='blur(2px)' />
        <ModalContent as='form' onSubmit={submit} borderRadius={{ base: 0, sm: 'sheet' }} mx={{ sm: 4 }}>
          <ModalHeader>
            {nota
              ? isTasca
                ? t('notes.edit_task', { defaultValue: 'Tasca' })
                : t('notes.edit_note', { defaultValue: 'Nota' })
              : isTasca
                ? t('notes.new_task', { defaultValue: 'Nova tasca' })
                : t('notes.new_note', { defaultValue: 'Nova nota' })}
          </ModalHeader>
          <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
          <ModalBody>
            <Stack spacing={4}>
              {!nota && (
                <ButtonGroup size='sm' isAttached variant='outline' colorScheme='gray' alignSelf='flex-start'>
                  <Button
                    leftIcon={<Icon as={icons.done} />}
                    onClick={() => setTipus('tasca')}
                    isActive={isTasca}
                    aria-pressed={isTasca}
                  >
                    {t('notes.kind_task', { defaultValue: 'Tasca' })}
                  </Button>
                  <Button
                    leftIcon={<Icon as={icons.note} />}
                    onClick={() => setTipus('nota')}
                    isActive={!isTasca}
                    aria-pressed={!isTasca}
                  >
                    {t('notes.kind_note', { defaultValue: 'Nota' })}
                  </Button>
                </ButtonGroup>
              )}
              <FormControl isRequired={isTasca}>
                <FormLabel>
                  {isTasca
                    ? t('notes.field_task', { defaultValue: 'Què has de fer?' })
                    : t('notes.field_title', { defaultValue: 'Títol' })}
                </FormLabel>
                <Input
                  value={titol}
                  onChange={(e) => setTitol(e.target.value)}
                  placeholder={
                    isTasca
                      ? t('notes.task_placeholder', { defaultValue: 'Per exemple: fer el test del tema 5' })
                      : t('notes.title_placeholder', { defaultValue: 'Opcional' })
                  }
                  borderRadius='sm'
                  autoFocus={!nota}
                />
              </FormControl>
              <FormControl>
                <FormLabel>
                  {isTasca
                    ? t('notes.field_details', { defaultValue: 'Detalls' })
                    : t('notes.field_text', { defaultValue: 'Text' })}
                </FormLabel>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    isTasca
                      ? t('notes.details_placeholder', { defaultValue: 'Opcional' })
                      : t('notes.text_placeholder', { defaultValue: 'Escriu el que vulguis recordar…' })
                  }
                  rows={isTasca ? 3 : 10}
                  borderRadius='sm'
                  resize='vertical'
                />
              </FormControl>
              <FormControl>
                <FormLabel>{t('notes.field_temes', { defaultValue: 'Temes' })}</FormLabel>
                <TemesPicker value={temes} onChange={setTemes} />
                <FormHelperText>
                  {t('notes.temes_help', {
                    defaultValue: 'La trobaràs filtrant per aquests temes, i des de la taula de planificació.',
                  })}
                </FormHelperText>
              </FormControl>
              {isTasca && (
                <FormControl>
                  <FormLabel>{t('notes.field_date', { defaultValue: 'Per quan?' })}</FormLabel>
                  <Input
                    type='date'
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    borderRadius='sm'
                    maxW='xs'
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  />
                </FormControl>
              )}
              <FormControl display='flex' alignItems='center' gap={3}>
                <Switch id='nota-fixada' isChecked={fixada} onChange={(e) => setFixada(e.target.checked)} />
                <FormLabel htmlFor='nota-fixada' mb={0}>
                  {t('notes.field_pinned', { defaultValue: 'Fixa-la a dalt de tot' })}
                </FormLabel>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
            {nota && (
              <Button
                variant='ghost'
                colorScheme='red'
                leftIcon={<Icon as={icons.delete} />}
                onClick={confirm.onOpen}
                mr='auto'
              >
                {t('notes.delete', { defaultValue: 'Esborrar' })}
              </Button>
            )}
            <Flex gap={2} ml='auto'>
              <Button variant='ghost' colorScheme='gray' onClick={onClose}>
                {t('common.cancel', { defaultValue: 'Cancel·lar' })}
              </Button>
              <Button type='submit' isLoading={save.isPending} isDisabled={!canSave}>
                {t('common.save', { defaultValue: 'Desar' })}
              </Button>
            </Flex>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <ConfirmDialog
        isOpen={confirm.isOpen}
        onClose={confirm.onClose}
        isDestructive
        isLoading={remove.isPending}
        title={
          isTasca
            ? t('notes.delete_task_title', { defaultValue: 'Vols esborrar aquesta tasca?' })
            : t('notes.delete_note_title', { defaultValue: 'Vols esborrar aquesta nota?' })
        }
        body={t('notes.delete_body', {
          defaultValue: 'No la podràs recuperar, tret que tinguis una còpia de seguretat.',
        })}
        confirmLabel={t('notes.delete', { defaultValue: 'Esborrar' })}
        onConfirm={onDelete}
      />
    </>
  )
}
