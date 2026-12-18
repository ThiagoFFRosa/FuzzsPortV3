import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const options = { N: 32768, r: 8, p: 3, maxmem: 50 * 1024 * 1024 }
const digest = (secret: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
  scrypt(secret, salt, 64, options, (error, key) => error ? reject(error) : resolve(key))
})

export async function makeHash(secret: string, development = false) {
  if (!secret || Buffer.byteLength(secret) > 512 || (!development && secret.length < 20)) {
    throw new Error('Use a production passphrase of at least 20 characters and at most 512 bytes.')
  }
  const salt = randomBytes(24)
  return [development ? 'dev-scrypt' : 'scrypt', salt.toString('hex'), (await digest(secret, salt)).toString('hex')].join(':')
}

export function checkHashFormat(value: string, production: boolean) {
  return /^(scrypt|dev-scrypt):[0-9a-f]{48}:[0-9a-f]{128}$/.test(value) && (!production || value.startsWith('scrypt:'))
}

export async function verifyPassword(secret: string, hash: string) {
  const [, salt, expected] = hash.split(':')
  return timingSafeEqual(await digest(secret, Buffer.from(salt, 'hex')), Buffer.from(expected, 'hex'))
}
