import { readFile } from 'node:fs/promises'
import { makeHash } from './password.ts'

const development = process.argv.includes('--development')
const inputFile = process.argv.find(argument => argument.startsWith('--input-file='))?.slice(13)
const secret = inputFile ? (await readFile(inputFile, 'utf8')).replace(/\r?\n$/, '') : process.env.FUZZS_NEW_ADMIN_PASSWORD
if (!secret) {
  process.stderr.write('Set FUZZS_NEW_ADMIN_PASSWORD privately or use --input-file=<private file>.\n')
  process.exitCode = 1
} else {
  process.stdout.write('FUZZS_ADMIN_HASH=' + await makeHash(secret, development) + '\n')
}
