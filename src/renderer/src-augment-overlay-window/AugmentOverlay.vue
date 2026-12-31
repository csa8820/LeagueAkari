<template>
  <div v-if="hand" class="grid h-full auto-cols-fr grid-flow-col">
    <div
      v-for="(card, index) in cards"
      :key="index"
      class="flex min-w-0 items-end justify-center px-[4%]"
    >
      <AugmentAdviceBadge v-if="card" :advice="card.advice" :verdict="card.verdict" />
      <div
        v-else
        class="bg-la-bg text-la-fg/75 border-la-line/20 box-border truncate rounded-md border border-solid px-2.5 py-1.5 text-xs opacity-95"
      >
        {{ t('unrecognized') }}
      </div>
    </div>
  </div>
  <div v-else-if="notice" class="flex h-full items-end justify-center">
    <div
      class="bg-la-bg text-la-fg border-la-line/20 box-border truncate rounded-md border border-solid px-3 py-2 text-sm font-bold opacity-95"
    >
      {{ t(notice === 'windowed' ? 'status.windowed' : 'started') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAkariResourceProvider } from '@renderer-shared/providers/akari-resource'
import { useInstance } from '@renderer-shared/shards'
import { AugmentRecognitionRenderer } from '@renderer-shared/shards/augment-recognition'
import { useTranslation } from 'i18next-vue'
import { computed, watch } from 'vue'

import AugmentAdviceBadge from './AugmentAdviceBadge.vue'
import { useAugmentRecognition } from './advisor/use-augment-recognition'
import { useMayhemAdvisor } from './advisor/use-mayhem-advisor'
import { useStartNotice } from './advisor/use-start-notice'

const { t } = useTranslation('renderer', { keyPrefix: 'augmentOverlay' })
const resources = useAkariResourceProvider()
const recognition = useInstance(AugmentRecognitionRenderer)

const { inGame, augmentIds, advice, pendingRound, applyRecognized, applyPicked } =
  useMayhemAdvisor()

const { hand, status } = useAugmentRecognition({
  available: inGame,
  round: pendingRound,
  names: () => augmentIds.value.map((id) => ({ id, name: resources.augments.name(id) })),
  onRecognized: applyRecognized,
  onPicked: applyPicked
})

const notice = useStartNotice(status, () => hand.value !== null)

const getVerdict = (augmentId: number): 'best' | 'reroll' | 'other' => {
  const { ranking, reroll } = advice.value
  if (reroll.augmentIds.includes(augmentId)) {
    return 'reroll'
  }

  return ranking[0].augmentId === augmentId ? 'best' : 'other'
}

const cards = computed(() =>
  (hand.value?.cards ?? []).map((augmentId) => {
    const item = advice.value.ranking.find((row) => row.augmentId === augmentId)

    return (
      item && {
        advice: item,
        verdict: getVerdict(item.augmentId)
      }
    )
  })
)

watch(status, (value) => void recognition.setOverlayStatus(value), { immediate: true })
</script>
