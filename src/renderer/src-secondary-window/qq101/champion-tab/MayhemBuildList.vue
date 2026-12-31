<template>
  <div class="p-3">
    <RecommendationRow v-for="(build, index) in builds" :key="index" :rank="index + 1">
      <ItemSequence :item-ids="build.core" @open="emit('open', $event)" />
      <template v-if="build.later.length">
        <span class="text-la-fg/50 mx-0.5">+</span>
        <ItemSequence :item-ids="build.later" @open="emit('open', $event)" />
      </template>
      <template v-if="build.boots">
        <span class="text-la-fg/50 mx-0.5">+</span>
        <ItemSequence :item-ids="[build.boots]" @open="emit('open', $event)" />
      </template>

      <template #metrics>
        <StatisticValue>
          {{ formatRate(build.pickRate) }}
          <template #caption>{{ t('qq101.details.pickRate') }}</template>
        </StatisticValue>
        <StatisticValue :color="getWinRateColor(build.winRate)">
          {{ formatRate(build.winRate) }}
        </StatisticValue>
      </template>
    </RecommendationRow>
  </div>
</template>

<script setup lang="ts">
import RecommendationRow from '@secondary-window/components/champion-statistics/RecommendationRow.vue'
import StatisticValue from '@secondary-window/components/champion-statistics/StatisticValue.vue'
import { useWinRateTheme } from '@secondary-window/components/champion-statistics/theme'
import type { MayhemBuild } from '@secondary-window/shards/champion-data/qq101/mayhem-builds'
import { useTranslation } from 'i18next-vue'

import ItemSequence from './ItemSequence.vue'

defineProps<{ builds: readonly MayhemBuild[] }>()

const emit = defineEmits<{ open: [itemId: number] }>()

const { t } = useTranslation()
const { getWinRateColor } = useWinRateTheme()

const formatRate = (value: number) => `${(value * 100).toFixed(2)}%`
</script>
