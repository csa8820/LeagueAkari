<template>
  <div class="flex flex-col gap-1.5 p-2">
    <div v-for="row in rows" :key="row.tier" class="flex gap-2">
      <AugmentTierMark :tier="row.tier" class="w-13" />
      <div
        class="bg-la-tint/5 grid min-h-14 min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] items-start gap-y-1 rounded p-1"
      >
        <component
          :is="clickable ? NButton : 'div'"
          v-for="item in row.items"
          :key="item.augmentId"
          v-bind="clickable ? { text: true } : {}"
          class="h-auto! min-w-0"
          @click="emit('open', item.augmentId)"
        >
          <div class="relative flex w-15 flex-col items-center gap-0.5 py-0.5">
            <span
              v-if="item.hot"
              class="pointer-events-none absolute top-0 right-1 rounded bg-red-600 px-0.5 text-[10px] leading-3.5 font-bold text-white"
            >
              {{ t('opgg.champion.augmentHot') }}
            </span>
            <AugmentDisplay :augment-id="item.augmentId" :rarity="item.rarity" :size="36">
              <template #extra>
                <div
                  v-for="{ label, value } in item.stats"
                  :key="label"
                  class="flex justify-between gap-6"
                >
                  <span class="text-la-fg/65">{{ label }}</span>
                  <span class="font-bold tabular-nums">{{ value }}</span>
                </div>
              </template>
            </AugmentDisplay>
            <span
              class="line-clamp-2 w-full text-center text-[11px] leading-3.5 break-all whitespace-normal"
            >
              {{ resources.augments.name(item.augmentId) }}
            </span>
          </div>
        </component>
        <div
          v-if="row.hidden > 0"
          class="text-la-fg/50 flex h-10 w-15 items-center justify-center text-xs"
        >
          +{{ row.hidden }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AugmentTierMark from '@renderer-shared/components/widgets/AugmentTierMark.vue'
import {
  type AugmentRarity,
  useAkariResourceProvider
} from '@renderer-shared/providers/akari-resource'
import AugmentDisplay from '@renderer-shared/components/widgets/AugmentDisplay.vue'
import { AUGMENT_TIERS, type AugmentTier } from '@shared/data-adapter/analysis/mayhem'
import { useTranslation } from 'i18next-vue'
import { NButton } from 'naive-ui'
import { computed } from 'vue'

export interface AugmentTierItem {
  augmentId: number
  tier: AugmentTier
  rarity?: AugmentRarity | null
  /** 选的人多，与强弱无关。 */
  hot?: boolean
  /** 悬停时显示的数据。 */
  stats: { label: string; value: string }[]
}

const {
  items,
  expanded,
  clickable = false
} = defineProps<{
  /** 同一档内保持传入的顺序。 */
  items: readonly AugmentTierItem[]
  /** 收起时只列出值得拿的几档。 */
  expanded: boolean
  clickable?: boolean
}>()

const emit = defineEmits<{ open: [augmentId: number] }>()

const COLLAPSED_TIERS = 3
const COLLAPSED_ITEMS = 13

const { t } = useTranslation()
const resources = useAkariResourceProvider()

const rows = computed(() => {
  const groups = Map.groupBy(items, ({ tier }) => tier)
  const tiers = AUGMENT_TIERS.filter((tier) => groups.has(tier))

  return tiers.slice(0, expanded ? Infinity : COLLAPSED_TIERS).map((tier) => {
    const group = groups.get(tier)!
    // 只多出一个时直接显示，占的位置与 +1 相同。
    const visible =
      expanded || group.length <= COLLAPSED_ITEMS + 1 ? group : group.slice(0, COLLAPSED_ITEMS)

    return { tier, items: visible, hidden: group.length - visible.length }
  })
})
</script>
