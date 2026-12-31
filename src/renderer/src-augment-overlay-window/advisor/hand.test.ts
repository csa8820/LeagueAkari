import { describe, expect, it } from 'vitest'

import { trackHand } from './hand'

describe('recognized hand', () => {
  it('keeps the hand through missed names but follows rerolls and new rounds', () => {
    expect(trackHand([1, 2, 3], [1, 3])).toEqual([1, 2, 3])
    expect(trackHand([1, 2, 3], [1, 4, 3])).toEqual([1, 4, 3])
    expect(trackHand([1, 2, 3], [7, 8])).toEqual([7, 8])
  })
})
