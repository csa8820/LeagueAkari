/**
 * 张数减少多半是翻牌动画或漏识别，沿用上一手。
 */
export function trackHand(previous: readonly number[], ids: readonly number[]): readonly number[] {
  const missed = ids.length < previous.length && ids.some((id) => previous.includes(id))

  return missed ? previous : ids
}
