import { resolve } from 'node:path'
import { createApi } from './api.ts'

const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production'
function whole(value: string | undefined, fallback: number, min: number, max: number) {
  if (!value) return fallback
  const number = Number(value)
  if (!Number.isInteger(number) || number < min || number > max) throw new Error('Invalid numeric server configuration.')
  return number
}
const env = process.env
const port = whole(env.FUZZS_PORT, 8787, 1, 65535)
const host = env.FUZZS_HOST || '127.0.0.1'
if (!production && !['127.0.0.1', '::1', 'localhost'].includes(host)) throw new Error('Development must bind to loopback.')
const directory = resolve(env.FUZZS_DATA_DIR || '.fuzzs-data')
const publicRoot = resolve('public')
const distribution = resolve('dist')
const projectRoot = resolve('.')
if ([publicRoot, distribution, resolve('src'), resolve('server'), resolve('.git')].some(root => directory === root || directory.startsWith(root + (process.platform === 'win32' ? '\\' : '/'))) ||
  directory === projectRoot) throw new Error('Choose a private data directory outside source and static directories.')
const megabytes = (value: number) => value * 1024 * 1024
const server = createApi({
  directory, origin: env.FUZZS_ORIGIN || 'http://localhost:5173', production,
  passwordHash: env.FUZZS_ADMIN_HASH, ttl: 60_000 * whole(env.FUZZS_SESSION_MINUTES, 60, 1, 720),
  limits: {
    video: megabytes(whole(env.FUZZS_VIDEO_MB, 256, 1, 1800)), audio: megabytes(whole(env.FUZZS_AUDIO_MB, 48, 1, 500)),
    image: megabytes(whole(env.FUZZS_IMAGE_MB, 12, 1, 50)), text: megabytes(whole(env.FUZZS_TEXT_MB, 1, 1, 4)),
    pdf: megabytes(whole(env.FUZZS_PDF_MB, 24, 1, 100)),
  },
  staticDirectory: production ? distribution : undefined,
})
server.listen(port, host, () => process.stdout.write('FUZZS CMS listening on ' + host + ':' + port + '\n'))
