import { Button, Text, VStack } from '@chakra-ui/react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { ElementNotFound } from '~components/Layout/ElementNotFound'
import { LoadingSpinner } from '~components/Layout/LoadingSpinner'
import { useSync } from '~components/Sync/SyncContext'
import { finishDropboxLogin } from '~src/services/sync/providers/dropbox'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'

/**
 * Dropbox sends the user back here after the login: exchange the code and go back to Ajustos
 */
export const DropboxCallback = () => {
  const { t } = useTranslation()
  const { search } = useLocation()
  const navigate = useNavigate()
  const { completeDropboxLogin } = useSync()
  // The connection is saved only once (saving it again would create a new encryption key)
  const done = useRef(false)

  // One query per returned code: React Query runs it once even if the page mounts twice
  const { data, isError } = useQuery({
    queryKey: ['sync', 'dropbox-callback', search],
    queryFn: () => finishDropboxLogin(new URLSearchParams(search)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  // Save the connection and go to the sync section once the code is exchanged
  useEffect(() => {
    if (!data || done.current) return
    done.current = true
    completeDropboxLogin(data)
    navigate(`${ROUTES.SETTINGS}#sincronitzacio`, { replace: true })
  }, [data, completeDropboxLogin, navigate])

  if (isError) {
    return (
      <ElementNotFound
        icon={icons.warning}
        title={t('sync.callback.error_title', { defaultValue: "No s'ha pogut connectar amb Dropbox" })}
        desc={t('sync.callback.error_desc', {
          defaultValue: "Potser has cancel·lat l'accés o l'enllaç ha caducat. Torna-ho a provar des dels Ajustos.",
        })}
        action={
          <Button onClick={() => navigate(`${ROUTES.SETTINGS}#sincronitzacio`, { replace: true })}>
            {t('sync.callback.back', { defaultValue: 'Tornar als Ajustos' })}
          </Button>
        }
      />
    )
  }

  return (
    <VStack py={12} spacing={4}>
      <LoadingSpinner />
      <Text color='textMuted'>{t('sync.callback.loading', { defaultValue: 'Connectant amb Dropbox…' })}</Text>
    </VStack>
  )
}
