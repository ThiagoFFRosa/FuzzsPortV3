import { Bomb, Flag, MousePointer2, Trophy, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { say, type Locale } from './data'
import { CoreArt } from './graphics'
import { difficulties, makeMineGame, revealMineCell, toggleMineFlag, type Difficulty } from './mines-board'
import { readObject, scoreValue, usePageVisible, type GameEvent } from './recreation'
import { writeStorage } from './session'
import './mines.css'

const settingsKey = 'fuzzs.mines.settings.v1'
const scoresKey = 'fuzzs.mines.scores.v1'
const levels = Object.keys(difficulties) as Difficulty[]
type Clock = { elapsed: number; started?: number }
type Hold = { timer: number; index: number; x: number; y: number }

function seconds(clock: Clock) {
  return Math.floor((clock.elapsed + (clock.started === undefined ? 0 : performance.now() - clock.started)) / 1000)
}

function bestTimes() {
  const scores = readObject(scoresKey)
  return Object.fromEntries(levels.map(level => [level, scoreValue(scores[level], Number.MAX_SAFE_INTEGER)])) as Partial<Record<Difficulty, number>>
}

function digits(value: number) {
  return value < 0 ? '−' + String(Math.min(99, -value)).padStart(2, '0') : String(Math.min(999, value)).padStart(3, '0')
}

export default function Minesweeper({ locale, visible, onEvent }: {
  locale: Locale; visible: boolean; onEvent: (event: GameEvent) => void
}) {
  const [settings] = useState(() => readObject(settingsKey))
  const [game, setGame] = useState(() => makeMineGame(settings.level === 'medium' || settings.level === 'hard' ? settings.level : 'easy'))
  const [flagging, setFlagging] = useState(settings.flagging === true)
  const [records, setRecords] = useState(bestTimes)
  const [clock, setClock] = useState<Clock>({ elapsed: 0 })
  const [elapsed, setElapsed] = useState(0)
  const [focusedTile, setFocusedTile] = useState(0)
  const pageVisible = usePageVisible()
  const board = useRef<HTMLDivElement>(null)
  const hold = useRef<Hold | null>(null)
  const flaggedByHold = useRef<{ index: number; until: number } | null>(null)
  const t = (pt: string, en: string) => say(locale, pt, en)
  const { columns, rows, mines } = difficulties[game.difficulty]
  const running = game.status === 'playing' && visible && pageVisible

  useEffect(() => {
    writeStorage(settingsKey, JSON.stringify({ level: game.difficulty, flagging }))
  }, [game.difficulty, flagging])

  useEffect(() => {
    if (!running) return
    clock.started = performance.now()
    const timer = window.setInterval(() => setElapsed(seconds(clock)), 250)
    return () => {
      window.clearInterval(timer)
      if (clock.started !== undefined) clock.elapsed += performance.now() - clock.started
      clock.started = undefined
    }
  }, [clock, running])

  useEffect(() => () => window.clearTimeout(hold.current?.timer), [])

  function reset(level = game.difficulty) {
    clearHold()
    flaggedByHold.current = null
    setGame(makeMineGame(level))
    setClock({ elapsed: 0 })
    setElapsed(0)
    setFocusedTile(0)
    board.current?.parentElement?.scrollTo(0, 0)
  }

  function choose(index: number, mark = flagging) {
    setFocusedTile(index)
    if (mark) { setGame(current => toggleMineFlag(current, index)); return }
    const next = revealMineCell(game, index)
    if (next === game) return
    setGame(next)
    if (next.status === 'lost' || next.status === 'won') {
      const finalTime = seconds(clock)
      setElapsed(finalTime)
      onEvent(next.status === 'lost' ? 'mine-loss' : 'mine-win')
      if (next.status === 'won' && finalTime < (records[game.difficulty] ?? Infinity)) {
        const updated = { ...records, [game.difficulty]: finalTime }
        setRecords(updated)
        writeStorage(scoresKey, JSON.stringify(updated))
      }
    }
  }

  function clearHold() {
    window.clearTimeout(hold.current?.timer)
    hold.current = null
  }

  function beginHold(event: PointerEvent<HTMLButtonElement>, index: number) {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return
    clearHold()
    flaggedByHold.current = null
    hold.current = { index, x: event.clientX, y: event.clientY, timer: window.setTimeout(() => {
      flaggedByHold.current = { index, until: performance.now() + 900 }
      setFocusedTile(index)
      setGame(current => toggleMineFlag(current, index))
      hold.current = null
    }, 480) }
  }

  function cancelMovedHold(event: PointerEvent<HTMLButtonElement>, index: number) {
    const initial = hold.current
    if (initial?.index === index && Math.hypot(event.clientX - initial.x, event.clientY - initial.y) > 9) clearHold()
  }

  function handleKeys(event: KeyboardEvent, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key.toLowerCase() === 'f' || (event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      event.preventDefault()
      choose(index, true)
      return
    }
    const x = index % columns
    const y = Math.floor(index / columns)
    const next = event.key === 'ArrowLeft' ? index - Number(x > 0) :
      event.key === 'ArrowRight' ? index + Number(x < columns - 1) :
      event.key === 'ArrowUp' ? index - (y > 0 ? columns : 0) :
      event.key === 'ArrowDown' ? index + (y < rows - 1 ? columns : 0) : null
    if (next === null) return
    event.preventDefault()
    setFocusedTile(next)
    const nextTile = board.current?.children[next]
    if (nextTile instanceof HTMLButtonElement) nextTile.focus()
  }

  const status = game.status === 'won' ? t('Você venceu. Setor liberado.', 'You won. Sector cleared.') :
    game.status === 'lost' ? t('Fim de jogo. Mina detonada.', 'Game over. Mine detonated.') :
    game.status === 'ready' ? t('Aguardando a primeira jogada.', 'Waiting for the first move.') :
    !running ? t('Varredura pausada.', 'Sweep paused.') : t('Varredura em andamento.', 'Sweep in progress.')
  const remaining = mines - game.cells.filter(tile => tile.flagged).length
  const record = records[game.difficulty]

  return <div className="mine-app">
    <div className="mine-tools">
      <label>{t('Dificuldade', 'Difficulty')} <select value={game.difficulty} onChange={event => reset(event.target.value as Difficulty)}>
        <option value="easy">{t('Fácil', 'Easy')} · 9 × 9</option>
        <option value="medium">{t('Médio', 'Medium')} · 16 × 16</option>
        <option value="hard">{t('Difícil', 'Expert')} · 30 × 16</option>
      </select></label>
      <button type="button" className="bevel mine-mode" aria-pressed={flagging} onClick={() => setFlagging(value => !value)}>
        {flagging ? <Flag size={15}/> : <MousePointer2 size={15}/>}
        {flagging ? t('Modo: bandeira', 'Mode: flag') : t('Modo: revelar', 'Mode: reveal')}
      </button>
    </div>
    <div className="mine-instrument">
      <div><span>{t('Minas', 'Mines')}</span><output aria-live="off" aria-label={t('Minas restantes', 'Remaining mines')}>{digits(remaining)}</output></div>
      <button className="bevel mine-reset" aria-label={t('Reiniciar partida', 'Restart game')} onClick={() => reset()} data-result={game.status}>
        <CoreArt size={32} angry={game.status === 'lost'} personality={game.status === 'won' ? 'AMBER' : 'BLUE'}/>
      </button>
      <div><span>{t('Tempo', 'Time')}</span><output aria-live="off" aria-label={t('Tempo de partida', 'Game time')}>{digits(elapsed)}</output></div>
    </div>
    <div className="mine-scroll">
      <div ref={board} role="group" className="mine-board" aria-label={t('Tabuleiro do Campo Minado', 'Minesweeper board')}
        style={{ '--mine-columns': columns } as CSSProperties}>
        {game.cells.map((cell, index) => {
          const showMine = game.status === 'lost' && cell.mine && !cell.flagged
          const wrongFlag = game.status === 'lost' && cell.flagged && !cell.mine
          const announced = showMine ? t('mina', 'mine') : wrongFlag ? t('bandeira incorreta', 'incorrect flag') :
            cell.flagged ? t('bandeira', 'flagged') : cell.revealed ? cell.count || t('vazia', 'empty') : t('coberta', 'covered')
          return <button type="button" key={index} tabIndex={index === focusedTile ? 0 : -1} className="mine-tile"
            aria-label={t('Linha ', 'Row ') + (Math.floor(index / columns) + 1) + t(', coluna ', ', column ') + (index % columns + 1) + ': ' + announced}
            data-state={game.detonated === index ? 'detonated' : showMine ? 'mine' : wrongFlag ? 'wrong-flag' : cell.flagged ? 'flagged' : cell.revealed ? 'revealed' : 'covered'}
            data-count={cell.revealed ? cell.count : undefined}
            onClick={event => {
              if (event.detail !== 0 && flaggedByHold.current?.index === index && flaggedByHold.current.until > performance.now()) {
                flaggedByHold.current = null
                return
              }
              choose(index)
            }}
            onContextMenu={event => {
              event.preventDefault()
              const device = 'pointerType' in event.nativeEvent ? event.nativeEvent.pointerType : ''
              if (device !== 'touch' && device !== 'pen' && hold.current?.index !== index &&
                !(flaggedByHold.current?.index === index && flaggedByHold.current.until > performance.now())) choose(index, true)
            }}
            onPointerDown={event => beginHold(event, index)} onPointerMove={event => cancelMovedHold(event, index)}
            onPointerUp={clearHold} onPointerCancel={clearHold} onPointerLeave={clearHold} onKeyDown={event => handleKeys(event, index)}>
            {showMine ? <Bomb size={15}/> : wrongFlag ? <X size={15}/> : cell.flagged ? <Flag size={14}/> : cell.revealed && cell.count ? cell.count : null}
          </button>
        })}
      </div>
    </div>
    <div className="recreation-foot">
      <span role="status">{status}</span>
      <span className="game-record"><Trophy size={14}/> {t('Recorde', 'Best')}: {record === undefined ? '—' : record + ' s'}</span>
    </div>
    <p className="game-help">{t('Bandeira: clique direito, toque longo ou F.', 'Flag: right-click, long press or F.')}</p>
  </div>
}
