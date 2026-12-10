import { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { ProviderId, SyncErrorCode, SyncPhase } from '~src/services/sync/types'
import { icons } from '~theme/icons'

export interface PhaseInfo {
  label: string
  icon: ComponentType
  // Semantic tokens of the badge / icon
  color: string
  bg: string
}

/**
 * Human texts of the sync states, errors and providers, shared by the panel, the dialogs and the indicator
 */
export const useSyncLabels = () => {
  const { t } = useTranslation()

  const phaseInfo = (phase: SyncPhase): PhaseInfo => {
    switch (phase) {
      case 'idle':
        return {
          label: t('sync.phase.idle', { defaultValue: 'Al dia' }),
          icon: icons.syncOk,
          color: 'sync.ok',
          bg: 'sync.ok.bg',
        }
      case 'syncing':
        return {
          label: t('sync.phase.syncing', { defaultValue: 'Sincronitzant…' }),
          icon: icons.syncing,
          color: 'accent',
          bg: 'surfaceMuted',
        }
      case 'offline':
        return {
          label: t('sync.phase.offline', { defaultValue: 'Sense connexió' }),
          icon: icons.syncOff,
          color: 'textMuted',
          bg: 'surfaceMuted',
        }
      case 'error':
        return {
          label: t('sync.phase.error', { defaultValue: 'No s’ha pogut sincronitzar' }),
          icon: icons.syncError,
          color: 'sync.warn',
          bg: 'sync.warn.bg',
        }
      case 'reauth':
        return {
          label: t('sync.phase.reauth', { defaultValue: 'Cal tornar a connectar' }),
          icon: icons.syncError,
          color: 'sync.error',
          bg: 'sync.error.bg',
        }
      case 'bad_key':
        return {
          label: t('sync.phase.bad_key', { defaultValue: 'La clau no coincideix' }),
          icon: icons.syncError,
          color: 'sync.error',
          bg: 'sync.error.bg',
        }
      case 'first_sync':
        return {
          label: t('sync.phase.first_sync', { defaultValue: 'Cal triar com començar' }),
          icon: icons.syncError,
          color: 'sync.warn',
          bg: 'sync.warn.bg',
        }
      case 'off':
      default:
        return {
          label: t('sync.phase.off', { defaultValue: 'No connectada' }),
          icon: icons.syncOff,
          color: 'textMuted',
          bg: 'surfaceMuted',
        }
    }
  }

  // Gentle description of an error: what happened and what happens next (never blames the user)
  const errorText = (code: SyncErrorCode | null | undefined): string => {
    switch (code) {
      case 'network':
        return t('sync.error.network', {
          defaultValue: 'No hem pogut contactar amb el servei. Ho tornarem a provar sols quan hi hagi connexió.',
        })
      case 'rate_limit':
        return t('sync.error.rate_limit', {
          defaultValue: 'El servei ens demana esperar una mica. Ho tornarem a provar d’aquí a poc.',
        })
      case 'auth':
        return t('sync.error.auth', {
          defaultValue: 'La sessió amb el servei ha caducat o s’ha revocat. Torna a connectar-te per continuar.',
        })
      case 'quota':
        return t('sync.error.quota', {
          defaultValue: 'El teu espai al núvol és ple. Allibera’n una mica i torna-ho a provar.',
        })
      case 'server':
        return t('sync.error.server', {
          defaultValue: 'El servei té problemes ara mateix. Ho tornarem a provar sols.',
        })
      case 'bad_key':
        return t('sync.error.bad_key', {
          defaultValue:
            'La clau d’aquest dispositiu no correspon a les dades del núvol. Connecta’t amb el codi d’un dispositiu que ja sincronitzi.',
        })
      case 'corrupt':
        return t('sync.error.corrupt', {
          defaultValue: 'Algunes dades del núvol no s’han pogut llegir i s’han deixat de banda. La resta està al dia.',
        })
      case 'conflict':
        return t('sync.error.conflict', {
          defaultValue: 'Un altre dispositiu estava desant al mateix temps. Ho tornarem a provar.',
        })
      default:
        return t('sync.error.unknown', {
          defaultValue: 'Alguna cosa no ha anat bé. Ho sentim: torna-ho a provar d’aquí a una estona.',
        })
    }
  }

  // Messages of an invalid pairing code (PairingError codes)
  const pairingErrorText = (code: string | undefined): string => {
    switch (code) {
      case 'checksum':
        return t('sync.code.error_checksum', { defaultValue: 'El codi no és complet: torna’l a copiar.' })
      case 'version':
        return t('sync.code.error_version', {
          defaultValue: 'Aquest codi és d’una versió més nova de l’app: actualitza-la.',
        })
      case 'provider':
        return t('sync.code.error_provider', {
          defaultValue: 'Aquest servei no està disponible en aquesta versió.',
        })
      case 'format':
      default:
        return t('sync.code.error_format', { defaultValue: 'Aquest codi no és vàlid.' })
    }
  }

  const providerName = (provider: ProviderId | null | undefined) => {
    switch (provider) {
      case 'dropbox':
        return 'Dropbox'
      default:
        return t('sync.provider.unknown', { defaultValue: 'Servei desconegut' })
    }
  }

  const providerIcon = (provider: ProviderId | null | undefined): ComponentType =>
    provider === 'dropbox' ? icons.dropbox : icons.sync

  const intervalLabel = (min: number) =>
    min >= 60
      ? t('sync.interval.hours', { defaultValue: 'Cada {{ count }} h', count: min / 60 })
      : t('sync.interval.minutes', { defaultValue: 'Cada {{ count }} min', count: min })

  return { phaseInfo, errorText, pairingErrorText, providerName, providerIcon, intervalLabel }
}

// Error code of anything thrown by the sync layer (SyncError / PairingError), without importing their classes
export const errorCodeOf = (e: unknown): string | undefined =>
  e && typeof e === 'object' && 'code' in e && typeof (e as { code: unknown }).code === 'string'
    ? (e as { code: string }).code
    : undefined
