import { Box, Flex, Portal, Spinner, Text } from '@chakra-ui/react'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { createContext, PropsWithChildren, useCallback, useContext, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '~src/router/routes'
import { activateProfile } from '~src/services/profiles'
import { duration, spring } from '~theme/motion'
import { PERFIL } from '~utils/constants'
import { ACTIVE_PROFILE_ID } from '~utils/profiles'
import { ProfileAvatar } from './ProfileAvatar'
import { useProfiles } from './queries'

type ProfileSwitchValue = {
  switchTo: (id: string) => Promise<void>
  switchingTo: string | null
}

const ProfileSwitchContext = createContext<ProfileSwitchValue | undefined>(undefined)

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Switches to another profile: leaves the current page first (so an open editor saves its pending changes when it
 * closes), waits for the saves to finish and reloads the app in the new profile. A veil with the new profile covers
 * the app meanwhile.
 */
export const ProfileSwitchProvider = ({ children }: PropsWithChildren<{}>) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [switchingTo, setSwitchingTo] = useState<string | null>(null)

  const switchTo = useCallback(
    async (id: string) => {
      if (id === ACTIVE_PROFILE_ID) return
      setSwitchingTo(id)
      navigate(ROUTES.HOME)
      await wait(PERFIL.SWITCH_MIN_MS)
      const deadline = Date.now() + PERFIL.SWITCH_MAX_WAIT_MS
      while (queryClient.isMutating() > 0 && Date.now() < deadline) await wait(50)
      try {
        activateProfile(id)
      } catch {
        // The profile was deleted meanwhile (in another tab): stay here
        setSwitchingTo(null)
      }
    },
    [navigate, queryClient]
  )

  const value = useMemo(() => ({ switchTo, switchingTo }), [switchTo, switchingTo])

  return (
    <ProfileSwitchContext.Provider value={value}>
      {children}
      <SwitchVeil id={switchingTo} />
    </ProfileSwitchContext.Provider>
  )
}

const SwitchVeil = ({ id }: { id: string | null }) => {
  const { t } = useTranslation()
  const { data: profiles } = useProfiles()
  const target = profiles?.find((p) => p.id === id)
  return (
    <Portal>
      <AnimatePresence>
        {id && (
          <Flex
            as={motion.div}
            key='veil'
            position='fixed'
            inset={0}
            // Above modals and popovers: it covers the whole app until the reload
            zIndex='tooltip'
            bg='pageBg'
            direction='column'
            align='center'
            justify='center'
            gap={4}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            // @ts-ignore framer-motion transition prop through Chakra
            transition={{ duration: duration.base }}
            role='status'
            aria-live='polite'
          >
            <Box
              as={motion.div}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              // @ts-ignore framer-motion transition prop through Chakra
              transition={spring.bouncy}
            >
              <ProfileAvatar perfil={target?.perfil} palette={target?.palette} boxSize={20} fontSize='2xl' />
            </Box>
            <Text fontWeight={600}>
              {target?.perfil.nom
                ? t('perfil.switching_named', { defaultValue: 'Obrint el perfil de {{nom}}…', nom: target.perfil.nom })
                : t('perfil.switching', { defaultValue: 'Obrint el perfil…' })}
            </Text>
            <Spinner color='accent' thickness='3px' size='sm' />
          </Flex>
        )}
      </AnimatePresence>
    </Portal>
  )
}

export const useProfileSwitch = () => {
  const ctx = useContext(ProfileSwitchContext)
  if (!ctx) throw new Error('useProfileSwitch must be used within ProfileSwitchProvider')
  return ctx
}
