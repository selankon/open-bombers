import { TFunction } from 'i18next'
import { ProfileSummary } from '~src/services/profiles'

/** The name of a profile, or a stand-in when it has none yet */
export const profileName = (t: TFunction, p: ProfileSummary) =>
  p.perfil.nom ||
  (p.principal
    ? t('perfil.unnamed_main', { defaultValue: 'Perfil principal' })
    : t('perfil.unnamed', { defaultValue: 'Perfil sense nom' }))
