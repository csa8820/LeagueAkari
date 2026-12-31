<template>
  <SettingsSection
    :section-id="sectionId"
    :title="t(`qq101.details.${title}`)"
    :footer="t('qq101.details.opggAramNote')"
  >
    <SectionRequestStatus
      v-if="section.status !== 'ready'"
      :status="section.status"
      @retry="emit('retry')"
    />
    <SectionPlaceholder v-else-if="rows.length === 0" :description="t('qq101.empty')" />
    <div v-else class="p-3">
      <RecommendationRow v-for="(row, index) in rows" :key="index" :rank="index + 1">
        <slot :ids="row.ids" />

        <template #metrics>
          <StatisticValue>
            {{ formatRate(row.pick_rate) }}
            <template #caption>
              {{ t('qq101.sampleCount', { count: row.play, formatted: formatCount(row.play) }) }}
            </template>
          </StatisticValue>
          <StatisticValue :color="getWinRateColor(row.win / row.play)">
            {{ formatRate(row.win / row.play) }}
          </StatisticValue>
        </template>
      </RecommendationRow>
      <slot name="note" />
    </div>
  </SettingsSection>
</template>

<script setup lang="ts" generic="T">
import SettingsSection from '@renderer-shared/components/settings-navigation/SettingsSection.vue'
import RecommendationRow from '@secondary-window/components/champion-statistics/RecommendationRow.vue'
import StatisticValue from '@secondary-window/components/champion-statistics/StatisticValue.vue'
import { useWinRateTheme } from '@secondary-window/components/champion-statistics/theme'
import type { Qq101Section } from '@secondary-window/shards/champion-data/qq101/types'
import type { OpggAramChampionDetails } from '@shared/types/opgg'
import { useTranslation } from 'i18next-vue'
import { computed } from 'vue'

import { formatCount } from '../format'
import SectionPlaceholder from './SectionPlaceholder.vue'
import SectionRequestStatus from './SectionRequestStatus.vue'

interface Row {
  ids: T[]
  play: number
  win: number
  pick_rate: number
}

const { section, select } = defineProps<{
  sectionId: string
  title: 'skillOrder' | 'starting'
  section: Qq101Section<OpggAramChampionDetails>
  select: (data: OpggAramChampionDetails) => Row[]
}>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useTranslation()
const { getWinRateColor } = useWinRateTheme()

const rows = computed(() => (section.status === 'ready' ? select(section.data) : []))

const formatRate = (value: number) => `${(value * 100).toFixed(2)}%`
</script>
