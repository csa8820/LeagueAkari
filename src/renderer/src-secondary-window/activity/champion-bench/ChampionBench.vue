<template>
  <SettingsSection>
    <div class="@container mx-auto box-border max-w-120 px-3 py-2">
      <div class="bench-strip" :class="{ 'bench-strip-rated': winRates }">
        <NSpin :show="selecting" :delay="200" :size="16" :aria-busy="selecting">
          <BenchTooltip :text="currentLabel">
            <ChampionIcon
              :champion-id="currentChampionId ?? -1"
              class="box-border size-(--bench-icon-size) rounded-sm border border-solid"
              :class="currentChampionId ? 'border-la-link' : 'border-la-line/20'"
              role="img"
              :aria-label="t('activity.championBench.current')"
            />
          </BenchTooltip>
          <BenchWinRate
            v-if="winRates && currentChampionId"
            class="block"
            :win-rate="winRates.get(currentChampionId)"
            :best="currentChampionId === bestChampionId"
          />
        </NSpin>

        <div class="bench-divider" aria-hidden="true" />

        <div
          class="flex min-w-0 flex-col motion-safe:transition-[row-gap] motion-safe:duration-240"
          :class="subset.length && champions.length ? 'gap-y-2' : 'gap-y-0'"
        >
          <BenchChampionPool
            personal
            :champions="subset"
            :win-rates="winRates"
            :best-champion-id="bestChampionId"
            @select="(id, complete) => emit('select', id, complete)"
          />
          <BenchChampionPool
            :champions="champions"
            :win-rates="winRates"
            :best-champion-id="bestChampionId"
            :fill-row="champions.length > 0 || subset.length === 0"
            @select="(id, complete) => emit('select', id, complete)"
          />
        </div>
      </div>
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import SettingsSection from '@renderer-shared/components/settings-navigation/SettingsSection.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useAkariResourceProvider } from '@renderer-shared/providers/akari-resource'
import { useTranslation } from 'i18next-vue'
import { NSpin } from 'naive-ui'
import { computed } from 'vue'

import BenchChampionPool from './BenchChampionPool.vue'
import BenchTooltip from './BenchTooltip.vue'
import BenchWinRate from './BenchWinRate.vue'
import { formatWinRate } from './format'
import type { BenchChampionOption } from './types'

const { currentChampionId, champions, subset, winRates } = defineProps<{
  currentChampionId: number | null
  champions: readonly BenchChampionOption[]
  subset: readonly BenchChampionOption[]
  selecting?: boolean
  /** 没有数据时不显示胜率 */
  winRates?: ReadonlyMap<number, number> | null
}>()

const emit = defineEmits<{
  select: [championId: number, complete: boolean]
}>()

const { t } = useTranslation()
const resources = useAkariResourceProvider()

const currentLabel = computed(() => {
  if (!currentChampionId) {
    return
  }

  const name = resources.champions.name(currentChampionId)
  const winRate = winRates?.get(currentChampionId)

  return winRate === undefined
    ? name
    : t('activity.championBench.winRate', { name, winRate: formatWinRate(winRate) })
})

/** 当前英雄和可换英雄中胜率最高的一个，只有一个可选时不标记。 */
const bestChampionId = computed(() => {
  const ids = [...subset, ...champions]
    .filter(({ availability }) => availability !== 'locked')
    .map(({ championId }) => championId)

  if (currentChampionId) {
    ids.push(currentChampionId)
  }

  const rated = ids.filter((id) => winRates?.has(id))
  if (rated.length < 2) {
    return null
  }

  return rated.reduce((best, id) => (winRates!.get(id)! > winRates!.get(best)! ? id : best))
})
</script>

<style scoped>
.bench-strip {
  --bench-gutter: 1.5rem;
  --bench-caption-height: 0px;

  /* Eleven portraits share the space left after the divider and nine bench gaps. */
  --bench-icon-size: min(2.25rem, calc((100cqi - var(--bench-gutter) - 2.25rem) / 11));
  display: grid;
  grid-template-columns: var(--bench-icon-size) var(--bench-gutter) minmax(0, 1fr);
  align-items: start;
}

.bench-strip-rated {
  --bench-caption-height: 0.875rem;
}

.bench-divider {
  place-self: stretch center;
  width: 1px;
  background: rgb(var(--la-card-border-rgb) / 20%);
}
</style>
