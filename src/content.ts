import { applications, desktopIds, projectMarks, projects, startIds, type AppId, type WindowId } from './data.ts'

export type Localized = [string, string]
export const words = (pt = '', en = ''): Localized => [pt, en]
export const appKeys = Object.keys(applications) as AppId[]
export const blockKinds = ['title', 'subtitle', 'paragraph', 'formatted', 'list', 'image', 'gallery', 'video', 'audio', 'button', 'link', 'divider', 'code', 'technical'] as const
export const actionKinds = ['external', 'app', 'project', 'file', 'video', 'audio', 'copy', 'email', 'download'] as const
export const marks = projectMarks
export const visualModes = ['cover', 'contain', 'center', 'stretch', 'repeat'] as const
export const fileFormats = {
  mp4: ['video', 'video/mp4'], webm: ['video', 'video/webm'],
  mp3: ['audio', 'audio/mpeg'], wav: ['audio', 'audio/wav'], ogg: ['audio', 'audio/ogg'],
  png: ['image', 'image/png'], jpg: ['image', 'image/jpeg'], jpeg: ['image', 'image/jpeg'],
  webp: ['image', 'image/webp'], gif: ['image', 'image/gif'],
  txt: ['text', 'text/plain'], md: ['text', 'text/plain'], pdf: ['pdf', 'application/pdf'],
} as const
export type Extension = keyof typeof fileFormats
export type FileKind = (typeof fileFormats)[Extension][0]

export interface ContentApp {
  id: AppId
  name: Localized
  description: Localized
  enabled: boolean
  desktop: boolean
  start: boolean
  order: number
  icon: string | null
}
export interface ContentFile {
  id: string
  name: string
  parent: string | null
  kind: FileKind | 'folder'
  extension: Extension | null
  bytes: number
  created: string
  published: boolean
  desktop: boolean
  order: number
  icon: string | null
}
export interface Block {
  kind: (typeof blockKinds)[number]
  text: Localized
  target: string
  files: string[]
  action: (typeof actionKinds)[number]
  icon: 'none' | 'link' | 'play' | 'download' | 'mail'
  style: 'standard' | 'primary'
}
export interface ContentProject {
  id: string
  name: string
  category: Localized
  blurb: Localized
  description: Localized
  problem: Localized
  solution: Localized
  features: Localized[]
  status: Localized
  stack: string[]
  link: string
  logo: string | null
  mark: (typeof marks)[number]
  color: string
  files: string[]
  blocks: Block[]
  enabled: boolean
  archived: boolean
  order: number
}
export interface ContentProfile {
  name: string
  title: Localized
  education: Localized
  bio: Localized
  photo: string | null
  blocks: Block[]
}
export interface Wallpaper {
  id: string
  file: string
  name: string
  mode: (typeof visualModes)[number]
  x: number
  y: number
  brightness: number
}
export interface Content {
  schema: 1
  apps: ContentApp[]
  files: ContentFile[]
  projects: ContentProject[]
  profile: ContentProfile
  wallpapers: Wallpaper[]
  system: {
    name: string
    workstation: string
    version: string
    locale: 'pt' | 'en'
    personality: 'BLUE' | 'AMBER'
    core: boolean
    crt: number
    boot: boolean
    initialApps: AppId[]
    desktopWallpaper: string | null
    loginWallpaper: string | null
    visitorWallpapers: boolean
  }
}
export interface DraftState {
  version: number
  content: Content
  published: number
  history: { id: number; date: string }[]
}

export const newBlock = (kind: Block['kind'] = 'paragraph'): Block => ({
  kind, text: words(), target: '', files: [], action: 'external', icon: 'none', style: 'standard',
})
export function newProject(id: string, name: string, order: number): ContentProject {
  return {
    id, name, order, enabled: true, archived: false, mark: 'document', color: '#426b65', logo: null,
    category: words(), blurb: words(), description: words(), problem: words(), solution: words(),
    features: [], status: words(), stack: [], link: '', files: [], blocks: [],
  }
}
export const defaultContent: Content = {
  schema: 1,
  apps: appKeys.map((id, index) => ({
    id, name: [...applications[id]], description: words(), enabled: true, desktop: (desktopIds as readonly AppId[]).includes(id),
    start: (startIds as readonly AppId[]).includes(id), icon: null, order: desktopIds.includes(id as typeof desktopIds[number])
      ? desktopIds.indexOf(id as typeof desktopIds[number]) : desktopIds.length + index,
  })),
  files: [],
  projects: Object.entries(projects).map(([id, project], order) => ({
    ...newProject(id, project.name, order), ...project,
  })),
  profile: {
    name: 'Thiago Felipe Ferreira Rosa',
    title: words('Engenharia de software e produtos digitais', 'Software Engineering & Digital Products'),
    education: words('Engenharia de Computação', 'Computer Engineering'),
    bio: words('Desenvolvo software e produtos digitais com interesse em automação, desenvolvimento full stack, inteligência artificial e infraestrutura.', 'I develop software and digital products with interests in automation, full-stack development, artificial intelligence and infrastructure.'),
    photo: null,
    blocks: [
      { ...newBlock('subtitle'), text: words('Áreas de interesse', 'Areas of interest') },
      { ...newBlock('list'), text: words('Engenharia de software e produto\nAutomação e desenvolvimento full stack\nInteligência artificial e infraestrutura', 'Software and product engineering\nAutomation and full-stack development\nArtificial intelligence and infrastructure') },
    ],
  },
  wallpapers: [],
  system: { name: 'FUZZS OS', workstation: 'WS–03', version: '3.0', locale: 'pt', personality: 'BLUE', core: true,
    crt: 52, boot: true, initialApps: ['projects'], desktopWallpaper: null, loginWallpaper: null, visitorWallpapers: true },
}

export const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order
export const projectWindow = (id: string): WindowId => 'project:' + id as WindowId
export const fileWindow = (id: string): WindowId => 'asset:' + id as WindowId
export const projectKey = (id: string) => id.startsWith('project:') ? id.slice(8) : id
export const fileKey = (id: string) => id.startsWith('asset:') ? id.slice(6) : null

export function isPublishedFile(file: ContentFile, files: ContentFile[]) {
  let current: ContentFile | undefined = file
  const seen = new Set<string>()
  while (current) {
    if (!current.published || seen.has(current.id)) return false
    seen.add(current.id)
    if (!current.parent) return true
    current = files.find(candidate => candidate.id === current?.parent && candidate.kind === 'folder')
  }
  return false
}

export function publicContent(content: Content): Content {
  const files = content.files.filter(file => isPublishedFile(file, content.files))
  return {
    ...content, files,
    projects: content.projects.filter(project => project.enabled && !project.archived),
    wallpapers: content.wallpapers.filter(paper => files.some(file => file.id === paper.file && file.kind === 'image')),
  }
}

export function webLink(value: string) {
  try {
    const link = value.trim()
    if (!/^https?:\/\//i.test(link) || /[\x00-\x20\x7f\\]/.test(link)) return null
    const parsed = new URL(link)
    return !parsed.username && !parsed.password ? link : null
  } catch { return null }
}
export const validEmail = (value: string) => /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value)
