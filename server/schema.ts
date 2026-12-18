import { z } from 'zod'
import { actionKinds, appKeys, blockKinds, fileFormats, marks, validEmail, visualModes, webLink, type Content } from '../src/content.ts'

const text = z.string().max(12_000)
const label = z.string().trim().min(1).max(160)
const phrase = z.tuple([text, text])
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/)
const ref = z.uuid()
const optionalRef = ref.nullable()
const order = z.number().int().min(0).max(100_000)
const percent = z.number().int().min(0).max(100)
const appId = z.enum(appKeys)
const assetKind = z.enum(['video', 'audio', 'image', 'text', 'pdf', 'folder'])
const extension = z.enum(Object.keys(fileFormats) as [keyof typeof fileFormats, ...(keyof typeof fileFormats)[]])

const block = z.strictObject({
  kind: z.enum(blockKinds), text: phrase, target: text, files: z.array(ref).max(30),
  action: z.enum(actionKinds), icon: z.enum(['none', 'link', 'play', 'download', 'mail']), style: z.enum(['standard', 'primary']),
}).refine(item => {
  if (item.kind !== 'link' && item.kind !== 'button') return true
  if (item.action === 'external') return webLink(item.target) !== null
  if (item.action === 'email') return validEmail(item.target)
  return item.target.length > 0
}, 'Invalid button destination')

export const schema = z.strictObject({
  schema: z.literal(1),
  apps: z.array(z.strictObject({
    id: appId, name: z.tuple([label, label]), description: phrase, enabled: z.boolean(),
    desktop: z.boolean(), start: z.boolean(), order, icon: optionalRef,
  })).length(appKeys.length),
  files: z.array(z.strictObject({
    id: ref, name: label, parent: optionalRef, kind: assetKind, extension: extension.nullable(),
    bytes: z.number().int().min(0).max(2_000_000_000), created: z.iso.datetime(),
    published: z.boolean(), desktop: z.boolean(), order, icon: optionalRef,
  })).max(1000),
  projects: z.array(z.strictObject({
    id, name: label, category: phrase, blurb: phrase, description: phrase, problem: phrase, solution: phrase,
    features: z.array(phrase).max(100), status: phrase, stack: z.array(label).max(80), link: z.string().max(2048).refine(value => value === '' || webLink(value) !== null),
    logo: optionalRef, mark: z.enum(marks), color: z.string().regex(/^#[0-9a-f]{6}$/i), files: z.array(ref).max(100),
    blocks: z.array(block).max(100), enabled: z.boolean(), archived: z.boolean(), order,
  })).max(150),
  profile: z.strictObject({ name: label, title: phrase, education: phrase, bio: phrase, photo: optionalRef, blocks: z.array(block).max(100) }),
  wallpapers: z.array(z.strictObject({
    id: ref, file: ref, name: label, mode: z.enum(visualModes), x: percent, y: percent, brightness: percent,
  })).max(100),
  system: z.strictObject({
    name: label, workstation: z.string().trim().min(1).max(32), version: z.string().trim().min(1).max(24),
    locale: z.enum(['pt', 'en']), personality: z.enum(['BLUE', 'AMBER']), core: z.boolean(), crt: percent, boot: z.boolean(),
    initialApps: z.array(appId).max(appKeys.length), desktopWallpaper: optionalRef, loginWallpaper: optionalRef, visitorWallpapers: z.boolean(),
  }),
})

export function validatedContent(input: unknown): Content {
  const data = schema.parse(input)
  const files = new Map(data.files.map(file => [file.id, file]))
  const wallpapers = new Set(data.wallpapers.map(paper => paper.id))
  const projectIds = new Set(data.projects.map(project => project.id))
  function requireValid(condition: boolean, reason: string) { if (!condition) throw new Error(reason) }
  requireValid(files.size === data.files.length && wallpapers.size === data.wallpapers.length && projectIds.size === data.projects.length, 'Duplicate record')
  requireValid(new Set(data.apps.map(app => app.id)).size === appKeys.length && data.apps.some(app => app.id === 'settings' && app.enabled), 'Missing system application')
  function image(ref: string | null) { return ref === null || files.get(ref)?.kind === 'image' }
  for (const file of data.files) {
    requireValid(file.kind === 'folder' ? file.extension === null && file.bytes === 0 : file.extension !== null && fileFormats[file.extension][0] === file.kind, 'Invalid file metadata')
    requireValid(!/[\\/\x00-\x1f\x7f]/.test(file.name) && file.name !== '.' && file.name !== '..', 'Invalid file name')
    requireValid(image(file.icon), 'Invalid file icon')
    const seen = new Set([file.id])
    let parent = file.parent
    while (parent) {
      const folder = files.get(parent)
      if (!folder || folder.kind !== 'folder' || seen.has(parent)) throw new Error('Invalid parent folder')
      seen.add(parent)
      parent = folder.parent
    }
  }
  requireValid(data.apps.every(app => image(app.icon)), 'Invalid application icon')
  requireValid(image(data.profile.photo) && data.projects.every(project => image(project.logo)), 'Invalid profile or project image')
  requireValid(data.wallpapers.every(paper => image(paper.file)), 'Invalid wallpaper file')
  requireValid([data.system.desktopWallpaper, data.system.loginWallpaper].every(paper => paper === null || wallpapers.has(paper)), 'Unknown default wallpaper')
  requireValid(data.projects.every(project => project.files.every(file => files.has(file))), 'Unknown project file')
  for (const item of [...data.profile.blocks, ...data.projects.flatMap(project => project.blocks)]) {
    requireValid(item.files.every(file => files.has(file)), 'Unknown block file')
    if (item.kind !== 'link' && item.kind !== 'button') continue
    const target = files.get(item.target)
    if (item.action === 'app') requireValid((appKeys as string[]).includes(item.target), 'Unknown application')
    if (item.action === 'project') requireValid(projectIds.has(item.target), 'Unknown project')
    if (item.action === 'file' || item.action === 'download') requireValid(Boolean(target) && (item.action !== 'download' || target?.kind !== 'folder'), 'Unknown file')
    if (item.action === 'audio' || item.action === 'video') requireValid(target?.kind === item.action, 'Wrong media type')
  }
  return data
}
