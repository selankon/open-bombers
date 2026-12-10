import { Button, ButtonProps, Icon, useToast } from '@chakra-ui/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { icons } from '~theme/icons'
import { CopiaCap, digitsACopiar } from './logic'
import { useCopyImatges } from './queries'
import { MemoriaState } from './types'

type CopiaImatgesButtonProps = Omit<ButtonProps, 'onClick'> & {
  state: MemoriaState
  cap: CopiaCap
}

/**
 * Copies the pictures of the digits 0–9 from the other side (phonetic code ↔ mental file), only where
 * `cap` has none yet, so you don't have to upload them twice. Hidden when there is nothing to copy.
 */
export const CopiaImatgesButton = ({ state, cap, ...props }: CopiaImatgesButtonProps) => {
  const { t } = useTranslation()
  const toast = useToast()
  const { mutateAsync: copy, isPending } = useCopyImatges()
  const count = useMemo(() => digitsACopiar(state, cap).length, [state, cap])

  if (!count) return null

  const run = async () => {
    try {
      await copy(cap)
      toast({
        title: t('memoria.images_copied', { defaultValue: '{{ count }} imatges copiades', count }),
        status: 'success',
        duration: 3000,
      })
    } catch {
      toast({
        title: t('memoria.save_error', { defaultValue: 'No s’ha pogut desar' }),
        description: t('memoria.save_error_desc', {
          defaultValue:
            'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure: allibera’n una mica i torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      })
    }
  }

  return (
    <Button
      variant='outline'
      colorScheme='gray'
      leftIcon={<Icon as={icons.copy} />}
      onClick={run}
      isLoading={isPending}
      {...props}
    >
      {cap === 'fitxer'
        ? t('memoria.copy_from_codi', {
            defaultValue: 'Copia les imatges del codi fonètic ({{ count }})',
            count,
          })
        : t('memoria.copy_from_fitxer', {
            defaultValue: 'Copia les imatges del fitxer mental ({{ count }})',
            count,
          })}
    </Button>
  )
}
