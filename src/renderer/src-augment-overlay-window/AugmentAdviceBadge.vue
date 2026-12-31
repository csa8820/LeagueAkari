<template>
  <div class="flex h-12 max-w-full items-stretch gap-1.5">
    <AugmentTierMark v-if="advice.tier" :tier="advice.tier" class="w-16" />
    <div
      v-else
      class="bg-la-bg text-la-fg/75 flex items-center rounded px-3 text-xs font-bold opacity-95"
    >
      {{ t('noData') }}
    </div>
    <div
      v-if="verdict !== 'other'"
      class="flex min-w-0 items-center rounded px-3 text-lg font-black whitespace-nowrap text-black"
      :class="verdict === 'best' ? 'bg-emerald-400' : 'bg-la-bg text-la-fg! opacity-95'"
    >
      {{ t(verdict) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import AugmentTierMark from '@renderer-shared/components/widgets/AugmentTierMark.vue'
import type { MayhemAugmentAdvice } from '@shared/data-adapter/analysis/mayhem'
import { useTranslation } from 'i18next-vue'

defineProps<{
  advice: MayhemAugmentAdvice
  verdict: 'best' | 'reroll' | 'other'
}>()

const { t } = useTranslation('renderer', { keyPrefix: 'augmentOverlay' })
</script>
