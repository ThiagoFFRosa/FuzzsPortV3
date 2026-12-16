import { describe, expect, it } from 'vitest'
import { clampFrame, defaults, normalizePreferences, windowReducer, type WindowState } from './session'

const bounds = { width: 1000, height: 675 }

describe('window manager', () => {
  it('clamps oversized or off-screen windows to the workspace', () => {
    expect(clampFrame({ x: -20, y: 900, width: 1400, height: 500 }, bounds))
      .toEqual({ x: 0, y: 175, width: 1000, height: 500 })
    expect(clampFrame({ x: 30, y: 20, width: 600, height: 420 }, { width: 280, height: 160 }))
      .toEqual({ x: 0, y: 0, width: 280, height: 160 })
  })

  it('keeps the normal frame while maximized and restores it', () => {
    const original = windowReducer([], { type: 'open', id: 'projects', bounds })
    const maximized = windowReducer(original, { type: 'maximize', id: 'projects' })
    expect(maximized[0]).toMatchObject({ frame: original[0].frame, maximized: true })
    expect(windowReducer(maximized, { type: 'maximize', id: 'projects' })).toEqual(original)
  })

  it('uses task entries to activate, minimize and restore without losing state', () => {
    let windows: WindowState[] = []
    for (const id of ['projects', 'terminal'] as const) windows = windowReducer(windows, { type: 'open', id, bounds })
    windows = windowReducer(windows, { type: 'task', id: 'projects' })
    expect(windows.at(-1)?.id).toBe('projects')
    windows = windowReducer(windows, { type: 'task', id: 'projects' })
    expect(windows.at(-1)?.minimized).toBe(true)
    windows = windowReducer(windows, { type: 'task', id: 'projects' })
    expect(windows.at(-1)).toMatchObject({ id: 'projects', minimized: false })
    expect(windowReducer(windows, { type: 'open', id: 'projects', bounds })).toHaveLength(2)
  })
})

describe('display preferences', () => {
  it('fills old or incomplete preference records and clips effect values', () => {
    const props = normalizePreferences({ locale: 'en', intensity: 123, effects: { ...defaults.effects, noise: -12 } })
    expect(props).toMatchObject({ locale: 'en', intensity: 100, wallpaper: 'schematic', effects: { noise: 0, scanlines: 32 } })
    expect(normalizePreferences(null)).toEqual(defaults)
  })
})
