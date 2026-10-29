import { describe, expect, it } from 'vitest'
import { focusPointOf, mappingFor, toOverlayPoint, toOverlayShape } from './lesson-coords'
import type { OverlayShape } from '../shared/drawing'

describe('lesson coordinate mapping', () => {
  const dummyCapture = {
    width: 1920,
    height: 1080,
    displayBounds: { x: 0, y: 0, width: 1280, height: 720 }
  }

  it('calculates correct scale factors in mappingFor', () => {
    const mapping = mappingFor(dummyCapture)
    expect(mapping.scaleX).toBeCloseTo(1280 / 1920)
    expect(mapping.scaleY).toBeCloseTo(720 / 1080)
    expect(mapping.maxX).toBe(1280)
    expect(mapping.maxY).toBe(720)
  })

  it('scales and clamps points with toOverlayPoint', () => {
    const mapping = mappingFor(dummyCapture)
    // 960 is half of 1920, so scaled should be half of 1280 = 640
    const pt = toOverlayPoint([960, 540], mapping)
    expect(pt.x).toBeCloseTo(640)
    expect(pt.y).toBeCloseTo(360)

    // Clamping beyond max
    const overflowPt = toOverlayPoint([3000, 2000], mapping)
    expect(overflowPt.x).toBe(1280)
    expect(overflowPt.y).toBe(720)

    // Clamping below 0
    const underflowPt = toOverlayPoint([-50, -100], mapping)
    expect(underflowPt.x).toBe(0)
    expect(underflowPt.y).toBe(0)
  })

  it('converts reply shapes to overlay shapes', () => {
    const mapping = mappingFor(dummyCapture)
    const overlayCircle = toOverlayShape(
      { kind: 'circle', points: [[960, 540]], radius: 30, text: 'Center', color: 'green' },
      'shape-1',
      mapping
    )
    expect(overlayCircle.id).toBe('shape-1')
    expect(overlayCircle.kind).toBe('circle')
    expect(overlayCircle.color).toBe('green')
    expect(overlayCircle.text).toBe('Center')
    expect(overlayCircle.radius).toBeCloseTo(30 * (1280 / 1920))
  })

  it('determines focus points for different shape kinds', () => {
    // Arrow tip
    const arrow: OverlayShape = {
      id: '1',
      kind: 'arrow',
      points: [
        { x: 100, y: 100 },
        { x: 200, y: 200 }
      ],
      color: 'violet'
    }
    expect(focusPointOf([arrow])).toEqual({ x: 200, y: 200 })

    // Box center
    const box: OverlayShape = {
      id: '2',
      kind: 'box',
      points: [
        { x: 100, y: 100 },
        { x: 300, y: 300 }
      ],
      color: 'violet'
    }
    expect(focusPointOf([box])).toEqual({ x: 200, y: 200 })

    // Explicit pointer takes priority
    const pointer: OverlayShape = {
      id: '3',
      kind: 'pointer',
      points: [{ x: 50, y: 50 }],
      color: 'violet'
    }
    expect(focusPointOf([arrow, pointer])).toEqual({ x: 50, y: 50 })
  })
})
