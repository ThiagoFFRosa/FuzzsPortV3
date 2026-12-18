import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { open, readFile, rename, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileFormats, type ContentFile, type Extension, type FileKind } from '../src/content.ts'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
export type FileLimits = Record<FileKind, number>
const starts = (value: Buffer, prefix: string, at = 0) => value.toString('ascii', at, at + prefix.length) === prefix

async function identify(file: string, ext: Extension) {
  if (ext === 'txt' || ext === 'md') {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file))
      return !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)
    } catch { return false }
  }
  const handle = await open(file)
  try {
    const prefix = Buffer.alloc(4096)
    const { bytesRead } = await handle.read(prefix, 0, prefix.length, 0)
    const b = prefix.subarray(0, bytesRead)
    if (b.length < 12) return false
    switch (ext) {
      case 'mp4': return starts(b, 'ftyp', 4)
      case 'webm': return b.readUInt32BE(0) === 0x1a45dfa3 && b.includes(Buffer.from('webm'), 4)
      case 'mp3': return starts(b, 'ID3') || (b[0] === 255 && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)
      case 'wav': return starts(b, 'RIFF') && starts(b, 'WAVE', 8)
      case 'ogg': return starts(b, 'OggS') && ['OpusHead', 'vorbis', 'Speex'].some(codec => b.includes(Buffer.from(codec)))
      case 'png': return b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      case 'jpg':
      case 'jpeg': return b[0] === 255 && b[1] === 216 && b[2] === 255
      case 'webp': return starts(b, 'RIFF') && starts(b, 'WEBP', 8)
      case 'gif': return starts(b, 'GIF87a') || starts(b, 'GIF89a')
      case 'pdf': return starts(b, '%PDF-')
    }
  } finally { await handle.close() }
}

export async function receiveUpload(request: IncomingMessage, directory: string, name: string, parent: string | null, limits: FileLimits) {
  const extension = name.split('.').length > 1 ? name.split('.').at(-1)?.toLowerCase() ?? '' : ''
  if (!name || name.length > 160 || /[\\/\x00-\x1f\x7f]/.test(name) || !Object.hasOwn(fileFormats, extension)) {
    throw new HttpError(415, 'Unsupported file name or extension')
  }
  const ext = extension as Extension
  const [kind, mime] = fileFormats[ext]
  const inputType = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
  const equivalents: Record<string, string[]> = { mp3: ['audio/mp3'], wav: ['audio/x-wav', 'audio/wave'], ogg: ['application/ogg'], md: ['text/markdown', 'text/x-markdown'] }
  if (inputType && inputType !== mime && inputType !== 'application/octet-stream' && !equivalents[ext]?.includes(inputType)) {
    throw new HttpError(415, 'Content type does not match extension')
  }
  const expected = Number(request.headers['content-length'])
  if (Number.isFinite(expected) && expected > limits[kind]) throw new HttpError(413, 'File too large')
  const id = randomUUID()
  const temporary = join(directory, id + '.upload')
  const destination = join(directory, id)
  let bytes = 0
  let installed = false
  try {
    const writer = await open(temporary, 'wx', 0o600)
    try {
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length
        if (bytes > limits[kind]) { request.resume(); throw new HttpError(413, 'File too large') }
        await writer.writeFile(chunk)
      }
      await writer.sync()
    } finally { await writer.close() }
    if (!bytes || !(await identify(temporary, ext))) throw new HttpError(415, 'Invalid file contents')
    await rename(temporary, destination)
    installed = true
    const entry: ContentFile = { id, name, kind, extension: ext, bytes, parent, created: new Date().toISOString(),
      published: false, desktop: false, order: 1000, icon: null }
    return { entry, remove: () => rm(destination, { force: true }) }
  } finally {
    if (!installed) await rm(temporary, { force: true })
  }
}

function byteRange(range: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2])) return null
  const suffix = Number(match[2])
  const start = match[1] ? Number(match[1]) : Math.max(0, size - suffix)
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start < size && start <= end ? { start, end } : null
}

export async function sendUpload(request: IncomingMessage, response: ServerResponse, directory: string, file: ContentFile, download: boolean, privateView: boolean) {
  if (!file.extension) throw new HttpError(404, 'File unavailable')
  const pathname = join(directory, file.id)
  const handle = await open(pathname).catch(() => { throw new HttpError(404, 'File unavailable') })
  const size = (await handle.stat()).size
  await handle.close()
  const range = request.headers.range ? byteRange(request.headers.range, size) : null
  if (request.headers.range && !range) {
    response.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
    return
  }
  const headers: Record<string, string | number> = {
    'Content-Type': fileFormats[file.extension][1], 'Accept-Ranges': 'bytes',
    'Content-Length': range ? range.end - range.start + 1 : size,
    'Cache-Control': privateView ? 'private, no-store' : 'public, no-cache, must-revalidate',
    'Content-Security-Policy': "sandbox; default-src 'none'; frame-ancestors 'self'",
    'Content-Disposition': (download ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(file.name).replace(/['()*]/g, character => '%' + character.charCodeAt(0).toString(16)),
  }
  if (range) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + size
  response.writeHead(range ? 206 : 200, headers)
  if (request.method === 'HEAD') { response.end(); return }
  await pipeline(createReadStream(pathname, range ?? undefined), response).catch(() => response.destroy())
}
