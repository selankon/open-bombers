import {
  Box,
  Button,
  Checkbox,
  Flex,
  FormControl,
  FormLabel,
  Icon,
  IconButton,
  Input,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Text,
  useDisclosure,
} from '@chakra-ui/react'
import { FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { icons } from '~theme/icons'
import { sortLlistes } from './cliches'
import { useRemoveLlista, useSaveLlista } from './queries'
import { Llista } from './types'
import { useMemoriaToasts } from './useToasts'

// Filter values of the list bar: '' every item, NONE the items without a list, otherwise a list id
export const SENSE_LLISTA = '_cap'

type LlistaModalProps = {
  isOpen: boolean
  onClose: () => void
  llista?: Llista | null
  onSaved?: (llista: Llista) => void
}

/**
 * Creates or renames a list
 */
export const LlistaModal = ({ isOpen, onClose, llista, onSaved }: LlistaModalProps) => {
  const { t } = useTranslation()
  const { ok, error } = useMemoriaToasts()
  const [nom, setNom] = useState('')
  const { mutateAsync: save, isPending } = useSaveLlista()

  // Load the name every time the modal opens
  useEffect(() => {
    if (isOpen) setNom(llista?.nom ?? '')
  }, [isOpen, llista])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    // This modal opens from inside other forms: React sends the submit up to them through the portal
    e.stopPropagation()
    if (!nom.trim()) return
    try {
      const saved = await save({ id: llista?.id, nom: nom.trim() })
      onSaved?.(saved)
      onClose()
      ok(
        llista
          ? t('memoria.list_renamed', { defaultValue: 'Llista reanomenada' })
          : t('memoria.list_created', { defaultValue: 'Llista creada' })
      )
    } catch {
      error()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'sm' }}>
      <ModalOverlay backdropFilter='blur(2px)' />
      <ModalContent as='form' onSubmit={submit} noValidate borderRadius={{ base: 0, sm: 'sheet' }} mx={{ sm: 4 }}>
        <ModalHeader>
          {llista
            ? t('memoria.list_rename_title', { defaultValue: 'Reanomena la llista' })
            : t('memoria.list_new_title', { defaultValue: 'Nova llista' })}
        </ModalHeader>
        <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
        <ModalBody>
          <FormControl isRequired>
            <FormLabel>{t('memoria.list_name', { defaultValue: 'Nom' })}</FormLabel>
            <Input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder={t('memoria.list_name_desats_placeholder', {
                defaultValue: 'Per exemple: Fórmules de física',
              })}
              borderRadius='sm'
              autoFocus
            />
          </FormControl>
        </ModalBody>
        <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button type='submit' isLoading={isPending} isDisabled={!nom.trim()}>
            {t('common.save', { defaultValue: 'Desar' })}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}

type LlistaSelectProps = {
  llistes: Llista[]
  value: string | null
  onChange: (id: string | null) => void
}

/**
 * Picks the list of an item, with a shortcut to create a new one
 */
export const LlistaSelect = ({ llistes, value, onChange }: LlistaSelectProps) => {
  const { t } = useTranslation()
  const modal = useDisclosure()
  const own = sortLlistes(llistes)
  return (
    <FormControl>
      <FormLabel>{t('memoria.field_list', { defaultValue: 'Llista' })}</FormLabel>
      <Flex gap={2}>
        <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} borderRadius='sm'>
          <option value=''>{t('memoria.no_list', { defaultValue: 'Sense llista' })}</option>
          {own.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nom}
            </option>
          ))}
        </Select>
        <Button
          variant='outline'
          colorScheme='gray'
          leftIcon={<Icon as={icons.add} />}
          onClick={modal.onOpen}
          flexShrink={0}
        >
          {t('memoria.list_new', { defaultValue: 'Nova llista' })}
        </Button>
      </Flex>
      <LlistaModal isOpen={modal.isOpen} onClose={modal.onClose} onSaved={(l) => onChange(l.id)} />
    </FormControl>
  )
}

/** The list chosen in the bar (from the address, so it can be linked) */
export const useLlistaFilter = () => {
  const [params, setParams] = useSearchParams()
  const filter = params.get('llista') ?? ''
  const setFilter = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set('llista', value)
    else next.delete('llista')
    setParams(next, { replace: true })
  }
  return [filter, setFilter] as const
}

/** Whether an item is shown with the current filter */
export const inFilter = (filter: string, llistaId: string | null) =>
  !filter ? true : filter === SENSE_LLISTA ? !llistaId : llistaId === filter

type LlistaBarProps = {
  llistes: Llista[]
  // List id of every item, to count them
  items: { llista_id: string | null }[]
  filter: string
  onFilter: (value: string) => void
}

/**
 * Chips to filter by list, with the actions of the chosen list (rename, delete) and a new list
 */
export const LlistaBar = ({ llistes, items, filter, onFilter }: LlistaBarProps) => {
  const { t } = useTranslation()
  const { ok, error } = useMemoriaToasts()
  const modal = useDisclosure()
  const [editing, setEditing] = useState<Llista | null>(null)
  const [removing, setRemoving] = useState<Llista | null>(null)
  const [withItems, setWithItems] = useState(false)
  const { mutateAsync: remove, isPending: isRemoving } = useRemoveLlista()
  const own = sortLlistes(llistes)
  const count = (id: string | null) => items.filter((i) => i.llista_id === id).length
  const senseLlista = count(null)

  const chip = (value: string, label: string, n: number) => {
    const isActive = filter === value
    return (
      <Button
        key={value || 'totes'}
        size='sm'
        borderRadius='full'
        variant={isActive ? 'solid' : 'outline'}
        colorScheme={isActive ? 'primary' : 'gray'}
        bg={isActive ? undefined : 'surface'}
        onClick={() => onFilter(value)}
        aria-pressed={isActive}
        flexShrink={0}
      >
        {label}
        <Text as='span' ml={1.5} opacity={0.7} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {n}
        </Text>
      </Button>
    )
  }

  const selected = own.find((l) => l.id === filter) ?? null

  const confirmRemove = async () => {
    if (!removing) return
    try {
      await remove({ id: removing.id, withItems })
      if (filter === removing.id) onFilter('')
      setRemoving(null)
      ok(t('memoria.list_deleted', { defaultValue: 'Llista esborrada' }))
    } catch {
      error()
    }
  }

  return (
    <Flex gap={2} align='center' overflowX='auto' pb={1} mx={-1} px={1}>
      {chip('', t('memoria.all_lists', { defaultValue: 'Tot' }), items.length)}
      {own.map((l) => chip(l.id, l.nom, count(l.id)))}
      {senseLlista > 0 &&
        own.length > 0 &&
        chip(SENSE_LLISTA, t('memoria.no_list', { defaultValue: 'Sense llista' }), senseLlista)}
      {selected && (
        <Menu placement='bottom-end'>
          <MenuButton
            as={IconButton}
            aria-label={t('memoria.list_actions', { defaultValue: 'Accions de la llista' })}
            icon={<Icon as={icons.more} />}
            size='sm'
            variant='ghost'
            colorScheme='gray'
            borderRadius='full'
            flexShrink={0}
          />
          <MenuList>
            <MenuItem
              icon={<Icon as={icons.edit} />}
              onClick={() => {
                setEditing(selected)
                modal.onOpen()
              }}
            >
              {t('memoria.list_rename', { defaultValue: 'Reanomena' })}
            </MenuItem>
            <MenuItem
              icon={<Icon as={icons.delete} />}
              color='red.500'
              onClick={() => {
                setWithItems(false)
                setRemoving(selected)
              }}
            >
              {t('memoria.list_delete', { defaultValue: 'Esborra la llista' })}
            </MenuItem>
          </MenuList>
        </Menu>
      )}
      <Button
        size='sm'
        variant='ghost'
        colorScheme='gray'
        borderRadius='full'
        leftIcon={<Icon as={icons.add} />}
        onClick={() => {
          setEditing(null)
          modal.onOpen()
        }}
        flexShrink={0}
      >
        {t('memoria.list_new', { defaultValue: 'Nova llista' })}
      </Button>

      <LlistaModal
        isOpen={modal.isOpen}
        onClose={modal.onClose}
        llista={editing}
        onSaved={(l) => !editing && onFilter(l.id)}
      />
      <ConfirmDialog
        isOpen={!!removing}
        onClose={() => setRemoving(null)}
        title={t('memoria.list_delete_title', { defaultValue: 'Esborrar «{{ nom }}»?', nom: removing?.nom ?? '' })}
        body={
          <Box>
            <Text>
              {t('memoria.list_delete_body', {
                defaultValue:
                  'La llista desapareix. El que hi ha a dins es queda a «Sense llista», si no ho esborres també.',
              })}
            </Text>
            {removing && count(removing.id) > 0 && (
              <Checkbox mt={3} isChecked={withItems} onChange={(e) => setWithItems(e.target.checked)}>
                {t('memoria.list_delete_items', {
                  defaultValue: 'Esborra també els {{ count }} elements de la llista',
                  count: count(removing.id),
                })}
              </Checkbox>
            )}
          </Box>
        }
        confirmLabel={t('memoria.list_delete', { defaultValue: 'Esborra la llista' })}
        onConfirm={confirmRemove}
        isLoading={isRemoving}
        isDestructive
      />
    </Flex>
  )
}
