import { NativeAddonBinding } from '../addon-binding'
import type { AkariKeyGuardBinding } from '../bindings'

const addon = new NativeAddonBinding<AkariKeyGuardBinding>('key-guard', () =>
  require('../../addons/akari-key-guard-win64.node')
)

/** Installs the hook. No key is blocked until `setBlockedKeys` is called. */
export function load(): void {
  addon.load()
}

export function isLoaded(): boolean {
  return addon.isLoaded()
}

/**
 * Replaces the set of physical keys hidden from other applications. Blocked keys are still
 * reported by the input addon, and keys sent by `sendKey` / `sendString` are never blocked.
 */
export function setBlockedKeys(virtualKeyCodes: number[]): void {
  addon.get().setBlockedKeys(virtualKeyCodes)
}
