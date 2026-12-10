import { fromBase64Url, toBase64Url } from '~utils/codec'
import { SYNC } from '~utils/constants'
import { RemoteEnvelope, SyncError, UnitName } from './types'

/**
 * End-to-end encryption of the synced data (WebCrypto only).
 *
 * A random 32-byte master key (kept in localStorage, shared with the pairing code) derives with HKDF:
 * - an AES-GCM-256 key for the content of every remote file
 * - an HMAC-SHA256 key for the remote file names, so the provider can't tell what each file holds
 *
 * Sealed file: [version byte][12-byte IV][AES-GCM( [flag byte][payload, gzipped when flag = 1] )]
 * where payload = [uint32 BE length of the envelope JSON][envelope JSON][optional blob bytes].
 */

export interface SyncKeys {
  data: CryptoKey
  names: CryptoKey
}

const SEAL_VERSION = 1
const IV_BYTES = 12
const KEY_BYTES = 32
const FLAG_PLAIN = 0
const FLAG_GZIP = 1
// Known text encrypted in meta.json: decrypting it proves the key matches the cloud data
const KCV_TEXT = 'open-bombers-kcv'
const NAME_HEX_CHARS = 32

const enc = new TextEncoder()
const dec = new TextDecoder()

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

// WebCrypto wants a BufferSource backed by a plain ArrayBuffer
const buf = (bytes: Uint8Array) => bytes as Uint8Array<ArrayBuffer>

const pipe = async (bytes: Uint8Array, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([buf(bytes)]).stream().pipeThrough(stream)).arrayBuffer())

const hasCompression = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined'

export const generateMasterKey = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)))

export const randomId = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(16)))

export const sha256Hex = async (data: string | Uint8Array): Promise<string> => {
  const bytes = typeof data === 'string' ? enc.encode(data) : data
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', buf(bytes))))
}

export const importKeys = async (master: string): Promise<SyncKeys> => {
  let raw: Uint8Array
  try {
    raw = fromBase64Url(master)
  } catch {
    throw new SyncError('bad_key', 'malformed key')
  }
  if (raw.length !== KEY_BYTES) throw new SyncError('bad_key', 'malformed key')
  const base = await crypto.subtle.importKey('raw', buf(raw), 'HKDF', false, ['deriveKey'])
  const hkdf = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) })
  const data = await crypto.subtle.deriveKey(hkdf('open-bombers/data'), base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  const names = await crypto.subtle.deriveKey(
    hkdf('open-bombers/names'),
    base,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign']
  )
  return { data, names }
}

const encrypt = async (keys: SyncKeys, plain: Uint8Array) => {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys.data, buf(plain)))
  const out = new Uint8Array(1 + IV_BYTES + cipher.length)
  out[0] = SEAL_VERSION
  out.set(iv, 1)
  out.set(cipher, 1 + IV_BYTES)
  return out
}

// Throws on a wrong key or tampered data
const decrypt = async (keys: SyncKeys, sealed: Uint8Array) => {
  if (sealed.length < 1 + IV_BYTES + 16 || sealed[0] !== SEAL_VERSION) throw new Error('bad sealed data')
  const iv = sealed.subarray(1, 1 + IV_BYTES)
  const cipher = sealed.subarray(1 + IV_BYTES)
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf(iv) }, keys.data, buf(cipher)))
}

export const sealUnit = async (keys: SyncKeys, envelope: RemoteEnvelope, blob?: Uint8Array): Promise<Uint8Array> => {
  const json = enc.encode(JSON.stringify(envelope))
  const payload = new Uint8Array(4 + json.length + (blob?.length ?? 0))
  new DataView(payload.buffer).setUint32(0, json.length)
  payload.set(json, 4)
  if (blob) payload.set(blob, 4 + json.length)
  const compress = hasCompression()
  const body = compress ? await pipe(payload, new CompressionStream('gzip')) : payload
  const plain = new Uint8Array(1 + body.length)
  plain[0] = compress ? FLAG_GZIP : FLAG_PLAIN
  plain.set(body, 1)
  return encrypt(keys, plain)
}

export const openUnit = async (
  keys: SyncKeys,
  bytes: Uint8Array
): Promise<{ envelope: RemoteEnvelope; blob?: Uint8Array }> => {
  try {
    const plain = await decrypt(keys, bytes)
    const flag = plain[0]
    const body = plain.subarray(1)
    let payload: Uint8Array
    if (flag === FLAG_GZIP) payload = await pipe(body, new DecompressionStream('gzip'))
    else if (flag === FLAG_PLAIN) payload = body
    else throw new Error('unknown flag')
    const len = new DataView(payload.buffer, payload.byteOffset, payload.byteLength).getUint32(0)
    if (4 + len > payload.length) throw new Error('bad length')
    const envelope = JSON.parse(dec.decode(payload.subarray(4, 4 + len))) as RemoteEnvelope
    if (!envelope || typeof envelope !== 'object' || typeof envelope.unitat !== 'string')
      throw new Error('bad envelope')
    const rest = payload.subarray(4 + len)
    return rest.length ? { envelope, blob: rest.slice() } : { envelope }
  } catch (e) {
    throw new SyncError('corrupt', (e as Error)?.message)
  }
}

export const remotePathOf = async (keys: SyncKeys, unit: UnitName): Promise<string> => {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.names, enc.encode(unit)))
  return `${SYNC.DATA_DIR}/${toHex(mac).slice(0, NAME_HEX_CHARS)}`
}

// Hidden path of a device's entry in the list of devices
export const devicePathOf = async (keys: SyncKeys, id: string): Promise<string> => {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.names, enc.encode(`dispositiu:${id}`)))
  return `${SYNC.DEVICES_DIR}/${toHex(mac).slice(0, NAME_HEX_CHARS)}`
}

interface MetaFile {
  formato: number
  kcv: string
  creat: string
}

export const makeMeta = async (keys: SyncKeys): Promise<Uint8Array> => {
  const kcv = toBase64Url(await encrypt(keys, enc.encode(KCV_TEXT)))
  const meta: MetaFile = { formato: SYNC.FORMAT_VERSION, kcv, creat: new Date().toISOString() }
  return enc.encode(JSON.stringify(meta))
}

export const checkMeta = async (keys: SyncKeys, bytes: Uint8Array): Promise<void> => {
  let meta: MetaFile
  try {
    meta = JSON.parse(dec.decode(bytes))
    if (!meta || typeof meta.formato !== 'number' || typeof meta.kcv !== 'string') throw new Error('bad meta')
  } catch (e) {
    throw new SyncError('corrupt', (e as Error)?.message)
  }
  if (meta.formato > SYNC.FORMAT_VERSION) throw new SyncError('unknown', 'newer format')
  let text: string
  try {
    text = dec.decode(await decrypt(keys, fromBase64Url(meta.kcv)))
  } catch {
    throw new SyncError('bad_key')
  }
  if (text !== KCV_TEXT) throw new SyncError('bad_key')
}
