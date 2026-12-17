export const difficulties = {
  easy: { columns: 9, rows: 9, mines: 10 },
  medium: { columns: 16, rows: 16, mines: 40 },
  hard: { columns: 30, rows: 16, mines: 99 },
} as const

export type Difficulty = keyof typeof difficulties
export type MineCell = { mine: boolean; count: number; revealed: boolean; flagged: boolean }
export type MineGame = {
  difficulty: Difficulty
  cells: MineCell[]
  status: 'ready' | 'playing' | 'won' | 'lost'
  detonated?: number
}

export function makeMineGame(difficulty: Difficulty): MineGame {
  const { columns, rows } = difficulties[difficulty]
  return { difficulty, status: 'ready', cells: Array.from({ length: columns * rows }, () => ({
    mine: false, count: 0, revealed: false, flagged: false,
  })) }
}

function neighbors(index: number, columns: number, rows: number) {
  const indices: number[] = []
  const row = Math.floor(index / columns)
  const column = index % columns
  for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y += 1) {
    for (let x = Math.max(0, column - 1); x <= Math.min(columns - 1, column + 1); x += 1) {
      if (x !== column || y !== row) indices.push(y * columns + x)
    }
  }
  return indices
}

function populate(game: MineGame, index: number, random: () => number) {
  const { columns, rows, mines } = difficulties[game.difficulty]
  const safe = new Set([index, ...neighbors(index, columns, rows)])
  const candidates = game.cells.flatMap((_, candidate) => safe.has(candidate) ? [] : [candidate])
  const placed = new Set<number>()
  for (let position = 0; position < mines; position += 1) {
    const chosen = position + Math.floor(random() * (candidates.length - position))
    const candidate = candidates[chosen]
    candidates[chosen] = candidates[position]
    candidates[position] = candidate
    placed.add(candidate)
  }
  return game.cells.map((cell, candidate) => ({
    ...cell, mine: placed.has(candidate),
    count: neighbors(candidate, columns, rows).filter(adjacent => placed.has(adjacent)).length,
  }))
}

export function toggleMineFlag(game: MineGame, index: number): MineGame {
  const cell = game.cells[index]
  if (!cell || cell.revealed || game.status === 'won' || game.status === 'lost') return game
  return { ...game, cells: game.cells.map((item, i) => i === index ? { ...item, flagged: !item.flagged } : item) }
}

export function revealMineCell(game: MineGame, index: number, random = Math.random): MineGame {
  const cell = game.cells[index]
  if (!cell || cell.revealed || cell.flagged || game.status === 'won' || game.status === 'lost') return game
  const cells = game.status === 'ready' ? populate(game, index, random) : [...game.cells]
  if (cells[index].mine) return { ...game, cells, status: 'lost', detonated: index }

  const { columns, rows } = difficulties[game.difficulty]
  const pending = [index]
  while (pending.length) {
    const next = pending.pop()!
    const tile = cells[next]
    if (tile.revealed || tile.flagged || tile.mine) continue
    cells[next] = { ...tile, revealed: true }
    if (tile.count === 0) pending.push(...neighbors(next, columns, rows))
  }

  if (!cells.every(tile => tile.mine || tile.revealed)) return { ...game, cells, status: 'playing' }
  return { ...game, status: 'won', cells: cells.map(tile => tile.mine ? { ...tile, flagged: true } : tile) }
}
