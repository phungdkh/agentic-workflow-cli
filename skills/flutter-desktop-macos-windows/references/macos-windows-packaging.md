# macOS & Windows Packaging, Signing & Distribution Reference

## macOS Release Build, Signing & Notarization

1. **Pre-flight Entitlements Check**
   Verify `macos/Runner/Release.entitlements`:
   ```xml
   <key>com.apple.security.app-sandbox</key>
   <true/>
   <key>com.apple.security.network.client</key>
   <true/>
   ```
   Add `com.apple.security.files.user-selected.read-write` if using `file_selector` open/save panels.

2. **Build Release `.app`**
   ```bash
   flutter build macos --release
   ```

3. **Code Sign (Developer ID Distribution outside Mac App Store)**
   ```bash
   codesign --deep --force --options runtime --timestamp --verify --verbose \
     --entitlements macos/Runner/Release.entitlements \
     --sign "Developer ID Application: <Org Name> (<TEAM_ID>)" \
     "build/macos/Build/Products/Release/<AppName>.app"
   ```

4. **Zip, Notarize & Staple**
   ```bash
   ditto -c -k --keepParent \
     "build/macos/Build/Products/Release/<AppName>.app" \
     "build/macos/Build/Products/Release/<AppName>.zip"

   xcrun notarytool submit \
     "build/macos/Build/Products/Release/<AppName>.zip" \
     --keychain-profile "<NOTARY_PROFILE>" \
     --wait

   xcrun stapler staple "build/macos/Build/Products/Release/<AppName>.app"
   ```

5. **Create `.dmg` Installer** (optional)
   ```bash
   npx create-dmg \
     "build/macos/Build/Products/Release/<AppName>.app" \
     "build/macos/Build/Products/Release/"
   ```
   Code-sign and notarize the `.dmg` if distributing directly over HTTPS.

---

## Windows Release Build, MSIX Packaging & Signing

1. **Build Release Executable**
   ```powershell
   flutter build windows --release
   ```
   Output bundle lives under `build\windows\x64\runner\Release\` (or `arm64`).

2. **MSIX Configuration (`pubspec.yaml`)**
   Using `dev_dependencies: msix`:
   ```yaml
   msix_config:
     display_name: <AppDisplayName>
     publisher_display_name: Software Factory
     identity_name: com.Software Factory.<app_name>
     msix_version: 1.0.0.0
     logo_path: assets/icon/store_logo.png
     capabilities: internetClient
   ```

3. **Build MSIX Package**
   ```powershell
   dart run msix:create
   ```

4. **Sign MSIX / Installer (`signtool.exe`)**
   ```powershell
   signtool.exe sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /f "<cert.pfx>" /p "<PASSWORD>" "build\windows\x64\runner\Release\<app_name>.msix"
   ```
   Never commit `.pfx` certificates or passwords to git; pass via CI secrets/Key Vault.
