<template>
  <div>
    <AugmentPairs
      v-if="!pairs || visiblePairs.length"
      :pairs="pairs && visiblePairs"
      class="px-2 pt-2"
    />
    <AugmentTierList :items="items" :expanded="expanded" clickable @open="emit('open', $event)" />
  </div>
</template>

<script setup lang="ts">
import AugmentTierList from '@secondary-window/components/champion-statistics/AugmentTierList.vue'
import { useNamedAugment } from '@secondary-window/components/champion-statistics/use-named-augment'
import {
  type MayhemAugmentPair,
  type MayhemAugmentStat,
  getAugmentStrength,
  toAugmentTier
} from '@shared/data-adapter/analysis/mayhem'
import { useTranslation } from 'i18next-vue'
import { computed } from 'vue'

import { formatCount } from '../format'
import AugmentPairs from './AugmentPairs.vue'

const { rows, pairs } = defineProps<{
  rows: readonly MayhemAugmentStat[]
  /** 最强的搭配，null 表示加载中。 */
  pairs: readonly MayhemAugmentPair[] | null
  expanded: boolean
}>()

const emit = defineEmits<{ open: [augmentId: number] }>()

const { t } = useTranslation('renderer', { keyPrefix: 'qq101.details' })

const MAX_PAIRS = 3

const isNamed = useNamedAugment()

const visiblePairs = computed(() =>
  (pairs ?? []).filter(({ augmentIds }) => augmentIds.every(isNamed)).slice(0, MAX_PAIRS)
)

const formatRate = (value: number) => `${(value * 100).toFixed(2)}%`

const items = computed(() =>
  rows
    .filter(({ augmentId }) => isNamed(augmentId))
    .map((row) => ({ row, strength: getAugmentStrength(row) }))
    .toSorted((a, b) => b.strength - a.strength)
    .map(({ row, strength }) => ({
      augmentId: row.augmentId,
      tier: toAugmentTier(strength),
      rarity: row.rarity,
      stats: [
        { label: t('winRate'), value: formatRate(row.winRate) },
        { label: t('lift'), value: `${row.lift > 0 ? '+' : ''}${formatRate(row.lift)}` },
        { label: t('games'), value: formatCount(row.games) }
      ]
    }))
)
</script>
