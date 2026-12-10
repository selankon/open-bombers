/**
 * Shared contracts of the sync feature (see ../ESPECIFICACION-sincronitzacio.md).
 *
 * - providers/*  implement SyncProvider (transport only: bytes in, bytes out)
 * - crypto.ts    encrypts / decrypts and hides file names
 * - units.ts     reads and writes the local data as "units" (slices, IndexedDB records, blobs)
 * - merge.ts     three-way merge of one unit (pure)
 * - engine.ts    the sync cycle
 */

// ---------- Units ----------

// Logical name of a unit: `slice:<name>`, `<store>:<id>` (JSON records) or `blob:<store>:<id>` (binary files)
export type UnitName = string

export type UnitKind = 'slice' | 'record' | 'blob'

// Value of a unit as the engine sees it. JSON units hold plain data, blob units a Blob plus its JSON metadata.
export type UnitValue = { kind: 'json'; data: unknown } | { kind: 'blob'; blob: Blob; meta: Record<string, unknown> }

// What goes (encrypted) into every remote data file
export interface RemoteEnvelope {
  v: 1
  unitat: UnitName
  // When the unit last changed (device clock, ISO). Used to break conflicts with no finer timestamp.
  modificat: string
  dispositiu: string
  // JSON units: the data. Blob units: the metadata (the bytes follow the envelope, see crypto.ts)
  dades: unknown
}

// ---------- Providers ----------

export type ProviderId = 'dropbox'

export interface RemoteEntry {
  // Path inside the app folder, e.g. `d/3fa9…` or `meta.json`
  path: string
  // Opaque revision for conditional writes; null when the entry was deleted
  rev: string | null
  deleted: boolean
}

export interface ListResult {
  entries: RemoteEntry[]
  cursor: string
  // True when the cursor was invalid and `entries` is a full listing (the engine must not infer deletions
  // from a delta in that case)
  full: boolean
}

export interface SyncProvider {
  id: ProviderId
  // Full listing without a cursor, changes since the cursor with one
  list(cursor?: string | null): Promise<ListResult>
  get(path: string): Promise<{ bytes: Uint8Array; rev: string }>
  // expectedRev: null = must not exist yet; string = must still be that revision; undefined = overwrite
  put(path: string, bytes: Uint8Array, expectedRev?: string | null): Promise<{ rev: string }>
  remove(path: string, expectedRev?: string): Promise<void>
  // Plain public file (published calendar). Returns a direct download URL.
  publish?(path: string, bytes: Uint8Array): Promise<{ url: string }>
  unpublish?(path: string): Promise<void>
  // Forget this device's session; with `everywhere`, revoke the credentials for every device
  disconnect(everywhere: boolean): Promise<void>
}

// Errors every provider throws, so the engine and the UI don't depend on one provider
export type SyncErrorCode =
  | 'conflict' // conditional write failed: someone else wrote that file
  | 'not_found'
  | 'auth' // credentials revoked or invalid: the user must reconnect
  | 'rate_limit'
  | 'network'
  | 'quota'
  | 'server'
  | 'bad_key' // the encryption key doesn't match the cloud data
  | 'corrupt' // a file could not be decrypted or parsed
  | 'unknown'

export class SyncError extends Error {
  code: SyncErrorCode
  // Seconds to wait before retrying (rate limits)
  retryAfter?: number
  constructor(code: SyncErrorCode, message?: string, retryAfter?: number) {
    super(message ? message : `sync error: ${code}`)
    this.name = 'SyncError'
    this.code = code
    this.retryAfter = retryAfter
  }
}

// ---------- Credentials and device settings ----------

export interface DropboxCredentials {
  refresh_token: string
  // Cached access token and when it expires (ms since epoch); never in the pairing code
  access_token?: string
  expires_at?: number
}

export type ProviderCredentials = { provider: 'dropbox'; creds: DropboxCredentials }

// Stored in localStorage under STORAGE_KEYS.SYNC (never a slice, never in backups)
export interface SyncLocalConfig {
  provider: ProviderId
  credentials: ProviderCredentials
  // Master key, base64url of 32 random bytes
  key: string
  // Random id of this device (for the envelopes)
  dispositiu: string
  interval_min: number
  connectat_el: string
  // Name shown in the list of devices (default: browser and system)
  nom_dispositiu?: string
  // True until the first sync finished (the first sync may need a choice from the user, see engine)
  pendent_primera: boolean
  // Cloud folder of this profile's data: '' (or missing) = the root, for the default profile; `perfils/<id>` for
  // the others. Set when connecting and carried by the pairing code, so paired devices use the same folder.
  carpeta?: string
}

// What the pairing code (QR or text) carries
export interface PairingPayload {
  v: number
  p: ProviderId
  // Provider credentials without cached access tokens
  c: Record<string, unknown>
  // Master key, base64url
  k: string
  // Cloud folder (see SyncLocalConfig.carpeta). Missing = the root. Since v2.
  f?: string
}

// ---------- Engine / UI ----------

export type FirstSyncChoice = 'merge' | 'local' | 'remote'

export type SyncPhase =
  | 'off' // not configured
  | 'idle' // up to date
  | 'syncing'
  | 'offline'
  | 'error' // will retry
  | 'reauth' // needs the user (reconnect)
  | 'bad_key' // the key doesn't match the cloud data
  | 'first_sync' // waiting for the user's choice (both sides have data)

export interface SyncStatus {
  phase: SyncPhase
  // ISO of the last successful sync
  last_sync: string | null
  error: SyncErrorCode | null
  // Units that could not be synced on the last cycle (corrupt files…)
  skipped: number
}
