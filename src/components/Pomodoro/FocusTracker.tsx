import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { matchPath, useLocation } from 'react-router-dom'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { useMapa } from '~components/Mapes/queries'
import { useNota } from '~components/Notes/queries'
import { pdfById, temaNumber } from '~components/Temari/logic'
import { useRecursos } from '~components/Temari/queries'
import { useIntent } from '~components/Tests/queries'
import { recursIdOf } from '~components/Temari/recursos'
import { NOVA_NOTA, ROUTES } from '~src/router/routes'
import { POMODORO } from '~utils/constants'
import { addFocus, getCurrentMaterial, readTimer, setCurrentMaterial } from './store'
import { Material } from './types'

/**
 * Knows what you are studying: the PDF, mind map or note open in this tab, with its temes, or the test you are
 * doing, by the tema of the question on screen.
 *
 * While a pomodoro runs, every tab looks every few seconds at whether it is the one you are looking at (visible,
 * focused, and touched in the last minutes). Only one window has the focus at a time, so with several tabs open
 * the time goes to the one in front of you. Time in other screens, other apps or on paper goes to the temes you
 * chose in the timer.
 */
export const FocusTracker = () => {
  const location = useLocation()
  const pdf = matchPath(ROUTES.TEMARI_PDF, location.pathname)?.params.id
  const mapa = matchPath(ROUTES.MAPES.EDITOR, location.pathname)?.params.id
  const nota = matchPath(ROUTES.NOTES.EDITOR, location.pathname)?.params.id
  const test = matchPath(ROUTES.TESTS.FER, location.pathname)?.params.id

  // Count the seconds spent on the material of this tab while you look at it
  useEffect(() => {
    let lastInput = Date.now()
    let last = Date.now()
    const onInput = () => (lastInput = Date.now())
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, onInput, { passive: true, capture: true }))
    const id = setInterval(() => {
      const now = Date.now()
      // Never more than two samples at once (the browser slows timers in background tabs)
      const segons = Math.min(now - last, POMODORO.FOCUS_SAMPLE_MS * 2) / 1000
      last = now
      const timer = readTimer()
      const material = getCurrentMaterial()
      if (!material || timer.fase !== 'pomodoro' || timer.fi === null || !timer.sessio) return
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      if (now - lastInput > POMODORO.IDLE_MS) return
      addFocus(timer.sessio, material, segons)
    }, POMODORO.FOCUS_SAMPLE_MS)
    return () => {
      clearInterval(id)
      events.forEach((e) => window.removeEventListener(e, onInput, { capture: true }))
    }
  }, [])

  if (pdf) return <PdfMaterial id={pdf} />
  if (mapa) return <MapaMaterial id={mapa} />
  if (nota && nota !== NOVA_NOTA) return <NotaMaterial id={nota} />
  if (test) return <TestMaterial id={test} />
  return <Publish material={null} />
}

// Makes the material of this tab known to the timer while it is open
const Publish = ({ material }: { material: Material | null }) => {
  // Tell the timer what is open here (and that nothing is, when leaving)
  useEffect(() => {
    setCurrentMaterial(material)
  }, [material])
  // Nothing open once this screen closes
  useEffect(() => () => setCurrentMaterial(null), [])
  return null
}

const PdfMaterial = ({ id }: { id: string }) => {
  const { t } = useTranslation()
  const { structure } = useStudyData()
  const ownId = recursIdOf(id)
  const recursos = useRecursos()
  const material = useMemo<Material | null>(() => {
    const temesOf = (n: number | null) =>
      n === null ? [] : structure.temes.filter((tm) => temaNumber(tm) === n).map((tm) => tm.id)
    if (ownId) {
      const recurs = recursos.data?.find((r) => r.id === ownId)
      if (!recurs) return null
      return { clau: `pdf:${id}`, tipus: 'pdf', titol: recurs.titol, temes: temesOf(recurs.tema) }
    }
    const pdf = pdfById(id)
    if (!pdf) return null
    const temes = temesOf(pdf.tema)
    const tema = structure.temes.find((tm) => tm.id === temes[0])
    const titol =
      tema?.nom ??
      (pdf.tema === null
        ? t('pomodoro.material.pdf_general', { defaultValue: 'PDF del temari' })
        : t('temari.tema_fallback', { defaultValue: 'Tema {{n}}', n: pdf.tema }))
    return { clau: `pdf:${id}`, tipus: 'pdf', titol, temes }
  }, [id, ownId, recursos.data, structure.temes, t])
  return <Publish material={material} />
}

const MapaMaterial = ({ id }: { id: string }) => {
  const { data } = useMapa(id)
  const material = useMemo<Material | null>(
    () =>
      data ? { clau: `mapa:${id}`, tipus: 'mapa', titol: data.titol, temes: data.tema_id ? [data.tema_id] : [] } : null,
    [data, id]
  )
  return <Publish material={material} />
}

const NotaMaterial = ({ id }: { id: string }) => {
  const { t } = useTranslation()
  const { data } = useNota(id)
  const material = useMemo<Material | null>(
    () =>
      data
        ? {
            clau: `nota:${id}`,
            tipus: 'nota',
            titol: data.titol || t('pomodoro.material.nota_sense_titol', { defaultValue: 'Nota sense títol' }),
            temes: data.temes,
          }
        : null,
    [data, id, t]
  )
  return <Publish material={material} />
}

// One material per tema (not per test): the reports add up the time of every test of a tema
const TestMaterial = ({ id }: { id: string }) => {
  const { t } = useTranslation()
  const { structure } = useStudyData()
  const { data: intent } = useIntent(id)
  const temaId = intent && !intent.fi ? (intent.respostes[intent.actual]?.tema_id ?? null) : undefined
  const material = useMemo<Material | null>(() => {
    if (temaId === undefined) return null
    const tema = temaId ? structure.temes.find((tm) => tm.id === temaId) : undefined
    const titol = tema
      ? t('pomodoro.material.test', { defaultValue: 'Tests · {{tema}}', tema: tema.nom })
      : t('pomodoro.material.test_sense_tema', { defaultValue: 'Tests sense tema' })
    return { clau: `test:${tema?.id ?? '-'}`, tipus: 'test', titol, temes: tema ? [tema.id] : [] }
  }, [temaId, structure.temes, t])
  return <Publish material={material} />
}
