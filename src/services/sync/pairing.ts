import { fromBase64Url, toBase64Url } from '~utils/codec'
import { SYNC } from '~utils/constants'
import { isProfileFolder } from './scoped'
import { PairingPayload, SyncLocalConfig } from './types'

/**
 * Pairing code (QR or text): SYNC.PAIRING_PREFIX + base64url( JSON {v,p,c,k} + first 4 bytes of its SHA-256 ).
 * It carries the provider credentials (without cached access tokens), the master key and, for a profile other than
 * the default one, its cloud folder.
 */

export type PairingErrorCode = 'format' | 'checksum' | 'version' | 'provider'

export class PairingError extends Error {
  code: PairingErrorCode
  constructor(code: PairingErrorCode, message?: string) {
    super(message ? message : `pairing error: ${code}`)
    this.name = 'PairingError'
    this.code = code
  }
}

const CHECKSUM_BYTES = 4
const KEY_BYTES = 32

const checksum = async (bytes: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)).subarray(0, CHECKSUM_BYTES)

export const encodePairing = async (config: SyncLocalConfig): Promise<string> => {
  // Only what another device needs to connect: never the cached access token
  const c: Record<string, unknown> =
    config.credentials.provider === 'dropbox' ? { refresh_token: config.credentials.creds.refresh_token } : {}
  const carpeta = config.carpeta || ''
  // A code for the cloud root stays v1, readable by older versions of the app
  const payload: PairingPayload = carpeta
    ? { v: SYNC.PAIRING_VERSION, p: config.provider, c, k: config.key, f: carpeta }
    : { v: 1, p: config.provider, c, k: config.key }
  const json = new TextEncoder().encode(JSON.stringify(payload))
  const sum = await checksum(json)
  const out = new Uint8Array(json.length + CHECKSUM_BYTES)
  out.set(json)
  out.set(sum, json.length)
  return SYNC.PAIRING_PREFIX + toBase64Url(out)
}

export const decodePairing = async (code: string): Promise<PairingPayload> => {
  const clean = code.replace(/\s+/g, '')
  if (!clean.startsWith(SYNC.PAIRING_PREFIX)) {
    // An older or newer pairing code ("OBSYNC2:…") is a version problem, not a broken code
    if (/^OBSYNC\d+:/.test(clean)) throw new PairingError('version')
    throw new PairingError('format')
  }
  let bytes: Uint8Array
  try {
    bytes = fromBase64Url(clean.slice(SYNC.PAIRING_PREFIX.length))
  } catch {
    throw new PairingError('format')
  }
  if (bytes.length <= CHECKSUM_BYTES) throw new PairingError('format')
  const json = bytes.subarray(0, bytes.length - CHECKSUM_BYTES)
  const sum = bytes.subarray(bytes.length - CHECKSUM_BYTES)
  const expected = await checksum(json)
  if (expected.some((b, i) => b !== sum[i])) throw new PairingError('checksum')
  let payload: PairingPayload
  try {
    payload = JSON.parse(new TextDecoder().decode(json))
  } catch {
    throw new PairingError('format')
  }
  if (!payload || typeof payload !== 'object' || typeof payload.v !== 'number') throw new PairingError('format')
  if (payload.v > SYNC.PAIRING_VERSION) throw new PairingError('version')
  if (
    payload.p !== 'dropbox' ||
    !payload.c ||
    typeof payload.c.refresh_token !== 'string' ||
    !payload.c.refresh_token
  ) {
    throw new PairingError('provider')
  }
  let key: Uint8Array
  try {
    key = fromBase64Url(typeof payload.k === 'string' ? payload.k : '')
  } catch {
    throw new PairingError('format')
  }
  if (key.length !== KEY_BYTES) throw new PairingError('format')
  if (payload.f !== undefined && !isProfileFolder(payload.f)) throw new PairingError('format')
  return payload
}
