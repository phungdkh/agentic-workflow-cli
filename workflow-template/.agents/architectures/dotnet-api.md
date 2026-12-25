# .NET API architecture

Apply this guidance for the selected technology recorded in `.agents/technology-stack.json`. Integrations such as SignalR, authentication, and billing apply only when selected or required by the product; do not enable them just because they appear below.

## Key conventions

- Architecture: Minimal APIs with static endpoint classes implementing `MapEndpoint(IEndpointRouteBuilder app)`.
- Database: PostgreSQL 16+ via EF Core 10 and Npgsql (`{{APP_NAME_PASCAL}}PostgreSqlDbContext`).
  - Entities extend `BaseEntity`, use UUIDv7 (`Guid.CreateVersion7()`), snake_case column names, and audit fields via `ConfigureBaseEntity()`.
  - Nested documents map to native JSONB.
  - When storing GPS locations and designing .NET API endpoints for them, always consider PostgreSQL + PostGIS + NetTopologySuite for spatial persistence and queries through EF Core/Npgsql.
  - High-throughput direct SQL: `ExecuteUpdateAsync` for atomic increments/decrements; `ExecuteDeleteAsync` for record deletions/swaps.
  - Startup migration: `DbMigrationWorker` automatically applies EF Core migrations.
- In-Memory Caching: Decorate database services with `IMemoryCache` and keyed `SemaphoreSlim` locks for stampede protection (`Cached*Service`).
- Auth / Device Registration: Nonce-based attestation via Google Play Integrity and Apple App Attest, issuing HMAC-SHA256 JWT device tokens (60 min) and refresh tokens (30 days), validated via `DeviceTokenAuthenticationHandler`.
- Billing / IAP: Server-side verification (Google Play Developer API / App Store Server API), reserve SHA-256 hashed purchase token in `purchase_records`, reject replay (`409 Conflict`), execute transactions in atomic PostgreSQL transactions (`BeginTransactionAsync`), and trigger server-side consume to free store inventory immediately. Never store raw tokens.
- Debounced Real-Time Worker: Azure Service Bus topic listener → unbounded `Channel<Guid>` → 3-second `PeriodicTimer` drain and deduplicate via `HashSet<Guid>` → warm `IMemoryCache` (10s TTL) → broadcast via SignalR .NET client to shared SignalR host (`/hubs/{{APP_NAME}}-live` or `/hubs/agentic-workflow-realtime`).
- Shared SignalR (only when selected): Microservice host (`submodules/agentic-workflow-signalr`) is shared across all Agentic Workflow applications. Never duplicate SignalR containers.
- Never hardcode secrets — use config/env vars/Key Vault references.

## Backend Application Architecture Specification

Production-ready backend application using .NET 10 LTS and ASP.NET Core Minimal APIs, following a Modular Monolith architecture with Vertical Slice Architecture and pragmatic Clean Architecture principles.

- **Architecture:** Feature-first modular monolith with explicit module boundaries, feature-specific handlers, and separation of business logic from infrastructure. Avoid unnecessary abstraction layers, generic repositories, and premature microservices.
- **API layer:** ASP.NET Core Minimal APIs organized into static endpoint classes implementing `MapEndpoint(IEndpointRouteBuilder app)`. Use route groups, typed request/response models, `TypedResults`, OpenAPI, centralized validation, policy-based authorization, rate limiting, cancellation tokens, and consistent RFC 9457 Problem Details responses.
- **Database:** PostgreSQL 16+ using EF Core 10 and Npgsql through `{{APP_NAME_PASCAL}}PostgreSqlDbContext`. Entities use UUIDv7 (`Guid.CreateVersion7()`), `snake_case` naming conventions, UTC audit fields, and centralized entity configuration. Support native JSONB mapping, appropriate indexes, database constraints, optimistic concurrency, and efficient query projections.
- **Database operations:** Use EF Core change tracking for standard persistence and `ExecuteUpdateAsync`/`ExecuteDeleteAsync` for targeted high-throughput operations. Explicitly handle auditing, concurrency, and transactional consistency for bulk operations.
- **Database migrations:** Use EF Core migrations with automatic development migration support (`DbMigrationWorker`) and controlled production migrations through migration bundles or reviewed SQL scripts during deployment. Apply least-privilege database permissions.
- **Caching:** `Microsoft.Extensions.Caching.Hybrid` with built-in stampede protection, configurable expiration, and explicit cache invalidation. Retain cache decorators where beneficial. Start with local memory caching and introduce Redis when distributed caching or horizontal scaling justifies it.
- **Authentication and attestation:** Before implementing authentication, ask the project owner to select one of the following strategies (do not assume a default or implement both unless explicitly requested):
  - **Option A — ASP.NET Core Identity API Endpoints:** ASP.NET Core Identity with EF Core and PostgreSQL via `MapIdentityApi<TUser>()`, supporting registration, login, logout, email confirmation, password reset, token refresh, 2FA, password policies, account lockout, and auth rate limiting. Treat standard JWT, OAuth 2.0, OIDC, and external IdPs as separate requirements requiring explicit approval. Optional device attestation layer when required.
  - **Option B — Device Attestation + Device Token:** Server-side Google Play Integrity and Apple App Attest verification, short-lived challenges, request binding, replay protection, persistent device sessions, `JwtBearer` short-lived JWT access tokens, rotating opaque refresh tokens (hashed storage, reuse detection, revocation, key rotation), and explicit risk-based policies. Treat device identity separately from user identity.
- **Authorization:** Apply the strategy matching the selected authentication mechanism:
  - **Option A (Identity):** Role-based + centralized policy-based authorization (requirements/handlers) + claims-based where appropriate, resource ownership checks, and server-only role management.
  - **Option B (Device Attestation + Token):** Centralized policy-based authorization using validated device identity, session claims, attestation status, and resource-level checks; require separate user auth when operations depend on user identity.
- **Billing and IAP:** Server-side verification (Google Play Developer API / App Store Server API), unique purchase identities, hashed purchase token identifiers, idempotent processing, atomic PostgreSQL transactions (`BeginTransactionAsync`), and durable entitlement records.
- **Purchase lifecycle:** Platform-specific consumption, acknowledgement, and transaction completion after entitlement delivery, using durable completion jobs or the Transactional Outbox pattern with retries, reconciliation, and store notifications (refunds, revocations, subscriptions).
- **Messaging:** Azure Service Bus with Peek-Lock delivery, explicit message settlement, bounded concurrency, idempotent consumers, dead-letter handling, stable message identifiers, and Transactional Outbox publishing when required.
- **Background processing:** ASP.NET Core `BackgroundService`, bounded `Channel<T>`, and configurable `PeriodicTimer` batching with deduplication, backpressure, bounded batch sizes, cancellation, graceful shutdown, retry policies, and recovery.
- **Real-time communication:** ASP.NET Core SignalR (shared `submodules/agentic-workflow-signalr/` host) with authenticated connections, authorized groups, and versioned update notifications/snapshots. Use `IHubContext` for same-process publishing and authenticated publisher integration for separately deployed hubs; support Azure SignalR Service or Redis backplane when scaling requires it.
- **Resilience:** `IHttpClientFactory` and `Microsoft.Extensions.Http.Resilience` (retries, exponential backoff with jitter, timeouts, circuit breakers, rate limiting). Retry write operations only when idempotency/recovery semantics are established.
- **Observability and monitoring:** OpenTelemetry for standardized instrumentation and Sentry for error tracking, APM, distributed tracing, and alerting, with structured `ILogger` logging, configurable sampling, sensitive data filtering, and correlated traces across Flutter, APIs, and workers.
- **Security & Environments:** HTTPS, secure secret management / managed identities, strict token validation, least-privilege permissions, input validation, rate limiting, sensitive data redaction, and isolated DEV/PROD environments with strongly typed configuration and startup validation.
- **Health, QA & CI/CD:** Liveness/readiness health checks, graceful shutdown, nullable reference types, static analysis, unit/integration/regression/concurrency tests (`xUnit`, `WebApplicationFactory`, PostgreSQL Testcontainers), and automated CI/CD.

## Local client integration with Microsoft Dev Tunnels

- Use Microsoft Dev Tunnels (`devtunnel`) to expose the locally running .NET API over a public HTTPS URL for integration with Flutter, React, Angular, and other client apps.
- Install the CLI using the [official setup guide](https://learn.microsoft.com/en-us/azure/developer/dev-tunnels/get-started), start the API, and forward its actual listening port. For a local HTTP API on port `5000`:

  ```sh
  devtunnel user login
  devtunnel host -p 5000 --allow-anonymous
  ```

- `--allow-anonymous` enables public tunnel access for development clients. Keep application authentication and authorization enforced. Use authenticated tunnel access when public access is unsuitable; keep the API and tunnel host running during integration and stop the tunnel afterward.
- For a local HTTPS listener, match its port and add `--protocol https`. Use the HTTPS URL printed by the CLI as the client's development API base URL, configured through Flutter `--dart-define` or the web app's development environment configuration. Keep production endpoint configuration separate.
- For browser clients such as React and Angular, configure development CORS for the actual client origins, including required preflight requests and credentials when applicable. Verify HTTPS redirects and authentication callbacks resolve through the tunnel rather than redirecting clients to `localhost`.
- Verify an API request from the target client through the tunnel. Update client configuration when the URL changes; reuse a persistent tunnel when a stable development URL is needed.

Reference: [Dev Tunnels CLI commands](https://learn.microsoft.com/en-us/azure/developer/dev-tunnels/cli-commands).

## Architectural Principles

- Prioritize simplicity, maintainability, scalability, security, and reliability.
- Apply SOLID, DRY, KISS, and YAGNI pragmatically; prefer built-in .NET capabilities over custom infrastructure.
- Select authentication and authorization strategies based on actual business and security requirements.
- Use PostgreSQL as the authoritative source of business data; treat caches and real-time notifications as derived, recoverable state.
- Design external integrations and asynchronous operations for failure and safe retry; guarantee idempotent business effects instead of assuming exactly-once delivery.
- Introduce distributed infrastructure and additional abstractions only when justified by measurable business or operational requirements.
