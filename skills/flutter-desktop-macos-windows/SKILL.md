---
name: flutter-desktop-macos-windows
description: Guides Flutter Desktop development for macOS and Windows — window management, custom title bars, system tray, native menu bars, keyboard shortcuts, macOS/Windows platform channels & FFI, sandboxing/entitlements, and release packaging/signing (.dmg notarization and .msix). Use when building, configuring, or packaging Flutter desktop features for macOS or Windows.
---

# Flutter Desktop Development (macOS & Windows)

Follow these procedures when building, integrating native OS capabilities, or packaging Flutter Desktop applications targeting **macOS** and **Windows**.

## Contents
- [Window Lifecycle & Chrome](#window-lifecycle--chrome)
- [Input, Shortcuts & Navigation](#input-shortcuts--navigation)
- [Native OS Integration (macOS & Windows)](#native-os-integration-macos--windows)
- [Storage, Security & Sandboxing](#storage-security--sandboxing)
- [Packaging, Signing & Verification](#packaging-signing--verification)

---

## Window Lifecycle & Chrome

1. **Initialize before `runApp()`** using `window_manager` (or native runner config) to prevent cold-start size flashes:
   - Call `WidgetsFlutterBinding.ensureInitialized()` and `await windowManager.ensureInitialized()`.
   - Configure `WindowOptions` (`size`, `minimumSize`, `center`, `titleBarStyle`).
   - Show and focus only inside `windowManager.waitUntilReadyToShow(windowOptions, ...)`.
2. **Persist Window Geometry**: Save window bounds (width, height, x, y, maximized state) on move/resize (debounced) and restore safely—clamp coordinates to visible screen bounds in case a secondary monitor was disconnected.
3. **Platform-Native Window Controls**:
   - **macOS**: Respect top-left traffic light buttons (`close`, `minimize`, `zoom`); reserve safe left padding (~70–80px) when using `TitleBarStyle.hidden`. Use `PlatformMenuBar` for native macOS application/file/edit/window menus.
   - **Windows**: Place minimize/maximize/close caption buttons on the top-right inside a `DragToMoveArea`; support double-click to maximize/restore.
4. **System Tray & Close Behavior**: When implementing background/tray apps (`tray_manager`), intercept `onWindowClose` via `WindowListener` (`preventClose: true` -> `hide()`) and ensure an explicit "Quit" menu item destroys the window cleanly.

---

## Input, Shortcuts & Navigation

- **Platform Modifier Keys**: Always adapt shortcuts using `defaultTargetPlatform == TargetPlatform.macOS`:
  - macOS uses `SingleActivator(LogicalKeyboardKey.keyK, meta: true)` (`Cmd+K`)
  - Windows uses `SingleActivator(LogicalKeyboardKey.keyK, control: true)` (`Ctrl+K`)
- **Keyboard Focus & Traversal**: Wrap top-level views in `FocusTraversalGroup`, use `Shortcuts` + `Actions` for commands, and ensure every interactive element has hover cursors (`MouseRegion` / `SystemMouseCursors.click`) and focus rings.
- **Secondary Click & Tooltips**: Support right-click context menus (`GestureDetector.onSecondaryTapDown` or `ContextMenuRegion`) and hover `Tooltip`s with shortcut hints.
- **Responsive Multi-Pane UI**: Combine with the `flutter-build-responsive-layout` skill (`LayoutBuilder` + `ConstrainedBox`) so resizable desktop windows transition smoothly from compact widths to multi-pane sidebar + detail layouts.

---

## Native OS Integration (macOS & Windows)

Choose the cleanest integration mechanism for the task:

| Need | Preferred Approach |
|---|---|
| C/C++ shared library or Rust/C SDK | Dart Native Assets + `ffigen` (`dart-setup-ffi-assets`, `dart-use-ffigen`) |
| Windows Win32 COM / Registry / Shell APIs | `package:win32` (FFI) or C++ `MethodChannel` in `windows/runner/flutter_window.cpp` |
| macOS Cocoa / AppKit / StoreKit / Security | Swift `MethodChannel` in `macos/Runner/AppDelegate.swift` (or `FlutterPlugin`) |

### macOS Native Rules
- Implement `applicationShouldTerminateAfterLastWindowClosed` deliberately (`true` for standard single-window apps, `false` for menu-bar/tray apps).
- Register custom `MethodChannel` handlers via `FlutterViewController` (`registrar` / `binaryMessenger`) in `AppDelegate.swift` or a dedicated `FlutterPlugin`.

### Windows Native Rules
- Keep Win32 message handling inside `windows/runner/flutter_window.cpp` (`MessageProc`).
- Enforce single-instance apps with a named Win32 mutex (`CreateMutexW`) in `windows/runner/main.cpp` and bring the existing window to foreground via `FindWindow` / `SetForegroundWindow` if already running.
- Enable Per-Monitor V2 DPI awareness in `windows/runner/runner.exe.manifest`.

---

## Storage, Security & Sandboxing

- **Secrets & Tokens**: Store JWTs, refresh tokens, and API credentials in `flutter_secure_storage` (macOS Keychain / Windows Credential Manager via DPAPI). Never store secrets in `SharedPreferences` or plaintext files.
- **App Data Paths**: Use `path_provider` (`getApplicationSupportDirectory()` for internal app data/cache; `getApplicationDocumentsDirectory()` only for user-visible files). Never write to the executable directory on Windows (`Program Files` is read-only) or inside the `.app` bundle on macOS.
- **macOS Entitlements** (`macos/Runner/Release.entitlements` & `DebugProfile.entitlements`):
  - Always verify `com.apple.security.app-sandbox` and `com.apple.security.network.client` are set when making outbound API/SignalR calls.
  - Add `com.apple.security.files.user-selected.read-write` when using `file_selector` open/save dialogs.

---

## Packaging, Signing & Verification

For detailed release commands, `.msix` configuration, macOS `codesign` + `notarytool` notarization, and `.dmg` creation, read [references/macos-windows-packaging.md](./references/macos-windows-packaging.md).

### Mandatory Verification Before Completing Tasks
1. Run `flutter analyze` — zero errors, zero warnings.
2. Run `flutter test` — all unit and widget tests pass.
3. Verify desktop build on the current host OS when native runner/packaging files were touched:
   - On macOS: `flutter build macos --debug` (or `--release`)
   - On Windows: `flutter build windows --debug` (or `--release`)
4. If cross-platform changes affect the other OS (e.g., `macos/` edited from Windows or vice versa), explicitly note which platform build could not be executed locally.

