import {
  Badge,
  Button,
  Flex,
  Icon,
  Menu,
  MenuButton,
  MenuItemOption,
  MenuList,
  MenuOptionGroup,
  Tag,
  TagCloseButton,
  TagLabel,
  Wrap,
  WrapItem,
} from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { icons } from '~theme/icons'

type TemesPickerProps = {
  value: string[]
  onChange: (temes: string[]) => void
  // Text of the button with no tema chosen yet, and with some
  addLabel?: string
  changeLabel?: string
}

/**
 * The temes a note (or a pomodoro) is about: a checkbox menu with every tema, and the chosen ones as removable tags
 */
export const TemesPicker = ({ value, onChange, addLabel, changeLabel }: TemesPickerProps) => {
  const { t } = useTranslation()
  const { structure } = useStudyData()
  const chosen = structure.temes.filter((tm) => value.includes(tm.id))

  return (
    <Flex direction='column' gap={2} align='flex-start'>
      {!!chosen.length && (
        <Wrap spacing={2}>
          {chosen.map((tm) => (
            <WrapItem key={tm.id}>
              <Tag borderRadius='full' bg='nota.tint' color='accent' maxW='full'>
                <TagLabel title={tm.nom}>
                  {temaShortCode(tm)} · {tm.nom}
                </TagLabel>
                <TagCloseButton
                  aria-label={t('notes.remove_tema', { defaultValue: 'Treu el tema {{tema}}', tema: tm.nom })}
                  onClick={() => onChange(value.filter((id) => id !== tm.id))}
                />
              </Tag>
            </WrapItem>
          ))}
        </Wrap>
      )}
      <Menu closeOnSelect={false} placement='bottom-start' isLazy>
        <MenuButton as={Button} variant='outline' colorScheme='gray' leftIcon={<Icon as={icons.temari} />}>
          {chosen.length
            ? (changeLabel ?? t('notes.change_temes', { defaultValue: 'Canvia els temes' }))
            : (addLabel ?? t('notes.add_temes', { defaultValue: 'Relaciona-la amb un tema' }))}
        </MenuButton>
        <MenuList maxH='50vh' overflowY='auto' maxW='calc(100vw - 32px)' zIndex='popover'>
          <MenuOptionGroup type='checkbox' value={value} onChange={(v) => onChange(v as string[])}>
            {structure.temes.map((tm) => (
              <MenuItemOption key={tm.id} value={tm.id}>
                <Badge
                  mr={2}
                  bg='nota.tint'
                  color='accent'
                  textTransform='none'
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {temaShortCode(tm)}
                </Badge>
                {tm.nom}
              </MenuItemOption>
            ))}
          </MenuOptionGroup>
        </MenuList>
      </Menu>
    </Flex>
  )
}

/**
 * The short codes of the temes of a note (T3, T12…), with the full name on hover
 */
export const TemaBadges = ({ temes }: { temes: string[] }) => {
  const { structure } = useStudyData()
  const list = structure.temes.filter((tm) => temes.includes(tm.id))
  if (!list.length) return null
  return (
    <>
      {list.map((tm) => (
        <Badge
          key={tm.id}
          title={tm.nom}
          borderRadius='full'
          px={2}
          bg='nota.tint'
          color='accent'
          textTransform='none'
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {temaShortCode(tm)}
        </Badge>
      ))}
    </>
  )
}
