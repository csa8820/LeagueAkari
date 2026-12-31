"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.load = load;
exports.isLoaded = isLoaded;
exports.setBlockedKeys = setBlockedKeys;
const addon_binding_1 = require("../addon-binding");
const addon = new addon_binding_1.NativeAddonBinding('key-guard', () => require('../../addons/akari-key-guard-win64.node'));
/** Installs the hook. No key is blocked until `setBlockedKeys` is called. */
function load() {
    addon.load();
}
function isLoaded() {
    return addon.isLoaded();
}
/**
 * Replaces the set of physical keys hidden from other applications. Blocked keys are still
 * reported by the input addon, and keys sent by `sendKey` / `sendString` are never blocked.
 */
function setBlockedKeys(virtualKeyCodes) {
    addon.get().setBlockedKeys(virtualKeyCodes);
}
