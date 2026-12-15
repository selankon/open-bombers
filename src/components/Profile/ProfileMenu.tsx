import {
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerOverlay,
  Flex,
  Icon,
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Stack,
  Text,
  useBreakpointValue,
  useDisclosure,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, matchPath, useLocation } from 'react-router-dom'
import { PROFILE_MENU_ITEMS } from '~components/Navbar/navItems'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { PRESS_SCALE, spring } from '~theme/motion'
import { profileName } from './names'
import { ProfileAvatar } from './ProfileAvatar'
import { useProfileSwitch } from './ProfileSwitchContext'
import { usePerfil, useProfiles } from './queries'

/**
 * Avatar of the active profile in the navbar. It opens a menu (a popover on desktop, a bottom sheet on phones) with
 * the secondary pages (Notes), the other profiles to switch to and the profile settings. New profiles are made in
 * Ajustos: it's a secondary option.
 */
export const ProfileMenu = () => {
  const { t } = useTranslation()
  const { data: perfil } = usePerfil()
  const menu = useDisclosure()
  const isDesktop = useBreakpointValue({ base: false, md: true }, { ssr: false })

  const { pathname } = useLocation()
  // The avatar shows it when the current page is one of its menu
  const inMenu = PROFILE_MENU_ITEMS.some((item) => item.match.some((p) => matchPath(p, pathname)))

  const label = perfil?.nom
    ? t('nav.profile_named', { defaultValue: 'El teu perfil: {{nom}}', nom: perfil.nom })
    : t('nav.profile', { defaultValue: 'El teu perfil' })

  const trigger = (
    <Box
      as={motion.button}
      type='button'
      aria-label={label}
      aria-haspopup='dialog'
      aria-expanded={menu.isOpen}
      title={perfil?.nom || undefined}
      onClick={menu.onToggle}
      whileTap={{ scale: PRESS_SCALE }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spring.snappy}
      ml={1}
      position='relative'
      borderRadius='full'
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '2px' }}
    >
      <ProfileAvatar perfil={perfil} size='sm' />
      {inMenu && (
        <Box
          position='absolute'
          bottom={0}
          right={0}
          boxSize={2.5}
          borderRadius='full'
          bg='accent'
          borderWidth='2px'
          borderColor='surface'
        />
      )}
    </Box>
  )

  const panel = <ProfilesPanel onDone={menu.onClose} />

  return (
    <>
      {isDesktop ? (
        <Popover isOpen={menu.isOpen} onClose={menu.onClose} placement='bottom-end' isLazy>
          <PopoverTrigger>{trigger}</PopoverTrigger>
          <PopoverContent w='xs' borderRadius='card' boxShadow='floating' borderColor='border' bg='surface'>
            <PopoverBody p={2}>{panel}</PopoverBody>
          </PopoverContent>
        </Popover>
      ) : (
        <>
          {trigger}
          <Drawer isOpen={menu.isOpen} onClose={menu.onClose} placement='bottom'>
            <DrawerOverlay />
            <DrawerContent borderTopRadius='sheet' pb='env(safe-area-inset-bottom)' aria-label={label}>
              <Box w={10} h={1} borderRadius='full' bg='border' mx='auto' mt={3} />
              <DrawerBody px={3} py={3}>
                {panel}
              </DrawerBody>
            </DrawerContent>
          </Drawer>
        </>
      )}
    </>
  )
}

const ProfilesPanel = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation()
  const { data: profiles = [] } = useProfiles()
  const { switchTo } = useProfileSwitch()
  const { pathname } = useLocation()
  const [opening, setOpening] = useState<string | null>(null)
  const active = profiles.find((p) => p.actiu)
  const others = profiles.filter((p) => !p.actiu)

  return (
    <Stack spacing={1}>
      {active && (
        <Flex align='center' gap={3} px={2} py={2}>
          <ProfileAvatar perfil={active.perfil} size='md' />
          <Box minW={0}>
            <Text fontWeight={700} noOfLines={1}>
              {profileName(t, active)}
            </Text>
            {others.length > 0 && (
              <Text fontSize='xs' color='textMuted'>
                {t('perfil.active', { defaultValue: 'Perfil actiu' })}
              </Text>
            )}
          </Box>
        </Flex>
      )}

      {PROFILE_MENU_ITEMS.map((item) => (
        <PanelButton
          key={item.path}
          icon={<Icon as={item.icon} boxSize={5} />}
          as={RouterLink}
          to={item.path}
          onClick={onDone}
          isActive={item.match.some((p) => matchPath(p, pathname))}
        >
          {t(item.labelKey, { defaultValue: item.defaultLabel })}
        </PanelButton>
      ))}

      {others.length > 0 && (
        <>
          <Text px={2} pt={2} fontSize='xs' fontWeight={600} color='textMuted'>
            {t('perfil.switch_to', { defaultValue: 'Canvia de perfil' })}
          </Text>
          {others.map((p) => (
            <PanelButton
              key={p.id}
              icon={<ProfileAvatar perfil={p.perfil} palette={p.palette} size='xs' />}
              isLoading={opening === p.id}
              onClick={() => {
                setOpening(p.id)
                switchTo(p.id)
              }}
            >
              {profileName(t, p)}
            </PanelButton>
          ))}
        </>
      )}

      <Box h='1px' bg='border' mx={2} my={1} />
      <PanelButton
        icon={<Icon as={icons.settings} boxSize={5} />}
        as={RouterLink}
        to={`${ROUTES.SETTINGS}#perfil`}
        onClick={onDone}
      >
        {t('perfil.edit', { defaultValue: 'Edita el perfil' })}
      </PanelButton>
    </Stack>
  )
}

const PanelButton = ({
  icon,
  children,
  ...props
}: {
  icon: JSX.Element
  children: string
  onClick?: () => void
  isLoading?: boolean
  isActive?: boolean
  as?: any
  to?: string
}) => (
  <Button
    variant='ghost'
    colorScheme='gray'
    justifyContent='flex-start'
    size='md'
    h={12}
    px={2}
    fontWeight={600}
    leftIcon={
      <Flex boxSize={6} align='center' justify='center' color='textMuted'>
        {icon}
      </Flex>
    }
    iconSpacing={3}
    {...props}
  >
    <Text as='span' noOfLines={1}>
      {children}
    </Text>
  </Button>
)
