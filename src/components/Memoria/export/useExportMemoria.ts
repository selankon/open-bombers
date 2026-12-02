import { useTheme, useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { imageForPdf } from '~components/Anotacions/export/images'
import { lightResolver } from '~components/Mapes/export/colors'
import { MEMORIA, PDF } from '~utils/constants'
import { downloadBlob, printPdf } from '~utils/download'
import { MemoriaState } from '../types'
import { buildCodiPdf, buildFitxerPdf } from './pdf'

export type MemoriaFull = 'codi' | 'fitxer'
export type MemoriaExportMode = 'download' | 'print'

/**
 * Printable PDF of the phonetic code or the mental file: download it or print it
 */
export const useExportMemoria = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const theme = useTheme()
  const [busy, setBusy] = useState<MemoriaExportMode | null>(null)

  const exportPdf = async (full: MemoriaFull, mode: MemoriaExportMode, state: MemoriaState) => {
    setBusy(mode)
    try {
      const resolve = lightResolver(theme)
      const options = {
        tint: resolve('primary.100'),
        accent: resolve('primary.700'),
        title:
          full === 'codi'
            ? t('memoria.tab_codi', { defaultValue: 'Codi fonètic' })
            : t('memoria.tab_fitxer', { defaultValue: 'Fitxer mental' }),
        recorda: t('memoria.pdf_recorda', { defaultValue: 'Recorda' }),
        author: PDF.EXPORT_AUTHOR,
        loadImage: imageForPdf,
      }
      // pdf-lib only loads when someone exports
      const lib = await import('pdf-lib')
      const bytes =
        full === 'codi' ? await buildCodiPdf(lib, state, options) : await buildFitxerPdf(lib, state, options)
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
      const fileName = full === 'codi' ? MEMORIA.CODI_PDF_NAME : MEMORIA.FITXER_PDF_NAME
      const how = mode === 'print' ? printPdf(blob, fileName) : (downloadBlob(blob, fileName), 'download')
      if (how === 'download')
        toast({
          title: t('memoria.pdf_downloaded', { defaultValue: 'PDF descarregat' }),
          description:
            mode === 'print'
              ? t('memoria.pdf_print_fallback', {
                  defaultValue:
                    'Aquest navegador no pot imprimir-lo directament: obre el fitxer i imprimeix-lo des d’allà.',
                })
              : undefined,
          status: 'success',
          duration: 3000,
        })
    } catch {
      toast({
        title: t('memoria.pdf_error', { defaultValue: 'No s’ha pogut preparar el PDF' }),
        description: t('memoria.pdf_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat en crear el fitxer. Torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    } finally {
      setBusy(null)
    }
  }

  return { exportPdf, busy }
}
