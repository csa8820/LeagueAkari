<template>
  <OpggAramSection
    section-id="skill-order"
    title="skillOrder"
    :section="section"
    :select="selectOrders"
    @retry="emit('retry')"
  >
    <template #default="{ ids }">
      <RecommendationSequence :items="ids" ordered>
        <template #default="{ item: skill }">
          <span class="w-3 text-center text-sm font-bold">{{ skill }}</span>
        </template>
      </RecommendationSequence>
    </template>
    <template #note>
      <div v-if="!prioritizesUltimate" class="text-la-fg/70 mt-2 text-xs">
        {{ t('qq101.details.sealedUltimate') }}
      </div>
    </template>
  </OpggAramSection>
</template>

<script setup lang="ts">
import RecommendationSequence from '@secondary-window/components/champion-statistics/RecommendationSequence.vue'
import type { Qq101Section } from '@secondary-window/shards/champion-data/qq101/types'
import type { OpggAramChampionDetails } from '@shared/types/opgg'
import { useTranslation } from 'i18next-vue'
import { computed } from 'vue'

import OpggAramSection from './OpggAramSection.vue'
import { pickCommonRows } from './use-opgg-aram'

const { section } = defineProps<{ section: Qq101Section<OpggAramChampionDetails> }>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useTranslation()

const selectOrders = ({ skill_masteries: orders }: OpggAramChampionDetails) =>
  pickCommonRows(orders)

// 乌迪尔这类英雄的 R 与基础技能一同决定主次。
const prioritizesUltimate = computed(
  () => section.status === 'ready' && section.data.skill_masteries.at(0)?.ids.includes('R')
)
</script>
