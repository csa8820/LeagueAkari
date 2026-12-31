import { AUGMENT_TITLE_REGION, type AugmentRecognitionFrame, type TextBox } from '.'

/** 以下尺寸均为相对游戏画面高度的比例。 */
const MIN_TEXT_HEIGHT = 0.011
const MAX_TEXT_HEIGHT = 0.045
const HORIZONTAL_GAP = 0.013
const VERTICAL_GAP = 0.005
const MAX_CENTER_ERROR = 0.02

const MIN_ASPECT = 1.3
/** 全角标点两侧的空白，相对文字高度的倍数。 */
const PUNCTUATION_GAP = 1.6
const TEXT_BRIGHTNESS = 110
const MAX_ROWS = 3
const MAX_CHOICES = 4
const CELL = 2

/**
 * 找出可能是海克斯名称的文字行。
 *
 * 卡片以画面中线左右对称，名称位于同一行且字号大于描述，因此不依赖卡片的固定坐标。
 */
export function findTitleRows(frame: AugmentRecognitionFrame): TextBox[][] {
  const gameHeight = frame.height / AUGMENT_TITLE_REGION.height
  const center = frame.width / 2
  const tolerance = gameHeight * MAX_CENTER_ERROR

  const boxes = findTextBoxes(frame, gameHeight).toSorted((a, b) => a.y - b.y)
  const rows: TextBox[][] = []

  for (const box of boxes) {
    const row = rows.find(
      ([first]) =>
        Math.abs(first.y + first.height / 2 - box.y - box.height / 2) < first.height / 2 &&
        Math.max(first.height, box.height) < Math.min(first.height, box.height) * 1.6
    )

    if (row) {
      row.push(box)
    } else {
      rows.push([box])
    }
  }

  return rows
    .map((row) => {
      const offsets = row.map((box) => box.x + box.width / 2 - center)

      return row
        .filter((_, index) =>
          offsets.some((offset) => Math.abs(offset + offsets[index]) < tolerance)
        )
        .toSorted((a, b) => a.x - b.x)
    })
    .filter((row) => row.length >= 2 && row.length <= MAX_CHOICES)
    .toSorted((a, b) => getRowHeight(b) - getRowHeight(a))
    .slice(0, MAX_ROWS)
}

function getRowHeight(row: TextBox[]) {
  return row.reduce((sum, box) => sum + box.height, 0) / row.length
}

function findTextBoxes({ pixels, width, height }: AugmentRecognitionFrame, gameHeight: number) {
  const columns = Math.floor(width / CELL)
  const rows = Math.floor(height / CELL)
  const mask = new Uint8Array(columns * rows)

  for (let y = 0; y < rows * CELL; y++) {
    for (let x = 0; x < columns * CELL; x++) {
      if (isTextPixel(pixels, (y * width + x) * 4)) {
        mask[Math.floor(y / CELL) * columns + Math.floor(x / CELL)] = 1
      }
    }
  }

  // 先连接同一行的笔画和字符，再按连通区域取得整行文字。
  const joined = closeGaps(
    closeGaps(mask, columns, rows, 1, Math.round((gameHeight * HORIZONTAL_GAP) / CELL)),
    columns,
    rows,
    columns,
    Math.round((gameHeight * VERTICAL_GAP) / CELL)
  )

  const parts = findComponents(joined, columns, rows)
    .map((box) => ({
      x: box.x * CELL,
      y: box.y * CELL,
      width: box.width * CELL,
      height: box.height * CELL
    }))
    .filter(
      (box) =>
        box.height >= gameHeight * MIN_TEXT_HEIGHT && box.height <= gameHeight * MAX_TEXT_HEIGHT
    )

  return mergeParts(parts).filter((box) => box.width >= box.height * MIN_ASPECT)
}

/** 合并被标点空白分开的同一行文字。边框等大块区域此前已排除，不会被并入。 */
function mergeParts(parts: TextBox[]) {
  const merged: TextBox[] = []

  for (const part of parts.toSorted((a, b) => a.x - b.x)) {
    const line = merged.find((box) => {
      const gap = part.x - box.x - box.width
      const height = Math.max(part.height, box.height)
      const centerOffset = box.y + box.height / 2 - part.y - part.height / 2

      return (
        gap <= height * PUNCTUATION_GAP &&
        Math.abs(centerOffset) < height / 3 &&
        height < Math.min(part.height, box.height) * 1.6
      )
    })

    if (!line) {
      merged.push({ ...part })
      continue
    }

    const right = Math.max(line.x + line.width, part.x + part.width)
    const bottom = Math.max(line.y + line.height, part.y + part.height)
    line.y = Math.min(line.y, part.y)
    line.width = right - line.x
    line.height = bottom - line.y
  }

  return merged
}

/** 名称为米白色，三个通道都较亮。 */
export function isTextPixel(pixels: Uint8Array, offset: number) {
  return (
    pixels[offset] > TEXT_BRIGHTNESS &&
    pixels[offset + 1] > TEXT_BRIGHTNESS &&
    pixels[offset + 2] > TEXT_BRIGHTNESS
  )
}

/** 填平同一行或同一列中不超过 gap 的空隙，step 为 1 时按行处理，为列数时按列处理。 */
function closeGaps(mask: Uint8Array, columns: number, rows: number, step: number, gap: number) {
  const result = mask.slice()
  const horizontal = step === 1
  const lineCount = horizontal ? rows : columns
  const length = horizontal ? columns : rows

  for (let line = 0; line < lineCount; line++) {
    const start = horizontal ? line * columns : line
    let previous = -1

    for (let index = 0; index < length; index++) {
      if (!mask[start + index * step]) {
        continue
      }

      if (previous >= 0 && index - previous <= gap + 1) {
        for (let fill = previous + 1; fill < index; fill++) {
          result[start + fill * step] = 1
        }
      }

      previous = index
    }
  }

  return result
}

function findComponents(mask: Uint8Array, columns: number, rows: number): TextBox[] {
  const boxes: TextBox[] = []
  const pending = mask.slice()
  const stack: number[] = []

  for (let start = 0; start < pending.length; start++) {
    if (!pending[start]) {
      continue
    }

    let left = columns
    let right = 0
    let top = rows
    let bottom = 0

    pending[start] = 0
    stack.push(start)

    while (stack.length > 0) {
      const index = stack.pop()!
      const x = index % columns
      const y = (index - x) / columns

      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)

      for (let ny = Math.max(0, y - 1); ny <= Math.min(rows - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(columns - 1, x + 1); nx++) {
          const next = ny * columns + nx
          if (pending[next]) {
            pending[next] = 0
            stack.push(next)
          }
        }
      }
    }

    boxes.push({ x: left, y: top, width: right - left + 1, height: bottom - top + 1 })
  }

  return boxes
}
