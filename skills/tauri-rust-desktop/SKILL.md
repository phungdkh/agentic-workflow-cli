---
name: tauri-rust-desktop
description: Guides Tauri v2 + Rust desktop development for macOS, Windows, and Linux — Rust command/state architecture, capability ACL security, CSP, native menus/tray/shortcuts, window lifecycle, OS keyring storage, WebView2/WKWebView/WebKitGTK ergonomics, updater setup, and release packaging/signing (.dmg, .msi/NSIS, .AppImage/.deb). Use when building, configuring, securing, or packaging Tauri v2 desktop features.
---

# Tauri v2 + Rust Desktop Development (macOS, Windows & Linux)

Follow these procedures when building, integrating native OS capabilities, securing IPC, or packaging Tauri v2 applications targeting **macOS**, **Windows**, and **Linux**.

## Contents
- [Rust Backend & IPC Architecture](#rust-backend--ipc-architecture)
- [Capabilities, Permissions & Security](#capabilities-permissions--security)
- [Window Lifecycle, Tray & Input Ergonomics](#window-lifecycle-tray--input-ergonomics)
- [Platform WebView & OS Differences](#platform-webview--os-differences)
- [Storage, Secrets & Native Paths](#storage-secrets--native-paths)
- [Packaging, Signing & Verification](#packaging-signing--verification)

---

## Rust Backend & IPC Architecture

1. **Thin Entry Point & Layered Modules (`src-tauri/src/`)**:
   - Keep `main.rs` minimal (`fn main() { app_lib::run(); }`) and wire plugins, state, menus, and invoke handlers inside `lib.rs`.
   - Separate `commands/` (thin `#[tauri::command]` adapters), `services/` or `domain/` (testable Rust logic), `state.rs` (thread-safe managed state using `Mutex`/`RwLock` or `tokio::sync`), and `error.rs` (typed errors implementing `serde::Serialize`).
   - Avoid `.unwrap()` / `.expect()` in runtime command paths; return `Result<T, AppError>` so the webview receives structured, recoverable errors.
2. **Typed Frontend Wrappers**:
   - Wrap `invoke(...)` and event listeners (`listen`, `emit`) behind typed frontend modules (e.g., `src/lib/tauri/`). Do not scatter raw string command names across UI components.
   - Match payload casing consistently (`#[serde(rename_all = "snake_case")]` when aligning with snake_case API contracts).
3. **Async & Blocking Work**:
   - Use `async fn` commands for I/O and spawn blocking CPU/filesystem work onto a blocking pool (`tauri::async_runtime::spawn_blocking`) so the UI thread never freezes.
   - Keep lock guards short-lived and never hold `std::sync::MutexGuard` across `.await` points.

---

## Capabilities, Permissions & Security

1. **Least-Privilege Capabilities (`src-tauri/capabilities/*.json`)**:
   - Explicitly list only the plugin permissions and window labels needed by each capability file.
   - Avoid broad wildcard permissions (e.g., `fs:allow-all`, arbitrary `shell:allow-execute`). Scope filesystem and HTTP access to exact paths/origins whenever supported.
2. **Treat Webview Input as Untrusted**:
   - Validate paths (prevent directory traversal), URLs/schemes (allowlist `https://` etc.), and payload bounds inside Rust commands.
   - Avoid exposing raw shell execution commands to the frontend when a typed Rust API can perform the action safely.
3. **Strict Content Security Policy (CSP)**:
   - Configure `app.security.csp` in `src-tauri/tauri.conf.json`. Never set `csp: null` in production unless explicitly required and risk-reviewed.
   - Keep `withGlobalTauri` disabled (`false`) unless strictly needed.

---

## Window Lifecycle, Tray & Input Ergonomics

1. **Window State & Chrome**:
   - Use `tauri-plugin-window-state` to persist size, position, and maximized state safely. Enforce `minWidth`/`minHeight` in `tauri.conf.json` and clamp restored coordinates if a monitor was disconnected.
   - For custom title bars (`decorations: false` or macOS `titleBarStyle: "Overlay"`), mark draggable areas with `data-tauri-drag-region`, reserve safe padding for macOS traffic lights (~70–80px left), and provide native-feeling minimize/maximize/close controls on Windows/Linux.
2. **Single Instance & System Tray**:
   - Register `tauri-plugin-single-instance` when only one app instance should run; focus/restore the existing window on secondary launch.
   - Use `tauri::tray::TrayIconBuilder` and `tauri::menu::MenuBuilder` for native menus and tray apps. If closing hides to tray, intercept `WindowEvent::CloseRequested` and provide an explicit "Quit" menu action.
3. **Platform Shortcuts**:
   - Use `CmdOrCtrl` accelerators for cross-platform menu/global shortcuts (`tauri-plugin-global-shortcut` or frontend handlers) so macOS uses `Cmd` and Windows/Linux use `Ctrl`.

---

## Platform WebView & OS Differences

| OS | WebView Engine | Key Checks |
|---|---|---|
| macOS | WKWebView | Sandbox/entitlements (`Entitlements.plist`), `titleBarStyle`, drag regions, Cmd shortcuts, `.app` bundle read-only paths |
| Windows | WebView2 (Edge/Chromium) | Runtime presence/installer bootstrapper mode, DPI scaling, custom caption controls, code signing to reduce SmartScreen warnings |
| Linux | WebKitGTK | GTK/WebKitGTK CSS quirks, Wayland vs X11 tray/window behavior, `.deb`/`.AppImage`/`.rpm` system deps |

---

## Storage, Secrets & Native Paths

- **Secrets & Tokens**: Store JWTs, refresh tokens, and API credentials in OS secure storage (`keyring` crate or `tauri-plugin-stronghold`) backed by macOS Keychain, Windows Credential Manager, or Linux Secret Service (libsecret). Never store secrets in `localStorage` or plaintext files.
- **App Directories**: Resolve paths via `app.path().app_data_dir()`, `app_config_dir()`, and `app_cache_dir()` (or `tauri-plugin-fs` base directories). Never write mutable data into `.app`, `Program Files`, or `/usr`.
- **Auto-Updater (Optional)**: When using `tauri-plugin-updater`, enforce signed artifacts with an Ed25519 public key in `tauri.conf.json` and store the private signing key strictly in CI secrets.

---

## Packaging, Signing & Verification

For detailed build, signing, notarization, and bundler reference for macOS (`.app`/`.dmg`), Windows (`.msi`/NSIS), and Linux (`.AppImage`/`.deb`/`.rpm`), read [references/desktop-packaging.md](./references/desktop-packaging.md).

### Mandatory Verification Before Completing Tasks
1. **Rust** (inside `src-tauri/`):
   - `cargo fmt --check`
   - `cargo clippy --all-targets -- -D warnings`
   - `cargo test`
2. **Frontend**: run typecheck, lint, unit/component tests, and production build using the repo's package manager.
3. **Desktop bundle** (when `src-tauri/`, capabilities, plugins, or packaging config changed):
   - Run `tauri build` (via the project's script, e.g., `pnpm tauri build` or `cargo tauri build`) on the current host OS.
   - Note any other OS targets that could not be built or signed locally.
