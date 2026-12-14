import { Box, Flex } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { PRESS_SCALE, spring } from '~theme/motion'

const MotionBox = motion(Box)

export interface SegmentedOption<T extends string | number> {
  value: T
  label: string
  isDisabled?: boolean
}

/**
 * Segmented choice of one value (a radio group shaped like the routed tabs)
 */
export const Segmented = <T extends string | number>({
  id,
  value,
  options,
  onChange,
  label,
}: {
  // Unique per screen: names the sliding highlight
  id: string
  value: T
  options: SegmentedOption<T>[]
  onChange: (v: T) => void
  label: string
}) => (
  <Flex
    role='radiogroup'
    aria-label={label}
    bg='surfaceMuted'
    borderWidth='1px'
    borderColor='border'
    borderRadius='full'
    p={1}
    gap={1}
    w='fit-content'
    maxW='full'
    overflowX='auto'
  >
    {options.map((o) => {
      const active = o.value === value
      return (
        <MotionBox
          key={o.value}
          as='button'
          type='button'
          role='radio'
          aria-checked={active}
          disabled={o.isDisabled}
          onClick={() => onChange(o.value)}
          whileTap={o.isDisabled ? undefined : { scale: PRESS_SCALE }}
          position='relative'
          px={{ base: 3, md: 4 }}
          py={1.5}
          borderRadius='full'
          fontSize='sm'
          fontWeight={600}
          whiteSpace='nowrap'
          flexShrink={0}
          color={active ? 'textPrimary' : 'textMuted'}
          opacity={o.isDisabled ? 0.4 : 1}
          cursor={o.isDisabled ? 'not-allowed' : 'pointer'}
          _focusVisible={{ boxShadow: 'outline' }}
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {active && (
            <Box
              as={motion.div}
              layoutId={`segmented-${id}`}
              position='absolute'
              inset={0}
              borderRadius='full'
              bg='surface'
              boxShadow='card'
              // @ts-ignore framer-motion transition prop through Chakra
              transition={spring.smooth}
            />
          )}
          <Box position='relative'>{o.label}</Box>
        </MotionBox>
      )
    })}
  </Flex>
)
