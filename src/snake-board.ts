export const snakeColumns = 20
export const snakeRows = 16
export type Direction = 'up' | 'right' | 'down' | 'left'
export type Point = { x: number; y: number }
export type SnakeGame = {
  body: Point[]
  direction: Direction
  queued: Direction | null
  food: Point | null
  score: number
  status: 'ready' | 'running' | 'paused' | 'lost' | 'won'
}
const step: Record<Direction, Point> = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } }
const opposite: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' }
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y

export function placeFood(body: Point[], random: number) {
  const taken = new Set(body.map(({ x, y }) => y * snakeColumns + x))
  const free = snakeColumns * snakeRows - taken.size
  if (!free) return null
  let remaining = Math.floor(free * random)
  for (let index = 0; index < snakeColumns * snakeRows; index += 1) {
    if (taken.has(index)) continue
    if (remaining === 0) return { x: index % snakeColumns, y: Math.floor(index / snakeColumns) }
    remaining -= 1
  }
  return null
}

export function makeSnake(random: number, status: SnakeGame['status'] = 'ready'): SnakeGame {
  const body = [{ x: 9, y: 8 }, { x: 8, y: 8 }, { x: 7, y: 8 }]
  return { body, direction: 'right', queued: null, food: placeFood(body, random), score: 0, status }
}

export function queueTurn(game: SnakeGame, direction: Direction): SnakeGame {
  if (game.status !== 'running' || game.queued || direction === game.direction || direction === opposite[game.direction]) return game
  return { ...game, queued: direction }
}

export function tickSnake(game: SnakeGame, random: number): SnakeGame {
  if (game.status !== 'running') return game
  const direction = game.queued ?? game.direction
  const delta = step[direction]
  const head = { x: game.body[0].x + delta.x, y: game.body[0].y + delta.y }
  const eating = game.food !== null && same(head, game.food)
  const body = eating ? game.body : game.body.slice(0, -1)
  if (head.x < 0 || head.y < 0 || head.x >= snakeColumns || head.y >= snakeRows || body.some(segment => same(segment, head))) {
    return { ...game, status: 'lost' }
  }
  const grown = [head, ...body]
  if (!eating) return { ...game, body: grown, direction, queued: null }
  const food = placeFood(grown, random)
  return { ...game, body: grown, direction, queued: null, score: game.score + 10, food, status: food ? 'running' : 'won' }
}

export function snakeInterval(score: number, fast = false) {
  return Math.max(64, (fast ? 144 : 190) - Math.floor(score / 30) * 12)
}
