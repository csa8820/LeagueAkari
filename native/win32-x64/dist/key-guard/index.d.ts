/** Installs the hook. No key is blocked until `setBlockedKeys` is called. */
export declare function load(): void;
export declare function isLoaded(): boolean;
/**
 * Replaces the set of physical keys hidden from other applications. Blocked keys are still
 * reported by the input addon, and keys sent by `sendKey` / `sendString` are never blocked.
 */
export declare function setBlockedKeys(virtualKeyCodes: number[]): void;
