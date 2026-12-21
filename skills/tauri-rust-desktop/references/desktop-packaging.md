# Tauri v2 Desktop Packaging, Signing & Distribution Reference

Use the project's configured runner (`pnpm tauri`, `npm run tauri`, or `cargo tauri`) depending on the workspace package manager. Never commit certificates, private keys, or notarization passwords to git—inject them via CI secrets.

---

## macOS (`.app` & `.dmg` + Notarization)

1. **Pre-flight Config & Entitlements**
   - Verify `bundle.macOS` in `src-tauri/tauri.conf.json` (`minimumSystemVersion`, `entitlements`, `signingIdentity`).
   - Add only required entitlements in `src-tauri/Entitlements.plist` (e.g., `com.apple.security.network.client`, `com.apple.security.files.user-selected.read-write` when using file dialogs).

2. **Build & Target Architectures**
   ```bash
   # Host architecture
   pnpm tauri build --bundles app,dmg

   # Universal binary (Apple Silicon + Intel)
   rustup target add aarch64-apple-darwin x86_64-apple-darwin
   pnpm tauri build --target universal-apple-darwin --bundles app,dmg
   ```
   Outputs land under `src-tauri/target/<triple>/release/bundle/macos/` and `bundle/dmg/`.

3. **Signing & Notarization**
   Set Tauri's CI environment variables so Tauri signs and notarizes automatically during `tauri build`:
   - `APPLE_SIGNING_IDENTITY` — `"Developer ID Application: <Org Name> (<TEAM_ID>)"`
   - `APPLE_CERTIFICATE` / `APPLE_CERTIFICATE_PASSWORD` — base64 `.p12` cert in CI
   - `APPLE_ID` + `APPLE_PASSWORD` + `APPLE_TEAM_ID` (or App Store Connect API key: `APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_API_KEY_PATH`)

   Verify manually if needed:
   ```bash
   codesign --verify --deep --strict --verbose=2 "<AppName>.app"
   xcrun stapler validate "<AppName>.dmg"
   ```

---

## Windows (`.msi` WiX & NSIS `-setup.exe`)

1. **Pre-flight Config**
   - Configure `bundle.windows` in `src-tauri/tauri.conf.json` (`webviewInstallMode`, `wix` / `nsis` metadata, `timestampUrl`).
   - Default `webviewInstallMode` downloads WebView2 bootstrapper if missing; use `embedBootstrapper` or `offlineInstaller` for restricted/offline enterprise networks.

2. **Build Installers**
   ```powershell
   pnpm tauri build --bundles msi,nsis
   ```
   Outputs land under `src-tauri/target/release/bundle/msi/` and `bundle/nsis/`.

3. **Code Signing**
   - Prefer Tauri's built-in `bundle.windows.signCommand` (e.g., Azure Trusted Signing or hardware token/EV cert) or `certificateThumbprint` + `timestampUrl`.
   - Manual verification with `signtool.exe`:
     ```powershell
     signtool.exe verify /pa /v "<installer>.exe"
     ```
   - Never commit `.pfx` files or signing passwords to git.

---

## Linux (`.AppImage`, `.deb`, `.rpm`)

1. **System Prerequisites**
   Ensure WebKitGTK, GTK, libsoup, and appindicator dev libraries required by Tauri v2 are installed on the build host (or CI runner image).

2. **Build Packages**
   ```bash
   pnpm tauri build --bundles appimage,deb,rpm
   ```
   Outputs land under `src-tauri/target/release/bundle/{appimage,deb,rpm}/`.

3. **Distribution Notes**
   - Build `.AppImage` on the oldest glibc Linux runner you intend to support (e.g., Ubuntu 22.04) for maximum compatibility.
   - Verify `.desktop` metadata, icon sizes (`src-tauri/icons/`), and runtime dependencies declared in `bundle.linux.deb.depends` / `rpm.depends` when using optional native libraries (e.g., `libsecret` for keyring).

---

## Tauri Updater Signing (Optional)

If `tauri-plugin-updater` is enabled:
1. Generate a keypair once (`pnpm tauri signer generate -w ~/.tauri/<app>.key`).
2. Put only the **public** key in `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
3. Provide `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` strictly via CI secrets during release builds so `.sig` files are generated alongside release bundles.
