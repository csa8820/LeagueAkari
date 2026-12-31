<template>
  <SettingsSection
    v-if="augments.length"
    section-id="augments"
    :title="t('opgg.champion.augments')"
    :footer="t('opgg.champion.augmentTierNote')"
  >
    <template #headerSuffix>
      <div class="flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <NRadioGroup v-model:value="augmentRarity" size="small" class="max-w-full">
          <NFlex :size="12" class="justify-end">
            <AugmentRarityRadio
              v-for="group of augments"
              :key="group.rarity"
              :rarity="group.rarity"
            >
              {{ t(`opgg.champion.${rarityLabels[group.rarity]}`) }}
            </AugmentRarityRadio>
          </NFlex>
        </NRadioGroup>
        <ExpandButton v-model:expanded="isAugmentsExpanded" />
      </div>
    </template>

    <AugmentTierList :items="selectedAugments" :expanded="isAugmentsExpanded" />
  </SettingsSection>
</template>

<script setup lang="ts">
import SettingsSection from '@renderer-shared/components/settings-navigation/SettingsSection.vue'
import AugmentRarityRadio from '@secondary-window/components/champion-statistics/AugmentRarityRadio.vue'
import AugmentTierList from '@secondary-window/components/champion-statistics/AugmentTierList.vue'
import ExpandButton from '@secondary-window/components/champion-statistics/ExpandButton.vue'
import { useNamedAugment } from '@secondary-window/components/champion-statistics/use-named-augment'
import type { OpggKiwiAugmentRarity } from '@shared/types/champion-data/opgg'
import { useTranslation } from 'i18next-vue'
import { NFlex, NRadioGroup } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { useOpggPage } from '../context'

const { champion } = useOpggPage()
const { t } = useTranslation()

/** 选取份额，单位为百分比。平均每张约 0.7，每个英雄通常有十来张达到。 */
const HOT_POPULARITY = 2

const isNamed = useNamedAugment()

const augmentRarity = ref<OpggKiwiAugmentRarity>()
const isAugmentsExpanded = ref(false)

const rarityLabels = {
  all: 'augmentAll',
  kSilver: 'augmentSilver',
  kGold: 'augmentGold',
  kPrismatic: 'augmentPrism'
} as const

const augments = computed(() =>
  champion.value?.kind === 'aram_mayhem' ? champion.value.kiwiAugmentGroups : []
)

const selectedAugments = computed(() => {
  const group = augments.value.find(({ rarity }) => rarity === augmentRarity.value)

  return (group?.augments ?? [])
    .filter(({ augmentId }) => isNamed(augmentId))
    .map(({ augmentId, tier, rarity, performance, popular }) => ({
      augmentId,
      rarity,
      tier,
      hot: popular >= HOT_POPULARITY,
      stats: [
        { label: t('opgg.statistics.performance.label'), value: String(performance) },
        { label: t('opgg.statistics.popular.label'), value: String(popular) }
      ]
    }))
})

watch(
  () => augments.value.map((group) => group.rarity),
  (rarities) => {
    if (!rarities.length) {
      augmentRarity.value = undefined

      return
    }

    const selectedRarity = augmentRarity.value

    if (!selectedRarity || !rarities.includes(selectedRarity)) {
      augmentRarity.value = rarities[0]
    }
  },
  { immediate: true }
)

watch(
  champion,
  (value) => {
    if (!value) {
      isAugmentsExpanded.value = false
    }
  },
  { immediate: true }
)
</script>
