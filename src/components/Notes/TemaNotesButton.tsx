import { Button, ButtonProps, Icon, IconButton, IconButtonProps, Tooltip } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Tema } from '~components/Planificacio/types'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'
import { useNotes } from './queries'

type TemaNotesButtonProps = { tema: Tema } & (
  | ({ variant: 'icon' } & Omit<IconButtonProps, 'aria-label' | 'variant'>)
  | ({ variant: 'button' } & Omit<ButtonProps, 'variant'>)
)

/**
 * Opens the notes and tasks filtered by a tema (new ones start linked to it)
 */
export const TemaNotesButton = ({ tema, variant, ...props }: TemaNotesButtonProps) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: notes } = useNotes()
  const own = (notes ?? []).filter((n) => n.temes.includes(tema.id))
  const pendents = own.filter((n) => n.tipus === 'tasca' && !n.fet).length
  const total = own.filter((n) => n.tipus === 'nota').length + pendents

  // With pending tasks, open the tasks; with only notes, the notes
  const vista = !pendents && total ? '&vista=notes' : ''
  const onClick = () => navigate(`${ROUTES.NOTES.LIST}?tema=${encodeURIComponent(tema.id)}${vista}`)

  const label = total
    ? t('notes.tema_open', {
        defaultValue: 'Notes i tasques del tema ({{count}})',
        count: total,
      })
    : t('notes.tema_empty', { defaultValue: 'Afegeix notes o tasques al tema' })

  if (variant === 'button') {
    return (
      <Button
        variant='outline'
        colorScheme='gray'
        leftIcon={<Icon as={icons.notes} />}
        onClick={onClick}
        {...(props as ButtonProps)}
      >
        {label}
      </Button>
    )
  }
  return (
    <Tooltip label={label} hasArrow placement='right'>
      <IconButton
        aria-label={label}
        icon={<Icon as={icons.notes} />}
        onClick={onClick}
        {...(props as IconButtonProps)}
      />
    </Tooltip>
  )
}
