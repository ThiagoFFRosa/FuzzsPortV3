import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { openStore, Conflict } from './store.ts'
import { checkHashFormat, verifyPassword } from './password.ts'
import { HttpError, receiveUpload, sendUpload, type FileLimits } from './uploads.ts'

export interface ServerConfig {
  directory: string
  origin: string
  passwordHash?: string
  production?: boolean
  ttl: number
  limits: FileLimits
  staticDirectory?: string
  now?: () => number
}
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'
const publicFile = new RegExp('^/api/files/(' + uuid + ')$')
const privateFile = new RegExp('^/api/admin/files/(' + uuid + ')$')
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
}
function reply(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(value))
}
async function readJson(request: IncomingMessage, limit: number): Promise<Record<string, unknown>> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw new HttpError(415, 'JSON required')
  if (Number(request.headers['content-length']) > limit) throw new HttpError(413, 'Request too large')
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > limit) { request.resume(); throw new HttpError(413, 'Request too large') }
    chunks.push(chunk)
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  } catch { /* Report malformed JSON without echoing request data. */ }
  throw new HttpError(400, 'Invalid JSON')
}
function revision(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new HttpError(400, 'Invalid revision')
  return value
}

export function createApi(config: ServerConfig) {
  const { production = false, passwordHash, ttl, origin, limits, now = Date.now } = config
  if (new URL(origin).origin !== origin || (production && !origin.startsWith('https:'))) throw new Error('Configure the canonical origin. Production requires HTTPS.')
  if ((production && !passwordHash) || (passwordHash && !checkHashFormat(passwordHash, production))) {
    throw new Error('Configure a private password hash. Development hashes are forbidden in production.')
  }
  const store = openStore(config.directory)
  const cookieName = production ? '__Host-fuzzs_admin' : 'fuzzs_admin'
  const sessions = new Map<string, { csrf: string; expires: number }>()
  const attempts = new Map<string, { count: number; expiry: number }>()
  let globalAttempts = { count: 0, expiry: 0 }
  let checks = 0
  let uploads = 0
  const root = config.staticDirectory && resolve(config.staticDirectory)

  function cookie(response: ServerResponse, value = '', maxAge = 0) {
    response.setHeader('Set-Cookie', cookieName + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (production ? '; Secure' : ''))
  }
  function sessionKey(request: IncomingMessage) {
    const raw = request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
    return raw && /^[a-zA-Z0-9_-]{43}$/.test(raw) ? hashToken(raw) : null
  }
  function session(request: IncomingMessage) {
    const key = sessionKey(request)
    if (!key) return null
    const current = sessions.get(key)
    if (!current || current.expires <= now()) { sessions.delete(key); return null }
    return current
  }
  function sameOrigin(request: IncomingMessage) {
    if (request.headers.origin !== origin) throw new HttpError(403, 'Origin denied')
  }
  function requireAdmin(request: IncomingMessage, write = false) {
    const current = session(request)
    if (!current) throw new HttpError(401, 'Administrator session required')
    if (write) {
      sameOrigin(request)
      const csrf = request.headers['x-fuzzs-csrf']
      if (typeof csrf !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(csrf) ||
        !timingSafeEqual(Buffer.from(csrf), Buffer.from(current.csrf))) throw new HttpError(403, 'CSRF validation failed')
    }
    return current
  }
  function gate(request: IncomingMessage) {
    const timestamp = now()
    for (const [key, value] of attempts) if (value.expiry <= timestamp) attempts.delete(key)
    for (const [key, value] of sessions) if (value.expires <= timestamp) sessions.delete(key)
    const key = request.socket.remoteAddress ?? 'local'
    const entry = attempts.get(key) ?? { count: 0, expiry: timestamp + 15 * 60_000 }
    if (globalAttempts.expiry <= timestamp) globalAttempts = { count: 0, expiry: timestamp + 60_000 }
    if (entry.count >= 8 || globalAttempts.count >= 32 || checks >= 2) return false
    entry.count += 1
    globalAttempts.count += 1
    attempts.set(key, entry)
    return true
  }

  async function staticFile(request: IncomingMessage, response: ServerResponse, url: URL) {
    if (!root || !['GET', 'HEAD'].includes(request.method ?? '')) throw new HttpError(404, 'Not found')
    let path: string
    try { path = decodeURIComponent(url.pathname) } catch { throw new HttpError(400, 'Bad path') }
    if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]*$/i.test(path) || path.includes('..')) throw new HttpError(404, 'Not found')
    if (path === '/') path = '/index.html'
    const type = contentTypes[extname(path)]
    const name = resolve(root, '.' + path)
    if (!type || !name.startsWith(root + sep)) throw new HttpError(404, 'Not found')
    const details = await stat(name).catch(() => null)
    if (!details?.isFile()) throw new HttpError(404, 'Not found')
    response.writeHead(200, {
      'Content-Type': type, 'Content-Length': details.size,
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    })
    if (request.method === 'HEAD') response.end()
    else await pipeline(createReadStream(name), response).catch(() => response.destroy())
  }

  const server = createServer({ requestTimeout: 125_000, headersTimeout: 15_000 }, async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'no-referrer')
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    response.setHeader('Cache-Control', 'no-store')
    try {
      const url = new URL(request.url ?? '/', origin)
      const path = url.pathname
      const method = request.method
      if (path === '/api/content' && method === 'GET') {
        const result = store.published()
        const etag = '"content-' + result.revision + '"'
        response.setHeader('ETag', etag)
        response.setHeader('Cache-Control', 'public, no-cache, must-revalidate')
        if (request.headers['if-none-match'] === etag) response.writeHead(304).end()
        else reply(response, 200, result)
        return
      }
      if (path === '/api/session' && method === 'POST') {
        sameOrigin(request)
        const { password } = await readJson(request, 2048)
        const previous = sessionKey(request)
        if (previous) sessions.delete(previous)
        if (!passwordHash || typeof password !== 'string' || !password || Buffer.byteLength(password) > 512 || !gate(request)) {
          if (previous) cookie(response)
          reply(response, 200, { admin: false }); return
        }
        checks += 1
        let verified: boolean
        try { verified = await verifyPassword(password, passwordHash) } finally { checks -= 1 }
        if (!verified) {
          if (previous) cookie(response)
          reply(response, 200, { admin: false }); return
        }
        const raw = token()
        const entry = { csrf: token(), expires: now() + ttl }
        sessions.set(hashToken(raw), entry)
        cookie(response, raw, Math.ceil(ttl / 1000))
        reply(response, 200, { admin: true, ...entry }); return
      }
      if (path === '/api/session' && method === 'GET') {
        const entry = session(request)
        reply(response, 200, entry ? { admin: true, ...entry } : { admin: false }); return
      }
      if (path === '/api/logout' && method === 'POST') {
        sameOrigin(request)
        const key = sessionKey(request)
        if (key) sessions.delete(key)
        cookie(response); reply(response, 200, { admin: false }); return
      }
      const published = publicFile.exec(path)
      if (published && (method === 'GET' || method === 'HEAD')) {
        const file = store.file(published[1], false)
        if (!file) throw new HttpError(404, 'File unavailable')
        await sendUpload(request, response, store.blobs, file, url.searchParams.has('download'), false); return
      }
      if (path.startsWith('/api/admin/')) {
        requireAdmin(request, method !== 'GET' && method !== 'HEAD')
        if (path === '/api/admin/draft' && method === 'GET') { reply(response, 200, store.state()); return }
        const preview = privateFile.exec(path)
        if (preview && (method === 'GET' || method === 'HEAD')) {
          const file = store.file(preview[1], true)
          if (!file) throw new HttpError(404, 'File unavailable')
          await sendUpload(request, response, store.blobs, file, url.searchParams.has('download'), true); return
        }
        if (path === '/api/admin/upload' && method === 'POST') {
          if (uploads >= 2) throw new HttpError(429, 'Upload capacity reached')
          const version = revision(Number(url.searchParams.get('version')))
          if (version !== store.state().version) throw new Conflict('Stale draft')
          uploads += 1
          try {
            const upload = await receiveUpload(request, store.blobs, url.searchParams.get('name') ?? '', url.searchParams.get('parent'), limits)
            try { requireAdmin(request, true); reply(response, 201, store.upload(upload.entry, version)) }
            catch (error) { await upload.remove(); throw error }
          } finally { uploads -= 1 }
          return
        }
        if (method === 'PUT' && path === '/api/admin/draft') {
          const body = await readJson(request, 3_000_000)
          requireAdmin(request, true)
          reply(response, 200, store.save(body.content, revision(body.version))); return
        }
        if (method === 'POST' && (path === '/api/admin/publish' || path === '/api/admin/restore')) {
          const body = await readJson(request, 4096)
          requireAdmin(request, true)
          const version = revision(body.version)
          reply(response, 200, path.endsWith('/publish') ? store.publish(version) :
            store.restore(version, body.publication === undefined ? undefined : revision(body.publication)))
          return
        }
      }
      if (path.startsWith('/api/')) throw new HttpError(404, 'Not found')
      await staticFile(request, response, url)
    } catch (error) {
      if (response.destroyed || response.headersSent) { response.destroy(); return }
      const status = error instanceof HttpError ? error.status : error instanceof Conflict ? 409 : 422
      reply(response, status, { error: error instanceof HttpError ? error.message : status === 409 ? 'Draft version mismatch' : 'Invalid content or operation' })
    }
  })
  server.on('close', () => store.close())
  return server
}
