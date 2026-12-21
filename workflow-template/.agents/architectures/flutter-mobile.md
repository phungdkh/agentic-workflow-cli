# Flutter mobile architecture

Apply this guidance for the selected technology recorded in `.agents/technology-stack.json`. Integrations such as SignalR, authentication, and billing apply only when selected or required by the product; do not enable them just because they appear below.

## Key conventions

- Date and Time Inputs: Never use raw free-text `TextFormField`s for dates, years, or times. Always use an accessible, interactive date/time picker (prefer Flutter's built-in or existing platform-adaptive pickers, e.g. `showDatePicker` / `DatePickerMode.year` with `readOnly: true` and clear actions), with locale-aware display, range validation (e.g. end >= start), and accessible interaction.
- Current Location Inputs: Always consider requesting GPS/location permission (e.g. `Geolocator` with permission + settings recovery) when a feature needs the user's current location rather than asking for raw free-text coordinates. Explain the purpose and request access when the user invokes the feature; use an existing grant without prompting again. Provide manual location entry when permission is denied, location services are disabled, or location is unavailable.
- Project Initialization (Mobile Only): When initializing a new Flutter mobile app, target **only** iOS and Android (`flutter create --platforms=ios,android`). Do not initialize `web`, `windows`, `macos`, or `linux` platforms.
- iOS Deployment Target: Set `IPHONEOS_DEPLOYMENT_TARGET` to at least `15.0` in `ios/Runner.xcodeproj/project.pbxproj` (all build configurations) and `platform :ios, '15.0'` (with `post_install` pod target override) in `ios/Podfile` when present, so Xcode Simulator builds do not fail with Target Integrity errors.
- State Management: Riverpod 3 with `@riverpod` / `@Riverpod(keepAlive: true)` code-gen, then run
  `dart run build_runner build --delete-conflicting-outputs`.
- Network & Auth: All API calls go through the Dio instance from `createDio()`.
  - `_LocaleInterceptor` injects `Accept-Language: {lang}` and `?lang={lang}`.
  - `_DeviceAuthInterceptor` transparently handles device JWT token lifecycle (5-minute expiry buffer, auto-refresh via `/api/device/refresh`, attaches `Authorization: Bearer <token>`).
- Device Attestation: `AttestationService` invokes native MethodChannel (`com.Software Factory.{{APP_NAME}}/attestation`) to request Google Play Integrity tokens on Android and App Attest on iOS.
- Billing Abstraction: Code lives strictly under `lib/core/billing/`. UI widgets must not touch `in_app_purchase` directly.
  - Android consumables: buy with `autoConsume: false` via `StorePurchaseService`.
  - Two-phase commit: store transaction is held unfinalized in memory and finalized (`consumePurchase` + `completePurchase`) ONLY after backend responds with HTTP 200/201.
  - Result hierarchy: typed via sealed purchase result classes.
  - Post-Payment Modal Loading: Only after user completes payment, present non-dismissible `VoteProcessingDialog` with real-time feedback. Dismiss cleanly via `finally` block once backend responds and store transaction completes, or on unexpected error.
- SignalR Streaming (only when selected): `SignalRService` connects to shared `https://Software Factory-signalr.azurewebsites.net`.
  - Dynamic text preservation: when live updates arrive, merge incoming numeric values into Riverpod state while strictly preserving in-memory localized strings.
- Feature-First Layout: `features/{feature}/data/` | `domain/` | `presentation/`.
- JSON fields match the backend's snake_case contract.
- No hardcoded color literals — use theme tokens.
- Never hardcode secrets — use `--dart-define` or secure storage.
- `DEV_MODE` must never ship in production builds.

## Flutter Application Architecture Specification

Production-ready Flutter application using a pinned stable Flutter SDK and Dart, following a feature-first modular MVVM architecture with pragmatic Clean Architecture principles and unidirectional data flow.

- **Architecture:** Feature-first modular MVVM with clear separation of `presentation/`, `data/`, and optional `domain/` layers (`features/{feature}/data/` | `domain/` | `presentation/`). Introduce use cases only when justified by business complexity or reusability.
- **State management & DI:** Riverpod 3 with `@riverpod` / `@Riverpod(keepAlive: true)` code generation, immutable state, and lifecycle-aware providers. Use Riverpod as the single source of truth for application and authentication session state.
- **Networking:** Dio with centralized interceptors, authentication, single-flight token refresh, timeout configuration, controlled retries, request cancellation, and typed error handling. Support both standard JWT and opaque bearer tokens without assuming a specific token format.
- **Authentication and attestation:** Before implementing authentication, ask the project owner to select the authentication strategy corresponding to the backend implementation (do not assume a default or implement both unless explicitly requested):
  - **Option A — ASP.NET Core Identity API Endpoints:** Integrate with typed request/response models; support login, registration, email confirmation, password recovery/reset, token refresh, logout, and 2FA; support built-in Identity bearer tokens without assuming standard JWTs (obtain expiration from backend response); secure credential storage, session restoration, expiration handling, user profiles/roles/permissions retrieval, and auth deep links; optional device attestation or OAuth 2.0/OIDC only when explicitly required.
  - **Option B — Device Attestation + Device Token:** Integrate Google Play Integrity (Android) and Apple App Attest (iOS) behind a dedicated device attestation service (maintained plugins or native Platform Channels); server-generated challenges, request binding, proof submission, and server-side verification; JWT device access tokens + opaque refresh tokens; automatic device session initialization, secure storage, restoration, refresh, re-attestation, platform availability checks, re-enrollment, and backend-defined risk-based fallback policies; avoid unnecessary login/registration screens for accountless apps; treat device identity separately from user identity; never introduce client-side attestation bypasses in production.
- **Session management:** Centralized Riverpod session controller and secure token storage supporting initialization, authentication, restoration, expiration, refresh, logout/revocation, and recovery. Coordinate concurrent refresh requests, prevent refresh from restoring invalidated sessions, and clear session-specific state/resources when authenticated identity changes.
- **Authorization:** Apply the strategy matching the selected backend authentication mechanism:
  - **Option A (Identity):** Role-based and permission-based UI authorization via backend user context, centralized in Riverpod providers and `go_router` route guards; prefer permission-based checks over hardcoded roles; handle 401/403 consistently; enforce actual authorization on the backend.
  - **Option B (Device Attestation + Token):** Use backend-provided device permissions, capabilities, and session context centralized in Riverpod providers and `go_router` route guards; treat device attestation as an additional security layer, requiring separate user auth when operations depend on user identity.
- **Real-time communication:** SignalR encapsulated behind a lifecycle-aware `RealTimeService` connecting to shared `https://Software Factory-signalr.azurewebsites.net`, supporting reconnection, dynamic access token retrieval, connection state synchronized with auth state, and event subscriptions.
- **Data layer:** Repository pattern, typed API services, immutable models, and `json_serializable`/Freezed where appropriate, keeping API contracts separate from presentation logic.
- **Navigation:** `go_router` with typed routing, deep linking, centralized auth/authz redirects, startup session restoration, and post-auth redirect to intended destinations.
- **Localization:** Flutter `gen-l10n`, `intl`, and ARB with runtime locale switching and persisted language preferences.
- **UI & design system:** Material 3 with centralized design tokens, consistent typography, reusable components, responsive layouts, light/dark themes, and accessibility support.
- **Overflow Prevention, Orientation & Button Tooltips (Mandatory):** Always verify that layouts are dynamic and responsive across varying mobile and tablet viewport sizes—explicitly covering **both portrait and landscape orientations** (e.g. compact mobile portrait `390x844`, mobile landscape `844x390`, tablet portrait `820x1180`, tablet landscape `1180x820`)—with zero `RenderFlex` / layout overflow, clipping, or unbounded constraint errors (`tester.takeException() == null`). Always wrap action buttons (`FilledButton`, `ElevatedButton`, `OutlinedButton`, `TextButton`, `ChoiceChip`, `ActionChip`, interactive `InkWell` cards, and `NavigationDestination`s) in `Tooltip` (and set `tooltip` on `IconButton`s) using localized strings so users can long-press or hover to read the full action when labels are compact or truncated.
- **Local storage:** `flutter_secure_storage` for sensitive values/credentials, `shared_preferences` for app settings, and Drift/SQLite for structured local persistence or offline functionality. Isolate session-specific cached data and clear sensitive data when appropriate.
- **Error handling:** Centralized typed application failures mapping infrastructure errors and backend RFC 9457 Problem Details responses to user-friendly localized messages (distinguishing auth, authz, validation, network, attestation, and server failures).
- **Environments:** Development (`DEV`) and Production (`PROD`) using Flutter flavors and compile-time `--dart-define` configuration with separate app IDs, API endpoints, and auth/attestation settings.
- **Observability & monitoring:** Sentry (`sentry_flutter`) for crash reporting, exception tracking, APM, network tracing, release health, and alerting—with environment isolation, configurable sampling, sensitive data filtering, backend trace correlation, and session-synced identity context.
- **Security:** HTTPS/WSS, secure credential storage, sensitive data redaction, secure session lifecycle, and server-side authorization. Never embed private credentials or treat frontend authorization/decoded claims as authoritative.
- **Quality assurance & CI/CD:** Strict static analysis, unit/widget/integration/regression tests (covering auth flows, concurrent refresh, expiration, authz, route guards, logout, restoration, and attestation), and automated CI/CD.
- **Performance:** Optimize widget rebuilds, resource lifecycle, network requests, pagination, and caching based on measurable requirements; avoid unnecessary token refresh and attestation requests.

### Architectural Principles

- Prioritize simplicity, maintainability, scalability, security, and testability.
- Apply SOLID, DRY, KISS, and YAGNI pragmatically; minimize third-party dependencies.
- Avoid premature optimization and unnecessary abstractions.
- Select auth/authz strategies according to actual business and backend requirements; implement only the selected strategy unless multiple are explicitly required.
- Keep session management independent of token format and platform-specific auth mechanisms; treat the backend as the authoritative source of auth, authz, permissions, and resource ownership.
- Keep business logic independent of UI and infrastructure implementations where practical; introduce additional complexity only when justified.
