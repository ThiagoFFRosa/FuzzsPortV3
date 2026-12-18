import { Maximize2, Minus, PanelsTopLeft, X } from 'lucide-react'
import { useEffect, useRef, type Dispatch, type PointerEvent, type PropsWithChildren, type RefObject } from 'react'
import { say, type Locale } from './data'
import { useContent, WindowIcon, workspaceTitle } from './cms'
import type { Frame, WindowAction, WindowState } from './session'

const handles = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const
type Handle = typeof handles[number] | 'move'

export function Window({ children, state, active, layer, compact, locale, area, dispatch, onClose }: PropsWithChildren<{
  state: WindowState; active: boolean; layer: number; compact: boolean; locale: Locale;
  area: RefObject<HTMLElement | null>; dispatch: Dispatch<WindowAction>; onClose: () => void
}>) {
  const { id, frame, minimized, maximized } = state
  const { content } = useContent()
  const title = workspaceTitle(content, locale, id)
  const drag = useRef<{ x: number; y: number; frame: Frame; handle: Handle } | null>(null)
  const windowRef = useRef<HTMLElement>(null)
  const maximizedOnScreen = maximized || compact

  useEffect(() => {
    if (active && windowRef.current && !windowRef.current.contains(document.activeElement)) {
      windowRef.current.focus({ preventScroll: true })
    }
  }, [active])

  function begin(event: PointerEvent<HTMLElement>, handle: Handle) {
    if (event.button !== 0 || maximizedOnScreen || (event.target as HTMLElement).closest('button')) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, frame, handle }
    dispatch({ type: 'focus', id })
  }

  function move(event: PointerEvent<HTMLElement>) {
    if (!drag.current || !area.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const bounds = { width: area.current.clientWidth, height: area.current.clientHeight }
    const { handle, x, y, frame: origin } = drag.current
    const dx = event.clientX - x
    const dy = event.clientY - y
    const next = { ...origin }
    if (handle === 'move') {
      next.x += dx
      next.y += dy
    } else {
      const minWidth = Math.min(320, bounds.width)
      const minHeight = Math.min(210, bounds.height)
      if (handle.includes('w')) {
        next.x = Math.max(0, Math.min(origin.x + dx, origin.x + origin.width - minWidth))
        next.width = origin.x + origin.width - next.x
      }
      if (handle.includes('n')) {
        next.y = Math.max(0, Math.min(origin.y + dy, origin.y + origin.height - minHeight))
        next.height = origin.y + origin.height - next.y
      }
      if (handle.includes('e')) next.width = Math.max(minWidth, Math.min(origin.width + dx, bounds.width - origin.x))
      if (handle.includes('s')) next.height = Math.max(minHeight, Math.min(origin.height + dy, bounds.height - origin.y))
    }
    dispatch({ type: 'frame', id, bounds, frame: next })
  }

  const stop = () => { drag.current = null }
  const toggle = () => dispatch({ type: 'maximize', id })
  return <section
    ref={windowRef} tabIndex={-1} aria-label={title} hidden={minimized || (compact && !active)}
    className={'os-window' + (active ? ' is-active' : '') + (maximizedOnScreen ? ' is-maximized' : '')}
    style={maximizedOnScreen ? { zIndex: layer } : { left: frame.x, top: frame.y, width: frame.width, height: frame.height, zIndex: layer }}
    onPointerDown={() => dispatch({ type: 'focus', id })}
    onFocus={() => dispatch({ type: 'focus', id })}
  >
    <header className="window-title" onPointerDown={event => begin(event, 'move')} onPointerMove={move} onLostPointerCapture={stop}
      onDoubleClick={event => { if (!compact && !(event.target as HTMLElement).closest('button')) toggle() }}>
      <WindowIcon id={id} size={19} /><h2>{title}</h2>
      <div className="window-controls">
        <button type="button" aria-label={say(locale, 'Minimizar', 'Minimize')} onClick={() => dispatch({ type: 'minimize', id })}><Minus size={15} /></button>
        {!compact && <button type="button" aria-label={maximized ? say(locale, 'Restaurar tamanho', 'Restore size') : say(locale, 'Maximizar', 'Maximize')} onClick={toggle}>
          {maximized ? <PanelsTopLeft size={13} /> : <Maximize2 size={13} />}
        </button>}
        <button type="button" aria-label={say(locale, 'Fechar', 'Close')} onClick={onClose}><X size={16} /></button>
      </div>
    </header>
    <div className="window-content">{children}</div>
    {!maximizedOnScreen && handles.map(handle => <div key={handle} aria-hidden="true" className={'resize resize-' + handle}
      onPointerDown={event => begin(event, handle)} onPointerMove={move} onLostPointerCapture={stop} />)}
  </section>
}
