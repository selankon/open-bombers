import { useTranslation } from 'react-i18next'
import { useSavedPdfs, useSavePdfs } from '~components/Temari/queries'
import { isRecursPdfId } from '~components/Temari/recursos'
import { TemariPdf } from '~components/Temari/types'
import { usePdfActions } from '~components/Temari/usePdfActions'
import { useExportPdf } from '../export/useExportPdf'
import { countPagines } from '../logic'
import type { PDFDocumentProxy } from '../pdfjs'
import { useSaveAnotacions } from '../queries'
import { PageSize, Pagines } from '../types'
import { Visor } from './Visor'
import { VisorHeader } from './VisorHeader'

type PdfVisorProps = {
  pdf: TemariPdf
  title: string
  subtitle: string | null
  doc: PDFDocumentProxy
  sizes: PageSize[]
  initial: Pagines
}

/**
 * The reader over a syllabus PDF: annotations saved apart from the PDF, which can be exported burnt into a copy
 */
export const PdfVisor = ({ pdf, title, subtitle, doc, sizes, initial }: PdfVisorProps) => {
  const { t } = useTranslation()
  const { exportPdf, busy: exporting } = useExportPdf()
  const { download } = usePdfActions()
  const { data: savedPdfs = [] } = useSavedPdfs()
  const { mutate: saveOffline } = useSavePdfs()
  const { mutateAsync: saveAnotacions } = useSaveAnotacions()

  const onSave = async (pagines: Pagines) => {
    await saveAnotacions({ id: pdf.id, pagines })
    // Annotated PDFs are kept on the device, so the notes can always be read offline
    if (countPagines(pagines) && !isRecursPdfId(pdf.id) && !savedPdfs.includes(pdf.id) && navigator.onLine)
      saveOffline({ ids: [pdf.id] })
  }

  return (
    <Visor
      doc={doc}
      sizes={sizes}
      initial={initial}
      label={t('anotacions.reader_label', { defaultValue: 'Pàgines de {{title}}', title })}
      onSave={onSave}
      clearBody={t('anotacions.clear_body_all', {
        defaultValue:
          'S’esborraran els traços, els ressaltats, les formes, les imatges, els textos i les notes de totes les pàgines d’aquest PDF. El PDF original no es toca, i mentre no surtis del lector ho pots desfer amb Desfés.',
      })}
      renderHeader={(api) => (
        <VisorHeader
          title={title}
          subtitle={subtitle}
          page={api.page}
          total={api.total}
          onGoToPage={api.goToPage}
          hasAnnotations={api.hasAnnotations}
          onExport={async () => exportPdf(pdf, await api.flush())}
          exporting={exporting}
          onDownloadOriginal={() => download(pdf)}
          onClear={api.askClear}
        />
      )}
    />
  )
}
