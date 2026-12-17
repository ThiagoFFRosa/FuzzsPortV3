import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pause, Play, RotateCcw, Trophy } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { say, type Locale } from './data'
import { readObject, scoreValue, usePageVisible, type GameEvent } from './recreation'
import { writeStorage } from './session'
import { makeSnake, queueTurn, snakeColumns, snakeInterval, snakeRows, tickSnake, type Direction } from './snake-board'
import './snake.css'

const storageKey = 'fuzzs.snake.v1'
const cellPixels = 12
const arrows = { up: ChevronUp, left: ChevronLeft, down: ChevronDown, right: ChevronRight }
const keys: Record<string, Direction> = { arrowup: 'up', w: 'up', arrowleft: 'left', a: 'left', arrowdown: 'down', s: 'down', arrowright: 'right', d: 'right' }

export default function Snake({ locale, active, onEvent }: {
  locale: Locale; active: boolean; onEvent: (event: GameEvent) => void
}) {
  const [stored] = useState(() => readObject(storageKey))
  const [best, setBest] = useState(() => scoreValue(stored.best, (snakeColumns * snakeRows - 3) * 10) ?? 0)
  const [fast, setFast] = useState(stored.fast === true)
  const [game, setGame] = useState(() => makeSnake(Math.random()))
  const recordAnnounced = useRef(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const origin = useRef<{ x: number; y: number; pointerId: number } | null>(null)
  const fg = usePageVisible()
  const t = (pt: string, en: string) => say(locale, pt, en)
  const speed = snakeInterval(game.score, fast)
  const running = game.status === 'running' && active && fg

  useEffect(() => {
    writeStorage(storageKey, JSON.stringify({ best, fast }))
  }, [best, fast])

  useEffect(() => {
    if (game.score <= best) return
    setBest(game.score)
    if (!recordAnnounced.current) {
      recordAnnounced.current = true
      onEvent('snake-record')
    }
  }, [game.score, best, onEvent])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      const random = Math.random()
      setGame(current => tickSnake(current, random))
    }, speed)
    return () => window.clearInterval(timer)
  }, [running, speed])

  useEffect(() => {
    if (active && fg) return
    setGame(current => current.status === 'running' ? { ...current, status: 'paused' } : current)
  }, [active, fg])

  useEffect(() => {
    if (!active || !fg) return
    function keyboard(event: KeyboardEvent) {
      const target = event.target
      if (event.altKey || event.ctrlKey || event.metaKey || (target instanceof Element && target.closest('input, select, textarea, [contenteditable]'))) return
      const key = event.key.toLowerCase()
      if (Object.hasOwn(keys, key)) {
        event.preventDefault()
        if (!event.repeat) turn(keys[key])
      } else if (key === ' ' && (game.status === 'running' || game.status === 'paused') &&
        (!(target instanceof Element && target.closest('button, a')) || target.closest('.snake-app'))) {
        event.preventDefault()
        if (!event.repeat) toggle()
      } else if (key === 'enter' && !(target instanceof Element && target.closest('button, a')) &&
        (game.status === 'ready' || game.status === 'lost' || game.status === 'won')) {
        event.preventDefault()
        if (!event.repeat) start()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [active, fg, game.status])

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const width = snakeColumns * cellPixels
    const height = snakeRows * cellPixels
    context.fillStyle = '#132925'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#244139'
    for (let x = 0; x < width; x += cellPixels) context.fillRect(x, 0, 1, height)
    for (let y = 0; y < height; y += cellPixels) context.fillRect(0, y, width, 1)
    for (const [index, segment] of game.body.entries()) {
      context.fillStyle = index === 0 ? '#dcf2ad' : '#94c98c'
      context.fillRect(segment.x * cellPixels + 1, segment.y * cellPixels + 1, cellPixels - 1, cellPixels - 1)
    }
    if (game.food) {
      context.fillStyle = '#ecc27d'
      context.fillRect(game.food.x * cellPixels + 3, game.food.y * cellPixels + 3, 7, 7)
    }
  }, [game.body, game.food])

  function start() {
    recordAnnounced.current = false
    setGame(makeSnake(Math.random(), 'running'))
  }

  function toggle() {
    setGame(current => current.status === 'running' ? { ...current, status: 'paused' } :
      current.status === 'paused' ? { ...current, status: 'running' } : current)
  }

  function turn(direction: Direction) {
    setGame(current => queueTurn(current, direction))
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = origin.current
    origin.current = null
    if (!start || start.pointerId !== event.pointerId) return
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    if (Math.max(Math.abs(x), Math.abs(y)) < 14) return
    turn(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'))
  }

  const status = game.status === 'ready' ? t('Pronto para jogar', 'Ready to play') :
    game.status === 'paused' ? t('Jogo pausado', 'Game paused') :
    game.status === 'lost' ? t('Fim de jogo', 'Game over') : t('Tabuleiro completo', 'Board complete')
  const paused = game.status === 'paused'
  const launchLabel = paused ? t('Retomar', 'Resume') : game.status === 'ready' ? t('Jogar', 'Play') : t('Jogar novamente', 'Play again')
  const directionLabels: Record<Direction, string> = { up: t('Cima', 'Up'), left: t('Esquerda', 'Left'), down: t('Baixo', 'Down'), right: t('Direita', 'Right') }

  return <div className="snake-app">
    <div className="snake-instrument">
      <strong>FUZZS SNAKE</strong>
      <div><span>{t('Pontos', 'Score')}</span><output aria-live="off" aria-label={t('Pontuação', 'Score value')}>{String(game.score).padStart(4, '0')}</output></div>
      <div><span><Trophy size={11}/> {t('Recorde', 'Best')}</span><output aria-live="off" aria-label={t('Recorde da Cobrinha', 'Snake high score')}>{String(best).padStart(4, '0')}</output></div>
    </div>
    <div className="snake-screen">
      <div className="snake-board" data-status={game.status}
        onPointerDown={event => {
          if (event.pointerType === 'mouse' || game.status !== 'running') return
          origin.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerUp={endSwipe} onPointerCancel={() => { origin.current = null }}>
        <canvas ref={canvas} width={snakeColumns * cellPixels} height={snakeRows * cellPixels}
          role="img" aria-label={t('Tabuleiro da Cobrinha', 'Snake board')}/>
        {game.status !== 'running' && <div className="snake-overlay">
          <span role="status">{status}</span>
          <button className="bevel" onClick={paused ? toggle : start}><Play size={15}/>{launchLabel}</button>
        </div>}
      </div>
    </div>
    <div className="snake-controls">
      <div className="snake-actions">
        <button className="bevel" onClick={toggle} disabled={game.status !== 'running' && !paused}>
          {paused ? <Play size={15}/> : <Pause size={15}/>}
          {paused ? t('Retomar partida', 'Resume game') : t('Pausar', 'Pause')}
        </button>
        <button className="bevel" onClick={start}><RotateCcw size={15}/>{t('Reiniciar', 'Restart')}</button>
        <label><input type="checkbox" checked={fast} disabled={game.status === 'running'} onChange={event => setFast(event.target.checked)}/> {t('Ritmo rápido', 'Fast speed')}</label>
      </div>
      <div className="snake-pad" role="group" aria-label={t('Controle direcional', 'Directional controls')}>
        {(Object.keys(arrows) as Direction[]).map(dir => {
          const Arrow = arrows[dir]
          return <button className={'bevel snake-key-' + dir} type="button" key={dir} aria-label={directionLabels[dir]}
            disabled={game.status !== 'running'} onClick={() => turn(dir)}><Arrow size={19}/></button>
        })}
      </div>
    </div>
    <p className="game-help">{t('Setas / WASD · Espaço pausa · Deslize para virar', 'Arrows / WASD · Space pauses · Swipe to turn')}</p>
  </div>
}
