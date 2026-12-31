import type { AugmentRecognitionFrame } from '@shared/shards/augment-recognition'
import { describe, expect, it } from 'vitest'

import {
  cropText,
  findCard,
  getCardLayout,
  getRerollButtons,
  isRerollAvailable,
  isSameTitle
} from './title-tracker'

const box = { x: 20, y: 10, width: 40, height: 10 }

function frame(isWhite: (x: number, y: number) => boolean): AugmentRecognitionFrame {
  const pixels = new Uint8Array(100 * 40 * 4)
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 100; x++) {
      pixels.fill(isWhite(x, y) ? 255 : 0, (y * 100 + x) * 4, (y * 100 + x) * 4 + 3)
    }
  }
  return { pixels, width: 100, height: 40 }
}

describe('title tracker', () => {
  it('keeps a hand while the text stays and notices a replaced name', () => {
    const first = frame((x) => x % 4 === 0)
    const highlighted = frame((x, y) => x % 4 === 0 || (x === 21 && y < 14))
    const replaced = frame((x) => x % 4 === 2)

    expect(isSameTitle({ frame: first, box }, highlighted, box)).toBe(true)
    expect(isSameTitle({ frame: first, box }, replaced, box)).toBe(false)
  })

  it('crops the text with its position inside the crop', () => {
    const image = cropText(
      frame((x, y) => x === 20 && y === 10),
      box
    )
    const offset = (image.box.y * image.width + image.box.x) * 4

    expect(image.pixels[offset]).toBe(255)
    expect(image.pixels.filter((value) => value === 255)).toHaveLength(3)
  })

  it('locates the cards, maps the cursor to one and ignores the buttons below', () => {
    // 1920x1080 画面，名称间距 330，位于 y = 441。
    const size = { width: 1536, height: 486 }
    const row = [390, 720, 1050].map((x) => ({ x, y: 159, width: 96, height: 24 }))
    const at = (x: number, y: number) => findCard(row, size, { x: x / 1920, y: y / 1080 })

    const layout = getCardLayout(row, size)
    expect(layout.left * 1920).toBeCloseTo(465)
    expect(layout.width * 1920).toBeCloseTo(990)
    expect(layout.top * 1080).toBeCloseTo(203.4)

    expect(at(630, 300)).toBe(0)
    expect(at(960, 650)).toBe(1)
    expect(at(1290, 441)).toBe(2)
    expect(at(960, 730)).toBeNull()
    expect(at(795, 441)).toBeNull()
    expect(at(200, 441)).toBeNull()
  })

  it('samples inside the reroll buttons and tells used ones apart', () => {
    // 实战截图换算到 2000x1123：名称间距 383，位于 y = 461，按钮为 y 772 到 813、宽 70。
    const size = { width: 1600, height: 505.35 }
    const row = [616, 999, 1382].map((x) => ({ x: x - 200 - 40, y: 170.25, width: 80, height: 20 }))
    const [first, , last] = getRerollButtons(row, size)

    expect(first.left * 2000).toBeGreaterThan(586)
    expect((last.left + last.width) * 2000).toBeLessThan(1422)
    expect(first.top * 1123).toBeGreaterThan(772)
    expect((first.top + first.height) * 1123).toBeLessThan(813)

    expect(isRerollAvailable([71, 53, 30])).toBe(true)
    expect(isRerollAvailable([31, 36, 40])).toBe(false)
  })
})
