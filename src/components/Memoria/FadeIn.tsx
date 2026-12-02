import { Box } from '@chakra-ui/react'
import { motion, useReducedMotion } from 'framer-motion'
import { ReactNode } from 'react'
import { spring, STAGGER_MAX, STAGGER_STEP } from '~theme/motion'

/**
 * Staggered entrance of a card in a grid (capped, so long grids don't wait)
 */
export const FadeIn = ({ index, children }: { index: number; children: ReactNode }) => {
  const reduce = useReducedMotion()
  return (
    <Box
      as={motion.div}
      h='full'
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      // @ts-ignore framer-motion transition prop through Chakra
      transition={{ ...spring.smooth, delay: Math.min(index, STAGGER_MAX) * STAGGER_STEP }}
    >
      {children}
    </Box>
  )
}
