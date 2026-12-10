import {
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Icon,
  IconButton,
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
  Stack,
  Tag,
  TagLabel,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react'
import { FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { ImatgeField } from './ImatgeField'
import { digitOfSo, SO_LABEL } from './logic'
import { useSaveDigit } from './queries'
import { CodiDigit, FitxerEntrada, Imatge, So, SONS } from './types'

type DigitSheetProps = {
  isOpen: boolean
  // Kept while closing, so the sheet doesn't go blank during its exit
  digit: number | null
  codi: CodiDigit[]
  fitxer: Record<number, FitxerEntrada>
  onClose: () => void
}

/**
 * Edits one digit of the phonetic code: its sounds, its picture and a note
 */
export const DigitSheet = ({ isOpen, digit, codi, fitxer, onClose }: DigitSheetProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const current = digit === null ? null : codi[digit]
  const [sons, setSons] = useState<So[]>([])
  const [nota, setNota] = useState('')
  const [imatge, setImatge] = useState<Imatge | null>(null)
  const { mutateAsync: save, isPending } = useSaveDigit()

  // Load the digit every time the sheet opens
  useEffect(() => {
    if (!isOpen || !current) return
    setSons(current.sons)
    setNota(current.nota)
    setImatge(current.imatge)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, digit])

  const lliures = SONS.filter((s) => !sons.includes(s))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (digit === null) return
    try {
      await save({ digit, sons, nota: nota.trim(), imatge })
      onClose()
      toast({ title: t('memoria.saved', { defaultValue: 'Canvis desats' }), status: 'success', duration: 3000 })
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
    <Modal isOpen={isOpen && digit !== null} onClose={onClose} isCentered size={{ base: 'full', sm: 'md' }}>
      <ModalOverlay backdropFilter='blur(2px)' />
      <ModalContent as='form' onSubmit={submit} noValidate borderRadius={{ base: 0, sm: 'sheet' }} mx={{ sm: 4 }}>
        <ModalHeader>{t('memoria.digit_title', { defaultValue: 'El {{ digit }}', digit: digit ?? '' })}</ModalHeader>
        <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tancar' })} />
        <ModalBody>
          <Stack spacing={5}>
            <FormControl>
              <FormLabel>{t('memoria.field_sounds', { defaultValue: 'Sons' })}</FormLabel>
              <Flex gap={2} wrap='wrap' align='center'>
                {sons.map((s) => (
                  <Tag key={s} size='lg' borderRadius='full' bg='memoria.tint' color='accent' pr={1}>
                    <TagLabel fontSize='2xl' fontWeight={800} lineHeight={1.2} py={1} pl={1}>
                      {SO_LABEL[s]}
                    </TagLabel>
                    <IconButton
                      aria-label={t('memoria.remove_sound', { defaultValue: 'Treu el so {{ so }}', so: SO_LABEL[s] })}
                      icon={<Icon as={icons.close} />}
                      size='xs'
                      variant='ghost'
                      colorScheme='gray'
                      borderRadius='full'
                      ml={1}
                      onClick={() => setSons(sons.filter((x) => x !== s))}
                    />
                  </Tag>
                ))}
                {lliures.length > 0 && (
                  <Menu placement='bottom-start'>
                    <MenuButton
                      as={Button}
                      variant='outline'
                      colorScheme='gray'
                      borderRadius='full'
                      leftIcon={<Icon as={icons.add} />}
                    >
                      {t('memoria.add_sound', { defaultValue: 'Afegeix un so' })}
                    </MenuButton>
                    <MenuList maxH='60vh' overflowY='auto'>
                      {lliures.map((s) => {
                        const owner = digitOfSo(codi, s)
                        return (
                          <MenuItem key={s} onClick={() => setSons([...sons, s])}>
                            <Flex justify='space-between' w='full' gap={4}>
                              <Text fontWeight={700}>{SO_LABEL[s]}</Text>
                              {owner !== null && owner !== digit && (
                                <Text fontSize='xs' color='textMuted'>
                                  {t('memoria.sound_owner', { defaultValue: 'ara és del {{ owner }}', owner })}
                                </Text>
                              )}
                            </Flex>
                          </MenuItem>
                        )
                      })}
                    </MenuList>
                  </Menu>
                )}
              </Flex>
              <FormHelperText>
                {t('memoria.sounds_help', {
                  defaultValue:
                    'Les consonants que fan aquest número. Un so només pot ser d’un número: si l’afegeixes aquí, es treu de l’altre.',
                })}
              </FormHelperText>
            </FormControl>

            <FormControl>
              <FormLabel>{t('memoria.field_image', { defaultValue: 'La teva imatge' })}</FormLabel>
              <ImatgeField
                value={imatge}
                onChange={setImatge}
                alt={t('memoria.digit_image_alt', { defaultValue: 'Imatge del {{ digit }}', digit })}
                copyFrom={{
                  imatge: digit === null ? null : (fitxer[digit]?.imatge ?? null),
                  label: t('memoria.image_from_fitxer', { defaultValue: 'Fes servir la del fitxer mental' }),
                }}
              />
              <FormHelperText>
                {t('memoria.digit_image_help', {
                  defaultValue:
                    'Una imatge que s’assembli a la xifra o a la lletra: el 0 com un cèrcol, el 5 com una L…',
                })}
              </FormHelperText>
            </FormControl>

            <FormControl>
              <FormLabel>{t('memoria.field_note', { defaultValue: 'Nota' })}</FormLabel>
              <Textarea
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder={t('memoria.digit_note_placeholder', {
                  defaultValue: 'Per exemple: la M té tres potes',
                })}
                rows={2}
                borderRadius='sm'
              />
            </FormControl>
          </Stack>
        </ModalBody>
        <ModalFooter gap={2} pb={{ base: 'calc(16px + env(safe-area-inset-bottom))', sm: 4 }}>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button type='submit' isLoading={isPending}>
            {t('common.save', { defaultValue: 'Desar' })}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
