import type { RecognizedText } from '@shared/shards/augment-recognition'

const MIN_CONFIDENCE = 0.5
const MIN_MATCHES = 2

export interface AugmentName {
  id: number
  name: string
}

export interface AugmentTitleMatch {
  augmentIds: number[]

  /** 从左到右每张卡片对应的海克斯，没有认出时为 null */
  cards: (number | null)[]
}

/** 将同一行文字与海克斯名称比对。不是选取界面时返回 null。 */
export function matchAugmentTitles(
  row: readonly RecognizedText[],
  names: readonly AugmentName[]
): AugmentTitleMatch | null {
  const cards = row.map(({ text, confidence }) =>
    confidence >= MIN_CONFIDENCE ? matchName(text, names) : null
  )
  const augmentIds = new Set(cards.filter((id) => id !== null))

  return augmentIds.size >= MIN_MATCHES ? { augmentIds: [...augmentIds], cards } : null
}

function matchName(text: string, names: readonly AugmentName[]) {
  const target = normalize(text)
  if (!target) {
    return null
  }

  const candidates = names
    .map(({ id, name }) => {
      const normalized = normalize(name)
      return { id, name, length: normalized.length, distance: getDistance(target, normalized) }
    })
    .filter(({ distance, length }) => distance <= getAllowedErrors(length))
    .toSorted((a, b) => a.distance - b.distance)

  const tied = candidates.filter(({ distance }) => distance === candidates[0].distance)
  if (tied.length <= 1) {
    return tied.at(0)?.id ?? null
  }

  // 仅标点不同的名称以读到的标点区分，例如「罪恶快感」与「罪恶快感！」。
  const compact = compactWidth(text)
  return tied.find(({ name }) => compactWidth(name) === compact)?.id ?? null
}

/** 短名称改动一个字就可能变成另一个海克斯，必须完全一致。 */
function getAllowedErrors(length: number) {
  if (length <= 3) {
    return 0
  }

  return length <= 6 ? 1 : 2
}

function compactWidth(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\s/g, '')
}

function normalize(text: string) {
  return compactWidth(text).replace(/[^\p{L}\p{N}]/gu, '')
}

function getDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index)

  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]
    row[0] = i

    for (let j = 1; j <= b.length; j++) {
      const above = row[j]
      row[j] = Math.min(above + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }

  return row[b.length]
}
