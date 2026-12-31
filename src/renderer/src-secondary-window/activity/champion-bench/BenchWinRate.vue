<template>
  <span
    class="h-(--bench-caption-height) text-center text-[10px] leading-(--bench-caption-height) whitespace-nowrap tabular-nums"
    :class="best ? 'text-la-link font-bold' : 'opacity-75'"
    aria-hidden="true"
  >
    {{ formatWinRate(winRate) }}
  </span>
</template>

<script setup lang="ts">
import { formatWinRate } from './format'

defineProps<{
  winRate: number | undefined
  best: boolean
}>()
</script>
