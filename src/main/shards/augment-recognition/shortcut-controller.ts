import { type AugmentRecognitionMainContext, TOGGLE_SHORTCUT_TARGET_ID } from './context'

/** 用全局快捷键启动或关闭选卡推荐，在游戏中也能使用。 */
export class AugmentRecognitionShortcutController {
  constructor(private readonly _context: AugmentRecognitionMainContext) {}

  watch() {
    const { keyboardShortcuts, logger, mobxUtils, settings, settingService } = this._context

    mobxUtils.reaction(
      () => settings.toggleShortcut,
      (shortcut) => {
        if (!shortcut) {
          keyboardShortcuts.unregisterByTargetId(TOGGLE_SHORTCUT_TARGET_ID)

          return
        }

        try {
          keyboardShortcuts.register(TOGGLE_SHORTCUT_TARGET_ID, shortcut, 'normal', () => {
            void settingService.set('enabled', !settings.enabled)
          })
        } catch (error) {
          logger.warn('Failed to register augment advice shortcut', shortcut, error)
          void settingService.set('toggleShortcut', null)
        }
      },
      { fireImmediately: true }
    )
  }
}
