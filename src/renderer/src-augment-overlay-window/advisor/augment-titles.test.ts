import type { RecognizedText } from '@shared/shards/augment-recognition'
import { describe, expect, it } from 'vitest'

import { matchAugmentTitles } from './augment-titles'

const names = [
  { id: 1048, name: '珠光护手' },
  { id: 3123, name: '珠光手镯' },
  { id: 1007, name: '大力' },
  { id: 3018, name: '大腕' },
  { id: 1322, name: '罪恶快感' },
  { id: 3004, name: '罪恶快感！' },
  { id: 2054, name: '三重射击' },
  { id: 2055, name: '多重射击' },
  { id: 2140, name: '升级：贪欲九头蛇' }
]

function row(texts: string[]): RecognizedText[] {
  return texts.map((text) => ({ text, confidence: 0.95 }))
}

describe('augment title matching', () => {
  it('tells titles from descriptions and tolerates a misread character', () => {
    expect(matchAugmentTitles(row(['参与击杀后', '持续三秒', '每次刷新']), names)).toBeNull()
    expect(matchAugmentTitles(row(['珠光护乎', '大力', '升级:贪欲九头陀']), names)).toEqual({
      augmentIds: [1048, 1007, 2140],
      cards: [1048, 1007, 2140]
    })
  })

  it('leaves out names it cannot tell apart', () => {
    // 「口重射击」与两个名称的差距相同，「大口」过短，不接受误差。
    expect(matchAugmentTitles(row(['口重射击', '珠光手镯', '大腕']), names)).toEqual({
      augmentIds: [3123, 3018],
      cards: [null, 3123, 3018]
    })
    expect(matchAugmentTitles(row(['大口', '珠光手镯', '大腕']), names)?.augmentIds).toEqual([
      3123, 3018
    ])
  })

  it('separates names that differ only in punctuation', () => {
    expect(matchAugmentTitles(row(['罪恶快感!', '大力']), names)?.augmentIds).toEqual([3004, 1007])
    expect(matchAugmentTitles(row(['罪恶快感', '大力', '大腕']), names)?.augmentIds).toEqual([
      1322, 1007, 3018
    ])
  })

  it('ignores ordinary game text', () => {
    expect(matchAugmentTitles(row(['大力', '击杀', '助攻']), names)).toBeNull()
    expect(matchAugmentTitles([], names)).toBeNull()
  })
})
