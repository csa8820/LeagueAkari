<template>
  <SettingsSection setting-id="toolkit.in-game-send.quick-chat" :title="t('title')">
    <SettingsRow
      setting-id="toolkit.in-game-send.quick-chat.shortcut"
      :label-width="260"
      :disabled="!!unavailableReason"
      :label="t('shortcut.label')"
      :label-description="t('shortcut.description')"
    >
      <ShortcutSelector
        :shortcut-id="igs.settings.quickChatShortcut || null"
        :target-id="IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID"
        @update:shortcut-id="(id) => ig.setQuickChatShortcut(id)"
      />
    </SettingsRow>

    <SettingsRow
      setting-id="toolkit.in-game-send.quick-chat.template"
      :label-width="260"
      :label="t('template.label')"
      :label-description="t('template.description')"
    >
      <div class="flex items-center gap-2">
        <NSelect
          class="w-48!"
          size="small"
          :value="current.id"
          :options="templateOptions"
          @update:value="selectTemplate"
        />
        <NButton
          size="small"
          :disabled="templates.length >= IN_GAME_SEND_QUICK_CHAT_TEMPLATE_MAX_COUNT"
          @click="createTemplate"
        >
          {{ t('template.create') }}
        </NButton>
        <NPopconfirm @positive-click="deleteTemplate">
          <template #trigger>
            <NButton size="small" :disabled="templates.length <= 1">
              {{ t('template.delete') }}
            </NButton>
          </template>
          {{ t('template.deleteConfirm', { name: getTemplateLabel(current) }) }}
        </NPopconfirm>
      </div>
    </SettingsRow>

    <SettingsRow
      setting-id="toolkit.in-game-send.quick-chat.phrases"
      :label-width="200"
      :label-min-width="160"
      align="start"
      :label="t('phrases.label')"
      :label-description="t('phrases.description')"
    >
      <div class="flex w-150 max-w-full flex-col gap-1.5">
        <NInput
          v-model:value="current.name"
          class="mb-1"
          size="small"
          :maxlength="IN_GAME_SEND_QUICK_CHAT_TEMPLATE_NAME_MAX_LENGTH"
          :placeholder="t('template.name')"
          :input-props="{ 'aria-label': t('template.name') }"
          @change="saveTemplates"
        >
          <template #prefix>
            <span class="text-la-fg/60 mr-1 text-xs">{{ t('template.name') }}</span>
          </template>
        </NInput>
        <div v-for="(_, index) of current.phrases" :key="index" class="flex items-center gap-2">
          <span class="text-la-fg/60 w-4 flex-none text-center text-xs font-bold">
            {{ index + 1 }}
          </span>
          <NInput
            v-model:value="current.phrases[index]"
            size="small"
            clearable
            :maxlength="IN_GAME_SEND_QUICK_CHAT_PHRASE_MAX_LENGTH"
            :placeholder="t('phrases.placeholder')"
            :input-props="{ 'aria-label': t('phrases.inputLabel', { slot: index + 1 }) }"
            @change="saveTemplates"
          />
        </div>
      </div>
    </SettingsRow>

    <template #footer>
      <div v-if="unavailableReason" class="text-yellow-700/80 dark:text-yellow-300/80">
        {{ t('unavailable', { reason: unavailableReason }) }}
      </div>
      <div>{{ t('usage') }}</div>
    </template>
  </SettingsSection>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/settings-navigation/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/settings-navigation/SettingsSection.vue'
import { useComponentName } from '@renderer-shared/composables/useComponentName'
import { useInstance } from '@renderer-shared/shards'
import { InGameSendRenderer } from '@renderer-shared/shards/in-game-send'
import { useInGameSendStore } from '@renderer-shared/shards/in-game-send/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import {
  IN_GAME_SEND_QUICK_CHAT_PHRASE_MAX_LENGTH,
  IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID,
  IN_GAME_SEND_QUICK_CHAT_TEMPLATE_MAX_COUNT,
  IN_GAME_SEND_QUICK_CHAT_TEMPLATE_NAME_MAX_LENGTH,
  type InGameSendQuickChatTemplate,
  normalizeInGameSendQuickChatPhrases,
  resolveInGameSendQuickChatTemplate
} from '@shared/shards/in-game-send'
import { useTranslation } from 'i18next-vue'
import { NButton, NInput, NPopconfirm, NSelect, useMessage } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import ShortcutSelector from '@main-window/components/ShortcutSelector.vue'

import { useNativeInputStatus } from './presets/composables/useNativeInputStatus'

const { t } = useTranslation('renderer', { keyPrefix: 'toolkit.inGameSend.quickChat' })

const igs = useInGameSendStore()
const ig = useInstance(InGameSendRenderer)
const logger = useInstance(LoggerRenderer)
const componentName = useComponentName()
const message = useMessage()

const { unavailableReason } = useNativeInputStatus()

/** 编辑中的副本，避免输入内容在保存前被同步覆盖 */
const templates = ref<InGameSendQuickChatTemplate[]>([])

watch(
  () => igs.settings.quickChatTemplates,
  (value) => {
    templates.value = value.map((template) => ({ ...template, phrases: [...template.phrases] }))
  },
  { immediate: true }
)

const current = computed(() =>
  resolveInGameSendQuickChatTemplate(templates.value, igs.settings.quickChatTemplateId)
)

const getTemplateLabel = (template: InGameSendQuickChatTemplate) =>
  template.name.trim() || t('template.unnamed')

const templateOptions = computed(() =>
  templates.value.map((template) => ({ label: getTemplateLabel(template), value: template.id }))
)

const save = async (action: () => Promise<unknown>) => {
  try {
    await action()
  } catch (error) {
    logger.warn(componentName, 'Failed to save quick chat templates', error)
    message.error(() => t('phrases.saveFailed'))
  }
}

const saveTemplates = () =>
  save(() =>
    ig.setQuickChatTemplates(
      templates.value.map((template) => ({ ...template, phrases: [...template.phrases] }))
    )
  )

const selectTemplate = (id: string) => save(() => ig.setQuickChatTemplateId(id))

const createTemplate = async () => {
  const id = crypto.randomUUID()

  templates.value.push({
    id,
    name: t('template.newName', { index: templates.value.length + 1 }),
    phrases: normalizeInGameSendQuickChatPhrases([])
  })

  await saveTemplates()
  await selectTemplate(id)
}

const deleteTemplate = async () => {
  const { id } = current.value
  const remaining = templates.value.filter((template) => template.id !== id)

  if (remaining.length === 0) {
    return
  }

  templates.value = remaining
  await saveTemplates()
  await selectTemplate(remaining[0].id)
}
</script>
