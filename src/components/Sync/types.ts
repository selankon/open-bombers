import { DeviceEntry } from '~src/services/sync/devices'
import { DropboxCredentials, FirstSyncChoice, PairingPayload, ProviderId, SyncStatus } from '~src/services/sync/types'

/**
 * What `useSync()` gives the UI. Implemented by SyncProvider (SyncContext.tsx).
 */
export interface SyncContextValue {
  status: SyncStatus
  // A provider is configured on this device
  connected: boolean
  provider: ProviderId | null
  interval_min: number
  connectat_el: string | null
  // The build has a Dropbox app key (otherwise the option is hidden)
  dropboxAvailable: boolean

  // Redirects to the Dropbox login; the callback page finishes the connection
  connectDropbox: () => Promise<void>
  // Used by the callback page: saves the new connection (new key) and starts the first sync
  completeDropboxLogin: (creds: DropboxCredentials) => void
  // Checks a pairing code without connecting (throws PairingError)
  peekCode: (code: string) => Promise<PairingPayload>
  // Connects this device with a pairing code (throws PairingError or SyncError)
  connectWithCode: (code: string) => Promise<void>

  syncNow: () => Promise<void>
  // Answer of the first-sync dialog (status.phase === 'first_sync')
  resolveFirstSync: (choice: FirstSyncChoice) => Promise<void>

  // Pairing code (QR / text) for another device
  getPairingCode: () => Promise<string>
  // Master key (base64url) to keep as a backup
  getMasterKey: () => string | null
  setIntervalMin: (min: number) => void

  // everywhere: also revoke the credentials, so every other device is disconnected
  disconnect: (everywhere: boolean) => Promise<void>
  // Deletes the app's files in the cloud (the local data stays)
  deleteCloudData: () => Promise<void>

  // Name of this device in the list of devices
  deviceName: string
  renameDevice: (nom: string) => Promise<void>
  // Every connected device (from the cloud), this one first
  listDevices: () => Promise<DeviceEntry[]>
  // Removes a device from the list (it comes back if it syncs again)
  removeDevice: (path: string) => Promise<void>

  // Uploads the calendar as a plain public file and returns its subscription URL (https)
  publishCalendar: (ics: string) => Promise<string>
  // Revokes the link and deletes the file
  unpublishCalendar: () => Promise<void>
}

/**
 * Published calendar (spec §7). A synced slice, so every device shows the same link.
 */
export interface PublicacioState {
  actiu: boolean
  // Direct download URL (https) of the .ics
  url: string | null
  // Leave out the names of the temes and apartats
  amagar_noms: boolean
  // Hash of the last published content and when it was uploaded
  hash: string | null
  actualitzat_el: string | null
}
