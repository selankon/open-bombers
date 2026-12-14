import {
  Box,
  Button,
  Checkbox,
  Flex,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Text,
  useDisclosure,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { icons } from '~theme/icons'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * The apartats a test is about: a dialog with every tema and its apartats, with a search box
 */
export const ApartatsPicker = ({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) => {
  const { t } = useTranslation()
  const { structure } = useStudyData()
  const { isOpen, onOpen, onClose } = useDisclosure()
  const [cerca, setCerca] = useState('')
  const chosen = new Set(value)

  const temes = useMemo(() => {
    const q = norm(cerca.trim())
    if (!q) return structure.temes
    return structure.temes
      .map((tm) => {
        if (norm(`${temaShortCode(tm)} ${tm.nom}`).includes(q)) return tm
        return { ...tm, apartats: tm.apartats.filter((a) => norm(`${a.num} ${a.titol}`).includes(q)) }
      })
      .filter((tm) => tm.apartats.length)
  }, [structure, cerca])

  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(value)
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
    onChange(Array.from(next))
  }

  return (
    <Flex direction='column' gap={2} align='flex-start'>
      <Button variant='outline' colorScheme='gray' leftIcon={<Icon as={icons.temari} />} onClick={onOpen}>
        {value.length
          ? t('tests.abast.apartats_triats', { defaultValue: '{{count}} apartats triats', count: value.length })
          : t('tests.abast.tria_apartats', { defaultValue: 'Tria els apartats' })}
      </Button>
      <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'lg' }} scrollBehavior='inside'>
        <ModalOverlay />
        <ModalContent borderRadius={{ base: 0, md: 'sheet' }}>
          <ModalHeader pb={2}>{t('tests.abast.tria_apartats', { defaultValue: 'Tria els apartats' })}</ModalHeader>
          <ModalCloseButton aria-label={t('common.close', { defaultValue: 'Tanca' })} />
          <Box px={6} pb={3}>
            <InputGroup size='sm'>
              <InputLeftElement pointerEvents='none'>
                <Icon as={icons.search} color='textMuted' />
              </InputLeftElement>
              <Input
                value={cerca}
                onChange={(e) => setCerca(e.target.value)}
                placeholder={t('tests.abast.cerca', { defaultValue: 'Cerca un tema o un apartat' })}
                borderRadius='md'
              />
            </InputGroup>
          </Box>
          <ModalBody pt={0}>
            <Stack spacing={4}>
              {temes.map((tm) => {
                const ids = tm.apartats.map((a) => a.row_id)
                const n = ids.filter((id) => chosen.has(id)).length
                return (
                  <Box key={tm.id}>
                    <Checkbox
                      isChecked={n === ids.length}
                      isIndeterminate={n > 0 && n < ids.length}
                      onChange={(e) => toggle(ids, e.target.checked)}
                      fontWeight={600}
                    >
                      <Text as='span' color='accent' mr={2} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {temaShortCode(tm)}
                      </Text>
                      {tm.nom}
                    </Checkbox>
                    <Stack pl={6} mt={2} spacing={1.5}>
                      {tm.apartats.map((a) => (
                        <Checkbox
                          key={a.row_id}
                          size='sm'
                          isChecked={chosen.has(a.row_id)}
                          onChange={(e) => toggle([a.row_id], e.target.checked)}
                        >
                          {a.num} {a.titol}
                        </Checkbox>
                      ))}
                    </Stack>
                  </Box>
                )
              })}
              {!temes.length && (
                <Text color='textMuted' fontSize='sm' textAlign='center' py={6}>
                  {t('tests.abast.cap', { defaultValue: 'Cap tema ni apartat conté «{{cerca}}».', cerca })}
                </Text>
              )}
            </Stack>
          </ModalBody>
          <ModalFooter gap={2} pb='calc(16px + env(safe-area-inset-bottom))'>
            {!!value.length && (
              <Button variant='ghost' colorScheme='gray' onClick={() => onChange([])}>
                {t('tests.abast.cap_apartat', { defaultValue: 'Treu-los tots' })}
              </Button>
            )}
            <Button onClick={onClose}>{t('common.done', { defaultValue: 'Fet' })}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Flex>
  )
}
