# Tauri desktop architecture (Rust)

Apply this guidance for the selected technology recorded in `.agents/technology-stack.json`. Integrations such as SignalR, authentication, and billing apply only when selected or required by the product; do not enable them just because they appear below.

## Key conventions

- **Framework & Target Platforms**: Target **Tauri v2** with a Rust backend (`src-tauri/`) and a web frontend (`src/`). Build for **macOS, Windows, and Linux** as first-class desktop platforms.
- **Frontend Stack (Default)**: Default to **React + TypeScript + Vite** (strict mode, static SPA build outputting to `dist/`) aligned with the `react-web` profile. Another web frontend may be used if explicitly chosen for the product; keep frontend code decoupled from Tauri internals behind typed IPC wrapper modules in `src/lib/tauri/` (or `src/core/ipc/`).
- **Project Initialization**: Scaffold with the official Tauri v2 CLI (`npm create tauri-app@latest` or `pnpm create tauri-app`). Configure `src-tauri/tauri.conf.json` (identifier, product name, CSP, bundler targets, updater endpoints if used) and commit both `Cargo.lock` and the frontend lockfile.
- **Rust Backend Architecture (`src-tauri/src/`)**:
  - Keep `main.rs` minimal—delegate immediately to `lib.rs` (`run()`), matching Tauri v2 mobile/desktop conventions.
  - Organize Rust code by responsibility: `commands/` (thin `#[tauri::command]` handlers), `services/` or `domain/` (pure business logic and platform adapters), `state.rs` (managed `State<T>` containers), and `error.rs` (typed errors implementing `serde::Serialize` or structured error codes, avoiding raw `unwrap()`/`expect()` in runtime command paths).
  - Register plugins explicitly in `Builder::default()` and keep async I/O off the main thread (`tokio` / Tauri async commands).
  - Use `serde` with `#[serde(rename_all = "snake_case")]` when exchanging DTOs with snake_case backend API contracts.
- **IPC, Capabilities & Security (Tauri v2 ACL)**:
  - Apply least privilege in `src-tauri/capabilities/*.json`: grant only the specific plugin permissions and window scopes required. Never use overly broad wildcards (`fs:allow-all`, unrestricted shell execution) unless strictly justified.
  - Validate and sanitize all command arguments on the Rust side—treat frontend webview input as untrusted.
  - Configure a strict **Content Security Policy (CSP)** in `tauri.conf.json` (`security.csp`); avoid disabling CSP or loading unverified remote origins in privileged webviews.
  - Store tokens and secrets in OS secure storage (macOS Keychain, Windows Credential Manager, Linux Secret Service via `keyring` or `tauri-plugin-stronghold`), never in `localStorage`, plaintext config files, or hardcoded source constants.
- **Window, Tray & OS Ergonomics**:
  - Manage window state (`tauri-plugin-window-state`), minimum sizes, and visible-screen clamping for disconnected monitors.
  - Support single-instance behavior (`tauri-plugin-single-instance`) when appropriate, native menus and system tray icons (`tauri::menu`, `tauri::tray`), and platform-aware shortcuts (`CmdOrCtrl` via `tauri-plugin-global-shortcut` or frontend shortcut handling).
  - Account for WebView differences across OSes: **WKWebView** (macOS), **WebView2** (Windows), and **WebKitGTK** (Linux). Verify layout, drag regions (`data-tauri-drag-region`), scrolling, CSS features, and file dialogs on each target OS.
  - Respect platform file paths via Tauri's path APIs (`app.path().app_data_dir()`, `app_config_dir()`, etc.). Never write mutable data inside read-only install directories (macOS `.app`, Windows `Program Files`, Linux `/usr`).
  - On macOS, configure `src-tauri/Entitlements.plist` and hardened runtime when distributing outside or through the Mac App Store.
- **Date, Time & Location Inputs**:
  - Prefer accessible, locale-aware date/time pickers with keyboard support.
  - When a feature needs the user's current location, explain the purpose and request OS permission when invoked; reuse existing grants without re-prompting, and provide manual location entry when denied or unavailable.
- **Networking & Real-Time (when selected)**:
  - Use `tauri-plugin-http` or a centralized Rust `reqwest` client when bypassing webview CORS, injecting auth/locale headers, or managing certificates/retries centrally; otherwise use a centralized typed frontend HTTP client (`fetch`/Axios).
  - For SignalR (only when `signalr` is enabled in `.agents/technology-stack.json`), connect to the shared service using `@microsoft/signalr` behind a lifecycle-aware service with reconnect handling, cleanup, and state resynchronization.
- **No Hardcoded Secrets & Release Hygiene**:
  - Never commit signing certificates (`.pfx`, `.p12`), Apple notarization keys, Tauri updater private keys, or API secrets. Inject via CI secrets or local untracked env vars.
  - Ensure development-only flags, devtools shortcuts, and mock endpoints do not ship in production builds.
- **Quality & Verification**:
  - Rust: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (from `src-tauri/`).
  - Frontend: typecheck, lint, unit/component tests, and production build.
  - Bundling: `tauri build` on the current host OS when `src-tauri/` or packaging config changes; explicitly note cross-OS targets that could not be built locally.
