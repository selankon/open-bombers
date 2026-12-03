import { useToast } from '@chakra-ui/react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * The toasts of Memòria: a short success, or a gentle error that doesn't blame the user
 */
export const useMemoriaToasts = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const ok = useCallback((title: string) => toast({ title, status: 'success', duration: 3000 }), [toast])
  const error = useCallback(
    () =>
      toast({
        title: t('memoria.save_error', { defaultValue: 'No s’ha pogut desar' }),
        description: t('memoria.save_error_desc', {
          defaultValue:
            'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure: allibera’n una mica i torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
    [t, toast]
  )
  return { ok, error }
}
