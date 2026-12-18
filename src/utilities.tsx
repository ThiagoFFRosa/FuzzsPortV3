import { ArrowUpRight, AtSign, Copy, Github, Radio, RotateCcw, Send } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { contact, say, type Locale, type WindowId } from './data'
import { useContent } from './cms'
import { AppIcon, CoreArt } from './graphics'
import { defaults, effects, presets, type Effect, type Personality, type Preferences, type Preset } from './session'

export function About({ locale }: { locale: Locale }) {
  const t = (pt: string, en: string) => say(locale, pt, en)
  return <article className="document">
    <header className="document-heading"><AppIcon id="about" size={52}/><div><h3>Thiago Felipe Ferreira Rosa</h3><p>{t('Engenharia de software e produtos digitais', 'Software Engineering & Digital Products')}</p></div></header>
    <dl className="record-data"><dt>{t('Documento', 'Document')}</dt><dd>{t('Registro de pesquisador', 'Personnel record')}</dd>
    <dt>{t('Área acadêmica', 'Academic field')}</dt><dd>{t('Engenharia de Computação', 'Computer Engineering')}</dd></dl>
    <p>{t('Desenvolvo software e produtos digitais com interesse em automação, desenvolvimento full stack, inteligência artificial e infraestrutura.', 'I develop software and digital products with interests in automation, full-stack development, artificial intelligence and infrastructure.')}</p>
    <h4>{t('Áreas de interesse', 'Areas of interest')}</h4>
    <ul><li>{t('Engenharia de software e produto', 'Software and product engineering')}</li><li>{t('Automação e desenvolvimento full stack', 'Automation and full-stack development')}</li><li>{t('Inteligência artificial e infraestrutura', 'Artificial intelligence and infrastructure')}</li></ul>
  </article>
}

export function Contact({ locale }: { locale: Locale }) {
  const [result, setResult] = useState<'idle' | 'copied' | 'failed'>('idle')
  const t = (pt: string, en: string) => say(locale, pt, en)
  async function copy() {
    try {
      await navigator.clipboard.writeText(contact.email)
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }
  return <article className="document contact">
    <header className="document-heading"><AppIcon id="contact" size={54} /><div><h3>FUZZS Communications</h3><p>{t('Canal de contato profissional', 'Professional contact channel')}</p></div></header>
    <div className="contact-address"><AtSign size={16} /><a href={'mailto:' + contact.email}>{contact.email}</a></div>
    <div className="inline-actions">
      <a className="bevel external-action" href={'mailto:' + contact.email}><Send size={15} />{t('Abrir e-mail', 'Compose email')}</a>
      <button className="bevel external-action" onClick={copy}><Copy size={15} />{t('Copiar endereço', 'Copy address')}</button>
      <a className="bevel external-action" href={contact.github} target="_blank" rel="noreferrer"><Github size={15} />GitHub<ArrowUpRight size={14} /></a>
    </div>
    <p role="status">{result === 'copied' ? t('Endereço copiado.', 'Address copied.') : result === 'failed' ? t('Selecione o endereço acima para copiar manualmente.', 'Select the address above to copy it manually.') : ''}</p>
  </article>
}

export function Recycle({ locale }: { locale: Locale }) {
  const t = (pt: string, en: string) => say(locale, pt, en)
  return <article className="document">
    <header className="document-heading"><AppIcon id="recycle" size={49}/><div><h3>{t('Arquivo de manutenção', 'Maintenance archive')}</h3><p>{t('Registros desativados da estação', 'Decommissioned workstation records')}</p></div></header>
    <details className="archive-file"><summary>FuzzyLogicV2 · {t('Instalação desativada', 'Decommissioned facility')}</summary><p>{t('A antiga fábrica tridimensional deu lugar à estação de trabalho FUZZS OS.', 'The original 3D factory gave way to the FUZZS OS workstation.')} <a href="https://github.com/ThiagoFFRosa/FuzzyLogicV2" target="_blank" rel="noreferrer">{t('Repositório do V2', 'V2 repository')}</a></p></details>
    <details className="archive-file"><summary>maintenance.log</summary><p>FACILITY STATUS: OPERATIONAL<br />MAINTENANCE STATUS: QUESTIONABLE</p></details>
  </article>
}

export function Terminal({ locale, personality, launch, setPersonality, restart }: {
  locale: Locale; personality: Personality; launch: (id: WindowId) => void;
  setPersonality: (value: Personality) => void; restart: () => void
}) {
  const { content } = useContent()
  const [lines, setLines] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [cursor, setCursor] = useState<number | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const t = (pt: string, en: string) => say(locale, pt, en)
  const prompt = 'C:\\FUZZS>'
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = end.current?.offsetTop ?? scroller.current.scrollHeight
  }, [lines])

  function submit(event: FormEvent) {
    event.preventDefault()
    const command = input.trim().toLowerCase()
    if (!command) return
    setHistory(items => [...items.slice(-99), input])
    setInput('')
    setCursor(null)
    if (command === 'clear') { setLines([]); return }
    let response: string
    switch (command) {
      case 'help': response = 'help  clear  dir  ls  projects  about  contact  status  whoami  version  date  time  core  blue  amber  reboot'; break
      case 'dir':
      case 'ls': response = 'Projects · Research · Personnel · System · Archive'; break
      case 'projects': launch('projects'); response = content.apps.some(app => app.id === 'projects' && app.enabled)
        ? content.projects.map(project => project.name).join(' · ') : t('Aplicativo indisponível.', 'Application unavailable.'); break
      case 'about': launch('about'); response = content.apps.some(app => app.id === 'about' && app.enabled)
        ? content.profile.name : t('Aplicativo indisponível.', 'Application unavailable.'); break
      case 'contact': launch('contact'); response = contact.email; break
      case 'status': response = 'FACILITY STATUS: OPERATIONAL / MAINTENANCE STATUS: QUESTIONABLE'; break
      case 'whoami': response = 'FUZZS · WORKSTATION 03'; break
      case 'version': response = 'FUZZS OS 3.0 · Research & Development Edition'; break
      case 'date': response = new Date().toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en'); break
      case 'time': response = new Date().toLocaleTimeString(locale === 'pt' ? 'pt-BR' : 'en'); break
      case 'core': launch('core'); response = 'CORE / ' + personality; break
      case 'blue': setPersonality('BLUE'); response = 'CORE / BLUE'; break
      case 'amber': setPersonality('AMBER'); response = 'CORE / AMBER'; break
      case 'reboot': restart(); response = t('Confirme a reinicialização.', 'Confirm restart.'); break
      default: response = t('Comando desconhecido. Digite help.', 'Unknown command. Type help.')
    }
    setLines(items => [...items.slice(-398), prompt + ' ' + input, response])
  }

  return <div ref={scroller} className="terminal-screen">
    <p>FUZZS OS [Version 3.0]<br />Research &amp; Development Workstation</p>
    <p>{t('Digite help para ver os comandos disponíveis.', 'Type help to see available commands.')}</p>
    <div role="log" aria-label={t('Saída de comandos', 'Command output')}>{lines.map((line, index) => <div key={index}>{line}</div>)}</div>
    <form onSubmit={submit}><label htmlFor="terminal-command">{prompt}</label>
      <input id="terminal-command" aria-label={t('Comando do terminal', 'Terminal command')} value={input} autoComplete="off" spellCheck={false}
        onChange={event => setInput(event.target.value)} onKeyDown={event => {
          if (!history.length || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
          event.preventDefault()
          const next = Math.max(0, Math.min(history.length, (cursor ?? history.length) + (event.key === 'ArrowUp' ? -1 : 1)))
          setCursor(next)
          setInput(history[next] ?? '')
        }} />
      <button type="submit" className="sr-only">{t('Executar', 'Run')}</button>
    </form>
    <div ref={end} />
  </div>
}

const effectLabels: Record<Effect, [string, string]> = {
  curvature: ['Curvatura', 'Curvature'],
  scanlines: ['Linhas de varredura', 'Scanlines'],
  vignette: ['Vinheta', 'Vignette'],
  chromatic: ['Aberração cromática', 'Chromatic aberration'],
  reflection: ['Reflexos', 'Reflection'],
  glow: ['Brilho de fósforo', 'Phosphor glow'],
  noise: ['Ruído', 'Noise'],
}

export function Settings({ prefs, update, wallpaper, chooseWallpaper }: {
  prefs: Preferences; update: (patch: Partial<Preferences>) => void;
  wallpaper?: string | null; chooseWallpaper?: (value: string | null) => void;
}) {
  const { content } = useContent()
  const [tab, setTab] = useState<'display' | 'effects' | 'core' | 'access'>('display')
  const t = (pt: string, en: string) => say(prefs.locale, pt, en)
  const tabs = { display: t('Aparência', 'Appearance'), effects: t('Efeitos CRT', 'CRT effects'), core: 'CORE', access: t('Acessibilidade e idioma', 'Accessibility & language') }
  return <div className="settings">
    <nav className="settings-tabs" aria-label={t('Painéis de configuração', 'Settings panels')}>
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key => <button className="bevel" key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{tabs[key]}</button>)}
    </nav>
    <div className="settings-panel">
      {tab === 'display' && <><h3>{t('Papel de parede', 'Wallpaper')}</h3><div className="wallpaper-options">
        {(['schematic', 'graphite', 'signal'] as const).map(value => <button key={value} className="bevel" disabled={!content.system.visitorWallpapers} aria-pressed={!wallpaper && prefs.wallpaper === value} onClick={() => { chooseWallpaper?.(null); update({ wallpaper: value }) }}>
          <span className={'wallpaper-swatch wallpaper-' + value} />{value === 'schematic' ? t('Planta técnica', 'Schematic') : value === 'graphite' ? t('Grafite', 'Graphite') : t('Sinal', 'Signal')}
        </button>)}
      </div>{content.system.visitorWallpapers && chooseWallpaper && content.wallpapers.length > 0 && <label className="cms-choice">
        {t('Biblioteca de wallpapers', 'Wallpaper library')} <select value={wallpaper ?? ''} onChange={event => chooseWallpaper(event.target.value || null)}>
          <option value="">{t('Original', 'Original')}</option>
          {content.wallpapers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}</>}
      {tab === 'effects' && <><div className="settings-line"><label><input type="checkbox" checked={prefs.crt} onChange={event => update({ crt: event.target.checked, intensity: prefs.intensity || defaults.intensity })} /> {t('Ativar CRT', 'Enable CRT')}</label>
        <div className="presets" aria-label={t('Presets de vídeo', 'Display presets')}>{(Object.keys(presets) as Preset[]).map(preset => <button key={preset} className="bevel" aria-pressed={prefs.crt === presets[preset].crt && prefs.intensity === presets[preset].intensity && effects.every(effect => prefs.effects[effect] === presets[preset].effects[effect])} onClick={() => update(presets[preset])}>{preset}</button>)}</div>
      </div>
        <label className="effect-row"><span>{t('Intensidade geral', 'Overall intensity')}</span><input type="range" min="0" max="100" value={prefs.intensity} onChange={event => update({ intensity: Number(event.target.value) })} /><output>{prefs.intensity}%</output></label>
        {effects.map(effect => <label className="effect-row" key={effect}><span>{t(...effectLabels[effect])}</span><input type="range" min="0" max="100" value={prefs.effects[effect]} onChange={event => update({ effects: { ...prefs.effects, [effect]: Number(event.target.value) } })} /><output>{prefs.effects[effect]}%</output></label>)}
      </>}
      {tab === 'core' && <><h3>{t('Personalidade do assistente', 'Assistant personality')}</h3><div className="core-choice">
        {(['BLUE', 'AMBER'] as const).map(value => <button key={value} className="bevel" aria-pressed={prefs.personality === value} onClick={() => update({ personality: value })}><CoreArt size={66} personality={value} /><strong>{value}</strong></button>)}
      </div></>}
      {tab === 'access' && <div className="settings-access">
        <label><input type="checkbox" checked={prefs.animations} onChange={event => update({ animations: event.target.checked })} /> {t('Ativar animações', 'Enable animations')}</label>
        <label><input type="checkbox" checked={prefs.quickBoot} onChange={event => update({ quickBoot: event.target.checked })} /> {t('Inicialização rápida em novas visitas', 'Quick boot on returning visits')}</label>
        <label>{t('Idioma', 'Language')} <select value={prefs.locale} onChange={event => update({ locale: event.target.value === 'en' ? 'en' : 'pt' })}><option value="pt">Português (Brasil)</option><option value="en">English</option></select></label>
      </div>}
    </div>
    <footer className="settings-footer"><button className="bevel external-action" onClick={() => update(defaults)}><RotateCcw size={14} />{t('Restaurar padrões', 'Restore defaults')}</button></footer>
  </div>
}

export function CorePanel({ personality, angry, tracking, message, onPoke, onToggle, locale, dock = false }: {
  personality: Personality; angry: boolean; tracking: boolean; message: string; onPoke: () => void; onToggle: () => void; locale: Locale; dock?: boolean
}) {
  return <div className={'core-panel' + (dock ? ' core-panel-dock' : '')}>
    <div className="core-display">
      <button aria-label={say(locale, 'Interagir com o CORE', 'Interact with CORE')} className="core-poke" onClick={onPoke}><CoreArt size={dock ? 94 : 148} personality={personality} angry={angry} tracking={tracking} /></button>
      <div className="core-display-status"><Radio size={13} /> {angry ? 'COOLDOWN' : 'ONLINE'}</div>
    </div>
    <p aria-live="polite">{message}</p>
    <button className="bevel core-mode" onClick={onToggle} aria-label={say(locale, 'Alternar personalidade do CORE', 'Toggle CORE personality')}><span className="status-light" />{personality}<RotateCcw size={12} /></button>
  </div>
}
