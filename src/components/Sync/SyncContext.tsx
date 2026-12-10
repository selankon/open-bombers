import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { generateMasterKey, importKeys, randomId, SyncKeys } from '~src/services/sync/crypto'
import { defaultDeviceName, deviceNameOf, listDevices, removeOwnEntry, sendHeartbeat } from '~src/services/sync/devices'
import { deleteCloudData as deleteCloud, markDirty, requestFullScan, runSync } from '~src/services/sync/engine'
import { onLocalChange } from '~src/services/sync/events'
import { decodePairing, encodePairing } from '~src/services/sync/pairing'
import { cloudFolderOf, scopeProvider } from '~src/services/sync/scoped'
import { createDropboxProvider, isDropboxAvailable, startDropboxLogin } from '~src/services/sync/providers/dropbox'
import { loadBookkeeping, loadConfig, resetSyncState, saveConfig } from '~src/services/sync/state'
import {
  DropboxCredentials,
  FirstSyncChoice,
  SyncError,
  SyncLocalConfig,
  SyncPhase,
  SyncProvider as Provider,
  SyncStatus,
} from '~src/services/sync/types'
import { ACTIVE_PROFILE_ID } from '~utils/profiles'
import { SYNC } from '~utils/constants'
import { SyncContextValue } from './types'

/**
 * Runs the sync engine while the app is open: on start, when the app comes back to the foreground or
 * online, a few seconds after a local change and every `interval_min` minutes. One tab syncs at a time.
 */

const SyncContext = createContext<SyncContextValue | undefined>(undefined)

export const useSync = () => {
  const context = useContext(SyncContext)
  if (!context) throw new Error('useSync must be used within SyncProvider')
  return context
}

const phaseOf = (e: unknown): SyncPhase => {
  const code = e instanceof SyncError ? e.code : 'unknown'
  if (code === 'auth') return 'reauth'
  if (code === 'bad_key') return 'bad_key'
  if (code === 'network' && !navigator.onLine) return 'offline'
  return 'error'
}

// `carpeta`: the cloud folder of this profile, or the one of the device whose pairing code was used
const newConfig = (creds: DropboxCredentials, key: string, carpeta: string): SyncLocalConfig => ({
  provider: 'dropbox',
  credentials: { provider: 'dropbox', creds },
  key,
  dispositiu: randomId(),
  interval_min: SYNC.INTERVAL_DEFAULT_MIN,
  connectat_el: new Date().toISOString(),
  pendent_primera: true,
  carpeta,
})

export const SyncProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState<SyncLocalConfig | null>(loadConfig)
  const [status, setStatus] = useState<SyncStatus>(() => ({
    phase: loadConfig() ? 'idle' : 'off',
    last_sync: loadBookkeeping().last_sync,
    error: null,
    skipped: 0,
  }))

  const configRef = useRef(config)
  const providerRef = useRef<{ token: string; carpeta: string; provider: Provider } | null>(null)
  const keysRef = useRef<{ key: string; keys: Promise<SyncKeys> } | null>(null)
  const running = useRef(false)
  const pending = useRef(false)
  const timer = useRef<number | null>(null)
  const failures = useRef(0)

  const updateConfig = useCallback((next: SyncLocalConfig | null) => {
    saveConfig(next)
    configRef.current = next
    setConfig(next)
  }, [])

  const getProvider = useCallback(
    (cfg: SyncLocalConfig): Provider => {
      const { creds } = cfg.credentials
      const carpeta = cfg.carpeta || ''
      if (providerRef.current?.token !== creds.refresh_token || providerRef.current.carpeta !== carpeta) {
        const dropbox = createDropboxProvider(creds, (fresh) => {
          // Keep the refreshed access token, so a reload doesn't need a new one
          const current = configRef.current
          if (current) updateConfig({ ...current, credentials: { provider: 'dropbox', creds: fresh } })
        })
        // Only this profile's cloud folder (see services/sync/scoped.ts)
        providerRef.current = { token: creds.refresh_token, carpeta, provider: scopeProvider(dropbox, carpeta) }
      }
      return providerRef.current.provider
    },
    [updateConfig]
  )

  const getKeys = useCallback((cfg: SyncLocalConfig) => {
    if (keysRef.current?.key !== cfg.key) keysRef.current = { key: cfg.key, keys: importKeys(cfg.key) }
    return keysRef.current.keys
  }, [])

  const schedule = useCallback((ms: number, run: () => void) => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      run()
    }, ms)
  }, [])

  const runCycle = useCallback(
    async (choice?: FirstSyncChoice, manual = false): Promise<void> => {
      const cfg = configRef.current
      if (!cfg) return
      if (!navigator.onLine) {
        setStatus((s) => ({ ...s, phase: 'offline' }))
        if (manual) throw new SyncError('network', 'offline')
        return
      }
      if (running.current) {
        pending.current = true
        return
      }
      running.current = true
      setStatus((s) => ({ ...s, phase: 'syncing', error: null }))
      try {
        const provider = getProvider(cfg)
        const keys = await getKeys(cfg)
        const cycle = async () => {
          let out = await runSync({
            provider,
            keys,
            dispositiu: cfg.dispositiu,
            firstSync: cfg.pendent_primera,
            choice,
          })
          for (let i = 0; out.kind === 'done' && out.again && i < SYNC.MAX_CONFLICT_RETRIES; i++) {
            out = await runSync({ provider, keys, dispositiu: cfg.dispositiu, firstSync: false })
          }
          // Keep this device in the list of devices (failing here never fails the sync)
          if (out.kind === 'done') {
            await sendHeartbeat(provider, keys, configRef.current ?? cfg).catch((e) =>
              console.error('Device heartbeat failed', e)
            )
          }
          return out
        }
        // Only one tab syncs at a time; the others try again a bit later
        const out = navigator.locks
          ? await navigator.locks.request(SYNC.LOCK_NAME, { ifAvailable: true }, (lock) => (lock ? cycle() : null))
          : await cycle()
        if (out === null) {
          setStatus((s) => ({ ...s, phase: 'idle' }))
          schedule(SYNC.DEBOUNCE_MS, () => void runCycle())
          return
        }
        if (out.kind === 'needs_choice') {
          setStatus((s) => ({ ...s, phase: 'first_sync' }))
          return
        }
        const current = configRef.current
        if (current?.pendent_primera) updateConfig({ ...current, pendent_primera: false })
        failures.current = 0
        setStatus({ phase: 'idle', last_sync: loadBookkeeping().last_sync, error: null, skipped: out.skipped })
      } catch (e) {
        console.error('Sync failed', e)
        const phase = phaseOf(e)
        setStatus((s) => ({ ...s, phase, error: e instanceof SyncError ? e.code : 'unknown' }))
        if (phase === 'error') {
          // Retry with a growing wait (or what the server asked for)
          failures.current++
          const asked = e instanceof SyncError && e.retryAfter ? e.retryAfter * 1000 : 0
          const wait = Math.min(SYNC.BACKOFF_MAX_MS, SYNC.BACKOFF_MIN_MS * 2 ** (failures.current - 1))
          schedule(Math.max(asked, wait), () => void runCycle())
        }
        // Actions started by the user show the error themselves
        if (manual) throw e
      } finally {
        running.current = false
        if (pending.current) {
          pending.current = false
          schedule(0, () => void runCycle())
        }
      }
    },
    [getKeys, getProvider, schedule, updateConfig]
  )

  const connected = !!config

  // Sync when the app starts (or a connection is made) and on every interval
  useEffect(() => {
    if (!connected) return
    void runCycle()
    const id = window.setInterval(() => void runCycle(), (config?.interval_min ?? SYNC.INTERVAL_DEFAULT_MIN) * 60_000)
    return () => window.clearInterval(id)
  }, [connected, config?.interval_min, runCycle])

  // Sync when the app comes back to the foreground or online, and show when it goes offline
  useEffect(() => {
    if (!connected) return
    const onVisible = () => document.visibilityState === 'visible' && void runCycle()
    const onOnline = () => void runCycle()
    const onOffline = () => setStatus((s) => ({ ...s, phase: 'offline' }))
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [connected, runCycle])

  // Collect local changes and sync a few seconds after the last one
  useEffect(() => {
    if (!connected) return
    return onLocalChange((units) => {
      markDirty(units)
      schedule(SYNC.DEBOUNCE_MS, () => void runCycle())
    })
  }, [connected, runCycle, schedule])

  // Stop the pending retry when the component goes away
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  const connect = useCallback(
    async (next: SyncLocalConfig) => {
      await importKeys(next.key)
      await resetSyncState()
      requestFullScan()
      providerRef.current = null
      failures.current = 0
      updateConfig(next)
      setStatus({ phase: 'idle', last_sync: null, error: null, skipped: 0 })
    },
    [updateConfig]
  )

  const value = useMemo<SyncContextValue>(
    () => ({
      status,
      connected,
      provider: config?.provider ?? null,
      interval_min: config?.interval_min ?? SYNC.INTERVAL_DEFAULT_MIN,
      connectat_el: config?.connectat_el ?? null,
      dropboxAvailable: isDropboxAvailable(),

      connectDropbox: startDropboxLogin,
      completeDropboxLogin: (creds) =>
        void connect(newConfig(creds, generateMasterKey(), cloudFolderOf(ACTIVE_PROFILE_ID))),
      peekCode: decodePairing,
      connectWithCode: async (code) => {
        const payload = await decodePairing(code)
        const refresh_token = String(payload.c.refresh_token)
        // The folder of the device that made the code: both devices sync the same profile
        await connect(newConfig({ refresh_token }, payload.k, payload.f ?? ''))
      },

      syncNow: () => runCycle(undefined, true),
      resolveFirstSync: (choice) => runCycle(choice, true),

      getPairingCode: async () => {
        if (!configRef.current) throw new SyncError('auth', 'not connected')
        return encodePairing(configRef.current)
      },
      getMasterKey: () => configRef.current?.key ?? null,
      setIntervalMin: (min) => {
        const current = configRef.current
        if (current) updateConfig({ ...current, interval_min: min })
      },

      disconnect: async (everywhere) => {
        const cfg = configRef.current
        if (!cfg) return
        // Leave the list of devices (best effort: the cloud may be unreachable)
        await removeOwnEntry(getProvider(cfg), await getKeys(cfg), cfg.dispositiu).catch(() => undefined)
        try {
          await getProvider(cfg).disconnect(everywhere)
        } catch (e) {
          // Revoking for every device must work; forgetting this one always does
          if (everywhere) throw e
        }
        if (timer.current) window.clearTimeout(timer.current)
        providerRef.current = null
        keysRef.current = null
        updateConfig(null)
        await resetSyncState()
        setStatus({ phase: 'off', last_sync: null, error: null, skipped: 0 })
      },
      deleteCloudData: async () => {
        const cfg = configRef.current
        if (!cfg) return
        await deleteCloud(getProvider(cfg))
        updateConfig({ ...cfg, pendent_primera: true })
        await runCycle()
      },

      deviceName: config ? deviceNameOf(config) : defaultDeviceName(),
      renameDevice: async (nom) => {
        const current = configRef.current
        if (!current) return
        const next = { ...current, nom_dispositiu: nom.trim() || undefined }
        updateConfig(next)
        await sendHeartbeat(getProvider(next), await getKeys(next), next, true)
      },
      listDevices: async () => {
        const cfg = configRef.current
        if (!cfg) return []
        return listDevices(getProvider(cfg), await getKeys(cfg), cfg.dispositiu)
      },
      removeDevice: async (path) => {
        const cfg = configRef.current
        if (cfg) await getProvider(cfg).remove(path)
      },

      publishCalendar: async (ics) => {
        const cfg = configRef.current
        const provider = cfg ? getProvider(cfg) : null
        if (!provider?.publish) throw new SyncError('unknown', 'this provider cannot publish files')
        return (await provider.publish(SYNC.CALENDAR_FILE, new TextEncoder().encode(ics))).url
      },
      unpublishCalendar: async () => {
        const cfg = configRef.current
        const provider = cfg ? getProvider(cfg) : null
        if (provider?.unpublish) await provider.unpublish(SYNC.CALENDAR_FILE)
      },
    }),
    [status, connected, config, connect, runCycle, getProvider, getKeys, updateConfig]
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
