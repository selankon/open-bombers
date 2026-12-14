import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { TESTS } from '~utils/constants'
import { enviaPendents } from './queries'

/**
 * Sends in the background the test results still waiting for a provider: when the app opens, when the
 * connection comes back and every few minutes. Renders nothing.
 */
export const TestsOutbox = () => {
  const queryClient = useQueryClient()
  // Try now, on every reconnection and periodically
  useEffect(() => {
    const run = () => {
      if (navigator.onLine) enviaPendents(queryClient).catch(() => undefined)
    }
    run()
    window.addEventListener('online', run)
    const timer = window.setInterval(run, TESTS.OUTBOX_RETRY_MS)
    return () => {
      window.removeEventListener('online', run)
      window.clearInterval(timer)
    }
  }, [queryClient])
  return null
}
