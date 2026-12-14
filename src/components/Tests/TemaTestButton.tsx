import { Button, ButtonProps, Icon, IconButton, IconButtonProps, Tooltip } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { Tema } from '~components/Planificacio/types'
import { nouTestPath } from '~src/router/routes'
import { icons } from '~theme/icons'

type TemaTestButtonProps = { tema: Tema } & (
  | ({ variant: 'icon' } & Omit<IconButtonProps, 'aria-label' | 'variant'>)
  | ({ variant: 'button' } & Omit<ButtonProps, 'variant'>)
)

/**
 * Opens a new test of a tema
 */
export const TemaTestButton = ({ tema, variant, ...props }: TemaTestButtonProps) => {
  const { t } = useTranslation()
  const to = nouTestPath({ temes: [tema.id] })
  const label = t('tests.tema_fes', { defaultValue: 'Fes un test del tema' })

  if (variant === 'button') {
    return (
      <Button
        as={RouterLink}
        to={to}
        variant='outline'
        colorScheme='gray'
        leftIcon={<Icon as={icons.tests} />}
        {...(props as ButtonProps)}
      >
        {label}
      </Button>
    )
  }
  return (
    <Tooltip label={label} hasArrow placement='right'>
      <IconButton
        as={RouterLink}
        to={to}
        aria-label={label}
        icon={<Icon as={icons.tests} />}
        {...(props as IconButtonProps)}
      />
    </Tooltip>
  )
}
