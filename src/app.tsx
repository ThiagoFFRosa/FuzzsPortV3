import { Activity, ArrowDownUp, ChevronRight, CircleHelp, FolderOpen, LogOut, Monitor, Power, Radio, RefreshCw, Settings2, Shield, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { Boot, Fallback } from './boot'
import { gameIds, say, type WindowId } from './data'
import { Explorer, ProjectRecord } from './explorer'
import { AppIcon, Brand } from './graphics'
import { loadPreferences, readStorage, windowReducer, writeStorage, type Personality, type Preferences, type WindowState } from './session'
import type { GameEvent } from './recreation'
import { Contact, CorePanel, Recycle, Settings, Terminal } from './utilities'
import { Window } from './window'
import { byOrder, defaultContent, fileKey, fileWindow, projectKey, publicContent, type Content, type DraftState } from './content'
import { cmsRequest, ContentContext, ProfileDocument, wallpaperStyle, WindowIcon, workspaceTitle, type Administrator, type Session } from './cms'

type Phase = 'boot' | 'desktop' | 'login' | 'off' | 'shutdown' | 'fallback'
type PowerAction = 'off' | 'restart' | 'logoff'
type Context = { x: number; y: number; icon?: WindowId }
const entryKey = 'fuzzs.visited.v1'
const preferencesKey = 'fuzzs.preferences.v1'
const Minesweeper = lazy(() => import('./mines'))
const Snake = lazy(() => import('./snake'))
const MediaPlayer = lazy(() => import('./media'))
const AdminPanel = lazy(() => import('./admin'))
const FileViewer = lazy(() => import('./file-viewer'))

function useMedia(query: string) {
  const [matches, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const listener = () => set(media.matches)
    media.addEventListener('change', listener)
    listener()
    return () => media.removeEventListener('change', listener)
  }, [query])
  return matches
}

export function App() {
  const [prefs, setPrefs] = useState(loadPreferences)
  const [phase, setPhase] = useState<Phase>('boot')
  const [quick, setQuick] = useState(() => readStorage(entryKey) === '1')
  const [windows, dispatch] = useReducer(windowReducer, [])
  const [selected, setSelected] = useState<WindowId | null>(null)
  const [startOpen, setStartOpen] = useState(false)
  const [context, setContext] = useState<Context | null>(null)
  const [power, setPower] = useState<PowerAction | null>(null)
  const [details, setDetails] = useState<WindowId | 'station' | null>(null)
  const [arranged, setArranged] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [dock, setDock] = useState(true)
  const [now, setNow] = useState(() => new Date())
  const [coreEvent, setCoreEvent] = useState<{ type: 'open' | 'close'; id: WindowId } | 'ready' | 'idle' | 'poke' | GameEvent>('ready')
  const [angry, setAngry] = useState(false)
  const [published, setPublished] = useState(defaultContent)
  const [publicLoaded, setPublicLoaded] = useState(false)
  const [admin, setAdmin] = useState<Administrator | null>(null)
  const [draft, setDraft] = useState<DraftState | null>(null)
  const [preview, setPreview] = useState(false)
  const [mediaFile, setMediaFile] = useState<string>()
  const [customWallpaper, setCustomWallpaper] = useState(() => readStorage('fuzzs.wallpaper.v1'))
  const [notice, setNotice] = useState<'logout' | 'unavailable' | 'draft' | null>(null)
  const customized = useRef(readStorage(preferencesKey) !== null)
  const draggingIcon = useRef<WindowId | null>(null)
  const pokes = useRef({ time: 0, count: 0 })
  const angerTimer = useRef<number>(0)
  const refreshTimer = useRef<number>(0)
  const area = useRef<HTMLElement>(null)
  const startRegion = useRef<HTMLDivElement>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const contextRegion = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const activatedDesktop = useRef(false)
  const compact = useMedia('(max-width: 720px)')
  const coarse = useMedia('(pointer: coarse)')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const animations = prefs.animations && !reduced
  const content = useMemo(() => admin && draft ? preview ? publicContent(draft.content) : draft.content : published, [admin, draft, preview, published])
  const { system } = content
  const locale = preview ? system.locale : prefs.locale
  const personality = preview ? system.personality : prefs.personality
  const t = (pt: string, en: string) => say(locale, pt, en)
  const modal = Boolean(power || details)
  const enabled = (id: string) => content.apps.some(app => app.id === id && app.enabled)
  const visibleAdmin = Boolean(admin && !preview)
  const title = (id: WindowId) => workspaceTitle(content, locale, id)
  const desktopWallpaper = system.visitorWallpapers && !preview && customWallpaper &&
    (customWallpaper === 'original' || content.wallpapers.some(item => item.id === customWallpaper))
    ? customWallpaper : system.desktopWallpaper
  const desktopEntries = [
    ...content.apps.filter(app => app.desktop && (visibleAdmin || app.enabled)).map(app => ({ id: app.id as WindowId, order: app.order })),
    ...content.files.filter(file => file.desktop && (visibleAdmin || (file.kind !== 'audio' && file.kind !== 'video') || enabled('media')))
      .map(file => ({ id: fileWindow(file.id), order: file.order })),
    ...(visibleAdmin ? [{ id: 'admin' as const, order: 100_001 }] : []),
  ].sort(arranged ? (a, b) => title(a.id).localeCompare(title(b.id), locale) : byOrder)
  const startEntries = [...content.apps].filter(app => app.start && (visibleAdmin || app.enabled)).sort(byOrder)
  const active = windows.findLast(window => !window.minimized && canOpen(window.id))

  const enter = useCallback(() => {
    if (!publicLoaded) return
    writeStorage(entryKey, '1')
    setPhase('desktop')
  }, [publicLoaded])

  useEffect(() => {
    if (customized.current) writeStorage(preferencesKey, JSON.stringify(prefs))
    document.documentElement.lang = locale === 'pt' ? 'pt-BR' : 'en-US'
  }, [prefs, locale])

  const refreshPublished = useCallback(async () => {
    try {
      const result = await cmsRequest<{ content: Content }>('/api/content', { signal: AbortSignal.timeout(3000) })
      setPublished(result.content)
      if (!customized.current) setPrefs(current => ({ ...current, locale: result.content.system.locale,
        personality: result.content.system.personality, intensity: result.content.system.crt }))
    } catch { /* The portfolio remains available with its built-in content. */ }
    finally { setPublicLoaded(true) }
  }, [])

  useEffect(() => {
    void refreshPublished()
    const timer = window.setInterval(() => { if (!document.hidden) void refreshPublished() }, 20_000)
    window.addEventListener('focus', refreshPublished)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshPublished) }
  }, [refreshPublished])

  const expire = useCallback(() => {
    setAdmin(null); setDraft(null); setPreview(false); dispatch({ type: 'close', id: 'admin' })
  }, [])
  useEffect(() => {
    if (!admin) return
    const check = async () => {
      try { if (!(await cmsRequest<Session>('/api/session', { signal: AbortSignal.timeout(3000) })).admin) expire() }
      catch { /* The server still enforces the expiry and permissions. */ }
    }
    const timeout = window.setTimeout(expire, Math.max(0, admin.expires - Date.now()))
    const interval = window.setInterval(() => void check(), 20_000)
    return () => { window.clearTimeout(timeout); window.clearInterval(interval) }
  }, [admin, expire])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (phase !== 'desktop' || !area.current) return
    const element = area.current
    const bounds = () => ({ width: element.clientWidth, height: element.clientHeight })
    if (!activatedDesktop.current) {
      activatedDesktop.current = true
      if (admin) dispatch({ type: 'open', id: 'admin', bounds: bounds() })
      else if (!compact) for (const id of system.initialApps) {
        if (content.apps.some(app => app.id === id && app.enabled)) dispatch({ type: 'open', id, bounds: bounds() })
      }
    }
    const observer = new ResizeObserver(() => dispatch({ type: 'clamp', bounds: bounds() }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [phase, compact, admin, content, system.initialApps])

  useEffect(() => {
    if (phase !== 'desktop') return
    let lastActivity = Date.now()
    let idle = false
    const markActivity = () => { lastActivity = Date.now(); idle = false }
    const timer = window.setInterval(() => {
      if (!idle && Date.now() - lastActivity >= 26000) { idle = true; setCoreEvent('idle') }
    }, 3000)
    window.addEventListener('pointermove', markActivity, { passive: true })
    window.addEventListener('pointerdown', markActivity, { passive: true })
    window.addEventListener('keydown', markActivity)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pointermove', markActivity)
      window.removeEventListener('pointerdown', markActivity)
      window.removeEventListener('keydown', markActivity)
    }
  }, [phase])

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node) {
        if (!startRegion.current?.contains(event.target)) setStartOpen(false)
        if (!contextRegion.current?.contains(event.target)) setContext(null)
      }
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (startOpen) startButton.current?.focus()
        setStartOpen(false)
        setContext(null)
      }
    }
    window.addEventListener('pointerdown', onOutside)
    window.addEventListener('keydown', onEscape)
    return () => {
      window.removeEventListener('pointerdown', onOutside)
      window.removeEventListener('keydown', onEscape)
    }
  }, [startOpen])

  useEffect(() => {
    if (!modal || !dialog.current) return
    const element = dialog.current
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element.showModal()
    return () => {
      if (element.open) element.close()
      previousFocus.current?.focus()
    }
  }, [modal])

  useEffect(() => () => {
    window.clearTimeout(angerTimer.current)
    window.clearTimeout(refreshTimer.current)
  }, [])

  useEffect(() => {
    if (phase !== 'shutdown') return
    const timer = window.setTimeout(() => setPhase('off'), animations ? 420 : 0)
    return () => window.clearTimeout(timer)
  }, [phase, animations])

  function update(patch: Partial<Preferences>) {
    if (preview) return
    customized.current = true
    setPrefs(current => ({ ...current, ...patch }))
  }

  async function signIn(password: string) {
    try {
      const session = await cmsRequest<Session>('/api/session', { data: { password }, method: 'POST', signal: AbortSignal.timeout(4500) })
      if (session.admin) {
        const state = await cmsRequest<DraftState>('/api/admin/draft', { signal: AbortSignal.timeout(4500) })
        setDraft(state)
        setAdmin(session)
      }
    } catch { expire() }
  }

  function canOpen(id: WindowId) {
    if (id === 'admin') return visibleAdmin
    const asset = fileKey(id)
    if (asset) {
      const file = content.files.find(item => item.id === asset)
      return Boolean(file && ((file.kind !== 'video' && file.kind !== 'audio') || enabled('media') || visibleAdmin))
    }
    if (content.projects.some(item => item.id === projectKey(id))) return enabled('projects') || visibleAdmin
    return content.apps.some(app => app.id === id && (app.enabled || visibleAdmin))
  }

  function launch(id: WindowId) {
    if (!area.current) return
    if (!canOpen(id)) {
      setNotice('unavailable'); setStartOpen(false); setContext(null); return
    }
    setNotice(null)
    const asset = content.files.find(item => item.id === fileKey(id))
    if (asset?.kind === 'video' || asset?.kind === 'audio') {
      setMediaFile(asset.id)
      id = 'media'
    }
    dispatch({ type: 'open', id, bounds: { width: area.current.clientWidth, height: area.current.clientHeight } })
    setStartOpen(false)
    setContext(null)
    setCoreEvent({ type: 'open', id })
  }

  async function placeIcon(target: WindowId) {
    const source = draggingIcon.current
    draggingIcon.current = null
    if (!admin || !draft || preview || !source || source === target) return
    const ids = desktopEntries.map(item => item.id).filter(id => id !== 'admin' && id !== source)
    const position = ids.indexOf(target)
    if (position < 0) return
    ids.splice(position, 0, source)
    const next = {
      ...draft.content,
      apps: draft.content.apps.map(app => ids.includes(app.id) ? { ...app, order: ids.indexOf(app.id) } : app),
      files: draft.content.files.map(file => ids.includes(fileWindow(file.id)) ? { ...file, order: ids.indexOf(fileWindow(file.id)) } : file),
    }
    try {
      setDraft(await cmsRequest<DraftState>('/api/admin/draft', { method: 'PUT', csrf: admin.csrf, data: { version: draft.version, content: next } }))
      setArranged(false); setNotice(null)
    } catch { setNotice('draft') }
  }

  function close(id: WindowId) {
    dispatch({ type: 'close', id })
    setCoreEvent({ type: 'close', id })
  }

  function setPersonality(value: Personality) {
    update({ personality: value })
    window.clearTimeout(angerTimer.current)
    pokes.current = { time: 0, count: 0 }
    setAngry(false)
    setCoreEvent('ready')
  }

  function poke() {
    if (angry) return
    const time = Date.now()
    const count = time - pokes.current.time < 1300 ? pokes.current.count + 1 : 1
    pokes.current = { time, count }
    setCoreEvent('poke')
    if (count < 5) return
    setAngry(true)
    angerTimer.current = window.setTimeout(() => {
      setAngry(false)
      pokes.current = { time: 0, count: 0 }
      setCoreEvent('ready')
    }, 5000)
  }

  function resetSession() {
    dispatch({ type: 'reset' })
    activatedDesktop.current = false
    setSelected(null)
    setDock(true)
    setArranged(false)
    setStartOpen(false)
    setContext(null)
    setMediaFile(undefined)
    window.clearTimeout(angerTimer.current)
    pokes.current = { time: 0, count: 0 }
    setAngry(false); setCoreEvent('ready'); setNotice(null)
  }

  async function runPower(action: PowerAction) {
    setPower(null)
    if (admin) {
      try { await cmsRequest('/api/logout', { method: 'POST', signal: AbortSignal.timeout(4000) }) }
      catch { setNotice('logout'); return }
    }
    expire()
    resetSession()
    setQuick(false)
    setPhase(action === 'off' ? 'shutdown' : action === 'restart' ? 'boot' : 'login')
  }

  function requestPower(action: PowerAction) {
    setStartOpen(false)
    setPower(action)
  }

  function openContext(event: MouseEvent, icon?: WindowId) {
    event.preventDefault()
    event.stopPropagation()
    if (icon) setSelected(icon)
    setStartOpen(false)
    setContext({ x: Math.max(8, Math.min(event.clientX, innerWidth - 229)), y: Math.max(8, Math.min(event.clientY, innerHeight - 205)), icon })
  }

  function coreMessage() {
    const amber = personality === 'AMBER'
    if (angry) return t('Entrada repetida. O botão não precisa de supervisão.', 'Repeated input. The button does not require supervision.')
    if (coreEvent === 'poke') return amber ? t('Interação registrada.', 'Interaction logged.') : t('Sim, eu também consigo ver você.', 'Yes, I can see you too.')
    if (coreEvent === 'idle') return amber ? t('Estação ociosa. Monitoramento mantido.', 'Workstation idle. Monitoring continues.') : t('Ainda por aí? Salvei um lugar para você nos Projetos.', 'Still there? I saved you a place in Projects.')
    if (coreEvent === 'mine-loss') return amber ? t('Detonação registrada. Revise a rota.', 'Detonation logged. Review your route.') :
      t('Esse setor precisa de um pouco mais de fita de isolamento.', 'That sector could use a little more caution tape.')
    if (coreEvent === 'mine-win') return amber ? t('Varredura concluída. Setor liberado.', 'Sweep complete. Sector cleared.') :
      t('Setor liberado. Você tem jeito para isso.', 'Sector clear. You have a knack for this.')
    if (coreEvent === 'snake-record') return amber ? t('Novo recorde registrado.', 'New record logged.') :
      t('Novo recorde! Vou guardar o placar nos arquivos da estação.', 'New record! I will file the score in the workstation archive.')
    if (typeof coreEvent === 'object') {
      const label = title(coreEvent.id)
      if (coreEvent.type === 'close') return amber ? t('Encerrado: ', 'Closed: ') + label : t('Guardei o registro de ', 'I filed the record for ') + label + '.'
      if (coreEvent.id === 'mines') return amber ? t('Simulação de varredura iniciada.', 'Sweep simulation initialized.') :
        t('Tabuleiro pronto. O primeiro setor é seguro.', 'Board ready. The first sector is safe.')
      if (coreEvent.id === 'media') return amber ? t('Subsistema audiovisual inicializado.', 'Audiovisual subsystem initialized.') :
        t('Player pronto. O que vamos assistir?', 'Player ready. What are we watching?')
      return amber ? t('Em execução: ', 'Running: ') + label : t('Acompanhando ', 'Keeping an eye on ') + label + '.'
    }
    return amber ? t('Estação calibrada. Aguardando instruções.', 'Workstation calibrated. Awaiting instructions.') :
      t('Estação operacional. Posso ajudar com os arquivos de pesquisa.', 'Workstation operational. I can help with the research files.')
  }

  const coreProps = {
    locale, personality, angry, tracking: animations, message: coreMessage(),
    onPoke: poke, onToggle: () => setPersonality(personality === 'BLUE' ? 'AMBER' : 'BLUE'),
  }
  const crtStyle = Object.fromEntries(Object.entries(prefs.effects).map(([name, value]) =>
    ['--crt-' + name, prefs.crt ? value * (preview ? system.crt : prefs.intensity) / 10000 : 0],
  )) as CSSProperties
  const time = now.toLocaleTimeString(locale === 'pt' ? 'pt-BR' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const powerLabel = (action: PowerAction) => action === 'off' ? t('Desligar', 'Shut down') : action === 'restart' ? t('Reiniciar', 'Restart') : t('Encerrar sessão', 'Log off')

  function renderApp(window: WindowState) {
    const { id } = window
    const visible = !window.minimized && (!compact || active === window)
    if (content.projects.some(project => project.id === projectKey(id))) return <ProjectRecord id={id} locale={locale}/>
    const file = content.files.find(item => item.id === fileKey(id))
    if (file) return <FileViewer file={file} locale={locale}/>
    switch (id) {
      case 'computer':
      case 'projects': return <Explorer kind={id} locale={locale} launch={launch} compact={compact || coarse}/>
      case 'about': return <ProfileDocument locale={locale} profile={content.profile}/>
      case 'contact': return <Contact locale={locale}/>
      case 'recycle': return <Recycle locale={locale}/>
      case 'settings': return <Settings prefs={{ ...prefs, locale, personality }} update={update} wallpaper={desktopWallpaper}
        chooseWallpaper={value => {
          if (preview || !system.visitorWallpapers) return
          const selection = value ?? 'original'
          setCustomWallpaper(selection); writeStorage('fuzzs.wallpaper.v1', selection)
        }}/>
      case 'terminal': return <Terminal locale={locale} personality={personality} launch={launch} setPersonality={setPersonality} restart={() => requestPower('restart')}/>
      case 'core': return <CorePanel {...coreProps}/>
      case 'games': return <div className="games-folder">
        <div className="games-address"><AppIcon id="games" size={22}/><span>C:\FUZZS\GAMES\</span></div>
        <ul>{gameIds.filter(game => enabled(game) || visibleAdmin).map(game => <li key={game}>
          <button className="bevel" onClick={() => launch(game)}><WindowIcon id={game} size={38}/><strong>{title(game)}</strong></button>
        </li>)}</ul>
      </div>
      case 'mines': return <Minesweeper locale={locale} visible={visible} onEvent={setCoreEvent}/>
      case 'snake': return <Snake locale={locale} active={active === window && !startOpen && !context && !modal} onEvent={setCoreEvent}/>
      case 'media': return <MediaPlayer locale={locale} background={!visible} openId={mediaFile}/>
      case 'admin': return admin && draft && <AdminPanel locale={locale} session={admin} state={draft} onState={setDraft}
        onPreview={() => setPreview(true)} onPublished={refreshPublished} onExpired={expire}/>
    }
  }

  return <ContentContext.Provider value={{ content, privateView: Boolean(admin), launch }}>
  <div className={'workstation' + (animations ? '' : ' no-motion')} data-personality={personality} style={crtStyle}>
    {(phase === 'boot' || phase === 'login') && <Boot key={phase} locale={locale} personality={personality}
      motionEnabled={animations && system.boot} quick={quick && prefs.quickBoot} manual={phase === 'login'} onReady={enter} onManual={signIn}
      system={system} wallpaper={wallpaperStyle(content, Boolean(admin), system.loginWallpaper)}
      onFallback={() => setPhase('fallback')} onPower={() => requestPower('off')}/>}
    {phase === 'fallback' && <Fallback locale={locale} restart={() => { setQuick(false); setPhase('boot') }}/>}
    {(phase === 'off' || phase === 'shutdown') && <main className={'power-screen ' + phase}>
      {phase === 'shutdown' ? <div className="power-line" /> : <button className="bevel" onClick={() => setPhase('boot')}><Power size={20}/>{t('Ligar estação', 'Power on workstation')}</button>}
    </main>}
    {phase === 'desktop' && <>
      <header className="station-header">
        <div className="station-brand"><Brand size={30}/><div><strong>{system.name}</strong><small>RESEARCH &amp; DEVELOPMENT EDITION</small></div></div>
        <div className="header-instrument">{admin && <button className="admin-indicator" onClick={() => preview ? setPreview(false) : launch('admin')}>
          <Shield size={14}/>{preview ? t('Sair da prévia', 'Exit preview') : t('Administrador', 'Administrator')}</button>}
          <Activity size={15}/><span>{t('SINAL ESTÁVEL', 'SIGNAL STABLE')}</span><span className="instrument-divider"/>{system.workstation}</div>
      </header>
      <main ref={area} className={'desktop wallpaper-' + (system.visitorWallpapers && !preview ? prefs.wallpaper : 'schematic') + (refreshing ? ' is-refreshing' : '')}
        aria-label={t('Área de trabalho', 'Desktop')} onContextMenu={event => {
          if (event.target === event.currentTarget || (event.target as HTMLElement).closest('.desktop-wallpaper')) openContext(event)
        }} onClick={event => { if (event.target === event.currentTarget) setSelected(null) }}>
        <div className="desktop-wallpaper" aria-hidden="true">
          {desktopWallpaper && desktopWallpaper !== 'original' && <div className="cms-desktop-paper" style={wallpaperStyle(content, Boolean(admin), desktopWallpaper)}/>}
          <div className="wallpaper-ident"><span>FUZZS INDUSTRIES</span><strong>WORKSTATION <b>{system.workstation.replace(/^WS[–-]/, '')}</b></strong><span>RESEARCH &amp; DEVELOPMENT DIVISION</span></div>
          <div className="wallpaper-annotation"><span>FIG. 03</span> <span>{t('NÚCLEO DE SUPERVISÃO', 'SUPERVISION CORE')}</span></div>
        </div>
        <div className={'desktop-icons' + (arranged ? ' is-arranged' : '')}>
          {desktopEntries.map(({ id }) => <button key={id} className="desktop-icon" aria-pressed={selected === id} onContextMenu={event => openContext(event, id)}
              draggable={visibleAdmin && id !== 'admin'}
              onDragStart={event => { draggingIcon.current = id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id) }}
              onDragEnd={() => { draggingIcon.current = null }}
              onDragOver={event => { if (visibleAdmin && draggingIcon.current && id !== 'admin') event.preventDefault() }}
              onDrop={event => { if (visibleAdmin) { event.preventDefault(); void placeIcon(id) } }}
              onClick={event => { setSelected(id); if (compact || coarse || event.detail === 0) launch(id) }}
              onDoubleClick={() => { if (!compact && !coarse) launch(id) }}
              onKeyDown={event => {
                if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                  event.preventDefault(); setSelected(id)
                  const rect = event.currentTarget.getBoundingClientRect()
                  setContext({ x: rect.right, y: Math.min(rect.top, innerHeight - 150), icon: id })
                }
              }}><WindowIcon id={id} size={38}/><span>{title(id)}</span></button>)}
        </div>
        {!compact && dock && system.core && (enabled('core') || visibleAdmin) && !windows.some(window => window.id === 'core' && !window.minimized) &&
          <aside className="core-dock" aria-label="CORE Assistant">
            <header><Radio size={15}/><button onClick={() => launch('core')}>CORE ASSISTANT</button><button aria-label={t('Ocultar painel do CORE', 'Hide CORE panel')} onClick={() => setDock(false)}><X size={14}/></button></header>
            <CorePanel {...coreProps} dock />
          </aside>}
        {windows.filter(window => canOpen(window.id)).map((window, layer) => <Window key={window.id} state={window} active={active === window} layer={layer + 3} compact={compact}
          locale={locale} area={area} dispatch={dispatch} onClose={() => close(window.id)}>
          <Suspense fallback={<p className="app-loading" role="status">{t('Carregando aplicativo…', 'Loading application…')}</p>}>{renderApp(window)}</Suspense>
        </Window>)}
      </main>
      {notice && <div className="cms-notice" role="status">{notice === 'logout' ? t('Não foi possível encerrar a sessão. Tente novamente.', 'Could not sign out. Try again.') : notice === 'draft' ?
        t('Não foi possível salvar a ordem do rascunho. Reabra o painel.', 'Could not save draft order. Reopen the panel.') :
        t('Aplicativo ou arquivo indisponível.', 'Application or file unavailable.')} <button onClick={() => setNotice(null)} aria-label={t('Fechar aviso', 'Dismiss notice')}><X size={14}/></button></div>}
      <footer className="taskbar" aria-label={t('Barra de tarefas', 'Taskbar')}>
        <div ref={startRegion} className="start-region">
          <button ref={startButton} className="bevel start-button" aria-expanded={startOpen} onClick={() => { setStartOpen(!startOpen); setContext(null) }}>
            <Brand size={20}/>{t('Iniciar', 'Start')}<ChevronRight size={14}/>
          </button>
          {startOpen && <nav className="start-menu" aria-label={t('Menu Iniciar', 'Start menu')}>
            <header><Brand size={23}/><strong>{system.name}</strong><span>{system.version}</span></header>
            {startEntries.map(({ id }) =>
              <button key={id} onClick={() => launch(id)}><WindowIcon id={id} size={22}/>{title(id)}</button>)}
            {visibleAdmin && <button onClick={() => launch('admin')}><Shield size={20}/>{title('admin')}</button>}
            <hr/>
            <button onClick={() => requestPower('logoff')}><LogOut size={17}/>{powerLabel('logoff')}</button>
            <button onClick={() => requestPower('restart')}><RefreshCw size={17}/>{powerLabel('restart')}</button>
            <button onClick={() => requestPower('off')}><Power size={17}/>{powerLabel('off')}</button>
          </nav>}
        </div>
        <div className="task-items">
          {windows.filter(window => canOpen(window.id)).sort((a, b) => title(a.id).localeCompare(title(b.id), locale)).map(window => <button key={window.id} className="bevel task-item" aria-pressed={window === active}
            title={title(window.id)} onClick={() => dispatch({ type: 'task', id: window.id })}>
            <WindowIcon id={window.id} size={19}/><span>{title(window.id)}</span></button>)}
        </div>
        <div className="system-tray">
          {(enabled('core') || visibleAdmin) && <button className="tray-core" aria-label={t('Abrir CORE Assistant', 'Open CORE Assistant')} onClick={() => launch('core')}><AppIcon id="core" size={24}/><span className="tray-mode">{personality}</span></button>}
          <button className="tray-settings" aria-label={t('Abrir configurações', 'Open settings')} onClick={() => launch('settings')}><Settings2 size={17}/></button>
          <time title={date} dateTime={now.toISOString()}>{time}</time>
        </div>
      </footer>
      {context && <div className="context-menu" ref={contextRegion} style={{ top: context.y, left: context.x }}>
        {visibleAdmin && <button onClick={() => launch('admin')}><Shield size={15}/>{t('Editar configuração pública', 'Edit public configuration')}</button>}
        {context.icon ? <>
          <button onClick={() => launch(context.icon!)}><FolderOpen size={15}/>{t('Abrir', 'Open')}</button>
          <button onClick={() => { setDetails(context.icon!); setContext(null) }}><CircleHelp size={15}/>{t('Propriedades', 'Properties')}</button>
        </> : <>
          <button onClick={() => {
            setContext(null); setSelected(null); setRefreshing(true); window.clearTimeout(refreshTimer.current)
            refreshTimer.current = window.setTimeout(() => setRefreshing(false), 180)
          }}><RefreshCw size={15}/>{t('Atualizar', 'Refresh')}</button>
          <button onClick={() => { setArranged(value => !value); setContext(null) }}><ArrowDownUp size={15}/>{t('Organizar ícones', 'Arrange icons')}</button>
          <button onClick={() => launch('settings')}><Monitor size={15}/>{t('Propriedades de vídeo', 'Display properties')}</button>
          <button onClick={() => { setDetails('station'); setContext(null) }}><CircleHelp size={15}/>{t('Sobre a estação', 'About this workstation')}</button>
        </>}
      </div>}
    </>}
    {modal && <dialog ref={dialog} className="system-dialog" aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); setPower(null); setDetails(null) }}>
      <header className="window-title"><Brand size={16}/><h2 id="dialog-title">{power ? powerLabel(power) : details === 'station' ? t('Sobre a estação', 'About this workstation') : title(details!)}</h2></header>
      <div className="dialog-body">
        {power ? <p>{t('Confirme a ação para esta sessão da Workstation 03.', 'Confirm this action for the Workstation 03 session.')}</p> :
          <p>{details === 'station' ? system.name + ' ' + system.version + ' · Research & Development Edition · ' + system.workstation :
            content.apps.find(app => app.id === details)?.description[locale === 'pt' ? 0 : 1] || t('Aplicativo da estação.', 'Workstation application.')}</p>}
        <div className="inline-actions">
          {power && <button className="bevel external-action" onClick={() => void runPower(power)}>{t('Confirmar', 'Confirm')}</button>}
          <button className="bevel external-action" autoFocus onClick={() => { setPower(null); setDetails(null) }}>{power ? t('Cancelar', 'Cancel') : t('Fechar', 'Close')}</button>
        </div>
      </div>
    </dialog>}
    {prefs.crt && phase !== 'off' && <div aria-hidden="true" className="crt-overlay">
      <div className="crt-scan"/><div className="crt-glass"/><div className="crt-raster"/><div className="crt-grain"/>
      <svg className="crt-bow" viewBox="0 0 1000 650" preserveAspectRatio="none" fill="none">
        <path d="M12 26Q13 13 26 12Q500 -1 974 12Q987 13 988 26Q1000 325 988 624Q987 637 974 638Q500 651 26 638Q13 637 12 624Q0 325 12 26Z"
          stroke="#07161c" strokeWidth="5" vectorEffect="non-scaling-stroke"/>
        <path d="M25 15Q500 1 975 15M14 25Q2 325 14 625" stroke="#b8d2c5" vectorEffect="non-scaling-stroke"/>
      </svg>
    </div>}
  </div>
  </ContentContext.Provider>
}
