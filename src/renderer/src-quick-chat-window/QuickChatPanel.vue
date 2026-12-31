<template>
  <div
    class="bg-la-bg text-la-fg border-la-line/15 box-border flex h-full flex-col overflow-hidden rounded-lg border border-solid opacity-95"
  >
    <header
      class="border-la-line/10 box-border flex flex-none items-center gap-2 border-0 border-b border-solid pr-1 pl-3 [-webkit-app-region:drag]"
      :style="{ height: `${QUICK_CHAT_HEADER_HEIGHT}px` }"
    >
      <span class="flex-none text-xs font-bold">{{ t('title') }}</span>
      <span
        v-if="panel.templateName"
        class="bg-la-fg/10 text-la-fg/70 min-w-0 truncate rounded px-1.5 py-0.5 text-[11px]"
      >
        {{ panel.templateName }}
      </span>
      <button
        type="button"
        class="text-la-fg/60 hover:bg-la-fg/10 hover:text-la-fg ml-auto flex size-6 flex-none cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-sm [-webkit-app-region:no-drag]"
        :aria-label="t('panel.close')"
        @click="emit('close')"
      >
        <NIcon><CloseIcon /></NIcon>
      </button>
    </header>

    <div
      class="box-border flex min-h-0 flex-1 flex-col px-1.5"
      :style="{ paddingBlock: `${QUICK_CHAT_BODY_PADDING}px` }"
    >
      <div
        v-if="panel.items.length === 0"
        class="text-la-fg/60 flex flex-1 items-center justify-center text-xs"
      >
        {{ t('panel.empty') }}
      </div>

      <button
        v-for="item of panel.items"
        :key="item.slot"
        type="button"
        class="hover:bg-la-fg/10 active:bg-la-fg/15 box-border flex min-h-0 w-full flex-1 cursor-pointer items-center gap-2.5 rounded border-0 bg-transparent px-2 py-0 text-left font-[inherit] text-inherit"
        :class="{ 'bg-la-accent/15!': pendingSlots.includes(item.slot) }"
        @click="emit('select', item.slot)"
      >
        <kbd
          class="flex size-5 flex-none items-center justify-center rounded text-xs font-bold"
          :class="
            pendingSlots.includes(item.slot) ? 'bg-la-accent/30 text-la-accent' : 'bg-la-fg/10'
          "
        >
          {{ item.slot }}
        </kbd>
        <span class="min-w-0 truncate text-[13px]">{{ item.text }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { InGameSendQuickChatPanel } from '@shared/shards/in-game-send'
import {
  QUICK_CHAT_BODY_PADDING,
  QUICK_CHAT_HEADER_HEIGHT
} from '@shared/shards/window-manager/quick-chat-window'
import { Close as CloseIcon } from '@vicons/ionicons5'
import { useTranslation } from 'i18next-vue'
import { NIcon } from 'naive-ui'

defineProps<{
  panel: InGameSendQuickChatPanel
  /** 等待发送的喊话位，允许重复 */
  pendingSlots: number[]
}>()

const emit = defineEmits<{
  select: [slot: number]
  close: []
}>()

const { t } = useTranslation('renderer', { keyPrefix: 'toolkit.inGameSend.quickChat' })
</script>
