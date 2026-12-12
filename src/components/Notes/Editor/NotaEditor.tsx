import { Button, Icon, useDisclosure } from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useExportPdf } from '~components/Anotacions/export/useExportPdf'
import { countPagines } from '~components/Anotacions/logic'
import { Pagines } from '~components/Anotacions/types'
import { Visor } from '~components/Anotacions/Visor/Visor'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useMemoriaToasts } from '~components/Memoria/useToasts'
import { newId } from '~components/Mapes/logic'
import { notaPath, NOVA_NOTA, ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { NOTES } from '~utils/constants'
import { NOTA_PAGE } from '../logic'
import { useCreateNota, useNota, useRemoveNota, useSaveNotaInfo, useSavePagines } from '../queries'
import { Nota } from '../types'
import { NotaHeader } from './NotaHeader'

const FULL_H = 'calc(100dvh - 56px - env(safe-area-inset-top))'

// "Fórmula del cabal" → "formula-del-cabal.pdf"
const fileNameOf = (titol: string, fallback: string) =>
  (titol
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || fallback) + '.pdf'

const draftNota = (id: string, temaId: string | null): Nota => {
  const t = new Date().toISOString()
  return {
    id,
    tipus: 'nota',
    titol: '',
    text: '',
    pagines: {},
    temes: temaId ? [temaId] : [],
    fet: false,
    fet_el: null,
    data: null,
    fixada: false,
    creat: t,
    modificat: t,
  }
}

/**
 * The sheets of one note, in the same editor as the PDFs: write, draw, paste pictures, add sticky notes
 */
// `draft`: a new note, stored the first time there is something to keep
const Editor = ({ nota, draft }: { nota: Nota; draft: boolean }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { ok, error } = useMemoriaToasts()
  const { exportBlank, busy: exporting } = useExportPdf()
  const { mutateAsync: savePagines } = useSavePagines()
  const { mutateAsync: saveInfo } = useSaveNotaInfo()
  const { mutateAsync: createNota } = useCreateNota()
  const remove = useRemoveNota({ onError: error })
  const confirmDelete = useDisclosure()

  const [titol, setTitol] = useState(nota.titol)
  const [temes, setTemes] = useState(nota.temes)
  const [fixada, setFixada] = useState(nota.fixada)
  const info = useRef({ titol, temes, fixada })
  info.current = { titol, temes, fixada }
  const savedInfo = useRef({ titol: nota.titol, temes: nota.temes, fixada: nota.fixada })
  // Once deleted, nothing is saved any more
  const deleted = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const isDraft = useRef(draft)
  // What the sheets had at the last save (a new note made from its title starts with it)
  const lastPagines = useRef(nota.pagines)

  // The first save of a new note creates it (and the address becomes its own); the rest just save
  const store = async (save: () => Promise<unknown>) => {
    if (!isDraft.current) return save()
    isDraft.current = false
    try {
      savedInfo.current = info.current
      await createNota({ id: nota.id, ...info.current, pagines: lastPagines.current })
      navigate(notaPath(nota.id), { replace: true })
    } catch (e) {
      isDraft.current = true
      throw e
    }
  }

  const flushInfo = () => {
    clearTimeout(timer.current)
    const next = info.current
    const prev = savedInfo.current
    if (deleted.current || (next.titol === prev.titol && next.temes === prev.temes && next.fixada === prev.fixada))
      return
    // A new note isn't kept for temes or a pin alone: it needs a title or something on its sheets
    if (isDraft.current && !next.titol.trim()) return
    savedInfo.current = next
    store(() => saveInfo({ id: nota.id, ...next })).catch(() => {
      savedInfo.current = prev
      error()
    })
  }
  const flushRef = useRef(flushInfo)
  flushRef.current = flushInfo

  // Save the title a moment after the last key, and the temes or the pin right away
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flushRef.current(), NOTES.SAVE_DELAY)
  }, [titol])
  // Save the temes and the pin as soon as they change
  useEffect(() => flushRef.current(), [temes, fixada])
  // Save the title when leaving the editor
  useEffect(() => () => flushRef.current(), [])

  const onSave = async (pagines: Pagines) => {
    if (deleted.current) return
    lastPagines.current = pagines
    // Nothing to keep yet
    if (isDraft.current && !countPagines(pagines)) return
    await store(() => savePagines({ id: nota.id, pagines }))
  }

  const onDelete = () => {
    deleted.current = true
    // A new note was never stored
    if (isDraft.current) return navigate(ROUTES.NOTES.LIST + '?vista=notes', { replace: true })
    remove.mutate(nota.id, {
      onSuccess: () => {
        ok(t('notes.note_deleted', { defaultValue: 'Nota esborrada' }))
        navigate(ROUTES.NOTES.LIST + '?vista=notes', { replace: true })
      },
      onError: () => (deleted.current = false),
    })
  }

  return (
    <>
      <Visor
        doc={null}
        blankPage={NOTA_PAGE}
        initial={nota.pagines}
        label={t('notes.sheets_label', { defaultValue: 'Fulls de la nota' })}
        onSave={onSave}
        clearBody={t('notes.clear_body', {
          defaultValue:
            'S’esborraran els textos, els dibuixos, les imatges i les notes de tots els fulls. El títol i els temes es queden, i mentre no surtis ho pots desfer amb Desfés.',
        })}
        renderHeader={(v) => (
          <NotaHeader
            titol={titol}
            onTitol={setTitol}
            temes={temes}
            onTemes={setTemes}
            fixada={fixada}
            onFixada={setFixada}
            page={v.page}
            total={v.total}
            hasContent={v.hasAnnotations}
            onExport={async () => exportBlank(await v.flush(), NOTA_PAGE, fileNameOf(titol, NOTES.EXPORT_NAME))}
            exporting={exporting}
            onClear={v.askClear}
            onDelete={confirmDelete.onOpen}
          />
        )}
      />
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={confirmDelete.onClose}
        isDestructive
        isLoading={remove.isPending}
        title={t('notes.delete_note_title', { defaultValue: 'Vols esborrar aquesta nota?' })}
        body={t('notes.delete_body', {
          defaultValue: 'No la podràs recuperar, tret que tinguis una còpia de seguretat.',
        })}
        confirmLabel={t('notes.delete', { defaultValue: 'Esborrar' })}
        onConfirm={onDelete}
      />
    </>
  )
}

/**
 * Opens one note by its id
 */
export const NotaEditor = () => {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const { data: nota, isPending, isError, refetch } = useNota(id)
  // A new note: its id is made now, and it's stored once there is something in it
  const [draft] = useState(() => draftNota(newId(), params.get('tema')))

  const back = (
    <Button as={RouterLink} to={ROUTES.NOTES.LIST + '?vista=notes'} variant='ghost' colorScheme='gray'>
      {t('notes.back', { defaultValue: 'Torna a les notes' })}
    </Button>
  )

  if (id === NOVA_NOTA) return <Editor key={draft.id} nota={draft} draft />
  if (isPending) return <LoadingSpinner minH={FULL_H} />
  if (isError)
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('notes.load_error', { defaultValue: 'No hem pogut obrir les notes' })}
        desc={t('notes.load_error_desc', {
          defaultValue:
            'Pot ser que el navegador bloquegi l’emmagatzematge (per exemple, en mode privat). Torna-ho a provar.',
        })}
        action={
          <>
            <Button leftIcon={<Icon as={icons.reset} />} onClick={() => refetch()}>
              {t('common.retry', { defaultValue: 'Torna-ho a provar' })}
            </Button>
            {back}
          </>
        }
        minH={FULL_H}
        justify='center'
      />
    )
  if (!nota || nota.tipus !== 'nota')
    return (
      <ElementNotFound
        icon={icons.notes}
        title={t('notes.not_found_title', { defaultValue: 'No trobem aquesta nota' })}
        desc={t('notes.not_found_desc', {
          defaultValue: 'Potser l’has esborrat, o encara no ha arribat des d’un altre dispositiu.',
        })}
        action={back}
        minH={FULL_H}
        justify='center'
      />
    )
  return <Editor key={nota.id} nota={nota} draft={false} />
}
