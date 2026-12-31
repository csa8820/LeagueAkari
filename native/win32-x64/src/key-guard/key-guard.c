// Swallows selected physical keys before they reach the foreground window.
//
// The input addon only observes keys. This addon owns a second low-level hook that always
// forwards the event to the other hooks first, so shortcuts keep working for swallowed keys.
#include <node_api.h>
#include <windows.h>

#define KEY_COUNT 256

static volatile LONG blockedKeys[KEY_COUNT];
// Only accessed by the hook thread. Marks keys whose key-down never reached the system.
static BOOL swallowedKeys[KEY_COUNT];

static HANDLE hookThread = NULL;
static HANDLE hookReadyEvent = NULL;
static DWORD hookThreadId = 0;
static DWORD hookError = ERROR_SUCCESS;

static LRESULT CALLBACK KeyGuardHook(int code, WPARAM wParam, LPARAM lParam) {
  LRESULT next = CallNextHookEx(NULL, code, wParam, lParam);
  if (code != HC_ACTION || next != 0) {
    return next;
  }

  const KBDLLHOOKSTRUCT* event = (const KBDLLHOOKSTRUCT*)lParam;
  DWORD key = event->vkCode;
  if (key >= KEY_COUNT || (event->flags & LLKHF_INJECTED)) {
    return next;
  }

  if (wParam == WM_KEYDOWN || wParam == WM_SYSKEYDOWN) {
    // A held key keeps repeating after it is unblocked, so swallow it until it is released.
    if (swallowedKeys[key]) {
      return 1;
    }

    if (InterlockedCompareExchange(&blockedKeys[key], 0, 0)) {
      // The system already considers this key down when it was pressed before being blocked.
      // Swallow the repeats, but let its key-up through or the key would get stuck.
      if (!(GetAsyncKeyState((int)key) & 0x8000)) {
        swallowedKeys[key] = TRUE;
      }
      return 1;
    }
  } else if (swallowedKeys[key]) {
    swallowedKeys[key] = FALSE;
    return 1;
  }

  return next;
}

static DWORD WINAPI KeyGuardThread(LPVOID parameter) {
  (void)parameter;
  MSG message;

  // Force creation of this thread's message queue before WM_QUIT can be posted.
  PeekMessageW(&message, NULL, WM_USER, WM_USER, PM_NOREMOVE);

  HHOOK hook = SetWindowsHookExW(WH_KEYBOARD_LL, KeyGuardHook, GetModuleHandleW(NULL), 0);
  hookError = hook ? ERROR_SUCCESS : GetLastError();
  SetEvent(hookReadyEvent);

  if (hook) {
    while (GetMessageW(&message, NULL, 0, 0) > 0) {
    }
    UnhookWindowsHookEx(hook);
  }
  return 0;
}

static void StopKeyGuard(void* data) {
  (void)data;
  if (hookThread) {
    PostThreadMessageW(hookThreadId, WM_QUIT, 0, 0);
    WaitForSingleObject(hookThread, INFINITE);
    CloseHandle(hookThread);
    hookThread = NULL;
  }
}

static BOOL StartKeyGuard(void) {
  hookReadyEvent = CreateEventW(NULL, TRUE, FALSE, NULL);
  if (!hookReadyEvent) {
    return FALSE;
  }

  hookThread = CreateThread(NULL, 0, KeyGuardThread, NULL, 0, &hookThreadId);
  if (hookThread) {
    WaitForSingleObject(hookReadyEvent, INFINITE);
  }
  CloseHandle(hookReadyEvent);
  hookReadyEvent = NULL;

  if (hookThread && hookError != ERROR_SUCCESS) {
    StopKeyGuard(NULL);
  }
  return hookThread != NULL;
}

// setBlockedKeys(virtualKeyCodes: number[]): void
static napi_value SetBlockedKeys(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argument;
  uint32_t length = 0;
  BOOL next[KEY_COUNT];

  for (int key = 0; key < KEY_COUNT; ++key) {
    next[key] = FALSE;
  }

  if (napi_get_cb_info(env, info, &argc, &argument, NULL, NULL) != napi_ok || argc < 1 ||
      napi_get_array_length(env, argument, &length) != napi_ok) {
    napi_throw_type_error(env, NULL, "Expected an array of virtual key codes");
    return NULL;
  }

  for (uint32_t index = 0; index < length; ++index) {
    napi_value element;
    uint32_t key;
    if (napi_get_element(env, argument, index, &element) != napi_ok ||
        napi_get_value_uint32(env, element, &key) != napi_ok || key >= KEY_COUNT) {
      napi_throw_type_error(env, NULL, "Virtual key codes must be between 0 and 255");
      return NULL;
    }
    next[key] = TRUE;
  }

  for (int key = 0; key < KEY_COUNT; ++key) {
    InterlockedExchange(&blockedKeys[key], next[key]);
  }
  return NULL;
}

NAPI_MODULE_INIT() {
  if (!StartKeyGuard()) {
    napi_throw_error(env, NULL, "Failed to install the key guard hook");
    return NULL;
  }

  napi_value setBlockedKeys;
  if (napi_add_env_cleanup_hook(env, StopKeyGuard, NULL) != napi_ok ||
      napi_create_function(env, "setBlockedKeys", NAPI_AUTO_LENGTH, SetBlockedKeys, NULL,
                           &setBlockedKeys) != napi_ok ||
      napi_set_named_property(env, exports, "setBlockedKeys", setBlockedKeys) != napi_ok) {
    StopKeyGuard(NULL);
    napi_throw_error(env, NULL, "Failed to initialize the key guard addon");
    return NULL;
  }
  return exports;
}
