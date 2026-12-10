/**
 * Pictures pasted or picked: downscaled and re-encoded so they stay small enough for backups
 */

export type ImatgeData = { src: string; w: number; h: number }

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load error'))
    img.src = url
  })

// Draws a part of the picture (`sx, sy, sw, sh`, natural px) on a `w`×`h` canvas and encodes it
const encode = (img: HTMLImageElement, [sx, sy, sw, sh]: number[], w: number, h: number, quality: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
  // WebP keeps transparency and is small; browsers that can't encode it fall back to JPEG
  let src = canvas.toDataURL('image/webp', quality)
  if (!src.startsWith('data:image/webp')) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    src = canvas.toDataURL('image/jpeg', quality)
  }
  return { src, w, h }
}

const withImage = async <T>(file: Blob, fn: (img: HTMLImageElement) => T): Promise<T> => {
  const url = URL.createObjectURL(file)
  try {
    return fn(await loadImage(url))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** The picture as a data URL whose longest side is at most `maxPx` */
export const downscaleImage = (file: Blob, maxPx: number, quality: number): Promise<ImatgeData> =>
  withImage(file, (img) => {
    const { naturalWidth: nw, naturalHeight: nh } = img
    const scale = Math.min(1, maxPx / Math.max(nw, nh))
    const w = Math.max(1, Math.round(nw * scale))
    const h = Math.max(1, Math.round(nh * scale))
    return encode(img, [0, 0, nw, nh], w, h, quality)
  })

/** The centered square of the picture, at most `maxPx` wide (for avatars) */
export const squareImage = (file: Blob, maxPx: number, quality: number): Promise<ImatgeData> =>
  withImage(file, (img) => {
    const { naturalWidth: nw, naturalHeight: nh } = img
    const side = Math.min(nw, nh)
    const px = Math.max(1, Math.min(maxPx, side))
    return encode(img, [(nw - side) / 2, (nh - side) / 2, side, side], px, px, quality)
  })

/** First picture of a paste / drop, if any */
export const imageFromData = (data: DataTransfer | null) => {
  if (!data) return null
  for (const item of Array.from(data.items || [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile()
  }
  return Array.from(data.files || []).find((f) => f.type.startsWith('image/')) ?? null
}
