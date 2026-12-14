import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { temaShortCode } from '~components/Planificacio/structure'
import { TestProviderErrorCode } from '~src/services/tests/types'
import { Abast, ProveidorId } from './types'

/**
 * Names shown for the providers, the scopes of a test and the provider errors
 */
export const useTestsLabels = () => {
  const { t } = useTranslation()
  const { structure, rowToTema } = useStudyData()

  const proveidorNom = useCallback(
    (id: ProveidorId) =>
      ({
        local: t('tests.proveidor.local', { defaultValue: 'Les meves preguntes' }),
        optim: t('tests.proveidor.optim', { defaultValue: 'Òptim' }),
      })[id] ?? id,
    [t]
  )

  const abastLabel = useCallback(
    (abast: Abast) => {
      if (abast.tipus === 'general' || !abast.ids.length) {
        return t('tests.abast.general_label', { defaultValue: 'Tot el temari' })
      }
      if (abast.tipus === 'temes') {
        const codes = structure.temes.filter((tm) => abast.ids.includes(tm.id)).map(temaShortCode)
        return codes.join(', ')
      }
      const temes = new Set(abast.ids.map((id) => rowToTema[id]).filter(Boolean))
      return t('tests.abast.apartats_label', {
        defaultValue: '{{count}} apartats de {{temes}}',
        count: abast.ids.length,
        temes: Array.from(temes).map(temaShortCode).join(', '),
      })
    },
    [t, structure, rowToTema]
  )

  const errorText = useCallback(
    (code: TestProviderErrorCode | 'no_questions') =>
      ({
        auth: t('tests.error.auth', {
          defaultValue: 'La sessió ha caducat. Torna a connectar el proveïdor a Ajustos.',
        }),
        credentials: t('tests.error.credentials', {
          defaultValue: 'El correu o la contrasenya no són correctes. Revisa’ls i torna-ho a provar.',
        }),
        access: t('tests.error.access', { defaultValue: 'El teu compte no té accés als tests d’aquest proveïdor.' }),
        network: t('tests.error.network', { defaultValue: 'No hi ha connexió. Torna-ho a provar quan en tinguis.' }),
        format: t('tests.error.format', {
          defaultValue: 'El proveïdor ha canviat i l’app encara no l’entén. Ho sentim: caldrà actualitzar-la.',
        }),
        rate_limit: t('tests.error.rate_limit', { defaultValue: 'Massa peticions seguides. Espera un moment.' }),
        unknown: t('tests.error.unknown', { defaultValue: 'Alguna cosa ha fallat. Torna-ho a provar.' }),
        no_questions: t('tests.error.no_questions', {
          defaultValue: 'No hi ha preguntes per a aquesta selecció. Tria més temes o afegeix-ne de teves.',
        }),
      })[code],
    [t]
  )

  return { proveidorNom, abastLabel, errorText }
}
