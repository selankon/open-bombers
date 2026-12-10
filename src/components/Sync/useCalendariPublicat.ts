import { useMutation } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { useStudyData } from '~components/Layout/Contexts/StudyDataContext'
import { nextIcsEntries, serializeIcs, withoutDetails } from '~components/Repassos/ics'
import { useIcsState, useSaveIcsState } from '~components/Repassos/queries'
import { useIcsExport } from '~components/Repassos/useIcsExport'
import { hashString } from '~utils/codec'
import { usePublicacio, useSavePublicacio } from './queries'
import { useSync } from './SyncContext'

/**
 * The calendar published as a subscription link (spec §7): its state, the links to add it to a calendar
 * app, and the actions. The file is uploaded again by CalendarPublisher whenever the events change.
 */
export const useCalendariPublicat = () => {
  const sync = useSync()
  const { repassos } = useStudyData()
  const { events: allEvents } = useIcsExport()
  const { data: publicacio } = usePublicacio()
  const { data: icsState } = useIcsState()
  const { mutateAsync: savePublicacio } = useSavePublicacio()
  const { mutateAsync: saveIcsState } = useSaveIcsState()
  const options = repassos.config.ics

  const events = useMemo(
    () => (publicacio?.amagar_noms ? withoutDetails(allEvents) : allEvents),
    [allEvents, publicacio?.amagar_noms]
  )
  // What the published file depends on (the stamps inside the file don't count)
  const contentHash = useMemo(() => hashString(JSON.stringify([events.map((e) => e.hash), options])), [events, options])

  const upload = useCallback(async () => {
    if (!icsState) throw new Error('calendar state not loaded')
    const now = new Date().toISOString()
    const entries = nextIcsEntries(events, icsState, now)
    const url = await sync.publishCalendar(serializeIcs(events, entries, options, now))
    await saveIcsState({ entries })
    return savePublicacio({ actiu: true, url, hash: contentHash, actualitzat_el: now })
  }, [events, icsState, options, sync, saveIcsState, savePublicacio, contentHash])

  const publish = useMutation({ mutationFn: upload })
  const unpublish = useMutation({
    mutationFn: async () => {
      await sync.unpublishCalendar()
      return savePublicacio({ actiu: false, url: null, hash: null, actualitzat_el: null })
    },
  })
  const setAmagarNoms = useMutation({ mutationFn: (amagar_noms: boolean) => savePublicacio({ amagar_noms }) })

  const url = publicacio?.actiu ? publicacio.url : null
  const webcalUrl = url ? url.replace(/^https?:/, 'webcal:') : null
  const googleUrl = webcalUrl ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}` : null

  return {
    publicacio,
    // Publishing needs a connected storage
    canPublish: sync.connected,
    needsUpdate: !!publicacio?.actiu && publicacio.hash !== contentHash,
    url,
    webcalUrl,
    googleUrl,
    publish,
    unpublish,
    setAmagarNoms,
  }
}
