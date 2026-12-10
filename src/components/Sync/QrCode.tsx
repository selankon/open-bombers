import { Box, BoxProps } from '@chakra-ui/react'
import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

type QrCodeProps = {
  value: string
  // Accessible description of what the code holds
  label: string
} & Omit<BoxProps, 'children'>

// Quiet zone around the code (modules), required by QR readers
const MARGIN = 4

/**
 * A QR code drawn as one SVG path. Always dark on light, in both color modes, so cameras read it.
 */
export const QrCode = ({ value, label, ...props }: QrCodeProps) => {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    const count = qr.getModuleCount()
    let d = ''
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) d += `M${c + MARGIN} ${r + MARGIN}h1v1h-1z`
      }
    }
    return { size: count + MARGIN * 2, path: d }
  }, [value])

  return (
    <Box
      bg='qr.bg'
      color='qr.fg'
      borderRadius='sm'
      w='full'
      maxW='64'
      mx='auto'
      sx={{ aspectRatio: '1' }}
      role='img'
      aria-label={label}
      {...props}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width='100%' height='100%' shapeRendering='crispEdges'>
        <path d={path} fill='currentColor' />
      </svg>
    </Box>
  )
}
