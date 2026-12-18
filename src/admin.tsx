import { Archive, ArrowDown, ArrowUp, Copy, Eye, FolderPlus, Save, Shield, Upload } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { assetUrl, CmsError, cmsRequest, ContentContext, DocumentBlocks, useContent, type Administrator } from './cms'
import { actionKinds, blockKinds, byOrder, defaultContent, fileFormats, fileWindow, marks, newBlock, newProject, visualModes,
  type Block, type Content, type ContentFile, type DraftState, type Localized, type Wallpaper } from './content'
import { read, say, type AppId, type Locale } from './data'

type T = (pt: string, en: string) => string
const categories = ['apps', 'desktop', 'files', 'projects', 'about', 'appearance', 'system', 'publish'] as const
type Category = typeof categories[number]

function Field({ label, value, change, tall = false }: { label: string; value: string; change: (next: string) => void; tall?: boolean }) {
  return <label className={tall ? 'admin-field admin-wide' : 'admin-field'}><span>{label}</span>
    {tall ? <textarea rows={3} value={value} onChange={event => change(event.target.value)}/> :
      <input value={value} onChange={event => change(event.target.value)}/>}</label>
}
function Pair({ label, value, change, tall }: { label: string; value: Localized; change: (next: Localized) => void; tall?: boolean }) {
  return <div className="admin-pair admin-wide">
    <Field label={label + ' · PT-BR'} value={value[0]} change={next => change([next, value[1]])} tall={tall}/>
    <Field label={label + ' · EN-US'} value={value[1]} change={next => change([value[0], next])} tall={tall}/>
  </div>
}
function Select({ label, value, change, children }: { label: string; value: string; change: (next: string) => void; children: ReactNode }) {
  return <label className="admin-field"><span>{label}</span><select value={value} onChange={event => change(event.target.value)}>{children}</select></label>
}
function Toggle({ label, value, change, disabled = false }: { label: string; value: boolean; change: (next: boolean) => void; disabled?: boolean }) {
  return <label className="admin-toggle"><input type="checkbox" checked={value} disabled={disabled} onChange={event => change(event.target.checked)}/>{label}</label>
}
function NumberField({ label, value, change, max = 100000 }: { label: string; value: number; change: (next: number) => void; max?: number }) {
  return <label className="admin-field"><span>{label}</span><input type="number" min="0" max={max} value={value}
    onChange={event => { if (Number.isFinite(event.target.valueAsNumber)) change(Math.max(0, Math.min(max, Math.trunc(event.target.valueAsNumber)))) }}/></label>
}
function AssetPick({ label, value, change, files, t }: { label: string; value: string | null; change: (next: string | null) => void; files: ContentFile[]; t: T }) {
  return <Select label={label} value={value ?? ''} change={next => change(next || null)}>
    <option value="">{t('Nenhum', 'None')}</option>
    {files.map(file => <option key={file.id} value={file.id}>{file.name}</option>)}
  </Select>
}
function AssetList({ label, value, change, files }: { label: string; value: string[]; change: (next: string[]) => void; files: ContentFile[] }) {
  return <fieldset className="admin-assets admin-wide"><legend>{label}</legend>{files.length ? files.map(file =>
    <Toggle key={file.id} label={file.name} value={value.includes(file.id)} change={checked =>
      change(checked ? [...value, file.id] : value.filter(id => id !== file.id))}/>) : '—'}</fieldset>
}
function BlockEditor({ blocks, change, locale, data }: { blocks: Block[]; change: (next: Block[]) => void; locale: Locale; data: Content }) {
  const t: T = (pt, en) => say(locale, pt, en)
  const [kind, setKind] = useState<Block['kind']>('paragraph')
  const [selected, setSelected] = useState(0)
  const [rendered, setRendered] = useState(false)
  const index = Math.min(selected, Math.max(0, blocks.length - 1))
  const block = blocks[index]
  const edit = (patch: Partial<Block>) => change(blocks.map((value, i) => i === index ? { ...value, ...patch } : value))
  const reorder = (step: number) => {
    const next = [...blocks]
    next.splice(index + step, 0, next.splice(index, 1)[0])
    change(next); setSelected(index + step)
  }
  const names = [
    t('Título', 'Title'), t('Subtítulo', 'Subtitle'), t('Parágrafo', 'Paragraph'), t('Texto formatado', 'Formatted text'),
    t('Lista', 'List'), t('Imagem', 'Image'), t('Galeria', 'Gallery'), t('Vídeo', 'Video'), t('Áudio', 'Audio'),
    t('Botão', 'Button'), 'Link', t('Divisor', 'Divider'), t('Código', 'Code'), t('Informação técnica', 'Technical information'),
  ]
  const actions = [t('Link externo', 'External link'), t('Aplicativo', 'Application'), t('Projeto', 'Project'), t('Arquivo', 'File'),
    t('Reproduzir vídeo', 'Play video'), t('Reproduzir áudio', 'Play audio'), t('Copiar texto', 'Copy text'),
    t('E-mail', 'Email'), t('Baixar arquivo', 'Download file')]
  const { launch } = useContent()
  return <section className="admin-blocks admin-wide">
    <h4>{t('Blocos do documento', 'Document blocks')}</h4>
    <div className="admin-toolbar">
      <Select label={t('Tipo de bloco', 'Block type')} value={kind} change={value => setKind(value as Block['kind'])}>
        {blockKinds.map((item, i) => <option key={item} value={item}>{names[i]}</option>)}
      </Select>
      <button className="bevel external-action" disabled={blocks.length >= 100} onClick={() => {
        change([...blocks, newBlock(kind)]); setSelected(blocks.length)
      }}>{t('Adicionar bloco', 'Add block')}</button>
      <button className="bevel external-action" aria-pressed={rendered} onClick={() => setRendered(!rendered)}><Eye size={15}/>{t('Prévia do documento', 'Document preview')}</button>
    </div>
    {blocks.length > 0 && <div className="admin-toolbar">
      <Select label={t('Bloco selecionado', 'Selected block')} value={String(index)} change={value => setSelected(Number(value))}>
        {blocks.map((value, i) => <option key={i} value={i}>{i + 1}. {names[blockKinds.indexOf(value.kind)]} {read(locale, value.text).slice(0, 30)}</option>)}
      </Select>
      <button className="bevel external-action" disabled={index === 0} onClick={() => reorder(-1)} aria-label={t('Subir bloco', 'Move block up')}><ArrowUp size={15}/></button>
      <button className="bevel external-action" disabled={index === blocks.length - 1} onClick={() => reorder(1)} aria-label={t('Descer bloco', 'Move block down')}><ArrowDown size={15}/></button>
      <button className="bevel external-action" onClick={() => { const next = [...blocks]; next.splice(index + 1, 0, structuredClone(block)); change(next); setSelected(index + 1) }}><Copy size={15}/>{t('Duplicar', 'Duplicate')}</button>
      <button className="bevel external-action" onClick={() => change(blocks.filter((_, i) => i !== index))}>{t('Remover bloco', 'Remove block')}</button>
    </div>}
    {block && <div className="admin-grid">
      {block.kind !== 'divider' && <Pair label={t('Texto do bloco', 'Block text')} value={block.text} change={text => edit({ text })} tall/>}
      {['image', 'gallery', 'video', 'audio'].includes(block.kind) && <AssetList label={t('Arquivos do bloco', 'Block files')} value={block.files}
        files={data.files.filter(file => file.kind === (block.kind === 'gallery' ? 'image' : block.kind))}
        change={files => edit({ files: block.kind === 'image' ? files.slice(-1) : files })}/>}
      {(block.kind === 'link' || block.kind === 'button') && <>
        <Select label={t('Ação', 'Action')} value={block.action} change={action => edit({ action: action as Block['action'], target: '' })}>
          {actionKinds.map((value, i) => <option key={value} value={value}>{actions[i]}</option>)}
        </Select>
        <Select label={t('Ícone', 'Icon')} value={block.icon} change={icon => edit({ icon: icon as Block['icon'] })}>
          {['none', 'link', 'play', 'download', 'mail'].map(icon => <option key={icon}>{icon}</option>)}
        </Select>
        <Select label={t('Estilo', 'Style')} value={block.style} change={style => edit({ style: style as Block['style'] })}>
          <option value="standard">{t('Padrão', 'Standard')}</option><option value="primary">{t('Destaque', 'Primary')}</option>
        </Select>
        {block.action === 'app' || block.action === 'project' ? <Select label={t('Destino', 'Destination')} value={block.target} change={target => edit({ target })}>
          <option value="">—</option>{(block.action === 'app' ? data.apps.map(app => ({ id: app.id, label: read(locale, app.name) })) :
            data.projects.map(project => ({ id: project.id, label: project.name }))).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </Select> : block.action === 'file' || block.action === 'download' || block.action === 'video' || block.action === 'audio' ?
          <AssetPick label={t('Destino', 'Destination')} value={block.target} change={target => edit({ target: target ?? '' })} t={t} files={data.files.filter(file =>
            block.action === 'file' || (block.action === 'download' && file.kind !== 'folder') || block.action === file.kind)}/> :
          <Field label={t('Destino', 'Destination')} value={block.target} change={target => edit({ target })}/>}
      </>}
    </div>}
    {rendered && <article className="document admin-document-preview"><ContentContext.Provider value={{ content: data, launch, privateView: true }}>
      <DocumentBlocks blocks={blocks} locale={locale}/>
    </ContentContext.Provider></article>}
  </section>
}

function deleteEntry(content: Content, id: string): Content {
  const clear = (value: string | null) => value === id ? null : value
  const dropBlocks = (blocks: Block[]) => blocks.filter(block => block.target !== id || !['file', 'video', 'audio', 'download'].includes(block.action))
    .map(block => ({ ...block, files: block.files.filter(file => file !== id) }))
  const papers = content.wallpapers.filter(paper => paper.file !== id)
  return {
    ...content,
    files: content.files.filter(file => file.id !== id).map(file => ({ ...file, icon: clear(file.icon) })),
    apps: content.apps.map(app => ({ ...app, icon: clear(app.icon) })),
    projects: content.projects.map(project => ({ ...project, logo: clear(project.logo), files: project.files.filter(file => file !== id), blocks: dropBlocks(project.blocks) })),
    profile: { ...content.profile, photo: clear(content.profile.photo), blocks: dropBlocks(content.profile.blocks) }, wallpapers: papers,
    system: { ...content.system,
      desktopWallpaper: papers.some(paper => paper.id === content.system.desktopWallpaper) ? content.system.desktopWallpaper : null,
      loginWallpaper: papers.some(paper => paper.id === content.system.loginWallpaper) ? content.system.loginWallpaper : null },
  }
}

export default function AdminPanel({ locale, session, state, onState, onPreview, onPublished, onExpired }: {
  locale: Locale; session: Administrator; state: DraftState; onState: (state: DraftState) => void;
  onPreview: () => void; onPublished: () => Promise<void>; onExpired: () => void;
}) {
  const t: T = (pt, en) => say(locale, pt, en)
  const [category, setCategory] = useState<Category>('apps')
  const [edit, setEdit] = useState<Content | null>(null)
  const editingVersion = useRef(state.version)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmation, setConfirmation] = useState<'publish' | 'discard' | 'delete' | null>(null)
  const [appId, setAppId] = useState<AppId>('computer')
  const [asset, setAsset] = useState('')
  const [parent, setParent] = useState<string | null>(null)
  const [fileContext, setFileContext] = useState(false)
  const [projectId, setProjectId] = useState('')
  const [slug, setSlug] = useState('')
  const [renamedSlug, setRenamedSlug] = useState('')
  const [paperId, setPaperId] = useState('')
  const [imageId, setImageId] = useState('')
  const [publication, setPublication] = useState('')
  const uploadInput = useRef<HTMLInputElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const { launch } = useContent()
  const data = edit ?? state.content
  const app = data.apps.find(item => item.id === appId)
  const file = data.files.find(item => item.id === asset)
  const project = data.projects.find(item => item.id === projectId) ?? [...data.projects].sort(byOrder)[0]
  const paper = data.wallpapers.find(item => item.id === paperId) ?? data.wallpapers[0]
  const images = data.files.filter(file => file.kind === 'image')
  const folders = data.files.filter(file => file.kind === 'folder')
  const sections = [t('Aplicativos', 'Applications'), t('Área de Trabalho', 'Desktop'), t('Arquivos', 'Files'), t('Projetos', 'Projects'),
    t('Sobre Mim', 'About Me'), t('Aparência', 'Appearance'), t('Configurações do Sistema', 'System Settings'), t('Publicação e Backups', 'Publishing and Backups')]

  function change(next: Content) {
    if (!edit) editingVersion.current = state.version
    setEdit(next)
  }
  function bindSystem(patch: Partial<Content['system']>) { change({ ...data, system: { ...data.system, ...patch } }) }
  function bindFile(patch: Partial<ContentFile>) { if (file) change({ ...data, files: data.files.map(item => item.id === file.id ? { ...item, ...patch } : item) }) }
  function bindWallpaper(patch: Partial<Wallpaper>) {
    if (paper) change({ ...data, wallpapers: data.wallpapers.map(item => item.id === paper.id ? { ...item, ...patch } : item) })
  }
  function renameProject(current: string, next: string) {
    const retarget = (blocks: Block[]) => blocks.map(block =>
      (block.kind === 'button' || block.kind === 'link') && block.action === 'project' && block.target === current ? { ...block, target: next } : block)
    change({
      ...data,
      projects: data.projects.map(project => ({ ...project, id: project.id === current ? next : project.id, blocks: retarget(project.blocks) })),
      profile: { ...data.profile, blocks: retarget(data.profile.blocks) },
    })
    setProjectId(next); setRenamedSlug('')
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true); setMessage('')
    try { await action() } catch (error) {
      if (error instanceof CmsError && error.status === 401) { onExpired(); return }
      const status = error instanceof CmsError ? error.status : 0
      setMessage(status === 409 ? t('O rascunho mudou em outra janela. Exporte suas alterações ou recarregue o rascunho.', 'The draft changed elsewhere. Export your edits or reload the draft.') :
        status === 413 ? t('O arquivo excede o limite configurado.', 'The file exceeds the configured limit.') :
        status === 415 ? t('Formato ou conteúdo de arquivo incompatível.', 'Unsupported file format or content.') :
        t('Não foi possível concluir. Revise os campos, destinos e arquivos referenciados.', 'Could not finish. Check fields, destinations and file references.'))
    } finally { setBusy(false) }
  }
  function install(next: DraftState) { setEdit(null); onState(next) }
  async function save() {
    if (!edit) return state
    const next = await cmsRequest<DraftState>('/api/admin/draft', {
      method: 'PUT', csrf: session.csrf, data: { version: editingVersion.current, content: edit },
    })
    install(next)
    return next
  }
  async function upload(value: File) {
    const current = await save()
    const query = new URLSearchParams({ name: value.name, version: String(current.version) })
    if (parent) query.set('parent', parent)
    const next = await cmsRequest<DraftState>('/api/admin/upload?' + query, { method: 'POST', csrf: session.csrf, data: value })
    install(next); setAsset(next.content.files.at(-1)?.id ?? ''); setMessage(t('Arquivo enviado ao rascunho.', 'File uploaded to the draft.'))
  }
  async function restore(id?: number) {
    install(await cmsRequest<DraftState>('/api/admin/restore', { method: 'POST', csrf: session.csrf, data: { version: state.version, publication: id } }))
    setMessage(t('Versão carregada no rascunho.', 'Version loaded into the draft.'))
  }
  async function publish() {
    const saved = await save()
    install(await cmsRequest<DraftState>('/api/admin/publish', { method: 'POST', csrf: session.csrf, data: { version: saved.version } }))
    await onPublished()
    setMessage(t('Publicação concluída.', 'Publication complete.'))
  }
  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'fuzzs-conteudo.json'; anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 500)
  }

  return <div className="admin-panel">
    <header className="admin-banner"><Shield size={21}/><div><strong>{t('Controle da estação', 'Workstation control')}</strong><small>{t('Rascunho', 'Draft')} #{state.version} · {t('Publicado', 'Published')} #{state.published}</small></div></header>
    <nav className="admin-tabs" aria-label={t('Categorias administrativas', 'Administrative categories')}>
      {categories.map((value, i) => <button className="bevel" type="button" key={value} aria-pressed={category === value}
        onClick={() => { setCategory(value); setFileContext(false); setConfirmation(null) }}>{sections[i]}</button>)}
    </nav>
    <fieldset className="admin-edit" disabled={busy}>
      {category === 'apps' && app && <section className="admin-grid">
        <Select label={t('Aplicativo', 'Application')} value={appId} change={value => setAppId(value as AppId)}>
          {data.apps.map(item => <option key={item.id} value={item.id}>{read(locale, item.name)}</option>)}
        </Select>
        {(() => {
          const bind = (patch: Partial<typeof app>) => change({ ...data, apps: data.apps.map(item => item.id === app.id ? { ...item, ...patch } : item) })
          return <>
            <NumberField label={t('Ordem', 'Order')} value={app.order} change={order => bind({ order })}/>
            <Pair label={t('Nome', 'Name')} value={app.name} change={name => bind({ name })}/>
            <Pair label={t('Descrição', 'Description')} value={app.description} change={description => bind({ description })} tall/>
            <Toggle label={t('Aplicativo ativo', 'Application enabled')} value={app.enabled} change={enabled => bind({ enabled })} disabled={app.id === 'settings'}/>
            <Toggle label={t('Mostrar no desktop', 'Show on desktop')} value={app.desktop} change={desktop => bind({ desktop })}/>
            <Toggle label={t('Mostrar no menu Iniciar', 'Show in Start menu')} value={app.start} change={start => bind({ start })}/>
            <AssetPick label={t('Ícone personalizado', 'Custom icon')} value={app.icon} change={icon => bind({ icon })} files={images} t={t}/>
          </>
        })()}
      </section>}
      {category === 'desktop' && <section>
        <p>{t('Arraste um ícone sobre outro na área de trabalho ou ajuste a posição na lista. Os ícones se reorganizam conforme o espaço disponível.', 'Drag an icon onto another on the desktop or adjust its position below. Icons reflow to fit the available space.')}</p>
        <div className="admin-grid">
          {[...data.apps, ...data.files].filter(item => item.desktop).sort(byOrder).map(item =>
            <NumberField key={item.id} label={typeof item.name === 'string' ? item.name : read(locale, item.name)} value={item.order}
              change={order => change({ ...data, apps: data.apps.map(app => app.id === item.id ? { ...app, order } : app),
                files: data.files.map(file => file.id === item.id ? { ...file, order } : file) })}/>)}
        </div>
      </section>}
      {category === 'files' && <section>
        <div className="admin-toolbar">
          <AssetPick label={t('Pasta atual', 'Current folder')} value={parent} change={value => { setParent(value); setAsset('') }} files={folders} t={t}/>
          <button className="bevel external-action" onClick={() => uploadInput.current?.click()}><Upload size={15}/>{t('Enviar arquivo', 'Upload file')}</button>
          <input type="file" className="sr-only" aria-label={t('Selecionar upload', 'Choose upload')} ref={uploadInput} accept={Object.keys(fileFormats).map(ext => '.' + ext).join(',')}
            onChange={event => { const value = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (value) void run(() => upload(value)) }}/>
          <button className="bevel external-action" onClick={() => {
            const id = crypto.randomUUID()
            change({ ...data, files: [...data.files, { id, name: t('Nova pasta', 'New folder'), kind: 'folder', extension: null,
              parent, bytes: 0, created: new Date().toISOString(), published: false, desktop: false, order: 1000, icon: null }] })
            setAsset(id)
          }}><FolderPlus size={15}/>{t('Criar pasta', 'Create folder')}</button>
        </div>
        <ul className="admin-file-table" aria-label={t('Arquivos do rascunho', 'Draft files')}>{data.files.filter(item => item.parent === parent).sort(byOrder).map(item =>
          <li key={item.id}><button className="bevel" aria-pressed={asset === item.id} onClick={() => { setAsset(item.id); setFileContext(false) }}
            onDoubleClick={() => item.kind === 'folder' ? setParent(item.id) : launch(fileWindow(item.id))}
            onContextMenu={event => { event.preventDefault(); setAsset(item.id); setFileContext(true) }}>
            <strong>{item.name}</strong><span>{item.extension?.toUpperCase() ?? t('Pasta', 'Folder')}</span>
            <span>{item.bytes.toLocaleString()} B</span><time>{new Date(item.created).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-US')}</time>
            <span>{item.published ? t('Visível ao publicar', 'Visible on publish') : t('Privado', 'Private')}</span>
          </button></li>)}</ul>
        {file && <>
          <div className={'admin-toolbar' + (fileContext ? ' admin-context' : '')}>
            <button className="bevel external-action" onClick={() => file.kind === 'folder' ? setParent(file.id) : launch(fileWindow(file.id))}>{t('Abrir', 'Open')}</button>
            <button className="bevel external-action" disabled={data.files.some(item => item.parent === file.id)} onClick={() => setConfirmation('delete')}>{t('Remover do rascunho', 'Remove from draft')}</button>
          </div>
          <div className="admin-grid">
            <Field label={t('Nome do arquivo', 'File name')} value={file.name} change={name => bindFile({ name })}/>
            <AssetPick label={t('Mover para pasta', 'Move to folder')} value={file.parent} change={parent => bindFile({ parent })} files={folders.filter(folder => folder.id !== file.id)} t={t}/>
            <NumberField label={t('Ordem do arquivo', 'File order')} value={file.order} change={order => bindFile({ order })}/>
            <AssetPick label={t('Ícone personalizado', 'Custom icon')} value={file.icon} change={icon => bindFile({ icon })} files={images} t={t}/>
            <Toggle label={t('Incluir na próxima publicação', 'Include in next publication')} value={file.published} change={published => bindFile({ published })}/>
            <Toggle label={t('Exibir no desktop', 'Show on desktop')} value={file.desktop} change={desktop => bindFile({ desktop })}/>
          </div>
        </>}
      </section>}
      {category === 'projects' && <section>
        <div className="admin-toolbar">
          <Select label={t('Projeto', 'Project')} value={project?.id ?? ''} change={value => { setProjectId(value); setRenamedSlug('') }}>
            {data.projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
          <Field label={t('Identificador de novo projeto', 'New project identifier')} value={slug} change={setSlug}/>
          <button className="bevel external-action" disabled={!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || data.projects.some(item => item.id === slug)}
            onClick={() => { change({ ...data, projects: [...data.projects, newProject(slug, slug, data.projects.length)] }); setProjectId(slug); setSlug('') }}>
            {t('Criar projeto', 'Create project')}
          </button>
        </div>
        {project && (() => {
          const bind = (patch: Partial<typeof project>) => change({ ...data, projects: data.projects.map(item => item.id === project.id ? { ...item, ...patch } : item) })
          return <div className="admin-grid">
            <Field label={t('Nome do projeto', 'Project name')} value={project.name} change={name => bind({ name })}/>
            <div className="admin-toolbar">
              <Field label={t('Identificador do projeto', 'Project identifier')} value={renamedSlug || project.id} change={setRenamedSlug}/>
              <button className="bevel external-action" disabled={!/^[a-z0-9][a-z0-9-]{0,79}$/.test(renamedSlug) || data.projects.some(item => item.id === renamedSlug)}
                onClick={() => renameProject(project.id, renamedSlug)}>{t('Alterar identificador', 'Change identifier')}</button>
            </div>
            <NumberField label={t('Ordem', 'Order')} value={project.order} change={order => bind({ order })}/>
            <Toggle label={t('Projeto ativo', 'Project enabled')} value={project.enabled} change={enabled => bind({ enabled })}/>
            <Toggle label={t('Projeto arquivado', 'Project archived')} value={project.archived} change={archived => bind({ archived })}/>
            <AssetPick label={t('Logo', 'Logo')} value={project.logo} change={logo => bind({ logo })} files={images} t={t}/>
            <Select label={t('Ícone do projeto', 'Project icon')} value={project.mark} change={mark => bind({ mark: mark as typeof project.mark })}>
              {marks.map(mark => <option key={mark}>{mark}</option>)}
            </Select>
            <Field label={t('Link oficial', 'Official URL')} value={project.link} change={link => bind({ link })}/>
            <Field label={t('Tecnologias, separadas por vírgula', 'Technologies, comma separated')} value={project.stack.join(', ')}
              change={value => bind({ stack: value.split(',').map(tech => tech.trimStart()) })}/>
            {([
              ['category', t('Categoria', 'Category')], ['blurb', t('Descrição curta', 'Short description')],
              ['description', t('Descrição completa', 'Full description')], ['problem', t('Problema', 'Problem')],
              ['solution', t('Solução', 'Solution')], ['status', 'Status'],
            ] as const).map(([key, label]) => <Pair key={key} label={label} value={project[key]} change={value => bind({ [key]: value })} tall={!['category', 'status'].includes(key)}/>)}
            <Pair label={t('Funcionalidades, uma por linha', 'Features, one per line')} tall
              value={[project.features.map(item => item[0]).join('\n'), project.features.map(item => item[1]).join('\n')]}
              change={([pt, en]) => {
                const a = pt.split('\n'); const b = en.split('\n')
                bind({ features: Array.from({ length: Math.max(a.length, b.length) }, (_, index) => [a[index] ?? '', b[index] ?? '']) })
              }}/>
            <AssetList label={t('Arquivos, imagens e vídeos associados', 'Attached files, images and videos')} value={project.files}
              change={files => bind({ files })} files={data.files.filter(file => file.kind !== 'folder')}/>
            <BlockEditor key={project.id} blocks={project.blocks} change={blocks => bind({ blocks })} locale={locale} data={data}/>
          </div>
        })()}
      </section>}
      {category === 'about' && <section className="admin-grid">
        <Field label={t('Nome do perfil', 'Profile name')} value={data.profile.name} change={name => change({ ...data, profile: { ...data.profile, name } })}/>
        <AssetPick label={t('Foto', 'Photo')} value={data.profile.photo} change={photo => change({ ...data, profile: { ...data.profile, photo } })} files={images} t={t}/>
        <Pair label={t('Título profissional', 'Professional title')} value={data.profile.title} change={title => change({ ...data, profile: { ...data.profile, title } })}/>
        <Pair label={t('Formação', 'Education')} value={data.profile.education} change={education => change({ ...data, profile: { ...data.profile, education } })}/>
        <Pair label={t('Apresentação', 'Introduction')} value={data.profile.bio} tall change={bio => change({ ...data, profile: { ...data.profile, bio } })}/>
        <BlockEditor blocks={data.profile.blocks} change={blocks => change({ ...data, profile: { ...data.profile, blocks } })} locale={locale} data={data}/>
      </section>}
      {category === 'appearance' && <section className="admin-grid">
        <AssetPick label={t('Imagem para novo wallpaper', 'New wallpaper image')} value={imageId} change={id => setImageId(id ?? '')} files={images} t={t}/>
        <button className="bevel external-action" disabled={!images.some(image => image.id === imageId)} onClick={() => {
          const id = crypto.randomUUID()
          change({ ...data, wallpapers: [...data.wallpapers, { id, file: imageId,
            name: images.find(file => file.id === imageId)!.name, mode: 'cover', x: 50, y: 50, brightness: 100 }] })
          setPaperId(id)
        }}>{t('Adicionar wallpaper', 'Add wallpaper')}</button>
        <Select label={t('Wallpaper do desktop', 'Desktop wallpaper')} value={data.system.desktopWallpaper ?? ''} change={value => bindSystem({ desktopWallpaper: value || null })}>
          <option value="">{t('Original', 'Original')}</option>{data.wallpapers.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </Select>
        <Select label={t('Wallpaper do login', 'Sign-in wallpaper')} value={data.system.loginWallpaper ?? ''} change={value => bindSystem({ loginWallpaper: value || null })}>
          <option value="">{t('Original', 'Original')}</option>{data.wallpapers.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </Select>
        <Toggle label={t('Permitir escolha do visitante', 'Allow visitor wallpaper choice')} value={data.system.visitorWallpapers} change={visitorWallpapers => bindSystem({ visitorWallpapers })}/>
        {paper && <>
          <Select label={t('Wallpaper em edição', 'Wallpaper being edited')} value={paper.id} change={setPaperId}>
            {data.wallpapers.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </Select>
          <Field label={t('Nome do wallpaper', 'Wallpaper name')} value={paper.name} change={name => bindWallpaper({ name })}/>
          <Select label={t('Dimensionamento', 'Sizing')} value={paper.mode} change={mode => bindWallpaper({ mode: mode as Wallpaper['mode'] })}>
            {visualModes.map((mode, index) => <option value={mode} key={mode}>{[t('Preencher', 'Fill'), t('Ajustar', 'Fit'), t('Centralizar', 'Center'), t('Esticar', 'Stretch'), t('Repetir', 'Repeat')][index]}</option>)}
          </Select>
          <NumberField label={t('Posição horizontal (%)', 'Horizontal position (%)')} value={paper.x} max={100} change={x => bindWallpaper({ x })}/>
          <NumberField label={t('Posição vertical (%)', 'Vertical position (%)')} value={paper.y} max={100} change={y => bindWallpaper({ y })}/>
          <NumberField label={t('Brilho (%)', 'Brightness (%)')} value={paper.brightness} max={100} change={brightness => bindWallpaper({ brightness })}/>
          <button className="bevel external-action" onClick={() => change({
            ...data, wallpapers: data.wallpapers.filter(item => item.id !== paper.id),
            system: { ...data.system, desktopWallpaper: data.system.desktopWallpaper === paper.id ? null : data.system.desktopWallpaper,
              loginWallpaper: data.system.loginWallpaper === paper.id ? null : data.system.loginWallpaper },
          })}>{t('Remover wallpaper', 'Remove wallpaper')}</button>
          {images.some(file => file.id === paper.file) && <img className="admin-wallpaper-preview" alt={paper.name}
            src={assetUrl(images.find(file => file.id === paper.file)!, true)} style={{ filter: 'brightness(' + paper.brightness + '%)' }}/>}
        </>}
      </section>}
      {category === 'system' && <section className="admin-grid">
        <Field label={t('Nome do sistema', 'System name')} value={data.system.name} change={name => bindSystem({ name })}/>
        <Field label={t('Identificação da estação', 'Workstation identifier')} value={data.system.workstation} change={workstation => bindSystem({ workstation })}/>
        <Field label={t('Versão', 'Version')} value={data.system.version} change={version => bindSystem({ version })}/>
        <Select label={t('Idioma padrão', 'Default language')} value={data.system.locale} change={locale => bindSystem({ locale: locale as Locale })}>
          <option value="pt">PT-BR</option><option value="en">EN-US</option>
        </Select>
        <Select label={t('Personalidade padrão', 'Default personality')} value={data.system.personality} change={personality => bindSystem({ personality: personality as 'BLUE' | 'AMBER' })}>
          <option>BLUE</option><option>AMBER</option>
        </Select>
        <NumberField label={t('Intensidade padrão do CRT', 'Default CRT intensity')} value={data.system.crt} max={100} change={crt => bindSystem({ crt })}/>
        <Toggle label={t('CORE visível na inicialização', 'Show CORE on startup')} value={data.system.core} change={core => bindSystem({ core })}/>
        <Toggle label={t('Animar sequência de login', 'Animate sign-in sequence')} value={data.system.boot} change={boot => bindSystem({ boot })}/>
        <fieldset className="admin-assets admin-wide"><legend>{t('Aplicativos abertos inicialmente no desktop', 'Applications opened initially on desktop')}</legend>
          {data.apps.map(app => <Toggle key={app.id} label={read(locale, app.name)} value={data.system.initialApps.includes(app.id)} change={checked =>
            bindSystem({ initialApps: checked ? [...data.system.initialApps, app.id] : data.system.initialApps.filter(id => id !== app.id) })}/>)}
        </fieldset>
        <button className="bevel external-action" onClick={() => bindSystem(defaultContent.system)}>{t('Restaurar padrões do sistema', 'Restore system defaults')}</button>
      </section>}
      {category === 'publish' && <section>
        <div className="admin-toolbar">
          <button className="bevel external-action" onClick={exportJson}><Archive size={15}/>{t('Exportar JSON', 'Export JSON')}</button>
          <button className="bevel external-action" onClick={() => importInput.current?.click()}>{t('Importar JSON', 'Import JSON')}</button>
          <input type="file" className="sr-only" ref={importInput} accept="application/json,.json" aria-label={t('Selecionar JSON', 'Choose JSON')}
            onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''
              if (file) void run(async () => {
                if (file.size > 3_000_000) throw new CmsError(413)
                install(await cmsRequest<DraftState>('/api/admin/draft', { method: 'PUT', csrf: session.csrf,
                  data: { version: state.version, content: JSON.parse(await file.text()) } }))
                setMessage(t('Configuração importada no rascunho.', 'Configuration imported into the draft.'))
              })
            }}/>
          <button className="bevel external-action" onClick={() => setConfirmation('discard')}>{t('Descartar rascunho', 'Discard draft')}</button>
          <button className="bevel external-action" onClick={() => void run(async () => install(await cmsRequest<DraftState>('/api/admin/draft')))}>{t('Recarregar rascunho', 'Reload draft')}</button>
        </div>
        <p>{t('JSON inclui referências. Faça backup do banco e da pasta de mídia para preservar os arquivos.', 'JSON includes references. Back up the database and media folder to preserve files.')}</p>
        <div className="admin-toolbar">
          <Select label={t('Histórico de publicações', 'Publication history')} value={publication} change={setPublication}>
            <option value="">—</option>{state.history.map(item => <option key={item.id} value={item.id}>#{item.id} · {new Date(item.date).toLocaleString(locale === 'pt' ? 'pt-BR' : 'en-US')}</option>)}
          </Select>
          <button className="bevel external-action" disabled={!publication} onClick={() => void run(() => restore(Number(publication)))}>
            {t('Restaurar no rascunho', 'Restore to draft')}
          </button>
        </div>
      </section>}
    </fieldset>
    {confirmation && <div className="admin-confirm" role="alert">
      <p>{confirmation === 'publish' ? t('Publicar o rascunho para todos os visitantes?', 'Publish the draft for all visitors?') :
        confirmation === 'delete' ? t('Remover o arquivo e suas referências do rascunho?', 'Remove the file and its references from the draft?') :
          t('Descartar alterações e voltar à publicação atual?', 'Discard edits and return to the current publication?')}</p>
      <button className="bevel external-action" onClick={() => {
        setConfirmation(null)
        if (confirmation === 'delete' && file) { change(deleteEntry(data, file.id)); setAsset(''); return }
        void run(() => confirmation === 'publish' ? publish() : restore())
      }}>{t('Confirmar', 'Confirm')}</button>
      <button className="bevel external-action" onClick={() => setConfirmation(null)}>{t('Cancelar', 'Cancel')}</button>
    </div>}
    <footer className="admin-footer">
      <span role="status">{message || (busy ? t('Processando…', 'Working…') : edit ? t('Alterações locais', 'Unsaved edits') : '')}</span>
      <button className="bevel external-action" disabled={busy || !edit} onClick={() => void run(async () => {
        await save(); setMessage(t('Rascunho salvo.', 'Draft saved.'))
      })}><Save size={15}/>{t('Salvar rascunho', 'Save draft')}</button>
      <button className="bevel external-action" disabled={busy} onClick={() => void run(async () => { await save(); onPreview() })}><Eye size={15}/>{t('Prévia visitante', 'Visitor preview')}</button>
      <button className="bevel external-action cms-primary" disabled={busy} onClick={() => setConfirmation('publish')}>{t('Publicar', 'Publish')}</button>
    </footer>
  </div>
}
