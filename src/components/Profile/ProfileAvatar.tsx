import { Avatar, AvatarProps, Icon } from '@chakra-ui/react'
import { icons } from '~theme/icons'
import { PALETTES, PaletteId } from '~theme/palettes'
import { initialsOf, PerfilState } from './types'

/**
 * Picture of a profile, or its initials, or a person icon when it has no name yet.
 * Without a picture it uses the accent color, or the color of `palette` (another profile's, to tell them apart):
 * the same shades as the `avatar.bg` token.
 */
export const ProfileAvatar = ({
  perfil,
  palette,
  ...props
}: { perfil?: PerfilState; palette?: PaletteId } & AvatarProps) => (
  <Avatar
    src={perfil?.foto?.src}
    name={perfil?.nom || undefined}
    getInitials={initialsOf}
    icon={<Icon as={icons.user} boxSize='60%' />}
    bg={palette ? PALETTES[palette][600] : 'avatar.bg'}
    color='avatar.fg'
    _dark={palette ? { bg: PALETTES[palette][300] } : undefined}
    {...props}
  />
)
