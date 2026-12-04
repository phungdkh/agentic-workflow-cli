# Flutter desktop architecture

Apply this guidance for the selected technology recorded in `.agents/technology-stack.json`. Integrations such as SignalR, authentication, and billing apply only when selected or required by the product; do not enable them just because they appear below.

## Key conventions

- Date and Time Inputs: Always consider an accessible date/time picker for date or time input. Prefer Flutter's built-in or existing desktop-adaptive pickers, with locale-aware display and keyboard support.
- Current Location Inputs: Always consider requesting OS location permission when a feature needs the user's current location. Explain the purpose and request access when the user invokes the feature; use an existing grant without prompting again. Provide manual location entry when permission is denied, location services are disabled, or location is unavailable on the device.
- Project Initialization (Desktop Only): When initializing a new Flutter desktop app, target **only** Windows, macOS, and Linux (`flutter create --platforms=windows,macos,linux`). Do not initialize `ios`, `android`, or `web` platforms.
- State Management: Riverpod 3 with `@riverpod` / `@Riverpod(keepAlive: true)` code-gen, then run
  `dart run build_runner build --delete-conflicting-outputs`.
- Window & Input Ergonomics:
  - Initialize `window_manager` before `runApp()`, enforce a sensible `minimumSize`, and persist/restore window geometry safely within visible screen bounds.
  - Adapt shortcuts (`Cmd` on macOS vs `Ctrl` on Windows), support `PlatformMenuBar` on macOS, custom caption chrome on Windows, keyboard focus traversal, and right-click context menus.
- Native OS Bridges:
  - Keep macOS (`macos/Runner/AppDelegate.swift`, entitlements) and Windows (`windows/runner/flutter_window.cpp`, `main.cpp`, `package:win32` / FFI) isolated behind clean service interfaces in `lib/core/platform/`.
  - Respect macOS App Sandbox entitlements (`com.apple.security.app-sandbox`, `network.client`, `files.user-selected.read-write`) and never write to read-only bundle or `Program Files` paths.
- Network & Auth: All API calls go through the Dio instance from `createDio()`.
  - `_LocaleInterceptor` injects `Accept-Language: {lang}` and `?lang={lang}`.
  - `_DeviceAuthInterceptor` transparently handles device JWT token lifecycle (auto-refresh via `/api/device/refresh`, attaches `Authorization: Bearer <token>`).
  - Store tokens and secrets in OS secure storage (`flutter_secure_storage` backed by macOS Keychain / Windows Credential Manager), never plaintext.
- SignalR Streaming (only when selected): `SignalRService` connects to shared `https://Software Factory-signalr.azurewebsites.net`.
  - Dynamic text preservation: when live updates arrive, merge incoming numeric values into Riverpod state while strictly preserving in-memory localized strings.
- Feature-First Layout: `features/{feature}/data/` | `domain/` | `presentation/`.
- JSON fields match the backend's snake_case contract.
- No hardcoded color literals — use theme tokens.
- Never hardcode secrets — use `--dart-define` or OS secure storage.
- `DEV_MODE` must never ship in production builds.
