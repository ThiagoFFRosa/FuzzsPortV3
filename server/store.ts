import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { defaultContent, publicContent, type Content, type ContentFile, type DraftState } from '../src/content.ts'
import { validatedContent } from './schema.ts'

export class Conflict extends Error {}

export function openStore(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const blobs = join(directory, 'blobs')
  mkdirSync(blobs, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'content.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS draft (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, date TEXT NOT NULL, content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS uploads (id TEXT PRIMARY KEY, kind TEXT NOT NULL, extension TEXT NOT NULL, bytes INTEGER NOT NULL, created TEXT NOT NULL);`)
  const seed = JSON.stringify(validatedContent(defaultContent))
  db.prepare('INSERT OR IGNORE INTO draft VALUES (1, 1, ?)').run(seed)
  db.prepare('INSERT OR IGNORE INTO history VALUES (1, ?, ?)').run(new Date().toISOString(), seed)

  const draftRow = () => db.prepare('SELECT version, content FROM draft WHERE id=1').get() as { version: number; content: string }
  const latestRow = () => db.prepare('SELECT id, content FROM history ORDER BY id DESC LIMIT 1').get() as { id: number; content: string }
  let projection: { revision: number; content: Content } | undefined
  function published() {
    const current = db.prepare('SELECT id FROM history ORDER BY id DESC LIMIT 1').get()?.id
    if (!projection || current !== projection.revision) {
      const row = latestRow()
      projection = { revision: row.id, content: publicContent(JSON.parse(row.content)) }
    }
    return projection
  }
  function state(): DraftState {
    const draft = draftRow()
    return {
      version: draft.version, content: JSON.parse(draft.content), published: latestRow().id,
      history: db.prepare('SELECT id, date FROM history ORDER BY id DESC').all() as DraftState['history'],
    }
  }
  function verifyFiles(content: Content) {
    const query = db.prepare('SELECT * FROM uploads WHERE id=?')
    for (const file of content.files) {
      if (file.kind === 'folder') continue
      const record = query.get(file.id)
      if (!record || record.kind !== file.kind || record.extension !== file.extension || record.bytes !== file.bytes || record.created !== file.created) {
        throw new Error('Unknown or changed upload metadata')
      }
    }
  }
  function setDraft(content: Content, expected: number) {
    const result = db.prepare('UPDATE draft SET version=version+1, content=? WHERE id=1 AND version=?')
      .run(JSON.stringify(content), expected)
    if (!result.changes) throw new Conflict('The draft changed in another session.')
  }
  function transaction(action: () => void) {
    db.exec('BEGIN IMMEDIATE')
    try {
      action()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return {
    blobs,
    close: () => db.close(),
    state,
    published,
    file(id: string, privateView: boolean): ContentFile | undefined {
      const content = privateView ? JSON.parse(draftRow().content) as Content : published().content
      return content.files.find(file => file.id === id && file.kind !== 'folder')
    },
    save(input: unknown, version: number) {
      const content = validatedContent(input)
      transaction(() => { verifyFiles(content); setDraft(content, version) })
      return state()
    },
    upload(file: ContentFile, expected: number) {
      transaction(() => {
        const draft = draftRow()
        if (draft.version !== expected) throw new Conflict('The draft changed in another session.')
        const content = JSON.parse(draft.content) as Content
        content.files.push(file)
        const checked = validatedContent(content)
        db.prepare('INSERT INTO uploads VALUES (?, ?, ?, ?, ?)').run(file.id, file.kind, file.extension, file.bytes, file.created)
        setDraft(checked, expected)
      })
      return state()
    },
    publish(version: number) {
      transaction(() => {
        const draft = draftRow()
        if (draft.version !== version) throw new Conflict('The draft changed in another session.')
        const content = validatedContent(JSON.parse(draft.content))
        verifyFiles(content)
        db.prepare('INSERT INTO history(date, content) VALUES (?, ?)').run(new Date().toISOString(), draft.content)
        setDraft(content, version)
      })
      return state()
    },
    restore(version: number, publication?: number) {
      transaction(() => {
        const row = publication === undefined ? latestRow() : db.prepare('SELECT content FROM history WHERE id=?').get(publication)
        if (!row || typeof row.content !== 'string') throw new Error('Unknown publication')
        setDraft(validatedContent(JSON.parse(row.content)), version)
      })
      return state()
    },
  }
}
