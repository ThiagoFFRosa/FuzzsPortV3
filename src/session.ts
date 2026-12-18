import type { Locale, WindowId } from './data'

export interface Bounds { width: number; height: number }
export interface Frame extends Bounds { x: number; y: number }
export interface WindowState { id: WindowId; frame: Frame; minimized: boolean; maximized: boolean }
export type WindowAction =
  | { type: 'open'; id: WindowId; bounds: Bounds }
  | { type: 'focus' | 'minimize' | 'maximize' | 'close' | 'task'; id: WindowId }
  | { type: 'frame'; id: WindowId; bounds: Bounds; frame: Frame }
  | { type: 'clamp'; bounds: Bounds }
  | { type: 'reset' }

export function clampFrame(frame: Frame, bounds: Bounds): Frame {
  const width = Math.max(Math.min(320, bounds.width), Math.min(frame.width, bounds.width))
  const height = Math.max(Math.min(210, bounds.height), Math.min(frame.height, bounds.height))
  return {
    width, height,
    x: Math.max(0, Math.min(frame.x, bounds.width - width)),
    y: Math.max(0, Math.min(frame.y, bounds.height - height)),
  }
}

export function initialWindow(id: WindowId, bounds: Bounds, offset = 0): WindowState {
  const projectExplorer = id === 'projects'
  const sizes: Partial<Record<WindowId, [number, number]>> = {
    projects: [758, 499], core: [430, 478], games: [416, 278],
    mines: [540, 540], snake: [510, 570], media: [685, 505],
    admin: [790, 590],
  }
  const [width, height] = sizes[id] ?? [665, 478]
  const x = projectExplorer ? Math.round(bounds.width * .145) : Math.round((bounds.width - width) / 2) + offset
  const y = projectExplorer ? Math.round(bounds.height * .13) : Math.round((bounds.height - height) / 2) + offset
  return { id, frame: clampFrame({ width, height, x, y }, bounds), minimized: false, maximized: false }
}

export function windowReducer(windows: WindowState[], action: WindowAction): WindowState[] {
  if (action.type === 'reset') return []
  if (action.type === 'clamp') {
    return windows.map(window => ({ ...window, frame: clampFrame(window.frame, action.bounds) }))
  }

  const current = windows.find(window => window.id === action.id)
  const others = windows.filter(window => window.id !== action.id)
  if (action.type === 'open') {
    return [...others, current ? { ...current, minimized: false } : initialWindow(action.id, action.bounds, (windows.length % 6) * 18)]
  }
  if (!current) return windows
  const update = (changes: Partial<WindowState>) => windows.map(window => window === current ? { ...window, ...changes } : window)

  switch (action.type) {
    case 'close': return others
    case 'focus': return windows.at(-1) === current ? windows : [...others, current]
    case 'minimize': return update({ minimized: true })
    case 'maximize': return [...others, { ...current, maximized: !current.maximized }]
    case 'frame': return update({ frame: clampFrame(action.frame, action.bounds) })
    case 'task':
      return windows.findLast(window => !window.minimized) === current
        ? update({ minimized: true })
        : [...others, { ...current, minimized: false }]
  }
}

export const effects = ['curvature', 'scanlines', 'vignette', 'chromatic', 'reflection', 'glow', 'noise'] as const
export type Effect = typeof effects[number]
export type Personality = 'BLUE' | 'AMBER'
export type Preset = 'OFF' | 'SUBTLE' | 'CLASSIC' | 'HEAVY'
export interface Preferences {
  locale: Locale
  personality: Personality
  wallpaper: 'schematic' | 'graphite' | 'signal'
  crt: boolean
  intensity: number
  effects: Record<Effect, number>
  animations: boolean
  quickBoot: boolean
}
export const presets: Record<Preset, Pick<Preferences, 'crt' | 'intensity' | 'effects'>> = {
  OFF: { crt: false, intensity: 0, effects: { curvature: 0, scanlines: 0, vignette: 0, chromatic: 0, reflection: 0, glow: 0, noise: 0 } },
  SUBTLE: { crt: true, intensity: 52, effects: { curvature: 26, scanlines: 32, vignette: 50, chromatic: 16, reflection: 32, glow: 24, noise: 14 } },
  CLASSIC: { crt: true, intensity: 72, effects: { curvature: 50, scanlines: 58, vignette: 61, chromatic: 31, reflection: 48, glow: 48, noise: 29 } },
  HEAVY: { crt: true, intensity: 98, effects: { curvature: 68, scanlines: 76, vignette: 72, chromatic: 48, reflection: 61, glow: 65, noise: 47 } },
}
export const defaults: Preferences = {
  ...presets.SUBTLE, locale: 'pt', personality: 'BLUE', wallpaper: 'schematic', animations: true, quickBoot: true,
}

function readLevel(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback
}

export function normalizePreferences(value: Partial<Preferences> | null): Preferences {
  if (!value || typeof value !== 'object') return defaults
  const levels = { ...defaults.effects }
  for (const effect of effects) levels[effect] = readLevel(value.effects?.[effect], levels[effect])
  return {
    locale: value.locale === 'en' ? 'en' : 'pt',
    personality: value.personality === 'AMBER' ? 'AMBER' : 'BLUE',
    wallpaper: value.wallpaper === 'graphite' || value.wallpaper === 'signal' ? value.wallpaper : 'schematic',
    intensity: readLevel(value.intensity, defaults.intensity),
    effects: levels,
    crt: typeof value.crt === 'boolean' ? value.crt : defaults.crt,
    animations: typeof value.animations === 'boolean' ? value.animations : defaults.animations,
    quickBoot: typeof value.quickBoot === 'boolean' ? value.quickBoot : defaults.quickBoot,
  }
}

export function loadPreferences() {
  try { return normalizePreferences(JSON.parse(localStorage.getItem('fuzzs.preferences.v1') ?? 'null')) }
  catch { return defaults }
}

export function readStorage(key: string) {
  try { return localStorage.getItem(key) }
  catch { return null }
}

export function writeStorage(key: string, value: string) {
  try { localStorage.setItem(key, value) }
  catch { /* Preferences are still available for this session. */ }
}
