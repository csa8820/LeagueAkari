import { getItemSlot } from './item-slots'
import { PRIOR_GAMES, getDeviation, logit } from './statistics'

/** 鞋子之外的装备栏。 */
const ITEM_SLOT_COUNT = 5
/** 相对最热门装备的场次。冷门装备多为大优势时的选择，胜率虚高。 */
const MIN_LATER_PICK_SHARE = 0.1
/** 冷门鞋子多在后期替换，胜率同样虚高。 */
const MIN_BOOTS_PICK_SHARE = 0.3

/** 女神之泪需要尽早叠层，不适合放在核心装备之后。 */
const TEAR = 3070
/** 由同一小件合成的装备共享唯一被动：最后的轻语、耀光、提亚马特、女神之泪、枯萎珠宝。 */
const EXCLUSIVE_COMPONENTS = [3035, 3057, 3077, TEAR, 4630]
/** 斯特拉克、玛莫提乌斯、不朽盾弓的救主灵刃护盾互斥。 */
const LIFELINE_ITEMS = [3053, 3156, 6673]

export interface MayhemItemInfo {
  /** 合成所需的小件 */
  from: readonly number[]
  categories: readonly string[]
}

export interface MayhemItemStat {
  itemId: number
  games: number
  winRate: number
}

export interface MayhemBuildQuery {
  /** 来源给出的三件套，不区分先后。 */
  core: readonly number[]
  /** 该英雄的成装统计，不含鞋子。 */
  items: readonly MayhemItemStat[]
  baseWinRate: number
  catalog: Readonly<Record<number, MayhemItemInfo | undefined>>
}

function getExclusiveGroups(itemId: number, info: MayhemItemInfo | undefined) {
  const groups = EXCLUSIVE_COMPONENTS.filter((id) => info?.from.includes(id))

  return LIFELINE_ITEMS.includes(itemId) ? [...groups, LIFELINE_ITEMS[0]] : groups
}

function isPhysical({ categories }: MayhemItemInfo) {
  return categories.includes('Damage') || categories.includes('CriticalStrike')
}

function isMagic({ categories }: MayhemItemInfo) {
  return categories.includes('SpellDamage')
}

const bySlot = (a: number, b: number) => getItemSlot(a) - getItemSlot(b)

const strengthOf = ({ winRate, games }: MayhemItemStat, baseWinRate: number) =>
  getDeviation(winRate, games, logit(baseWinRate), PRIOR_GAMES.item)

/**
 * 按购买顺序排列三件套，并补齐其后的装备。
 * 单件胜率偏向后期装备，因此只用于三件套之后的选择。
 */
export function completeMayhemBuild({ core, items, baseWinRate, catalog }: MayhemBuildQuery) {
  const infos = core.flatMap((id) => catalog[id] ?? [])
  const hasPhysical = infos.some(isPhysical)
  const hasMagic = infos.some(isMagic)

  // 三件套已经确定伤害类型，后续装备不再混入另一种。
  const fitsDamage = (info: MayhemItemInfo) =>
    hasPhysical === hasMagic ||
    (!isPhysical(info) && !isMagic(info)) ||
    (hasPhysical ? isPhysical(info) : isMagic(info))

  const usedGroups = new Set(core.flatMap((id) => getExclusiveGroups(id, catalog[id])))
  const mostGames = Math.max(...items.map(({ games }) => games))
  const candidates = items
    .filter(({ itemId, games }) => {
      const info = catalog[itemId]

      return (
        info !== undefined &&
        !core.includes(itemId) &&
        games >= mostGames * MIN_LATER_PICK_SHARE &&
        fitsDamage(info) &&
        !info.from.includes(TEAR)
      )
    })
    .toSorted((a, b) => strengthOf(b, baseWinRate) - strengthOf(a, baseWinRate))

  const later: number[] = []
  for (const { itemId } of candidates) {
    if (core.length + later.length >= ITEM_SLOT_COUNT) {
      break
    }

    const groups = getExclusiveGroups(itemId, catalog[itemId])
    if (!groups.some((group) => usedGroups.has(group))) {
      later.push(itemId)
      groups.forEach((group) => usedGroups.add(group))
    }
  }

  return { core: core.toSorted(bySlot), later: later.toSorted(bySlot) }
}

export function pickMayhemBoots(boots: readonly MayhemItemStat[], baseWinRate: number) {
  const mostGames = Math.max(...boots.map(({ games }) => games))

  return (
    boots
      .filter(({ games }) => games >= mostGames * MIN_BOOTS_PICK_SHARE)
      .toSorted((a, b) => strengthOf(b, baseWinRate) - strengthOf(a, baseWinRate))
      .at(0)?.itemId ?? null
  )
}
