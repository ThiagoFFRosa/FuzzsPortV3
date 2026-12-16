import { ArrowRight, Power, Radio } from 'lucide-react'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { contact, getProject, projectIds, read, say, type Locale } from './data'
import { Brand, CoreArt } from './graphics'
import type { Personality } from './session'

let resources: Promise<void> | undefined
function prepareResources() {
  resources ??= Promise.all([
    ...[600, 700].map(weight => document.fonts.load(weight + ' 28px "Barlow Condensed"').then(fonts => {
      if (!fonts.length) throw new Error('Display font unavailable')
    })),
    ...['/facility.svg', '/fuzzs.svg'].map(url => {
      const image = new Image()
      image.src = url
      return image.decode()
    }),
  ]).then(() => undefined).catch(error => {
    resources = undefined
    throw error
  })
  return resources
}

export function Boot({ locale, personality, motionEnabled, quick, manual, onReady, onFallback, onPower }: {
  locale: Locale; personality: Personality; motionEnabled: boolean; quick: boolean; manual: boolean;
  onReady: () => void; onFallback: () => void; onPower: () => void
}) {
  const [assetState, setAssets] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [stage, setStage] = useState(motionEnabled && !quick && !manual ? 'power' : 'login')
  const [dots, setDots] = useState(0)
  const [skip, setSkip] = useState(false)
  const [startedAt] = useState(() => performance.now())
  const t = (pt: string, en: string) => say(locale, pt, en)
  const duration = !motionEnabled ? 0 : quick ? 450 : 3650
  const welcome = skip || stage === 'welcome'

  useEffect(() => {
    let current = true
    const timeout = window.setTimeout(() => { if (current) setAssets('failed') }, 8500)
    prepareResources().then(() => {
      if (current) setAssets('ready')
    }, () => {
      if (current) setAssets('failed')
    }).finally(() => window.clearTimeout(timeout))
    return () => { current = false; window.clearTimeout(timeout) }
  }, [])

  useEffect(() => {
    if (manual || skip) return
    if (!motionEnabled) { setStage('welcome'); return }
    const times = [
      window.setTimeout(() => setStage('login'), quick ? 0 : 620),
      window.setTimeout(() => setStage('welcome'), quick ? 200 : 2770),
    ]
    if (!quick) {
      for (let index = 1; index <= 8; index += 1) {
        times.push(window.setTimeout(() => setDots(index), 1110 + index * 139))
      }
    }
    return () => times.forEach(window.clearTimeout)
  }, [manual, motionEnabled, quick, skip])

  useEffect(() => {
    if (assetState !== 'ready' || (manual && !skip)) return
    if (skip) { onReady(); return }
    const timeout = window.setTimeout(onReady, Math.max(0, duration - (performance.now() - startedAt)))
    return () => window.clearTimeout(timeout)
  }, [assetState, duration, manual, skip, onReady, startedAt])

  return <section className={'login-screen' + (stage === 'power' && !skip ? ' crt-power' : '')} aria-label={t('Inicialização da estação', 'Workstation startup')}>
    <div className="login-pattern" aria-hidden="true" />
    <header className="login-header"><Brand size={30} /><div>FUZZS INDUSTRIES<small>RESEARCH &amp; DEVELOPMENT DIVISION</small></div><span>WS–03 / REV 3.0</span></header>
    <LazyMotion features={domAnimation}><m.div className="login-center" initial={motionEnabled ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: motionEnabled ? .3 : 0 }}>
      <div className="login-avatar"><CoreArt personality={personality} size={105} /><span className="status-light" /></div>
      <h1>{welcome ? t('Bem-vindo', 'Welcome') : 'FUZZS'}</h1>
      {welcome ? <div className="login-indicator" role="status"><Radio size={16}/>{t('Preparando a estação…', 'Preparing workstation…')}</div> :
        <div className="login-entry"><div className="fictitious-password" aria-label={t('Credencial simulada', 'Simulated credential')}><span aria-hidden="true">{'●'.repeat(dots)}</span><i /></div>
          <button className="bevel login-enter" onClick={() => setSkip(true)} aria-label={t('Entrar na estação', 'Sign in')}><ArrowRight size={22}/></button>
        </div>}
      {assetState === 'failed' && <div role="alert" className="login-error">
        <p>{t('Falha ao preparar os recursos da estação.', 'Workstation assets could not be prepared.')}</p>
        <button className="bevel external-action" onClick={onFallback}>{t('Abrir portfólio simplificado', 'Open simplified portfolio')}</button>
      </div>}
    </m.div></LazyMotion>
    <footer className="login-footer">
      <div className="login-wordmark"><Brand size={36}/><div><strong>FUZZS OS</strong><small>Research &amp; Development Edition</small></div></div>
      <div className="login-actions"><button onClick={() => setSkip(true)}>{manual ? t('Entrar', 'Sign in') : t('Pular inicialização', 'Skip startup')}</button>
      <button className="power-icon" onClick={onPower} aria-label={t('Desligar', 'Shut down')}><Power size={19}/></button></div>
    </footer>
  </section>
}

export function Fallback({ locale, restart }: { locale: Locale; restart: () => void }) {
  const t = (pt: string, en: string) => say(locale, pt, en)
  return <main className="fallback-page document">
    <Brand size={36}/><h1>Thiago Felipe Ferreira Rosa</h1>
    <p>{t('Engenharia de software e produtos digitais', 'Software engineering and digital products')}</p>
    <h2>{t('Projetos', 'Projects')}</h2>
    <ul>{projectIds.map(id => {
      const project = getProject(id)
      return <li key={id}>{project.link ? <a href={project.link}>{project.name}</a> : <strong>{project.name}</strong>} · {read(locale, project.blurb)}</li>
    })}</ul>
    <p><a href={'mailto:' + contact.email}>{contact.email}</a> · <a href={contact.github}>GitHub</a></p>
    <button className="bevel external-action" onClick={restart}>{t('Tentar iniciar a estação novamente', 'Try starting the workstation again')}</button>
  </main>
}
