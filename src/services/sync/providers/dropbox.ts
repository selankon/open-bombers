import { ROUTES } from '~src/router/routes'
import { toBase64Url } from '~utils/codec'
import { SYNC } from '~utils/constants'
import { DropboxCredentials, ListResult, RemoteEntry, SyncError, SyncProvider } from '../types'

/**
 * Dropbox provider (HTTP API v2 with fetch, OAuth 2 PKCE without a secret, "App folder" access).
 * Provider paths are relative to the app folder: `d/abc` ↔ Dropbox `/d/abc`.
 */

export const DROPBOX_APP_KEY: string = import.meta.env.DROPBOX_APP_KEY || ''

const AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize'
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token'
const API = 'https://api.dropboxapi.com/2'
const CONTENT = 'https://content.dropboxapi.com/2'
// Refresh the access token this long before it expires (ms)
const TOKEN_MARGIN_MS = 60_000

export const isDropboxAvailable = () => !!DROPBOX_APP_KEY

export const dropboxRedirectUri = () => {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '')
  return `${window.location.origin}${base}/${ROUTES.SYNC.DROPBOX_CALLBACK.replace(/^\/+/, '')}`
}

// ---------- OAuth (PKCE) ----------

interface OAuthSession {
  verifier: string
  state: string
}

const randomString = (bytes: number) => toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)))

export const startDropboxLogin = async (): Promise<void> => {
  const verifier = randomString(48)
  const state = randomString(16)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const challenge = toBase64Url(new Uint8Array(digest))
  sessionStorage.setItem(SYNC.DROPBOX_OAUTH_SESSION, JSON.stringify({ verifier, state } satisfies OAuthSession))
  const params = new URLSearchParams({
    client_id: DROPBOX_APP_KEY,
    response_type: 'code',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    token_access_type: 'offline',
    redirect_uri: dropboxRedirectUri(),
    state,
  })
  window.location.assign(`${AUTHORIZE_URL}?${params}`)
}

interface TokenResponse {
  access_token: string
  expires_in: number
  refresh_token?: string
}

const postToken = async (body: Record<string, string>): Promise<TokenResponse> => {
  let res: Response
  try {
    res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
    })
  } catch (e) {
    throw new SyncError('network', (e as Error)?.message)
  }
  if (res.ok) return res.json()
  const text = await res.text().catch(() => '')
  if (res.status === 400 || res.status === 401) throw new SyncError('auth', text)
  throw statusError(res, text)
}

export const finishDropboxLogin = async (params: URLSearchParams): Promise<DropboxCredentials> => {
  const raw = sessionStorage.getItem(SYNC.DROPBOX_OAUTH_SESSION)
  sessionStorage.removeItem(SYNC.DROPBOX_OAUTH_SESSION)
  const error = params.get('error')
  if (error) throw new SyncError('auth', params.get('error_description') || error)
  let session: OAuthSession | null = null
  try {
    session = raw ? JSON.parse(raw) : null
  } catch {
    session = null
  }
  const code = params.get('code')
  if (!session || !code || params.get('state') !== session.state) throw new SyncError('auth', 'invalid oauth state')
  const token = await postToken({
    grant_type: 'authorization_code',
    code,
    client_id: DROPBOX_APP_KEY,
    code_verifier: session.verifier,
    redirect_uri: dropboxRedirectUri(),
  })
  if (!token.refresh_token) throw new SyncError('auth', 'no refresh token')
  return {
    refresh_token: token.refresh_token,
    access_token: token.access_token,
    expires_at: Date.now() + token.expires_in * 1000,
  }
}

// ---------- Errors ----------

// Dropbox-API-Arg must be ASCII: escape every non-ASCII character
const apiArg = (value: unknown) =>
  JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))

const statusError = (res: Response, text: string) => {
  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After'))
    return new SyncError('rate_limit', text, Number.isFinite(retry) && retry > 0 ? retry : undefined)
  }
  if (res.status === 507 || text.includes('insufficient_space')) return new SyncError('quota', text)
  if (res.status === 401) return new SyncError('auth', text)
  if (res.status >= 500) return new SyncError('server', text)
  return new SyncError('unknown', `${res.status} ${text}`)
}

// Maps a 409 endpoint error to our codes (summary looks like "path/not_found/..")
const conflictError = (text: string) => {
  if (text.includes('not_found')) return new SyncError('not_found', text)
  if (text.includes('insufficient_space')) return new SyncError('quota', text)
  if (text.includes('conflict')) return new SyncError('conflict', text)
  return new SyncError('unknown', `409 ${text}`)
}

const toDropboxPath = (path: string) => '/' + path.replace(/^\/+/, '')
const fromDropboxPath = (path: string) => path.replace(/^\/+/, '')

// ---------- Provider ----------

interface DbxEntry {
  '.tag': 'file' | 'folder' | 'deleted'
  path_display?: string
  path_lower?: string
  rev?: string
}

interface DbxListResponse {
  entries: DbxEntry[]
  cursor: string
  has_more: boolean
}

interface SharedLink {
  url: string
}

export const createDropboxProvider = (
  initial: DropboxCredentials,
  onCredentials: (c: DropboxCredentials) => void
): SyncProvider => {
  let creds: DropboxCredentials = { ...initial }

  const refresh = async () => {
    const token = await postToken({
      grant_type: 'refresh_token',
      refresh_token: creds.refresh_token,
      client_id: DROPBOX_APP_KEY,
    })
    creds = { ...creds, access_token: token.access_token, expires_at: Date.now() + token.expires_in * 1000 }
    onCredentials(creds)
    return creds.access_token as string
  }

  const accessToken = async () => {
    if (creds.access_token && creds.expires_at && creds.expires_at - TOKEN_MARGIN_MS > Date.now()) {
      return creds.access_token
    }
    return refresh()
  }

  // Sends a request with the access token, refreshing it once if Dropbox says it expired
  const send = async (url: string, init: RequestInit): Promise<Response> => {
    const attempt = async (token: string) => {
      try {
        return await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } })
      } catch (e) {
        throw new SyncError('network', (e as Error)?.message)
      }
    }
    let res = await attempt(await accessToken())
    if (res.status === 401) res = await attempt(await refresh())
    return res
  }

  // RPC endpoint (JSON in, JSON out). 409 → mapped endpoint error.
  const rpc = async <T>(endpoint: string, args: unknown | null): Promise<T> => {
    const res = await send(`${API}/${endpoint}`, {
      method: 'POST',
      headers: args === null ? {} : { 'Content-Type': 'application/json' },
      body: args === null ? undefined : JSON.stringify(args),
    })
    if (res.ok) {
      const text = await res.text()
      return (text ? JSON.parse(text) : null) as T
    }
    const text = await res.text().catch(() => '')
    if (res.status === 409) throw conflictError(text)
    throw statusError(res, text)
  }

  // Content upload endpoint (bytes in, JSON out)
  const contentUpload = async <T>(endpoint: string, args: unknown, bytes: Uint8Array): Promise<T> => {
    const res = await send(`${CONTENT}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': apiArg(args) },
      body: new Blob([bytes as Uint8Array<ArrayBuffer>]),
    })
    const text = await res.text().catch(() => '')
    if (res.ok) return (text ? JSON.parse(text) : null) as T
    if (res.status === 409) throw conflictError(text)
    throw statusError(res, text)
  }

  const toEntries = (entries: DbxEntry[]): RemoteEntry[] =>
    entries
      .filter((e) => e['.tag'] !== 'folder' && (e.path_display || e.path_lower))
      .map((e) => {
        const path = fromDropboxPath((e.path_display || e.path_lower) as string)
        return e['.tag'] === 'deleted'
          ? { path, rev: null, deleted: true }
          : { path, rev: e.rev ?? null, deleted: false }
      })

  const listAll = async (first: Promise<DbxListResponse>, full: boolean): Promise<ListResult> => {
    let page = await first
    const entries: RemoteEntry[] = toEntries(page.entries)
    while (page.has_more) {
      page = await rpc<DbxListResponse>('files/list_folder/continue', { cursor: page.cursor })
      entries.push(...toEntries(page.entries))
    }
    return { entries, cursor: page.cursor, full }
  }

  const fullListing = () =>
    listAll(rpc<DbxListResponse>('files/list_folder', { path: '', recursive: true, include_deleted: true }), true)

  const list = async (cursor?: string | null): Promise<ListResult> => {
    if (!cursor) return fullListing()
    try {
      return await listAll(rpc<DbxListResponse>('files/list_folder/continue', { cursor }), false)
    } catch (e) {
      // The cursor expired (or the folder was reset): start again from a full listing
      if (e instanceof SyncError && /reset/.test(e.message)) return fullListing()
      throw e
    }
  }

  const get = async (path: string) => {
    const res = await send(`${CONTENT}/files/download`, {
      method: 'POST',
      headers: { 'Dropbox-API-Arg': apiArg({ path: toDropboxPath(path) }) },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      if (res.status === 409) throw conflictError(text)
      throw statusError(res, text)
    }
    let rev = ''
    try {
      rev = JSON.parse(res.headers.get('Dropbox-API-Result') || '{}').rev || ''
    } catch {
      rev = ''
    }
    return { bytes: new Uint8Array(await res.arrayBuffer()), rev }
  }

  const modeOf = (expectedRev?: string | null) =>
    expectedRev === undefined ? 'overwrite' : expectedRev === null ? 'add' : { '.tag': 'update', update: expectedRev }

  const put = async (path: string, bytes: Uint8Array, expectedRev?: string | null) => {
    const commit = { path: toDropboxPath(path), mode: modeOf(expectedRev), autorename: false, strict_conflict: true }
    if (bytes.length <= SYNC.DROPBOX_UPLOAD_MAX) {
      const meta = await contentUpload<{ rev: string }>('files/upload', commit, bytes)
      return { rev: meta.rev }
    }
    // Big file: upload session in chunks
    const chunk = SYNC.DROPBOX_UPLOAD_CHUNK
    const start = await contentUpload<{ session_id: string }>(
      'files/upload_session/start',
      { close: false },
      bytes.subarray(0, chunk)
    )
    let offset = Math.min(chunk, bytes.length)
    while (bytes.length - offset > chunk) {
      await contentUpload(
        'files/upload_session/append_v2',
        { cursor: { session_id: start.session_id, offset }, close: false },
        bytes.subarray(offset, offset + chunk)
      )
      offset += chunk
    }
    const meta = await contentUpload<{ rev: string }>(
      'files/upload_session/finish',
      { cursor: { session_id: start.session_id, offset }, commit },
      bytes.subarray(offset)
    )
    return { rev: meta.rev }
  }

  const remove = async (path: string, expectedRev?: string) => {
    try {
      await rpc('files/delete_v2', { path: toDropboxPath(path), ...(expectedRev ? { parent_rev: expectedRev } : {}) })
    } catch (e) {
      if (e instanceof SyncError && e.code === 'not_found') return
      // A parent_rev mismatch means someone else changed the file
      if (e instanceof SyncError && e.code === 'unknown' && /rev/.test(e.message)) throw new SyncError('conflict')
      throw e
    }
  }

  // Direct download URL of a shared link (the preview page → the file itself)
  const directUrl = (url: string) => {
    const u = new URL(url)
    u.searchParams.set('dl', '1')
    return u.toString()
  }

  const findLink = async (dbxPath: string) => {
    const res = await rpc<{ links: SharedLink[] }>('sharing/list_shared_links', { path: dbxPath, direct_only: true })
    return res.links[0] ?? null
  }

  const publish = async (path: string, bytes: Uint8Array) => {
    await put(path, bytes)
    const dbxPath = toDropboxPath(path)
    let link: SharedLink | null = null
    try {
      link = await rpc<SharedLink>('sharing/create_shared_link_with_settings', {
        path: dbxPath,
        settings: { requested_visibility: 'public' },
      })
    } catch (e) {
      if (!(e instanceof SyncError) || !/shared_link_already_exists/.test(e.message)) throw e
      // The error may carry the existing link
      try {
        const body = JSON.parse(e.message.replace(/^409 /, ''))
        const existing = body?.error?.shared_link_already_exists?.metadata
        if (existing?.url) link = existing
      } catch {
        link = null
      }
      if (!link) link = await findLink(dbxPath)
    }
    if (!link) throw new SyncError('unknown', 'no shared link')
    return { url: directUrl(link.url) }
  }

  const unpublish = async (path: string) => {
    const dbxPath = toDropboxPath(path)
    try {
      const res = await rpc<{ links: SharedLink[] }>('sharing/list_shared_links', { path: dbxPath, direct_only: true })
      for (const l of res.links) await rpc('sharing/revoke_shared_link', { url: l.url })
    } catch (e) {
      if (!(e instanceof SyncError) || e.code !== 'not_found') throw e
    }
    await remove(path)
  }

  const disconnect = async (everywhere: boolean) => {
    if (everywhere) await rpc('auth/token/revoke', null)
  }

  return { id: 'dropbox', list, get, put, remove, publish, unpublish, disconnect }
}
