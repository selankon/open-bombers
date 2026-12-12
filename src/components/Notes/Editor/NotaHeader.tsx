import {
  Badge,
  Box,
  Flex,
  Icon,
  IconButton,
  Input,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Portal,
  Text,
} from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { GlassSurface } from '~components/Layout/Glass/GlassSurface'
import { SaveIndicator } from '~components/Layout/SaveIndicator'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { TemesPicker } from '../TemesPicker'

type NotaHeaderProps = {
  titol: string
  onTitol: (titol: string) => void
  temes: string[]
  onTemes: (temes: string[]) => void
  fixada: boolean
  onFixada: (fixada: boolean) => void
  page: number
  total: number
  hasContent: boolean
  onExport: () => void
  exporting: boolean
  onClear: () => void
  onDelete: () => void
}

/**
 * Floating bar over the sheets of a note: back to the notes, its title (written right there), its temes and its menu
 */
export const NotaHeader = (p: NotaHeaderProps) => {
  const { t } = useTranslation()
  return (
    <Flex
      position='absolute'
      top={3}
      left={{ base: 3, md: 4 }}
      right={{ base: 3, md: 4 }}
      zIndex={10}
      justify='space-between'
      align='flex-start'
      gap={2}
      pointerEvents='none'
    >
      <GlassSurface
        pointerEvents='auto'
        display='flex'
        alignItems='center'
        gap={1}
        minW={0}
        maxW={{ base: 'full', md: 'xl' }}
        flex={{ base: 1, md: 'initial' }}
        p={1}
        borderRadius='full'
        borderWidth='1px'
        borderColor='border'
        boxShadow='raised'
      >
        <IconButton
          as={RouterLink}
          to={ROUTES.NOTES.LIST + '?vista=notes'}
          aria-label={t('notes.back', { defaultValue: 'Torna a les notes' })}
          icon={<Icon as={icons.back} />}
          variant='ghost'
          colorScheme='gray'
          borderRadius='full'
          fontSize='lg'
          flexShrink={0}
        />
        <Input
          value={p.titol}
          onChange={(e) => p.onTitol(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          placeholder={t('notes.untitled', { defaultValue: 'Nota sense títol' })}
          aria-label={t('notes.field_title', { defaultValue: 'Títol' })}
          variant='unstyled'
          fontWeight={700}
          fontSize='sm'
          px={1}
          minW={0}
          flex={1}
          w={{ md: '2xs' }}
        />
        <Popover placement='bottom' isLazy>
          <PopoverTrigger>
            <IconButton
              aria-label={
                p.temes.length
                  ? t('notes.temes_count', { defaultValue: 'Temes de la nota ({{count}})', count: p.temes.length })
                  : t('notes.add_temes', { defaultValue: 'Relaciona-la amb un tema' })
              }
              icon={
                <Flex align='center' gap={1}>
                  <Icon as={icons.temari} />
                  {!!p.temes.length && (
                    <Badge
                      bg='nota.tint'
                      color='accent'
                      borderRadius='full'
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {p.temes.length}
                    </Badge>
                  )}
                </Flex>
              }
              variant='ghost'
              colorScheme='gray'
              borderRadius='full'
              fontSize='lg'
              px={p.temes.length ? 2 : 0}
              flexShrink={0}
            />
          </PopoverTrigger>
          <Portal>
            <PopoverContent
              w='sm'
              maxW='calc(100vw - 24px)'
              borderRadius='md'
              boxShadow='floating'
              borderColor='border'
            >
              <PopoverArrow />
              <PopoverBody p={4}>
                <Text fontWeight={600} fontSize='sm' mb={3}>
                  {t('notes.field_temes', { defaultValue: 'Temes' })}
                </Text>
                <TemesPicker value={p.temes} onChange={p.onTemes} />
              </PopoverBody>
            </PopoverContent>
          </Portal>
        </Popover>
        <Text
          fontSize='xs'
          color='textMuted'
          px={1}
          flexShrink={0}
          display={{ base: 'none', sm: 'block' }}
          sx={{ fontVariantNumeric: 'tabular-nums' }}
          aria-label={t('notes.page_of', { defaultValue: 'Full {{page}} de {{total}}', page: p.page, total: p.total })}
        >
          {p.page} / {p.total}
        </Text>
        <Menu placement='bottom-end' isLazy>
          <MenuButton
            as={IconButton}
            aria-label={t('notes.menu', { defaultValue: 'Opcions de la nota' })}
            icon={<Icon as={icons.more} />}
            variant='ghost'
            colorScheme='gray'
            borderRadius='full'
            fontSize='lg'
            flexShrink={0}
          />
          <Portal>
            <MenuList zIndex='popover'>
              <MenuItem icon={<Icon as={p.fixada ? icons.unpin : icons.pin} />} onClick={() => p.onFixada(!p.fixada)}>
                {p.fixada
                  ? t('notes.unpin', { defaultValue: 'Deixa de fixar-la a dalt' })
                  : t('notes.pin', { defaultValue: 'Fixa-la a dalt de tot' })}
              </MenuItem>
              <MenuItem
                icon={<Icon as={icons.export} />}
                onClick={p.onExport}
                isDisabled={!p.hasContent || p.exporting}
              >
                {t('notes.export', { defaultValue: 'Exporta-la en PDF' })}
              </MenuItem>
              <MenuDivider />
              <MenuItem icon={<Icon as={icons.eraser} />} onClick={p.onClear} isDisabled={!p.hasContent}>
                {t('notes.clear', { defaultValue: 'Esborra el que hi ha als fulls' })}
              </MenuItem>
              <MenuItem icon={<Icon as={icons.delete} />} color='nb.fg' onClick={p.onDelete}>
                {t('notes.delete_note', { defaultValue: 'Esborra la nota' })}
              </MenuItem>
            </MenuList>
          </Portal>
        </Menu>
      </GlassSurface>

      <Box pointerEvents='auto' display={{ base: 'none', md: 'block' }} flexShrink={0}>
        <SaveIndicator />
      </Box>
    </Flex>
  )
}
