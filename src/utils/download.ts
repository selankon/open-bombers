/**
 * Saves a Blob as a file using a temporary link
 */
export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Whether the browser can share files through the Web Share API
 */
export const canShareFiles = () => {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false
  try {
    return navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })
  } catch {
    return false
  }
}

/**
 * Opens the system share sheet with a file. Returns false if the user cancelled.
 */
export const shareFile = async (file: File, title?: string) => {
  try {
    await navigator.share({ files: [file], title })
    return true
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return false
    throw e
  }
}

// The last frame used to print, kept until the next print (removing it too soon cancels the dialog)
let printFrame: { frame: HTMLIFrameElement; url: string } | null = null

/**
 * Prints a PDF. Browsers with a built-in PDF viewer print it from a hidden frame (the print dialog opens
 * on this page); the rest open it in a new tab to print from there, or download it if that's blocked.
 */
export const printPdf = (blob: Blob, fileName: string): 'print' | 'tab' | 'download' => {
  const url = URL.createObjectURL(blob)
  if (navigator.pdfViewerEnabled) {
    if (printFrame) {
      printFrame.frame.remove()
      URL.revokeObjectURL(printFrame.url)
    }
    const frame = document.createElement('iframe')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
    frame.src = url
    frame.onload = () => {
      try {
        frame.contentWindow?.focus()
        frame.contentWindow?.print()
      } catch {
        window.open(url, '_blank')
      }
    }
    document.body.appendChild(frame)
    printFrame = { frame, url }
    return 'print'
  }
  if (window.open(url, '_blank')) return 'tab'
  URL.revokeObjectURL(url)
  downloadBlob(blob, fileName)
  return 'download'
}
