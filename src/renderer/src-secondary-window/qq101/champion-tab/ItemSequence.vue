<template>
  <RecommendationSequence :items="itemIds" :ordered="ordered">
    <template #default="{ item: id }">
      <NButton
        text
        :aria-label="resources.items.display(id)?.name ?? String(id)"
        @click="emit('open', id)"
      >
        <ItemDisplay v-if="resources.items.display(id)" :item-id="id" :size="24" />
        <span v-else class="text-xs">#{{ id }}</span>
      </NButton>
    </template>
  </RecommendationSequence>
</template>

<script setup lang="ts">
import ItemDisplay from '@renderer-shared/components/widgets/ItemDisplay.vue'
import { useAkariResourceProvider } from '@renderer-shared/providers/akari-resource'
import RecommendationSequence from '@secondary-window/components/champion-statistics/RecommendationSequence.vue'
import { NButton } from 'naive-ui'

const { ordered = true } = defineProps<{ itemIds: readonly number[]; ordered?: boolean }>()

const emit = defineEmits<{ open: [itemId: number] }>()

const resources = useAkariResourceProvider()
</script>
