# React web architecture

Apply this guidance for the selected technology recorded in `.agents/technology-stack.json`. Integrations such as SignalR, authentication, and billing apply only when selected or required by the product; do not enable them just because they appear below.

## Tech Stack & Conventions

- **Framework**: Confirm the rendering strategy for this React product. Prefer Vite for API-driven SPAs; use Next.js for SSR/SSG requirements. Configure static export only when appropriate.
- **Library**: React 19, functional components, hooks, strict TypeScript typing.
- **Styling**: Tailwind CSS with custom theme tokens. Utility classes combined with purposeful modular design.
- **Icons**: `lucide-react`.
- **Data Architecture**: Strongly typed registries in `src/data/` (e.g., `apps.ts`), decoupled from presentation components.
- **Sub-Web Isolation**: Keep microsites / sub-webs (e.g. `src/app/{{APP_NAME}}/`) neatly separated with their own layout, navigation context, and metadata.

## React Web Application Architecture Specification

Production-ready web application using a pinned stable React 19+, TypeScript and Node.js LTS, following a feature-first modular architecture with functional component composition, pragmatic Clean Architecture principles and unidirectional data flow.

- **Architecture:** Feature-first modular architecture with clear separation of presentation, feature logic, state management and data access. Use functional components and custom hooks. Avoid unnecessary abstraction layers and class-based architectural patterns.
- **Rendering strategy:** Before initializing the project, ask the project owner to select the rendering strategy based on business requirements. Prefer React with Vite for API-driven SPAs and authenticated applications. Use Next.js or another approved SSR/SSG-capable framework when SEO, server-side rendering or static generation is required. Do not duplicate ASP.NET Core business logic.
- **Language and tooling:** TypeScript with strict mode, a pinned stable Node.js LTS version, pnpm, deterministic dependency installation and Vite for SPA applications.
- **State management:** TanStack Query for server state, asynchronous data fetching, caching, mutations and invalidation. Use native React hooks for local state, React Context for appropriate shared context, and Zustand when complex global client state is justified. Do not duplicate server state into client-side stores.
- **Networking:** Axios with centralized configuration, authentication, timeout management, request cancellation, controlled retries and typed error handling. Use typed API services and OpenAPI-generated clients through Orval when appropriate. Coordinate retries across the HTTP client and TanStack Query.
- **Authentication:** Before implementing authentication, ask the project owner to confirm the authentication strategy supported by the backend. Implement only the selected strategy.
  - **Option A — ASP.NET Core Identity API Endpoints**
    - Integrate with ASP.NET Core Identity API Endpoints.
    - Prefer Secure, HttpOnly cookie-based authentication for browser applications.
    - Support login, registration, email confirmation, password recovery, password reset, logout and two-factor authentication according to business requirements.
    - Implement centralized session initialization, restoration, expiration and logout handling.
    - Retrieve authenticated user profiles, roles and permissions from backend endpoints.
    - Implement CSRF protection for cookie-authenticated state-changing operations.
    - Support bearer token authentication only when explicitly required by the backend.
    - Treat proprietary Identity bearer tokens as opaque strings rather than assuming they are JWTs.
    - Introduce OAuth 2.0, OpenID Connect and external identity providers only when explicitly required.
  - **Option B — Accountless Web Authentication**
    - When the backend uses device attestation and device tokens for mobile applications, require an explicitly approved web-compatible authentication or anonymous session mechanism.
    - Use server-issued anonymous sessions, browser-compatible authentication and risk-based abuse prevention according to business requirements.
    - Introduce Turnstile, reCAPTCHA, WebAuthn or Passkeys only where appropriate.
    - Do not treat CAPTCHA, browser fingerprinting or anonymous browser sessions as equivalent to native device attestation.
    - Never implement client-side attestation bypasses or bypass protected backend endpoints.
- **Session management:** Centralize authentication session state using TanStack Query and appropriate React Context or hooks. Support session restoration, expiration, recovery, logout and revocation according to the selected backend mechanism. Implement single-flight token refresh when bearer authentication requires it. Clear session-specific cached data and resources when the authenticated identity changes.
- **Authorization:** Apply the authorization strategy corresponding to the selected backend authentication mechanism.
  - **Option A — ASP.NET Core Identity**
    - Support role-based and permission-based UI authorization using backend-provided user context.
    - Centralize permission checks and protected route guards.
    - Control feature visibility, navigation and available actions according to roles and permissions.
    - Prefer permission-based UI checks over hardcoded role names where appropriate.
    - Enforce actual authorization and resource ownership on the backend.
  - **Option B — Accountless Web Authentication**
    - Use backend-provided session permissions and capabilities.
    - Centralize UI authorization and protected route guards.
    - Require actual user authentication for operations that depend on user identity.
    - Enforce actual authorization and resource ownership on the backend.
- **Data access:** Typed API clients, feature-specific query and mutation hooks, consistent API contracts and immutable state updates. Keep generated API code and transport logic separate from presentation and business logic.
- **Navigation:** TanStack Router for SPA applications, with type-safe file-based routing, nested layouts, validated search parameters, route-based code splitting and centralized authentication and authorization guards. Use framework-native routing when an alternative rendering framework is selected.
- **UI and design system:** Prefer Tailwind CSS and shadcn/ui with accessible component primitives, centralized semantic design tokens, consistent typography, responsive layouts, reusable components and light/dark themes. Confirm the UI library with the project owner before implementation.
- **Forms and validation:** React Hook Form and Zod for structured forms, schema validation, submission state and consistent field-level errors. Map backend validation failures to appropriate form fields. Treat backend validation as authoritative.
- **Date and time inputs:** Always consider an accessible date/time picker for date or time input. Prefer native browser controls or existing design-system components, with locale-aware display and keyboard support.
- **Current location inputs:** Always consider requesting browser geolocation permission when a feature needs the user's current location. Explain the purpose and request access when the user invokes the feature; use an existing grant without prompting again. Provide manual location entry when permission is denied or location is unavailable.
- **Localization:** i18next and react-i18next with feature-based translation namespaces, runtime locale switching, persisted language preferences and locale-aware date, number and currency formatting using native Intl APIs.
- **Real-time communication:** Microsoft SignalR JavaScript client encapsulated behind a lifecycle-aware RealTimeService when required. Support authentication, connection state, initial connection retries, automatic reconnection, authorized subscriptions, subscription cleanup and state resynchronization. Integrate incoming events with TanStack Query cache invalidation or versioned cache updates.
- **Browser storage:** Use HttpOnly cookies for browser authentication sessions, localStorage for non-sensitive persistent preferences, and sessionStorage for appropriate temporary state. Introduce IndexedDB when structured offline persistence is required. Never persist authentication credentials in browser storage by default.
- **Error handling:** Centralized typed API failures and consistent mapping of backend RFC 9457 Problem Details responses to localized user-friendly messages. Use React Error Boundaries for rendering errors. Distinguish authentication, authorization, validation, network and server failures.
- **Environments:** Development (DEV) and Production (PROD) using environment-specific configuration. Maintain isolated API endpoints, authentication settings, SignalR endpoints and monitoring environments. Treat all frontend environment variables as publicly accessible.
- **Observability and monitoring:** Before implementation, ask the project owner to select the monitoring provider. Recommend Sentry using `@sentry/react` as the preferred solution for unified React, Flutter and ASP.NET Core monitoring. Support Azure Application Insights, Firebase, AWS CloudWatch RUM or another approved provider where appropriate. Implement exception tracking, application performance monitoring, Web Vitals, network tracing, release tracking, configurable sampling, sensitive data filtering and backend trace correlation. Upload source maps securely.
- **Security:** HTTPS/WSS, Secure and HttpOnly authentication cookies where applicable, CSRF protection, strict CORS configuration, Content Security Policy, secure dependency management, sensitive data redaction and server-side authorization. Never embed private credentials in frontend code or rely on frontend authorization as a security boundary.
- **Accessibility:** Target WCAG 2.2 AA where applicable. Support semantic HTML, keyboard navigation, accessible forms, focus management, appropriate contrast and screen-reader compatibility.
- **Performance:** Route-based code splitting, lazy loading, efficient query caching, request cancellation, pagination, image optimization and bundle analysis. Introduce virtualization and advanced optimization based on measurable requirements.
- **Quality assurance:** Strict TypeScript checking, ESLint, Prettier, Vitest, React Testing Library, MSW and Playwright. Cover business logic, forms, authentication, authorization, routing, error handling, accessibility and critical user journeys.
- **CI/CD:** Automated dependency installation using a frozen lockfile, API contract generation or validation, formatting validation, linting, TypeScript checking, testing, production builds, dependency security scanning and deployment verification.
- **Deployment:** Prefer static hosting or CDN distribution for SPA applications. Use same-origin API and SignalR routing through a reverse proxy or gateway where practical. Introduce server-side hosting infrastructure only when required by the selected rendering strategy.

### Architectural Principles

- Prioritize simplicity, maintainability, scalability, security and testability.
- Apply SOLID, DRY, KISS and YAGNI pragmatically.
- Prefer feature-based organization and component composition.
- Keep server state, client state, form state and URL state separate.
- Select authentication and authorization strategies according to actual backend and business requirements.
- Treat ASP.NET Core as the authoritative source of business logic, authentication, authorization and resource ownership.
- Never duplicate backend business logic unnecessarily.
- Minimize third-party dependencies and avoid overlapping libraries.
- Prefer contract-driven API integration.
- Introduce additional architectural complexity only when justified by actual business or operational requirements.
