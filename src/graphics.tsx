import { Activity, Blocks, CarFront, File, FlaskConical, SlidersHorizontal } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { getProject, isProject, type WindowId } from './data'
import type { Personality } from './session'

export function Brand({ size = 30 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 44 44" fill="currentColor" aria-hidden="true">
    <path d="M4 4h36L29 15H15v5h15L19 31h-4v9H4z" />
    <path d="M34 21h6v19H21z" opacity=".61" />
  </svg>
}

export function Folder({ size = 40, open = false }: { size?: number; open?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path d="M4 11h15l5 5h19v25H4z" fill="#fff0b0" stroke="#564719" strokeWidth="1.4" />
    <path d="M6 19h35v19H6z" fill="#dba952" />
    <path d={open ? 'M9 23h37l-6 18H4z' : 'M4 22h39v19H4z'} fill="#ebbe66" stroke="#6f5424" strokeWidth="1.2" />
    <path d="M8 24h31M7 39h33" stroke="#fff0b4" strokeWidth="1.5" />
    <path d="M10 29h11M10 32h8" stroke="#86662e" strokeWidth="1"/>
  </svg>
}

export function AppIcon({ id, size = 40 }: { id: WindowId; size?: number }) {
  if (isProject(id)) {
    const { mark, color } = getProject(id)
    const Glyph = { activity: Activity, car: CarFront, sliders: SlidersHorizontal, blocks: Blocks, flask: FlaskConical, document: File }[mark]
    return <span className="project-icon" aria-hidden="true" style={{ width: size, height: size, backgroundColor: color }}><Glyph size={size * .59} strokeWidth={1.8} /></span>
  }
  if (id === 'projects' || id === 'games') return <Folder size={size} open={id === 'projects'} />
  if (id === 'core') return <CoreArt size={size} />
  if (id === 'admin') return <AppIcon id="settings" size={size}/>
  if (id.startsWith('asset:') || id.startsWith('project:')) return <Folder size={size}/>
  const shape = {
    computer: <><path d="M5 5h37v28H5z" fill="#b5b8a8"/><path d="M9 9h29v19H9z" fill="#205b67"/><path d="M11 11h25v3H11z" fill="#59968e"/><path d="M16 33h14v6H16zM10 39h28v4H10z" fill="#d6ceb2"/><path d="M30 30h7" stroke="#5bbcad"/><path d="M13 21h6m-6 3h12" stroke="#a4d3c4"/></>,
    about: <><path d="M7 10h32v32H7z" fill="#bd8a46"/><path d="M12 5h28v33H12z" fill="#eee0aa"/><path d="M17 12h11v13H17z" fill="#768f8c"/><path d="M20 17c0-4 5-4 5 0s-5 4-5 0zm-1 6c0-3 7-3 7 0" stroke="#dce6d0"/><path d="M17 29h17m-17 4h14m-3-19h7m-7 6h7" stroke="#857144"/></>,
    contact: <><path d="M5 11h38v27H5z" fill="#dfdbc0"/><path d="m5 37 14-13m24 13L29 24" stroke="#829b96"/><path d="m5 12 19 16 19-16z" fill="#e8e3cd"/><path d="M30 11h12v9H30z" fill="#80aeb2"/></>,
    terminal: <><path d="M4 8h40v33H4z" fill="#a9b4ac"/><path d="M8 15h32v22H8z" fill="#172d2c"/><path d="M8 12h24" stroke="#edf4d8"/><path d="m12 20 6 4-6 4m9 1h9" fill="none" stroke="#9cddb0" strokeWidth="2"/></>,
    settings: <><path d="m19 5 10 0 2 7 6-2 6 7-4 6 4 6-6 8-7-2-2 7H18l-2-7-7 2-5-8 4-6-4-6 6-7 7 2z" fill="#adbeac"/><circle cx="24" cy="24" r="9" fill="#34666a"/><circle cx="24" cy="24" r="4" fill="#e1e6c7"/></>,
    recycle: <><path d="m11 15 4 26h18l4-26z" fill="#a4b5ac"/><path d="M8 12h32v5H8zM17 8h14v4H17z" fill="#dce5ce"/><path d="M18 21l2 15m10-15-2 15m-4-15v15" stroke="#54766f"/></>,
    mines: <><path d="M5 5h38v38H5z" fill="#babca9"/><path d="M8 8h31v31H8z" fill="#e5e7cf"/><path d="M24 13v22m-11-11h22m-19-8 16 16m0-16L16 32" stroke="#354744" strokeWidth="2.6"/><circle cx="24" cy="24" r="8" fill="#354744"/><circle cx="21" cy="21" r="2" fill="#e5e7cf"/></>,
    snake: <><path d="M4 7h40v34H4z" fill="#aab8a9"/><path d="M8 11h32v25H8z" fill="#1e3734"/><path d="M29 18H16v11h17" fill="none" stroke="#a9d78d" strokeWidth="4" strokeLinecap="square"/><path d="M34 17h3v3h-3z" fill="#e0b874" stroke="none"/></>,
    media: <><path d="M4 6h40v36H4z" fill="#adbdad"/><path d="M8 10h32v21H8z" fill="#233f45"/><path d="m20 14 10 6.5L20 27z" fill="#a5d8d1" stroke="none"/><path d="M9 36h18m5 0h6" stroke="#395f5a" strokeWidth="2"/><path d="M10 12h7" stroke="#7da8a6"/></>,
  }[id as Exclude<import('./data').AppId, 'projects' | 'games' | 'core'>]
  return <svg width={size} height={size} viewBox="0 0 48 48" stroke="#394843" strokeWidth="1.35" strokeLinejoin="round" aria-hidden="true">{shape}</svg>
}

export function CoreArt({ size = 110, personality = 'BLUE', angry = false, tracking = false }: {
  size?: number; personality?: Personality; angry?: boolean; tracking?: boolean
}) {
  const id = useId()
  const svg = useRef<SVGSVGElement>(null)
  const lens = useRef<SVGGElement>(null)

  useEffect(() => {
    if (!tracking) return
    let frame = 0
    let bounds: DOMRect | undefined
    const update = () => { bounds = svg.current?.getBoundingClientRect() }
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        update()
        if (!bounds || !lens.current) return
        const x = (event.clientX - bounds.x - bounds.width / 2) / 90
        const y = (event.clientY - bounds.y - bounds.height / 2) / 90
        lens.current.setAttribute('transform', 'translate(' + Math.max(-9, Math.min(9, x)) + ' ' + Math.max(-6, Math.min(6, y)) + ')')
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      lens.current?.removeAttribute('transform')
    }
  }, [tracking])

  const light = angry ? '#ff6d53' : personality === 'BLUE' ? '#74edfc' : '#ffb553'
  return <svg ref={svg} width={size} height={size} viewBox="0 0 128 128" className={tracking ? 'core-art is-tracking' : 'core-art'} aria-hidden="true" style={{ color: light }}>
    <defs>
      <linearGradient id={id + 'shell'} x2=".72" y2="1"><stop stopColor="#f1ead5"/><stop offset=".6" stopColor="#abb1a1"/><stop offset="1" stopColor="#6a7a73"/></linearGradient>
      <radialGradient id={id + 'lens'}><stop stopColor="#f5fcf1"/><stop offset=".23" stopColor={light}/><stop offset=".66" stopColor={light} stopOpacity=".66"/><stop offset="1" stopColor="#152a2e"/></radialGradient>
    </defs>
    <path d="M19 39H9l-5 9v31l7 10h10m88-50h10l5 9v31l-7 10h-10" fill="#83938c" stroke="#263638" strokeWidth="3" />
    <path d="M24 30 45 14h38l21 16 12 34-12 34-21 16H45L24 98 12 64Z" fill={'url(#' + id + 'shell)'} stroke="#263638" strokeWidth="3" />
    <path d="M25 30 42 20h44l18 12m-82 66 22 10h40l18-12M23 44l10 3m-13 6 10 3m77-12-10 3m12 6-10 3M48 24h32m-29 81h26" fill="none" stroke="#4f6560" strokeWidth="1.5" />
    <circle cx="64" cy="64" r="39" fill="#304348" stroke="#ebead1" strokeWidth="3"/>
    <circle cx="64" cy="64" r="33" fill="#13272c" stroke="#748d88" strokeWidth="3" strokeDasharray="14 3 4 3"/>
    <circle cx="64" cy="64" r="27" fill="#263b40" stroke="#0b1e24" strokeWidth="3"/>
    <circle cx="64" cy="64" r="24" fill="none" stroke="currentColor" strokeWidth="1" opacity=".4"/>
    <g ref={lens}>
      <g className="core-iris">
        <circle cx="64" cy="64" r="20" fill={'url(#' + id + 'lens)'} stroke="currentColor"/>
        <circle cx="64" cy="64" r="12" fill="none" stroke="currentColor" strokeDasharray="2 3"/>
        <circle cx="64" cy="64" r="6" fill="#19333b"/>
        <path d="M58 53h6m-9 3v4" stroke="white" strokeWidth="1.6" strokeLinecap="round" opacity=".85" />
      </g>
    </g>
    <circle cx="38" cy="26" r="2" fill="#273a3c"/><circle cx="90" cy="26" r="2" fill="#273a3c"/>
    <path d="M48 98h7m3 0h4m4 0h12" stroke="currentColor" strokeWidth="1.8"/>
  </svg>
}
