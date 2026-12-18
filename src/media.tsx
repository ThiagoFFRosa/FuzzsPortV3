import { Film, FolderOpen, LibraryBig, Maximize, Minimize, Music2, Pause, Play, Square, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { say, type Locale } from './data'
import { mediaLibrary, type LibraryVideo } from './media-library'
import { assetUrl, useContent } from './cms'
import { readObject } from './recreation'
import { writeStorage } from './session'
import './media.css'

const settingsKey = 'fuzzs.media.v1'
type Selection = { key: number; name: string } & ({ file: File } | { clip: LibraryVideo })
type PlayerIssue = 'unsupported' | 'network' | 'playback' | 'fullscreen'
type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitSupportsFullscreen?: boolean }

function settingsFromStorage() {
  const stored = readObject(settingsKey)
  const volume = typeof stored.volume === 'number' && Number.isFinite(stored.volume) ? Math.max(0, Math.min(1, stored.volume)) : .75
  return { volume, muted: stored.muted === true, playInBackground: stored.playInBackground === true }
}

function displayTime(value: number) {
  const seconds = Math.floor(Number.isFinite(value) && value > 0 ? value : 0)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const label = String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  return hours ? hours + ':' + label : label
}

export default function MediaPlayer({ locale, background, openId }: { locale: Locale; background: boolean; openId?: string }) {
  const { content, privateView } = useContent()
  const [settings, setSettings] = useState(settingsFromStorage)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [position, setPosition] = useState(0)
  const [issue, setIssue] = useState<PlayerIssue | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const player = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const video = useRef<FullscreenVideo>(null)
  const serial = useRef(0)
  const t = (pt: string, en: string) => say(locale, pt, en)
  const ownedFiles = content.files.filter(file => file.kind === 'video' || file.kind === 'audio')
  const library: LibraryVideo[] = [...mediaLibrary, ...ownedFiles.map(item => ({
    id: item.id, title: item.name, path: assetUrl(item, privateView), kind: item.kind as 'video' | 'audio',
    category: item.kind === 'audio' ? t('Áudio', 'Audio') : t('Vídeo', 'Video'),
  }))]
  const openClip = openId ? library.find(clip => clip.id === openId) : undefined
  const audio = Boolean(selection && ('clip' in selection ? selection.clip.kind === 'audio' :
    selection.file.type.startsWith('audio/') || /\.(mp3|wav|ogg)$/i.test(selection.name)))

  useEffect(() => {
    writeStorage(settingsKey, JSON.stringify(settings))
  }, [settings])

  const clipPath = openClip?.path
  const clipTitle = openClip?.title
  const clipKind = openClip?.kind
  useEffect(() => {
    if (openId && clipPath && clipTitle) choose({ clip: { id: openId, title: clipTitle, path: clipPath, kind: clipKind, category: '' } })
  }, [openId, clipPath, clipTitle, clipKind])

  useEffect(() => {
    const element = video.current
    if (!selection || !element) return
    const objectUrl = 'file' in selection ? URL.createObjectURL(selection.file) : null
    element.src = 'clip' in selection ? selection.clip.path : objectUrl!
    return () => {
      element.pause()
      element.removeAttribute('src')
      element.load()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [selection])

  useEffect(() => {
    if (!video.current) return
    video.current.volume = settings.volume
    video.current.muted = settings.muted
  }, [selection, settings.volume, settings.muted])

  useEffect(() => {
    if (background && !settings.playInBackground) video.current?.pause()
  }, [background, settings.playInBackground])

  useEffect(() => {
    const element = player.current
    const changed = () => setFullscreen(document.fullscreenElement === element)
    document.addEventListener('fullscreenchange', changed)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      if (element && document.fullscreenElement === element) void document.exitFullscreen().catch(() => undefined)
    }
  }, [])

  function choose(source: { file: File } | { clip: LibraryVideo }) {
    setIssue(null)
    setPlaying(false)
    setDuration(0)
    setPosition(0)
    setLibraryOpen(false)
    serial.current += 1
    setSelection({ ...source, key: serial.current, name: 'file' in source ? source.file.name : source.clip.title })
  }

  async function play() {
    const element = video.current
    if (!element) return
    if (issue === 'fullscreen') setIssue(null)
    try {
      await element.play()
    } catch (error) {
      if (element !== video.current || (error instanceof DOMException && error.name === 'AbortError')) return
      setIssue(error instanceof DOMException && error.name === 'NotSupportedError' ? 'unsupported' : 'playback')
    }
  }

  function stop() {
    const element = video.current
    if (!element) return
    element.pause()
    if (element.readyState >= 1) element.currentTime = 0
    setPosition(0)
  }

  async function toggleFullscreen() {
    const area = player.current
    const element = video.current
    if (!area || !element) return
    try {
      if (document.fullscreenElement === area) await document.exitFullscreen()
      else if (document.fullscreenEnabled && typeof area.requestFullscreen === 'function') await area.requestFullscreen()
      else if (element.webkitSupportsFullscreen && element.webkitEnterFullscreen) element.webkitEnterFullscreen()
      else { setIssue('fullscreen'); return }
      if (issue === 'fullscreen') setIssue(null)
    } catch {
      setIssue('fullscreen')
    }
  }

  const issueText = issue === 'unsupported' ? t('Não foi possível decodificar este vídeo. Tente um MP4 ou WebM compatível com o navegador.', 'This video could not be decoded. Try an MP4 or WebM supported by your browser.') :
    issue === 'network' ? t('O arquivo está indisponível. Selecione outro vídeo.', 'The file is unavailable. Select another video.') :
    issue === 'fullscreen' ? t('A tela cheia está indisponível neste navegador.', 'Fullscreen is unavailable in this browser.') :
    t('A reprodução falhou. Tente novamente ou abra outro arquivo.', 'Playback failed. Try again or open another file.')

  return <div ref={player} className="media-player">
    <div className="media-toolbar">
      <button className="bevel" onClick={() => file.current?.click()}><FolderOpen size={17}/>{t('Abrir arquivo', 'Open file')}</button>
      <button className="bevel" aria-expanded={libraryOpen} aria-controls="media-library" onClick={() => setLibraryOpen(value => !value)}><LibraryBig size={16}/>{t('Biblioteca', 'Library')}</button>
      <input className="sr-only" type="file" ref={file} tabIndex={-1} aria-label={t('Selecionar vídeo local', 'Choose local video')}
        accept="video/*,audio/*,.mp4,.webm,.mp3,.wav,.ogg" onChange={event => {
          const chosen = event.currentTarget.files?.[0]
          if (chosen) choose({ file: chosen })
          event.currentTarget.value = ''
        }}/>
      <label className="media-background"><input type="checkbox" checked={settings.playInBackground}
        onChange={event => setSettings({ ...settings, playInBackground: event.target.checked })}/>
        {t('Reproduzir minimizado', 'Play while minimized')}</label>
    </div>
    <div className="media-stage">
      {selection && <video ref={video} key={selection.key} preload="metadata" playsInline
        aria-label={selection.name} poster={'clip' in selection ? selection.clip.thumbnail : undefined}
        onDurationChange={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onLoadedMetadata={event => setPosition(event.currentTarget.currentTime)}
        onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={event => {
          const code = event.currentTarget.error?.code
          if (code === 1 || !code) return
          setPlaying(false)
          setIssue(code === 2 ? 'network' : 'unsupported')
        }}/>}
      {audio && <div className="cms-audio-indicator" aria-label={t('Modo de áudio', 'Audio mode')}><Music2 size={40}/></div>}
      {libraryOpen && <section className="media-library" id="media-library" aria-label={t('Biblioteca de vídeos', 'Video library')}>
        <header><Film size={17}/><strong>{t('Biblioteca de vídeos', 'Video library')}</strong>
          <button className="bevel" aria-label={t('Fechar biblioteca', 'Close library')} onClick={() => setLibraryOpen(false)}><X size={15}/></button>
        </header>
        {library.length ? <ul>{library.map(clip => <li key={clip.id}>
          <button className="bevel" onClick={() => choose({ clip })}>
            {clip.thumbnail ? <img src={clip.thumbnail} alt="" loading="lazy"/> : clip.kind === 'audio' ? <Music2 size={25}/> : <Film size={25}/>}
            <span><strong>{clip.title}</strong><small>{clip.category}</small>{clip.description && <span>{clip.description}</span>}</span>
          </button>
        </li>)}</ul> : <p>{t('Nenhum vídeo cadastrado. Use Abrir arquivo para reproduzir um vídeo do seu dispositivo.', 'The library is empty. Use Open file to play a video from your device.')}</p>}
      </section>}
      {issue && !libraryOpen && <p className="media-error" role="alert">{issueText}</p>}
    </div>
    <div className="media-console">
      <div className="media-file-name"><Film size={15}/><span title={selection?.name}>{selection?.name ?? t('Nenhum arquivo selecionado', 'No file selected')}</span></div>
      <div className="media-timeline">
        <output aria-label={t('Tempo atual', 'Elapsed time')}>{displayTime(position)}</output>
        <input type="range" aria-label={t('Posição do vídeo', 'Video position')} min="0" max={duration || 1} step=".01"
          value={Math.min(position, duration)} disabled={!duration} onChange={event => {
            if (!video.current || !duration) return
            const time = Number(event.target.value)
            video.current.currentTime = time
            setPosition(time)
          }}/>
        <output aria-label={t('Duração total', 'Total duration')}>{displayTime(duration)}</output>
      </div>
      <div className="media-controls">
        <div className="media-transport">
          <button className="bevel" aria-label={t('Reproduzir', 'Play')} disabled={!selection || playing} onClick={() => void play()}><Play size={17}/></button>
          <button className="bevel" aria-label={t('Pausar vídeo', 'Pause video')} disabled={!playing} onClick={() => video.current?.pause()}><Pause size={17}/></button>
          <button className="bevel" aria-label={t('Parar vídeo', 'Stop video')} disabled={!selection} onClick={stop}><Square size={15}/></button>
        </div>
        <div className="media-volume">
          <button className="bevel" aria-label={settings.muted ? t('Reativar som', 'Unmute') : t('Silenciar', 'Mute')} aria-pressed={settings.muted}
            onClick={() => setSettings({ ...settings, muted: !settings.muted })}>{settings.muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
          <input type="range" min="0" max="100" aria-label={t('Volume', 'Volume')} value={Math.round(settings.volume * 100)}
            onChange={event => setSettings({ ...settings, volume: Number(event.target.value) / 100 })}/>
          <button className="bevel" aria-label={fullscreen ? t('Sair da tela cheia', 'Exit fullscreen') : t('Tela cheia', 'Fullscreen')}
            disabled={!selection} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={17}/> : <Maximize size={17}/>}</button>
        </div>
      </div>
    </div>
  </div>
}
