import { createContext, useContext, type CSSProperties } from 'react'
import { Activity, ArrowUpRight, Blocks, CarFront, Download, File, FlaskConical, Link, Mail, Play, SlidersHorizontal } from 'lucide-react'
import { byOrder, defaultContent, fileKey, fileWindow, projectKey, projectWindow, validEmail, webLink, type Block, type Content, type ContentFile, type ContentProfile, type Wallpaper } from './content'
import { AppIcon } from './graphics'
import { read, say, titleOf, type Locale, type WindowId } from './data'

export type Administrator = { admin: true; csrf: string; expires: number }
export type Session = Administrator | { admin: false }
export const cmsKey = { admin: false } as const

export class CmsError extends Error {
  status: number
  constructor(status: number) { super('CMS request failed'); this.status = status }
}
export async function cmsRequest<T>(path: string, { method = 'GET', data, csrf, signal }: {
  method?: string; data?: unknown; csrf?: string; signal?: AbortSignal
} = {}): Promise<T> {
  const headers = new Headers()
  if (csrf) headers.set('X-FUZZS-CSRF', csrf)
  const raw = data instanceof Blob
  if (data !== undefined) headers.set('Content-Type', raw ? data.type || 'application/octet-stream' : 'application/json')
  const response = await fetch(path, { method, headers, signal, body: data === undefined ? undefined : raw ? data : JSON.stringify(data) })
  if (!response.ok) throw new CmsError(response.status)
  return response.json() as Promise<T>
}

export const ContentContext = createContext({ content: defaultContent, privateView: false, launch: (_id: WindowId) => { void _id } })
export const useContent = () => useContext(ContentContext)
export function workspaceTitle(content: Content, locale: Locale, id: WindowId) {
  const asset = fileKey(id)
  if (asset) return content.files.find(file => file.id === asset)?.name ?? say(locale, 'Arquivo', 'File')
  const app = content.apps.find(app => app.id === id)
  if (app) return read(locale, app.name)
  return content.projects.find(project => project.id === projectKey(id))?.name ?? titleOf(locale, id)
}

export const assetUrl = (file: ContentFile, privateView: boolean, download = false) =>
  (privateView ? '/api/admin/files/' : '/api/files/') + encodeURIComponent(file.id) + (download ? '?download=1' : '')

export function wallpaperStyle(content: Content, privateView: boolean, id: string | null): CSSProperties | undefined {
  const paper: Wallpaper | undefined = content.wallpapers.find(wallpaper => wallpaper.id === id)
  const file = content.files.find(item => item.kind === 'image' && item.id === paper?.file)
  if (!paper || !file) return undefined
  return {
    backgroundImage: 'url("' + assetUrl(file, privateView) + '")',
    backgroundPosition: paper.x + '% ' + paper.y + '%',
    backgroundSize: paper.mode === 'stretch' ? '100% 100%' : paper.mode === 'center' || paper.mode === 'repeat' ? 'auto' : paper.mode,
    backgroundRepeat: paper.mode === 'repeat' ? 'repeat' : 'no-repeat',
    filter: 'brightness(' + paper.brightness + '%)',
  }
}
export function WindowIcon({ id, size = 40 }: { id: WindowId; size?: number }) {
  const { content, privateView } = useContent()
  const project = content.projects.find(item => item.id === projectKey(id))
  const asset = fileKey(id)
  const info = content.files.find(file => file.id === asset)
  const icon = (project?.logo ?? info?.icon ?? content.apps.find(app => app.id === id)?.icon)
  const picture = content.files.find(file => file.kind === 'image' && file.id === icon)
  if (picture) return <img alt="" className="cms-icon" width={size} height={size} src={assetUrl(picture, privateView)} loading="lazy"/>
  if (info) return info.kind === 'folder' ? <AppIcon id="games" size={size}/> :
    <span className="project-icon" style={{ width: size, height: size, background: '#53716c' }}><File size={size * .58}/></span>
  if (project) {
    const Icon = { activity: Activity, car: CarFront, sliders: SlidersHorizontal, blocks: Blocks, flask: FlaskConical, document: File }[project.mark]
    return <span className="project-icon" aria-hidden="true" style={{ width: size, height: size, background: project.color }}><Icon size={size * .59} strokeWidth={1.8}/></span>
  }
  return <AppIcon id={id} size={size}/>
}

export function ProfileDocument({ locale, profile }: { locale: Locale; profile: ContentProfile }) {
  const { content, privateView } = useContent()
  const picture = content.files.find(file => file.id === profile.photo && file.kind === 'image')
  const t = (pt: string, en: string) => say(locale, pt, en)
  return <article className="document">
    <header className="document-heading">{picture ? <img className="cms-avatar" alt="" src={assetUrl(picture, privateView)}/> :
      <AppIcon id="about" size={52}/>}<div><h3>{profile.name}</h3><p>{read(locale, profile.title)}</p></div></header>
    <dl className="record-data"><dt>{t('Documento', 'Document')}</dt><dd>{t('Registro de pesquisador', 'Personnel record')}</dd>
      <dt>{t('Área acadêmica', 'Academic field')}</dt><dd>{read(locale, profile.education)}</dd></dl>
    {read(locale, profile.bio) && <p>{read(locale, profile.bio)}</p>}
    <DocumentBlocks blocks={profile.blocks} locale={locale}/>
  </article>
}

function Formatted({ value }: { value: string }) {
  return <>{value.split(/(\*\*[^*\n]+\*\*|\x60[^\x60\n]+\x60)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> :
      part.charCodeAt(0) === 96 && part.charCodeAt(part.length - 1) === 96 && part.length > 2 ? <code key={index}>{part.slice(1, -1)}</code> : part)}</>
}

export function VisibleFiles({ files, locale }: { files: ContentFile[]; locale: Locale }) {
  const { launch } = useContent()
  if (!files.length) return null
  return <ul className="cms-file-list" aria-label={say(locale, 'Arquivos', 'Files')}>{[...files].sort(byOrder).map(file =>
    <li key={file.id}><button className="bevel external-action" onClick={() => launch(fileWindow(file.id))}>
      <WindowIcon id={fileWindow(file.id)} size={21}/>{file.name}</button></li>)}</ul>
}

function BlockAction({ block, locale }: { block: Block; locale: Locale }) {
  const { content, launch, privateView } = useContent()
  const value = read(locale, block.text)
  const target = content.files.find(file => file.id === block.target)
  const icon = { none: null, link: Link, play: Play, download: Download, mail: Mail }[block.icon]
  const Icon = icon
  const className = (block.kind === 'button' ? 'bevel external-action' : 'cms-inline-link') + (block.style === 'primary' ? ' cms-primary' : '')
  const body = <>{Icon && <Icon size={15}/>} {value}</>
  if (block.action === 'external') {
    const href = webLink(block.target)
    return href && <a className={className} href={href} target="_blank" rel="noreferrer">{body}<ArrowUpRight size={13}/></a>
  }
  if (block.action === 'email') return validEmail(block.target) && <a className={className} href={'mailto:' + block.target}>{body}</a>
  if (block.action === 'download') return target && <a className={className} href={assetUrl(target, privateView, true)} download>{body}</a>
  if (block.action === 'copy') return <button className={className} onClick={event => {
    const button = event.currentTarget
    void navigator.clipboard?.writeText(block.target).then(() => {
      button.title = say(locale, 'Texto copiado', 'Text copied')
    }, () => { button.title = say(locale, 'Cópia indisponível', 'Copy unavailable') })
  }}>{body}</button>
  const app = content.apps.find(app => app.id === block.target && app.enabled)
  const project = content.projects.find(project => project.id === block.target)
  const window = block.action === 'app' ? app?.id : block.action === 'project' ? project && projectWindow(project.id) : target && fileWindow(target.id)
  return window && <button className={className} onClick={() => launch(window)}>{body}</button>
}

export function DocumentBlocks({ blocks, locale }: { blocks: Block[]; locale: Locale }) {
  const { content, privateView } = useContent()
  return <div className="cms-document-blocks">{blocks.map((block, index) => {
    const label = read(locale, block.text)
    const files = block.files.map(id => content.files.find(file => file.id === id)).filter(file => file !== undefined)
    switch (block.kind) {
      case 'title': return <h3 key={index}>{label}</h3>
      case 'subtitle': return <h4 key={index}>{label}</h4>
      case 'formatted': return <p key={index} className="cms-lines"><Formatted value={label}/></p>
      case 'paragraph': return <p key={index} className="cms-lines">{label}</p>
      case 'list': return <ul key={index}>{label.split('\n').filter(Boolean).map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}</ul>
      case 'divider': return <hr key={index}/>
      case 'code': return <pre key={index}><code>{label}</code></pre>
      case 'technical': return <aside key={index} className="record-data cms-lines">{label}</aside>
      case 'image':
      case 'gallery': return <figure key={index} className="cms-gallery">
        {files.filter(file => file.kind === 'image').map(file => <img key={file.id} src={assetUrl(file, privateView)} alt={label || file.name} loading="lazy"/>)}
        {label && <figcaption>{label}</figcaption>}
      </figure>
      case 'video':
      case 'audio': return <VisibleFiles key={index} files={files.filter(file => file.kind === block.kind)} locale={locale}/>
      case 'button':
      case 'link': return <BlockAction block={block} key={index} locale={locale}/>
    }
  })}</div>
}
