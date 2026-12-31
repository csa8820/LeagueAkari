<template>
  <div
    class="flex shrink-0 flex-col items-center justify-center rounded text-black"
    :style="{ backgroundColor: TIER_COLORS[tier] }"
  >
    <span class="text-lg leading-5 font-black tracking-tight">{{ tier }}</span>
    <span class="text-[11px] leading-4 font-bold whitespace-nowrap">
      {{ t(`gameAssets.augment.tiers.${tier}`) }}
    </span>
  </div>
</template>

<script setup lang="ts">
import type { AugmentTier } from '@shared/data-adapter/analysis/mayhem'
import { useTranslation } from 'i18next-vue'

defineProps<{ tier: AugmentTier }>()

/** 梯队榜惯用的由红到灰，深浅主题共用。 */
const TIER_COLORS: Record<AugmentTier, string> = {
  SSS: '#ff7b7b',
  SS: '#ffae66',
  S: '#ffd95e',
  A: '#9bdc7a',
  B: '#86bdf0',
  C: '#a9adb5'
}

const { t } = useTranslation()
</script>
