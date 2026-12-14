import { Box, BoxProps } from '@chakra-ui/react'
import { ReactNode } from 'react'
import { Fase } from './types'

type TimerRingProps = {
  fase: Fase
  // 0 (just started) to 1 (ended)
  progress: number
  size: BoxProps['boxSize']
  stroke?: number
  children?: ReactNode
}

const R = 46

/**
 * The time of the period as a ring that empties, with the clock in the middle
 */
export const TimerRing = ({ fase, progress, size, stroke = 4, children }: TimerRingProps) => {
  const circumference = 2 * Math.PI * R
  const left = Math.min(1, Math.max(0, 1 - progress))
  return (
    <Box position='relative' boxSize={size} flexShrink={0}>
      <Box as='svg' viewBox='0 0 100 100' boxSize='full' transform='rotate(-90deg)' aria-hidden>
        <Box as='circle' cx={50} cy={50} r={R} fill='none' stroke='pomodoro.track' strokeWidth={stroke} />
        <Box
          as='circle'
          cx={50}
          cy={50}
          r={R}
          fill='none'
          stroke={`fase.${fase}`}
          strokeWidth={stroke}
          strokeLinecap='round'
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - left)}
        />
      </Box>
      <Box position='absolute' inset={0} display='flex' alignItems='center' justifyContent='center'>
        {children}
      </Box>
    </Box>
  )
}
