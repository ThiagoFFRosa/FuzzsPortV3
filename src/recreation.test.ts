import { describe, expect, it } from 'vitest'
import { difficulties, makeMineGame, revealMineCell, toggleMineFlag } from './mines-board'
import { makeSnake, placeFood, queueTurn, snakeColumns, snakeInterval, snakeRows, tickSnake, type SnakeGame } from './snake-board'

describe('Minesweeper', () => {
  it.each(['easy', 'medium', 'hard'] as const)('generates a safe opening and the correct mine count for %s', difficulty => {
    const { columns, rows, mines } = difficulties[difficulty]
    const index = columns + 1
    const game = revealMineCell(makeMineGame(difficulty), index, () => .36)
    expect(game.cells).toHaveLength(columns * rows)
    expect(game.cells.filter(cell => cell.mine)).toHaveLength(mines)
    expect(game.cells[index]).toMatchObject({ mine: false, count: 0, revealed: true })
    expect(game.cells.filter(cell => cell.revealed).length).toBeGreaterThan(1)
    for (const neighbor of [0, 1, 2, columns, columns + 2, 2 * columns, 2 * columns + 1, 2 * columns + 2]) {
      expect(game.cells[neighbor].mine).toBe(false)
    }
  })

  it('preserves pregame flags and blocks revealing a flagged cell', () => {
    const flagged = toggleMineFlag(makeMineGame('easy'), 0)
    expect(revealMineCell(flagged, 0)).toBe(flagged)
    const opened = revealMineCell(flagged, 40, () => .36)
    expect(opened.cells[0]).toMatchObject({ flagged: true, revealed: false })
    expect(toggleMineFlag(opened, 0).cells[0].flagged).toBe(false)
  })

  it('detects detonation and prevents moves after a loss', () => {
    const opened = revealMineCell(makeMineGame('easy'), 40, () => .36)
    const mine = opened.cells.findIndex(cell => cell.mine)
    const lost = revealMineCell(opened, mine)
    expect(lost).toMatchObject({ status: 'lost', detonated: mine })
    expect(revealMineCell(lost, 1)).toBe(lost)
  })

  it('wins once all safe squares are revealed and accounts for all mines', () => {
    let game = revealMineCell(makeMineGame('easy'), 40, () => .36)
    for (const [index, cell] of game.cells.entries()) if (!cell.mine) game = revealMineCell(game, index)
    expect(game.status).toBe('won')
    expect(game.cells.filter(cell => cell.flagged)).toHaveLength(10)
  })
})

describe('Snake', () => {
  it('grows, scores and only places food in a free square', () => {
    const game = { ...makeSnake(0, 'running'), food: { x: 10, y: 8 } }
    const fed = tickSnake(game, .5)
    expect(fed).toMatchObject({ score: 10, status: 'running' })
    expect(fed.body).toHaveLength(4)
    expect(fed.body).not.toContainEqual(fed.food)
    expect(snakeInterval(90)).toBeLessThan(snakeInterval(0))
    expect(snakeInterval(0, true)).toBeLessThan(snakeInterval(0))
  })

  it('disallows reversing and accepts one turn between ticks', () => {
    const game = makeSnake(0, 'running')
    expect(queueTurn(game, 'left')).toBe(game)
    const turning = queueTurn(game, 'up')
    expect(queueTurn(turning, 'left')).toBe(turning)
    expect(tickSnake(turning, 0)).toMatchObject({ direction: 'up', queued: null, body: [{ x: 9, y: 7 }, ...game.body.slice(0, -1)] })
  })

  it('handles collisions, a vacating tail and paused ticks', () => {
    const base = makeSnake(0, 'running')
    const wall = { ...base, body: [{ x: snakeColumns - 1, y: 3 }, { x: snakeColumns - 2, y: 3 }] }
    const self: SnakeGame = { ...base, direction: 'down', queued: 'left', body: [{ x: 2, y: 1 }, { x: 2, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] }
    expect(tickSnake(wall, 0).status).toBe('lost')
    expect(tickSnake(self, 0).status).toBe('lost')
    expect(tickSnake({ ...self, body: self.body.slice(0, -1) }, 0).status).toBe('running')
    const paused = { ...base, status: 'paused' } as const
    expect(tickSnake(paused, 0)).toBe(paused)
  })

  it('detects a filled board and never generates food on it', () => {
    const occupied = Array.from({ length: snakeColumns * snakeRows }, (_, index) => ({ x: index % snakeColumns, y: Math.floor(index / snakeColumns) }))
    expect(placeFood(occupied, .6)).toBeNull()
    expect(placeFood(occupied.slice(1), .6)).toEqual({ x: 0, y: 0 })
    const last = occupied.slice(0, -1).reverse()
    expect(tickSnake({ ...makeSnake(0, 'running'), body: last, food: occupied.at(-1)! }, .6)).toMatchObject({ status: 'won', food: null })
  })
})
