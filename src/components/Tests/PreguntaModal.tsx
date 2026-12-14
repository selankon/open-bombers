import {
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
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
  Radio,
  RadioGroup,
  Select,
  Stack,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { icons } from '~theme/icons'
import { TESTS } from '~utils/constants'
import { useSavePropia } from './queries'
import { PreguntaDesada } from './types'

type Draft = {
  tema_id: string
  row_id: string
  enunciat: string
  opcions: string[]
  correcta: string
  explicacio: string
}

const draftOf = (pregunta: PreguntaDesada | null, temaId?: string): Draft => ({
  tema_id: pregunta?.tema_id ?? temaId ?? '',
  row_id: pregunta?.row_id ?? '',
  enunciat: pregunta?.enunciat ?? '',
  opcions: pregunta ? pregunta.opcions.map((o) => o.text) : ['', '', '', ''],
  correcta: pregunta?.correcta ?? 'A',
  explicacio: pregunta?.explicacio ?? '',
})

/**
 * Writes or edits one of the user's own questions
 */
export const PreguntaModal = ({
  isOpen,
  onClose,
  pregunta,
  temaId,
}: {
  isOpen: boolean
  onClose: () => void
  // null: a new question
  pregunta: PreguntaDesada | null
  // Tema of a new question (the one filtered in the list)
  temaId?: string
}) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { structure } = useStudyData()
  const [draft, setDraft] = useState<Draft>(() => draftOf(pregunta, temaId))
  const [tried, setTried] = useState(false)
  const save = useSavePropia({
    onSuccess: () => {
      toast({
        title: pregunta
          ? t('tests.propies.desada', { defaultValue: 'Pregunta desada' })
          : t('tests.propies.afegida', { defaultValue: 'Pregunta afegida' }),
        status: 'success',
        duration: 3000,
      })
      onClose()
    },
    onError: () =>
      toast({
        title: t('tests.propies.save_error', { defaultValue: 'No s’ha pogut desar la pregunta' }),
        description: t('tests.propies.save_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })

  const tema = structure.temes.find((tm) => tm.id === draft.tema_id)
  const set = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }))
  const claus = TESTS.CLAUS.slice(0, draft.opcions.length)
  const errors = {
    tema: !draft.tema_id,
    enunciat: !draft.enunciat.trim(),
    opcions: draft.opcions.some((o) => !o.trim()),
  }
  const valid = !errors.tema && !errors.enunciat && !errors.opcions

  const setOpcio = (i: number, text: string) => set({ opcions: draft.opcions.map((o, j) => (j === i ? text : o)) })
  const removeOpcio = (i: number) => {
    const opcions = draft.opcions.filter((_, j) => j !== i)
    // The right answer keeps pointing at the same text, or falls back to A
    const correctaIndex = TESTS.CLAUS.indexOf(draft.correcta as (typeof TESTS.CLAUS)[number])
    const next = correctaIndex === i ? 0 : correctaIndex > i ? correctaIndex - 1 : correctaIndex
    set({ opcions, correcta: TESTS.CLAUS[Math.max(0, next)] })
  }

  const submit = () => {
    setTried(true)
    if (!valid) return
    save.mutate({
      id: pregunta?.id,
      tema_id: draft.tema_id,
      row_id: draft.row_id || undefined,
      enunciat: draft.enunciat,
      opcions: draft.opcions,
      correcta: draft.correcta,
      explicacio: draft.explicacio,
    })
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'xl' }} scrollBehavior='inside'>
      <ModalOverlay />
      <ModalContent borderRadius={{ base: 0, md: 'sheet' }}>
        <ModalHeader>
          {pregunta
            ? t('tests.propies.edita', { defaultValue: 'Edita la pregunta' })
            : t('tests.propies.nova', { defaultValue: 'Nova pregunta' })}
        </ModalHeader>
        <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tanca' })} />
        <ModalBody>
          <Stack spacing={4}>
            <Flex gap={3} direction={{ base: 'column', md: 'row' }}>
              <FormControl isInvalid={tried && errors.tema} flex={1}>
                <FormLabel fontSize='sm'>{t('tests.propies.tema', { defaultValue: 'Tema' })}</FormLabel>
                <Select
                  value={draft.tema_id}
                  onChange={(e) => set({ tema_id: e.target.value, row_id: '' })}
                  placeholder={t('tests.propies.tria_tema', { defaultValue: 'Tria un tema' })}
                  bg='surface'
                  borderRadius='md'
                >
                  {structure.temes.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {temaShortCode(tm)} · {tm.nom}
                    </option>
                  ))}
                </Select>
                <FormErrorMessage>
                  {t('tests.propies.cal_tema', { defaultValue: 'Tria de quin tema és la pregunta.' })}
                </FormErrorMessage>
              </FormControl>
              <FormControl flex={1} isDisabled={!tema}>
                <FormLabel fontSize='sm'>
                  {t('tests.propies.apartat', { defaultValue: 'Apartat (opcional)' })}
                </FormLabel>
                <Select
                  value={draft.row_id}
                  onChange={(e) => set({ row_id: e.target.value })}
                  bg='surface'
                  borderRadius='md'
                >
                  <option value=''>{t('tests.propies.tot_el_tema', { defaultValue: 'Tot el tema' })}</option>
                  {tema?.apartats.map((a) => (
                    <option key={a.row_id} value={a.row_id}>
                      {a.num} {a.titol}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </Flex>

            <FormControl isInvalid={tried && errors.enunciat}>
              <FormLabel fontSize='sm'>{t('tests.propies.enunciat', { defaultValue: 'Pregunta' })}</FormLabel>
              <Textarea
                value={draft.enunciat}
                onChange={(e) => set({ enunciat: e.target.value })}
                rows={3}
                borderRadius='md'
                bg='surface'
              />
              <FormErrorMessage>
                {t('tests.propies.cal_enunciat', { defaultValue: 'Escriu la pregunta.' })}
              </FormErrorMessage>
            </FormControl>

            <FormControl isInvalid={tried && errors.opcions}>
              <FormLabel fontSize='sm'>
                {t('tests.propies.opcions', { defaultValue: 'Respostes (marca la correcta)' })}
              </FormLabel>
              <RadioGroup value={draft.correcta} onChange={(v) => set({ correcta: v })}>
                <Stack spacing={2}>
                  {draft.opcions.map((o, i) => (
                    <Flex key={i} align='center' gap={2}>
                      <Radio
                        value={claus[i]}
                        colorScheme='primary'
                        aria-label={t('tests.propies.es_correcta', {
                          defaultValue: 'La {{clau}} és la correcta',
                          clau: claus[i],
                        })}
                      />
                      <Text fontWeight={700} w={4} color='textMuted'>
                        {claus[i]}
                      </Text>
                      <Input value={o} onChange={(e) => setOpcio(i, e.target.value)} borderRadius='md' bg='surface' />
                      <IconButton
                        aria-label={t('tests.propies.treu_opcio', {
                          defaultValue: 'Treu la resposta {{clau}}',
                          clau: claus[i],
                        })}
                        icon={<Icon as={icons.close} />}
                        variant='ghost'
                        colorScheme='gray'
                        size='sm'
                        isDisabled={draft.opcions.length <= TESTS.OPCIONS_MIN}
                        onClick={() => removeOpcio(i)}
                      />
                    </Flex>
                  ))}
                </Stack>
              </RadioGroup>
              <FormErrorMessage>
                {t('tests.propies.cal_opcions', { defaultValue: 'Omple totes les respostes o treu les que sobren.' })}
              </FormErrorMessage>
              {draft.opcions.length < TESTS.OPCIONS_MAX && (
                <Button
                  mt={2}
                  size='sm'
                  variant='ghost'
                  leftIcon={<Icon as={icons.add} />}
                  onClick={() => set({ opcions: [...draft.opcions, ''] })}
                >
                  {t('tests.propies.afegeix_opcio', { defaultValue: 'Afegeix una resposta' })}
                </Button>
              )}
            </FormControl>

            <FormControl>
              <FormLabel fontSize='sm'>
                {t('tests.propies.explicacio', { defaultValue: 'Explicació (opcional)' })}
              </FormLabel>
              <Textarea
                value={draft.explicacio}
                onChange={(e) => set({ explicacio: e.target.value })}
                rows={2}
                borderRadius='md'
                bg='surface'
              />
            </FormControl>
          </Stack>
        </ModalBody>
        <ModalFooter gap={2} pb='calc(16px + env(safe-area-inset-bottom))'>
          <Button variant='ghost' colorScheme='gray' onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel·lar' })}
          </Button>
          <Button onClick={submit} isLoading={save.isPending}>
            {t('common.save', { defaultValue: 'Desa' })}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
