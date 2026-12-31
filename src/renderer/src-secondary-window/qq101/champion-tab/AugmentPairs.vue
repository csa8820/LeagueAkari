<template>
  <div class="flex h-9 gap-2">
    <div
      class="flex w-13 shrink-0 items-center justify-center rounded bg-fuchsia-400 text-xs font-bold text-black"
    >
      {{ t('pairs') }}
    </div>
    <div v-if="!pairs" class="text-la-fg/50 flex items-center text-xs">{{ t('pairsLoading') }}</div>
    <div v-else class="grid min-w-0 flex-1 grid-cols-3 gap-1">
      <div
        v-for="{ augmentIds, games, winRate } in pairs"
        :key="augmentIds.join()"
        class="bg-la-tint/5 flex min-w-0 items-center gap-1 rounded px-1"
      >
        <AugmentDisplay
          v-for="id in augmentIds"
          :key="id"
          :augment-id="id"
          :size="22"
          class="shrink-0"
        >
          <template #extra>
            <div class="mb-1">
              {{ augmentIds.map((augmentId) => resources.augments.name(augmentId)).join(' + ') }}
            </div>
            <div class="flex justify-between gap-6">
              <span class="text-la-fg/65">{{ t('pairWinRate') }}</span>
              <span class="font-bold tabular-nums">{{ (winRate * 100).toFixed(2) }}%</span>
            </div>
            <div class="flex justify-between gap-6">
              <span class="text-la-fg/65">{{ t('games') }}</span>
              <span class="font-bold tabular-nums">{{ formatCount(games) }}</span>
            </div>
          </template>
        </AugmentDisplay>
        <div class="min-w-0 flex-1 text-[10px] leading-3.5">
          <div v-for="id in augmentIds" :key="id" class="truncate">
            {{ resources.augments.name(id) }}
          </div>
        </div>
        <span class="text-xs font-bold tabular-nums">{{ Math.round(winRate * 100) }}%</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AugmentDisplay from '@renderer-shared/components/widgets/AugmentDisplay.vue'
import { useAkariResourceProvider } from '@renderer-shared/providers/akari-resource'
import type { MayhemAugmentPair } from '@shared/data-adapter/analysis/mayhem'
import { useTranslation } from 'i18next-vue'

import { formatCount } from '../format'

defineProps<{
  /** null 表示加载中。 */
  pairs: readonly MayhemAugmentPair[] | null
}>()

const { t } = useTranslation('renderer', { keyPrefix: 'qq101.details' })
const resources = useAkariResourceProvider()
</script>
