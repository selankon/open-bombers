import { Avatar, AvatarProps, Icon } from '@chakra-ui/react'
import { icons } from '~theme/icons'
import { initialsOf, PerfilState } from './types'

/**
 * Picture of a profile, or its initials, or a person icon when it has no name yet
 */
export const ProfileAvatar = ({ perfil, ...props }: { perfil?: PerfilState } & AvatarProps) => (
  <Avatar
    src={perfil?.foto?.src}
    name={perfil?.nom || undefined}
    getInitials={initialsOf}
    icon={<Icon as={icons.user} boxSize='60%' />}
    bg='avatar.bg'
    color='avatar.fg'
    {...props}
  />
)
