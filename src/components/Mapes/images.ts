import { MAPA } from '~utils/constants'
import { downscaleImage } from '~utils/images'

export { imageFromData } from '~utils/images'

/**
 * Pictures pasted or picked: downscaled and re-encoded so maps stay small enough for backups
 */
export const imageFromFile = (file: Blob) => downscaleImage(file, MAPA.IMAGE_MAX_PX, MAPA.IMAGE_QUALITY)
