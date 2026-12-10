import { Box, Icon, IconButton, Tooltip } from '@chakra-ui/react'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '~src/router/routes'
import { SyncPhase } from '~src/services/sync/types'
import { duration } from '~theme/motion'
import { useSync } from './SyncContext'
import { useSyncLabels } from './useSyncLabels'

/**
 * Icon of a sync phase; it turns while syncing (unless the user prefers reduced motion)
 */
export const SyncPhaseIcon = ({ phase, boxSize = 5 }: { phase: SyncPhase; boxSize?: number }) => {
  const reduce = useReducedMotion()
  const { phaseInfo } = useSyncLabels()
  const info = phaseInfo(phase)
  const spinning = phase === 'syncing' && !reduce
  return (
    <Box
      as={motion.span}
      display='inline-flex'
      animate={spinning ? { rotate: 360 } : { rotate: 0 }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={spinning ? { duration: duration.spin, ease: 'linear', repeat: Infinity } : { duration: 0 }}
    >
      <Icon as={info.icon} boxSize={boxSize} color={info.color} />
    </Box>
  )
}

/**
 * Small cloud button in the navbar with the sync state; it opens the sync settings
 */
export const SyncStatusIndicator = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { connected, status } = useSync()
  const { phaseInfo } = useSyncLabels()
  if (!connected) return null
  const label = t('sync.indicator', {
    defaultValue: 'Sincronització: {{ state }}',
    state: phaseInfo(status.phase).label,
  })
  return (
    <Tooltip label={label} openDelay={400}>
      <IconButton
        aria-label={label}
        icon={<SyncPhaseIcon phase={status.phase} />}
        variant='ghost'
        colorScheme='gray'
        size='sm'
        borderRadius='full'
        onClick={() => navigate({ pathname: ROUTES.SETTINGS, hash: '#sincronitzacio' })}
      />
    </Tooltip>
  )
}
