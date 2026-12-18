import { ArrowLeft, ArrowUp, ArrowUpRight, ChevronRight, LayoutGrid, List, Network } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { read, say, type Locale, type WindowId } from './data'
import { AppIcon, Folder } from './graphics'
import { DocumentBlocks, useContent, VisibleFiles, WindowIcon, workspaceTitle } from './cms'
import { byOrder, fileWindow, projectKey, projectWindow, webLink } from './content'

const directories = ['Projects', 'Research', 'Personnel', 'System', 'Archive'] as const
type Directory = typeof directories[number]
const directoryApps: Record<Exclude<Directory, 'Projects'>, WindowId[]> = {
  Research: ['tgneonatal', 'fuzzdeck'],
  Personnel: ['about', 'contact'],
  System: ['terminal', 'core', 'settings'],
  Archive: ['recycle'],
}
const disk = 'C:\\FUZZS\\'

export function Explorer({ kind, locale, launch, compact }: {
  kind: 'computer' | 'projects'; locale: Locale; launch: (id: WindowId) => void; compact: boolean
}) {
  const [path, setPath] = useState<Directory[]>(kind === 'projects' ? ['Projects'] : [])
  const [forward, setForward] = useState<Directory[]>([])
  const [layout, setLayout] = useState<'list' | 'grid'>('list')
  const [selection, setSelection] = useState<string | null>(null)
  const { content } = useContent()
  const projects = [...content.projects].sort(byOrder)
  const rootFiles = content.files.filter(file => file.parent === null).sort(byOrder)
  const available = (id: WindowId) => content.apps.some(app => app.id === id && app.enabled) ||
    (content.apps.some(app => app.id === 'projects' && app.enabled) && projects.some(project => project.id === projectKey(id)))
  const visibleDirectories = directories.filter(folder => folder !== 'Projects' || available('projects'))
  const [otherSelection, setOtherSelection] = useState<string | null>(null)
  const menubar = useRef<HTMLDivElement>(null)
  const dir = path.at(-1)
  const projectView = dir === 'Projects'
  const selected = projects.find(project => project.id === selection) ?? projects[0]
  const t = (pt: string, en: string) => say(locale, pt, en)
  const entries = !dir ? [...visibleDirectories, ...rootFiles.map(file => fileWindow(file.id))] :
    dir === 'Projects' ? projects.map(project => project.id) : directoryApps[dir].filter(available)

  function openOther(item: string) {
    if (dir || item.startsWith('asset:')) launch(item as WindowId)
    else go(item as Directory)
  }

  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      if (event.target instanceof Node && !menubar.current?.contains(event.target)) {
        for (const menu of menubar.current?.querySelectorAll('details[open]') ?? []) menu.removeAttribute('open')
      }
    }
    window.addEventListener('pointerdown', closeMenus)
    return () => window.removeEventListener('pointerdown', closeMenus)
  }, [])

  function go(next?: Directory) {
    if (next === dir) return
    setPath(next ? [next] : [])
    setForward([])
    setOtherSelection(null)
  }
  function back() {
    if (!dir) return
    setForward([dir])
    setPath([])
  }

  return <div className="explorer">
    <div ref={menubar} className="menubar" onClick={event => {
      if (event.target instanceof Element && event.target.closest('button')) event.target.closest('details')?.removeAttribute('open')
    }} onKeyDown={event => {
      if (event.key !== 'Escape' || !(event.target instanceof Element)) return
      const menu = event.target.closest('details[open]')
      menu?.removeAttribute('open')
      menu?.querySelector('summary')?.focus()
    }}>
      <details><summary>{t('Arquivo', 'File')}</summary><div>
        <button onClick={() => projectView ? selected && launch(projectWindow(selected.id)) : otherSelection && openOther(otherSelection)}>{t('Abrir seleção', 'Open selection')}</button>
        {available('contact') && <button onClick={() => launch('contact')}>{t('Abrir contato', 'Open contact')}</button>}
      </div></details>
      <details><summary>{t('Exibir', 'View')}</summary><div>
        <button onClick={() => setLayout('list')}>{t('Detalhes', 'Details')}</button><button onClick={() => setLayout('grid')}>{t('Ícones', 'Icons')}</button>
      </div></details>
      <details><summary>{t('Ir para', 'Go')}</summary><div>
        <button onClick={() => go()}>{disk}</button>{available('projects') && <button onClick={() => go('Projects')}>{disk}PROJECTS\</button>}
      </div></details>
    </div>
    <div className="explorer-tools">
      <button className="bevel icon-control" onClick={back} disabled={!dir} aria-label={t('Voltar', 'Back')}><ArrowLeft size={16} /></button>
      <button className="bevel icon-control forward" onClick={() => go(forward[0])} disabled={!forward.length} aria-label={t('Avançar', 'Forward')}><ChevronRight size={16} /></button>
      <button className="bevel icon-control" onClick={() => go()} disabled={!dir} aria-label={t('Subir pasta', 'Parent folder')}><ArrowUp size={15} /></button>
      <div className="address"><label htmlFor={'address-' + kind}>{t('Endereço', 'Address')}</label><div className="inset"><Folder size={19} /> <input id={'address-' + kind} readOnly value={disk + (dir ? dir.toUpperCase() + '\\' : '')} /></div></div>
      <div className="view-buttons" role="group" aria-label={t('Modo de exibição', 'View mode')}>
        <button className="bevel icon-control" aria-pressed={layout === 'list'} aria-label={t('Visualização em lista', 'List view')} onClick={() => setLayout('list')}><List size={16} /></button>
        <button className="bevel icon-control" aria-pressed={layout === 'grid'} aria-label={t('Visualização em ícones', 'Icon view')} onClick={() => setLayout('grid')}><LayoutGrid size={15} /></button>
      </div>
    </div>
    <div className="explorer-main">
      <nav className="file-tree" aria-label={t('Árvore de diretórios', 'Directory tree')}>
        <div className="tree-caption">{t('PASTAS', 'FOLDERS')}</div>
        <button aria-current={!dir ? 'location' : undefined} onClick={() => go()}><AppIcon id="computer" size={20} /> FUZZS (C:)</button>
        <ul>{visibleDirectories.map(folder => <li key={folder}><button aria-current={dir === folder ? 'location' : undefined} onClick={() => go(folder)}><Folder size={19} open={dir === folder} />{folder}</button></li>)}</ul>
      </nav>
      <div className="explorer-files">
        {projectView && <div className="section-label"><Network size={15} /><span>{t('REGISTROS DE PESQUISA', 'RESEARCH RECORDS')}</span><span className="section-rule" /></div>}
        {layout === 'list' && <div className="file-head"><span>{t('Nome', 'Name')}</span><span>{t('Tipo', 'Type')}</span></div>}
        <ul className={'file-items layout-' + layout}>
          {projectView ? projects.map(project => {
            const id = projectWindow(project.id)
            return <li key={id}><button className="file-row" aria-pressed={selected?.id === project.id}
              onClick={event => { setSelection(project.id); if (compact || event.detail === 0) launch(id) }} onDoubleClick={() => launch(id)}>
              <WindowIcon id={id} size={layout === 'grid' ? 38 : 26} />
              <span className="file-name">{project.name}</span><span className="file-type">{read(locale, project.category)}</span>
            </button></li>
          }) : entries.map(item => {
            const file = rootFiles.find(file => fileWindow(file.id) === item)
            const open = () => openOther(item)
            return <li key={item}><button className="file-row" aria-pressed={otherSelection === item} onClick={event => {
              setOtherSelection(item)
              if (compact || event.detail === 0) open()
            }} onDoubleClick={open}>
              {dir || file ? <WindowIcon id={item as WindowId} size={layout === 'grid' ? 38 : 26} /> : <Folder size={layout === 'grid' ? 40 : 28} />}
              <span className="file-name">{dir || file ? workspaceTitle(content, locale, item as WindowId) : item}</span>
              <span className="file-type">{file?.extension?.toUpperCase() ?? (dir ? t('Registro', 'Record') : t('Pasta', 'Folder'))}</span>
            </button></li>
          })}
        </ul>
      </div>
      {projectView && selected && <aside className="project-preview" aria-label={t('Resumo do projeto', 'Project summary')}>
        <WindowIcon id={projectWindow(selected.id)} size={48} />
        <h3>{selected.name}</h3>
        <p>{read(locale, selected.blurb)}</p>
        <button className="bevel primary-action" onClick={() => launch(projectWindow(selected.id))}>{t('Abrir registro', 'Open record')}<ChevronRight size={16} /></button>
        {webLink(selected.link) && <a className="text-link" href={webLink(selected.link)!} target="_blank" rel="noreferrer">{t('Site oficial', 'Official site')}<ArrowUpRight size={13} /></a>}
      </aside>}
    </div>
    <footer className="window-status"><span>{entries.length} {t('itens', 'items')}</span><span>{projectView ? selected?.name : (dir ?? 'FUZZS (C:)')}</span></footer>
  </div>
}

export function ProjectRecord({ id, locale }: { id: WindowId; locale: Locale }) {
  const { content } = useContent()
  const project = content.projects.find(project => project.id === projectKey(id))
  if (!project) return null
  const t = (pt: string, en: string) => say(locale, pt, en)
  return <article className="document">
    <header className="document-heading"><WindowIcon id={id} size={51} /><div><h3>{project.name}</h3><p>{read(locale, project.category)}</p></div></header>
    <p className="document-lede">{read(locale, project.blurb)}</p>
    <dl className="record-data"><dt>{t('Estado', 'Status')}</dt><dd>{read(locale, project.status)}</dd>
      {project.stack.length > 0 && <><dt>{t('Tecnologias', 'Technologies')}</dt><dd>{project.stack.join(' · ')}</dd></>}
    </dl>
    {webLink(project.link) && <a className="bevel external-action" href={webLink(project.link)!} target="_blank" rel="noreferrer">{t('Acessar site oficial', 'Visit official site')}<ArrowUpRight size={15}/></a>}
    {read(locale, project.description) && <p className="cms-lines">{read(locale, project.description)}</p>}
    <h4>{t('Problema', 'Problem')}</h4><p>{read(locale, project.problem)}</p>
    <h4>{t('Solução', 'Solution')}</h4><p>{read(locale, project.solution)}</p>
    <h4>{t('Funcionalidades e escopo', 'Features and scope')}</h4>
    <ul>{project.features.map(feature => <li key={feature[1]}>{read(locale, feature)}</li>)}</ul>
    <DocumentBlocks blocks={project.blocks} locale={locale}/>
    <VisibleFiles files={content.files.filter(file => project.files.includes(file.id))} locale={locale}/>
  </article>
}
