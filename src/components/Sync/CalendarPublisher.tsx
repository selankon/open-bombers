import { useEffect, useRef } from 'react'
import { useSync } from './SyncContext'
import { useCalendariPublicat } from './useCalendariPublicat'

/**
 * Keeps the published calendar up to date: uploads it again when its events change and the sync is idle.
 * Renders nothing; mounted once inside StudyDataProvider.
 */
export const CalendarPublisher = () => {
  const { status, connected } = useSync()
  const { needsUpdate, publish } = useCalendariPublicat()
  // After a failure, wait for the next successful sync before trying again
  const failedAt = useRef<string | null | undefined>(undefined)
  const inFlight = useRef(false)

  // Upload the calendar again when it changed (one upload at a time)
  useEffect(() => {
    if (!connected || !needsUpdate || status.phase !== 'idle' || inFlight.current) return
    if (failedAt.current !== undefined && failedAt.current === status.last_sync) return
    inFlight.current = true
    publish.mutate(undefined, {
      onSuccess: () => (failedAt.current = undefined),
      onError: (e) => {
        console.error('Calendar publication failed', e)
        failedAt.current = status.last_sync
      },
      onSettled: () => (inFlight.current = false),
    })
  }, [connected, needsUpdate, status.phase, status.last_sync, publish])

  return null
}
