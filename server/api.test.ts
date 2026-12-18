import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { type AddressInfo } from 'node:net'
import { test } from 'node:test'
import { createApi } from './api.ts'
import { makeHash } from './password.ts'
import { defaultContent, newBlock, type DraftState } from '../src/content.ts'

const origin = 'http://localhost:5173'
const limit = 64_000
const limits = { video: limit, audio: limit, image: limit, text: limit, pdf: limit }

test('authorization, drafts, app policy, uploads, publication, range, restoration and persistence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fuzzs-api-'))
  const password = randomBytes(24).toString('hex')
  const passwordHash = await makeHash(password, true)
  let now = Date.now()
  const config = { directory, origin, passwordHash, ttl: 10_000, limits, now: () => now }
  let server = createApi(config)
  let root = ''
  async function listen() {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    root = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  }
  const stop = () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  const get = (path: string, init?: RequestInit) => fetch(root + path, init)
  const json = (method: string, body: unknown, more: Record<string, string> = {}): RequestInit => ({
    method, body: JSON.stringify(body), headers: { Origin: origin, 'Content-Type': 'application/json', ...more },
  })
  try {
    await listen()
    for (const [url, method] of [['/api/admin/draft', 'GET'], ['/api/admin/draft', 'PUT'], ['/api/admin/publish', 'POST'], ['/api/admin/upload', 'POST']]) {
      assert.equal((await get(url, { method })).status, 401)
    }
    for (const candidate of ['', 'unmatched']) {
      assert.deepEqual(await (await get('/api/session', json('POST', { password: candidate }))).json(), { admin: false })
    }
    assert.equal((await get('/api/session', json('POST', { password }, { Origin: 'https://wrong.example' }))).status, 403)
    const auth = await get('/api/session', json('POST', { password }))
    const cookie = auth.headers.get('set-cookie')!
    assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/)
    const session = await auth.json()
    assert.equal(session.admin, true)
    const headers = { Cookie: cookie.split(';')[0], 'X-FUZZS-CSRF': session.csrf }
    const draft = await (await get('/api/admin/draft', { headers })).json() as DraftState
    const edited = structuredClone(draft.content)
    edited.apps.find(app => app.id === 'snake')!.enabled = false
    edited.profile.name = 'Registro publicado'
    edited.profile.blocks.push({ ...newBlock('button'), text: ['Link seguro', 'Safe link'], target: 'javascript:alert(1)' })
    assert.equal((await get('/api/admin/draft', json('PUT', { version: draft.version, content: edited }, headers))).status, 422)
    edited.profile.blocks.at(-1)!.target = 'https://fuzzs.dev/'
    const saved = await get('/api/admin/draft', json('PUT', { version: draft.version, content: edited }, headers))
    assert.equal(saved.status, 200)
    let next = await saved.json() as DraftState
    assert.equal((await get('/api/admin/draft', json('PUT', { version: draft.version, content: edited }, headers))).status, 409)
    assert.equal((await get('/api/admin/publish', json('POST', { version: next.version }, { Cookie: headers.Cookie }))).status, 403)
    assert.equal((await (await get('/api/content')).json()).content.profile.name, defaultContent.profile.name)
    const upload = (name: string, type: string, body: Blob) => get('/api/admin/upload?' + new URLSearchParams({ name, version: String(next.version) }), {
      method: 'POST', body, headers: { ...headers, Origin: origin, 'Content-Type': type },
    })
    assert.equal((await upload('../escape.txt', 'text/plain', new Blob(['safe']))).status, 415)
    assert.equal((await upload('evil.svg', 'image/svg+xml', new Blob(['<svg></svg>']))).status, 415)
    assert.equal((await upload('bad.mp4', 'video/mp4', new Blob(['not a video']))).status, 415)
    assert.equal((await upload('large.txt', 'text/plain', new Blob([new Uint8Array(limit + 1)]))).status, 413)
    const media = await readFile('tests/fixtures/calibration.webm')
    const loaded = await upload('calibration.webm', 'video/webm', new Blob([new Uint8Array(media)]))
    assert.equal(loaded.status, 201)
    next = await loaded.json() as DraftState
    const file = next.content.files[0]
    assert.equal((await get('/api/admin/files/' + file.id)).status, 401)
    assert.equal((await get('/api/files/' + file.id)).status, 404)
    assert.equal((await get('/api/admin/files/' + file.id, { headers })).status, 200)
    file.published = true; file.desktop = true
    next = await (await get('/api/admin/draft', json('PUT', { version: next.version, content: next.content }, headers))).json() as DraftState
    next = await (await get('/api/admin/publish', json('POST', { version: next.version }, headers))).json() as DraftState
    const published = await get('/api/content')
    assert.equal((await published.json()).content.profile.name, 'Registro publicado')
    assert.equal((await get('/api/content', { headers: { 'If-None-Match': published.headers.get('etag')! } })).status, 304)
    const bytes = await get('/api/files/' + file.id, { headers: { Range: 'bytes=0-15' } })
    assert.equal(bytes.status, 206)
    assert.equal(bytes.headers.get('content-range'), 'bytes 0-15/' + media.length)
    assert.deepEqual(Buffer.from(await bytes.arrayBuffer()), media.subarray(0, 16))
    assert.equal((await get('/api/files/' + file.id, { headers: { Range: 'bytes=9999999-' } })).status, 416)
    const restored = await get('/api/admin/restore', json('POST', { version: next.version, publication: 1 }, headers))
    assert.equal((await restored.json()).content.profile.name, defaultContent.profile.name)
    assert.equal((await (await get('/api/content')).json()).content.profile.name, 'Registro publicado')
    now += 11_000
    assert.equal((await get('/api/admin/draft', { headers })).status, 401)
    const authAgain = await get('/api/session', json('POST', { password }))
    const secondCookie = authAgain.headers.get('set-cookie')!.split(';')[0]
    await get('/api/logout', { method: 'POST', headers: { Origin: origin, Cookie: secondCookie } })
    assert.equal((await get('/api/admin/draft', { headers: { Cookie: secondCookie } })).status, 401)
    await stop()
    server = createApi(config)
    await listen()
    assert.equal((await (await get('/api/content')).json()).content.profile.name, 'Registro publicado')
    assert.equal((await get('/api/files/' + file.id)).status, 200)
    const snapshot = join(directory, 'snapshot')
    const recovered = join(directory, 'restored')
    execFileSync(process.execPath, ['--experimental-strip-types', 'server/backup.ts', 'create', snapshot], {
      env: { ...process.env, FUZZS_DATA_DIR: directory }, stdio: 'pipe',
    })
    execFileSync(process.execPath, ['--experimental-strip-types', 'server/backup.ts', 'restore', snapshot, recovered], { stdio: 'pipe' })
    assert.deepEqual(await readFile(join(recovered, 'blobs', file.id)), media)
    await stop()
    server = createApi({ ...config, directory: recovered })
    await listen()
    assert.equal((await (await get('/api/content')).json()).content.profile.name, 'Registro publicado')
    assert.equal((await get('/api/files/' + file.id)).status, 200)
  } finally {
    if (server.listening) await stop()
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()))
    await rm(directory, { recursive: true, force: true })
  }
})

test('production rejects private development hash and uses a secure host cookie with production hash', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'fuzzs-secure-'))
  const password = randomBytes(24).toString('hex')
  const dev = await makeHash(password, true)
  const productionOrigin = 'https://fuzzs.example'
  const config = { directory: dir, origin: productionOrigin, production: true, ttl: 60_000, limits }
  assert.throws(() => createApi({ ...config, passwordHash: dev }), /Development hashes/)
  const server = createApi({ ...config, passwordHash: await makeHash(password) })
  try {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/session'
    let response = await fetch(url, { method: 'POST', headers: { Origin: productionOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
    assert.match(response.headers.get('set-cookie')!, /^__Host-fuzzs_admin=.*HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/)
    for (let count = 0; count < 8; count++) {
      response = await fetch(url, { method: 'POST', headers: { Origin: productionOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'invalid' }) })
      assert.deepEqual(await response.json(), { admin: false })
    }
    response = await fetch(url, { method: 'POST', headers: { Origin: productionOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
    assert.deepEqual(await response.json(), { admin: false })
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
    assert.equal(dirname(resolve(dir)), resolve(tmpdir()))
    await rm(dir, { recursive: true, force: true })
  }
})
