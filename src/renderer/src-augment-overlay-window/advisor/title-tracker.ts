import type {
  AugmentOverlayLayout,
  AugmentRecognitionFrame,
  TextBox,
  TextImage
} from '@shared/shards/augment-recognition'
import { AUGMENT_TITLE_REGION } from '@shared/shards/augment-recognition'
import { isTextPixel } from '@shared/shards/augment-recognition/title-rows'

const CROP_MARGIN = 0.25
const MAX_SHIFT = 3
/** 悬停高亮会改变少量像素，换了名称则差异远大于此。 */
const MAX_CHANGED_SHARE = 0.15

/** 相对卡片间距的范围，不含下方的重随按钮。 */
const CARD = { halfWidth: 0.45, top: 0.72, bottom: 0.8 }
/** 按钮内部的取样范围，不含边框。 */
const REROLL_BUTTON = { center: 0.88, halfWidth: 0.07, halfHeight: 0.035 }
/** 可用的按钮为棕色，红比蓝高约 40；用过后变为偏蓝的灰色。 */
const MIN_BUTTON_WARMTH = 15

/** 相对整个画面的比例。 */
export interface ScreenRegion {
  left: number
  top: number
  width: number
  height: number
}

export interface CursorPosition {
  /** 相对游戏画面的比例 */
  x: number
  y: number
}

export function cropText(frame: AugmentRecognitionFrame, box: TextBox): TextImage {
  const margin = Math.ceil(box.height * CROP_MARGIN)
  const left = Math.max(0, box.x - margin)
  const top = Math.max(0, box.y - margin)
  const width = Math.min(frame.width, box.x + box.width + margin) - left
  const height = Math.min(frame.height, box.y + box.height + margin) - top
  const pixels = new Uint8Array(width * height * 4)

  for (let y = 0; y < height; y++) {
    const start = ((top + y) * frame.width + left) * 4
    pixels.set(frame.pixels.subarray(start, start + width * 4), y * width * 4)
  }

  return { pixels, width, height, box: { ...box, x: box.x - left, y: box.y - top } }
}

/** 画面中的名称是否仍是同一组，避免对静止的画面反复识别文字。 */
export function isSameTitle(
  previous: { frame: AugmentRecognitionFrame; box: TextBox },
  frame: AugmentRecognitionFrame,
  box: TextBox
) {
  const { frame: base, box: baseBox } = previous
  if (
    base.width !== frame.width ||
    Math.abs(baseBox.x - box.x) > MAX_SHIFT ||
    Math.abs(baseBox.y - box.y) > MAX_SHIFT ||
    Math.abs(baseBox.width - box.width) > MAX_SHIFT
  ) {
    return false
  }

  let text = 0
  let changed = 0

  for (let y = baseBox.y; y < baseBox.y + baseBox.height; y++) {
    for (let x = baseBox.x; x < baseBox.x + baseBox.width; x++) {
      const offset = (y * frame.width + x) * 4
      const before = isTextPixel(base.pixels, offset)

      text += before ? 1 : 0
      changed += before === isTextPixel(frame.pixels, offset) ? 0 : 1
    }
  }

  return changed <= text * MAX_CHANGED_SHARE
}

function measureCards(row: readonly TextBox[]) {
  const centers = row.map((box) => box.x + box.width / 2)
  const spacing = Math.min(...centers.slice(1).map((center, index) => center - centers[index]))
  const titleY = row[0].y + row[0].height / 2

  return {
    centers,
    spacing,
    top: titleY - spacing * CARD.top,
    bottom: titleY + spacing * CARD.bottom
  }
}

/** 一排卡片在整个画面中的位置，每张卡片各占一份宽度。 */
export function getCardLayout(
  row: readonly TextBox[],
  frame: { width: number; height: number }
): AugmentOverlayLayout {
  const { left, top, width, height } = AUGMENT_TITLE_REGION
  const { centers, spacing, top: cardTop } = measureCards(row)

  return {
    left: left + ((centers[0] - spacing / 2) / frame.width) * width,
    top: top + (cardTop / frame.height) * height,
    width: ((row.length * spacing) / frame.width) * width
  }
}

/** 每张卡片下方重随按钮的位置。 */
export function getRerollButtons(
  row: readonly TextBox[],
  frame: { width: number; height: number }
): ScreenRegion[] {
  const { left, top, width, height } = AUGMENT_TITLE_REGION
  const { centers, spacing } = measureCards(row)
  const { center, halfWidth, halfHeight } = REROLL_BUTTON
  const y = row[0].y + row[0].height / 2 + spacing * center

  return centers.map((x) => ({
    left: left + ((x - spacing * halfWidth) / frame.width) * width,
    top: top + ((y - spacing * halfHeight) / frame.height) * height,
    width: ((spacing * halfWidth * 2) / frame.width) * width,
    height: ((spacing * halfHeight * 2) / frame.height) * height
  }))
}

/** 每张卡只能重随一次，用过后按钮变灰。 */
export function isRerollAvailable([red, , blue]: readonly number[]) {
  return red - blue >= MIN_BUTTON_WARMTH
}

/** 鼠标位于第几张卡片上，不在任何卡片上时返回 null。卡片大小由名称的间距推算。 */
export function findCard(
  row: readonly TextBox[],
  frame: { width: number; height: number },
  cursor: CursorPosition
) {
  const { left, top, width, height } = AUGMENT_TITLE_REGION
  const x = ((cursor.x - left) / width) * frame.width
  const y = ((cursor.y - top) / height) * frame.height
  const { centers, spacing, top: cardTop, bottom: cardBottom } = measureCards(row)

  if (y < cardTop || y > cardBottom) {
    return null
  }

  const index = centers.findIndex((center) => Math.abs(x - center) <= spacing * CARD.halfWidth)
  return index < 0 ? null : index
}
