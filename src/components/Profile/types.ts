import { PERFIL } from '~utils/constants'
import { ImatgeData } from '~utils/images'

/** Name and picture of a profile (the `perfil` slice): synced and saved in backups */
export interface PerfilState {
  nom: string
  foto: ImatgeData | null
}

export const defaultPerfil = (): PerfilState => ({ nom: '', foto: null })

const isFoto = (v: any): v is ImatgeData =>
  !!v &&
  typeof v === 'object' &&
  typeof v.src === 'string' &&
  v.src.startsWith('data:image/') &&
  typeof v.w === 'number' &&
  typeof v.h === 'number'

export const cleanNom = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, PERFIL.NOM_MAX) : '')

export const migratePerfil = (raw: any): PerfilState => ({
  nom: cleanNom(raw?.nom),
  foto: isFoto(raw?.foto) ? { src: raw.foto.src, w: raw.foto.w, h: raw.foto.h } : null,
})

/** Up to two initials of the name, for the avatar without a picture */
export const initialsOf = (nom: string) =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
