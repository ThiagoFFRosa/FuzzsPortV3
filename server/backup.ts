import { constants, copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const [operation, first, second] = process.argv.slice(2)
if (!['create', 'restore'].includes(operation) || !first || (operation === 'restore' && !second)) {
  throw new Error('Use create <backup-directory> or restore <backup-directory> <new-data-directory>.')
}
const source = resolve(operation === 'create' ? process.env.FUZZS_DATA_DIR || '.fuzzs-data' : first)
const destination = resolve(operation === 'create' ? first : second)
if (existsSync(destination)) throw new Error('Choose a new destination. Existing files are preserved.')
if (!existsSync(join(source, 'content.sqlite'))) throw new Error('Source database not found.')
const sourceDb = new DatabaseSync(join(source, 'content.sqlite'), { readOnly: true })
let snapshot: DatabaseSync | undefined
try {
  mkdirSync(destination, { mode: 0o700 })
  mkdirSync(join(destination, 'blobs'), { mode: 0o700 })
  sourceDb.prepare('VACUUM INTO ?').run(join(destination, 'content.sqlite'))
  snapshot = new DatabaseSync(join(destination, 'content.sqlite'), { readOnly: true })
  if (snapshot.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok') throw new Error('The database did not pass integrity validation.')
  for (const entry of snapshot.prepare('SELECT id, bytes FROM uploads').all()) {
    if (typeof entry.id !== 'string' || !/^[a-f0-9-]{36}$/.test(entry.id)) throw new Error('Invalid media identifier in backup.')
    copyFileSync(join(source, 'blobs', entry.id), join(destination, 'blobs', entry.id), constants.COPYFILE_EXCL)
  }
  process.stdout.write('Database and media copied to ' + destination + '\n')
} finally {
  snapshot?.close()
  sourceDb.close()
}
