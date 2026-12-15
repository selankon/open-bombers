import { Box, Button, Flex, Grid, Heading, Icon, Stack, Text, useBreakpointValue } from '@chakra-ui/react'
import { AnimatePresence, motion } from 'framer-motion'
import { ReactNode, useEffect } from 'react'
import { IconType } from 'react-icons'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { Card, PageHeader } from '~components/Layout/LayoutComponents'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring, STAGGER_MAX, STAGGER_STEP } from '~theme/motion'

export interface SettingsSectionDef {
  // Also the URL hash that opens it (#sincronitzacio, #tests…), so old links keep working
  id: string
  title: string
  // Shorter name for the list of sections, when the title doesn't fit there
  short?: string
  // One line on the list of sections (phones) and under the title
  desc: string
  icon: IconType
  content: ReactNode
}

// History state of a section opened from the list, so "back" can return to it
interface FromList {
  fromList?: boolean
}

/**
 * Ajustos split in sections. Desktop: the sections on the left and the chosen one on the right. Phones: the list of
 * sections, and each one opens on its own screen. The chosen section is the URL hash.
 */
export const SettingsLayout = ({ sections, footer }: { sections: SettingsSectionDef[]; footer?: ReactNode }) => {
  const { t } = useTranslation()
  const { hash, state } = useLocation()
  const navigate = useNavigate()
  const isDesktop = useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false
  const chosen = sections.find((s) => s.id === hash.slice(1))
  // Desktop always shows one section: the first one when none is chosen
  const current = chosen ?? (isDesktop ? sections[0] : undefined)

  // Every section starts at the top of the page
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [current?.id])

  const open = (id: string) =>
    isDesktop
      ? navigate({ hash: `#${id}` }, { replace: true })
      : navigate({ hash: `#${id}` }, { state: { fromList: true } })

  // Back to the list (phones): the history step when the section was opened from it, otherwise a fresh list
  const back = () => ((state as FromList | null)?.fromList ? navigate(-1) : navigate({ hash: '' }, { replace: true }))

  const body = current && (
    <AnimatePresence mode='wait' initial={false}>
      <Box
        key={current.id}
        as={motion.div}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        // @ts-ignore framer-motion transition prop through Chakra
        transition={spring.smooth}
      >
        <Card as='section' aria-labelledby={`ajustos-${current.id}`} p={{ base: 4, md: 6 }}>
          <Heading id={`ajustos-${current.id}`} size='sm' mb={1}>
            {current.title}
          </Heading>
          <Text fontSize='sm' color='textMuted' mb={5}>
            {current.desc}
          </Text>
          {current.content}
        </Card>
      </Box>
    </AnimatePresence>
  )

  if (!isDesktop) {
    if (current) {
      return (
        <Stack spacing={4}>
          <Box>
            <Button
              variant='ghost'
              colorScheme='gray'
              leftIcon={<Icon as={icons.back} />}
              onClick={back}
              ml={-2}
              color='textMuted'
            >
              {t('settings.title', { defaultValue: 'Ajustos' })}
            </Button>
          </Box>
          {body}
        </Stack>
      )
    }
    return (
      <>
        <PageHeader title={t('settings.title', { defaultValue: 'Ajustos' })} />
        <Card as='nav' aria-label={t('settings.sections', { defaultValue: 'Seccions dels ajustos' })} p={2}>
          {sections.map((s, i) => (
            <SectionRow key={s.id} section={s} index={i} onClick={() => open(s.id)} />
          ))}
        </Card>
        {footer}
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('settings.title', { defaultValue: 'Ajustos' })} />
      <Grid templateColumns={{ md: '220px 1fr', lg: '240px 1fr' }} gap={{ md: 6, lg: 8 }} alignItems='start'>
        <Stack
          as='nav'
          aria-label={t('settings.sections', { defaultValue: 'Seccions dels ajustos' })}
          spacing={1}
          position='sticky'
          top='calc(env(safe-area-inset-top) + 72px)'
        >
          {sections.map((s) => {
            const active = s.id === current?.id
            return (
              <Box
                key={s.id}
                as={motion.button}
                type='button'
                onClick={() => open(s.id)}
                whileTap={{ scale: PRESS_SCALE }}
                // @ts-ignore framer-motion transition prop through Chakra
                transition={spring.snappy}
                position='relative'
                textAlign='left'
                px={3}
                py={2}
                borderRadius='sm'
                fontSize='sm'
                fontWeight={600}
                color={active ? 'textPrimary' : 'textMuted'}
                _hover={{ color: 'textPrimary' }}
                _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '2px' }}
                aria-current={active ? 'page' : undefined}
              >
                {active && (
                  <Box
                    as={motion.div}
                    layoutId='settings-pill'
                    position='absolute'
                    inset={0}
                    borderRadius='sm'
                    bg='primary.100'
                    _dark={{ bg: 'whiteAlpha.200' }}
                    // @ts-ignore framer-motion transition prop through Chakra
                    transition={spring.smooth}
                  />
                )}
                <Flex position='relative' align='center' gap={3}>
                  <Icon as={s.icon} boxSize={5} color={active ? 'accent' : undefined} />
                  <Text as='span' noOfLines={1}>
                    {s.short ?? s.title}
                  </Text>
                </Flex>
              </Box>
            )
          })}
        </Stack>
        <Box minW={0}>
          {body}
          {footer}
        </Box>
      </Grid>
    </>
  )
}

const SectionRow = ({
  section,
  index,
  onClick,
}: {
  section: SettingsSectionDef
  index: number
  onClick: () => void
}) => (
  <Flex
    as={motion.button}
    type='button'
    onClick={onClick}
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    whileTap={{ scale: PRESS_SCALE }}
    // @ts-ignore framer-motion transition prop through Chakra
    transition={{ ...spring.smooth, delay: Math.min(index, STAGGER_MAX) * STAGGER_STEP }}
    w='full'
    align='center'
    gap={3}
    px={2}
    py={3}
    borderRadius='sm'
    textAlign='left'
    _hover={{ bg: 'surfaceMuted' }}
    _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '-2px' }}
  >
    <Flex
      boxSize={10}
      flexShrink={0}
      align='center'
      justify='center'
      borderRadius='sm'
      bg='surfaceMuted'
      color='accent'
    >
      <Icon as={section.icon} boxSize={5} />
    </Flex>
    <Box flex={1} minW={0}>
      <Text fontWeight={600}>{section.short ?? section.title}</Text>
      <Text fontSize='sm' color='textMuted' noOfLines={1}>
        {section.desc}
      </Text>
    </Box>
    <Icon as={icons.next} boxSize={4} color='textMuted' />
  </Flex>
)
