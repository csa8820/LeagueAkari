/** 每一轮选取对应的英雄等级。 */
const ROUND_LEVELS = [3, 7, 11, 15]

export function countUnlockedRounds(level: number) {
  return ROUND_LEVELS.filter((required) => level >= required).length
}
