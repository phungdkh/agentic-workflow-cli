# {{APP_NAME_PASCAL}} Coding Agents

Antigravity and Codex are supported coding agents for this repository.
Source control provider and MCP authentication instructions are in [.agents/source-control.md](.agents/source-control.md).
Before repository creation or pushing development changes, verify the selected MCP client's access and Git credentials using that guide. Use provider CLI/API fallback where MCP lacks repository creation tools; follow the active session's permissions.
Specialized subagents inherit the model selected in the active agent session:

- `business-analyst` — requirements elicitation, domain analysis, business process modeling, edge case discovery, and drafting comprehensive specifications under `specs/<feature-name>.md`
<!-- if:backend -->
- `backend-dev` — .NET work in the backend and/or shared SignalR paths listed in the selected submodule map
<!-- endif -->
<!-- if:flutter-mobile -->
- `mobile-dev` — Flutter work in `submodules/{{APP_NAME}}-mobile`
<!-- endif -->
<!-- if:tauri-desktop -->
- `desktop-app-dev` — Tauri v2 + Rust desktop work (macOS, Windows & Linux) in `submodules/{{APP_NAME}}-desktop`
<!-- endif -->
<!-- if:react-web -->
- `web-dev` — React web engineering in `submodules/{{APP_NAME}}-web`
<!-- endif -->
- `security-auditor` — defensive security audits, vulnerability discovery, threat modeling, and pen-testing across the entire ecosystem (Cloudflare security-audit methodology)
- `marketing-specialist` — digital marketing, Facebook fanpage & community management, content creation & scheduling, user acquisition campaigns, App Store Optimization (ASO), viral growth loops, and marketing planning

Subagent definitions live in `.agents/agents/`, core & dev skills live in `.agents/skills/`, and plugins live in `.agents/plugins/` (including `ponytail` for lazy senior dev YAGNI discipline and `marketing` for the 42 growth/ASO/content/SEO/CRO skills).

## Selected technologies and architecture

Read `.agents/technology-stack.json` before choosing agents or designing changes.
Only the selected developer agents and architecture documents are installed; shared
analysis, security, and marketing agents remain available. Apply routing and
verification below only to selected components. If the technology choice changes,
confirm the change with the user before updating the stack and its references.

{{TECHNOLOGY_TABLE}}

Read the matching architecture document before implementation. SignalR is optional
and applies only when `signalr` is enabled in the stack file. Backend-specific
authentication and billing rules apply only when those features are required.

## Codex setup

Start Codex from this workspace root. Native custom agents live in
`.codex/agents/*.toml` and load their shared instructions from
`.agents/agents/*.md`; the Markdown frontmatter describes Antigravity tools
and does not restrict Codex tools. Skills in `.agents/skills/` are discovered
by Codex. If skills were skipped during initialization, install them before
invoking a workflow that requires them.

Review and trust the project-local `.codex/hooks.json` when Codex prompts.
Its `PreToolUse` command guard denies known destructive shell patterns;
routine commands retain the active session's normal permission handling.
Model selection, sandbox settings, and approval policy come from your session.
Antigravity's `.agents/hooks.json` and `.vscode/settings.json` are separate.
Bundled `.agents/plugins/` manifests are not automatically installed as Codex
plugins; read their skills and rules by path when needed.

Keep the coordinating session at the workspace root when working across
submodules. Starting a separate session inside a submodule uses that Git
repository's own project configuration and instructions.

## Repository sync

Use `node sync.mjs --dry-run` to inspect repository updates and `node sync.mjs`
to sync submodules with their configured branch or `main`. Add `--include-root`
to update the workspace repository too. Node.js 18+ and Git are required.
Normal sync stashes tracked local changes and restores them after success.
`--force-main` discards changes and untracked/ignored files; use it only when
the user explicitly requests that destructive reset.

## CodeGraph first

Before locating, reading, or changing code, check for `.codegraph/`. If present,
use CodeGraph first for **structural & symbol/call-graph** queries:

- Shell fallback: `codegraph explore "<symbols or task question>"`
- MCP (when the CodeGraph MCP server is connected): `codegraph_explore`

## XERJ for Hybrid Search & Memory

When **XERJ** (`xerj`) is available (via MCP or CLI), use it alongside CodeGraph to avoid token-heavy full-file reads and `grep` loops:

- **Semantic & full-text search**: Query docs, specs, `GLOSSARY.md`, ADRs, `product-marketing.md`, logs, and code blocks via XERJ MCP tools.
- **Persistent Agent Memory**: Store and recall durable project/domain context per namespace.

Use ordinary text search only for configs, generated files, and literal
searches CodeGraph and XERJ cannot answer.

## Development Workflow (Grilling Gate → Step 0: Fast-Track | Main Flow)

Development and problem solving are orchestrated by the active coding agent directly collaborating with specialized subagents.

### Clarification Gate (`grilling` First)

Before creating a plan, delegating to subagents, or writing code on any feature, design, or ambiguous request:

1. **Gather Facts First**: Use CodeGraph (`codegraph_explore` or `codegraph explore`) and read relevant configs/files so you never ask the user for facts you can look up yourself.
2. **Grill Open Decisions**: Load and follow `.agents/skills/grilling/SKILL.md` (`grilling`) whenever the request has unresolved design decisions, unclear scope, or meaningful trade-offs:
   - Work the decision tree in **rounds**, asking only the current **frontier** (questions whose prerequisites are settled).
   - Format each question with `❓ **Q1** - **<title>**: ...` and a `➡️ <recommended answer>` phrased so `"yes"` accepts it.
   - Wait for the user's confirmation that shared understanding is reached **before** moving to planning, delegation, or implementation.
3. **Domain Docs (Optional)**: When domain terminology or hard-to-reverse architectural trade-offs surface, also apply `.agents/skills/domain-modeling/SKILL.md` (`grill-with-docs`) to update `GLOSSARY.md` and `docs/adr/`.
4. **Skip Only When Unambiguous**: Explicit mechanical requests (e.g., running tests, committing/pushing, or exact single-location edits with no open branches) proceed immediately without grilling.

### Mandatory Authentication & Authorization Rules

When the selected product uses a .NET backend and requires authentication/authorization:

1. **Ask which authentication strategy will be applied** (Option A: ASP.NET Core Identity API Endpoints, or Option B: Device Attestation + Device Token) before writing auth code.
2. **Apply the corresponding authorization strategy** on the backend and any selected client technologies.
3. **Implement only the selected strategy**, without introducing unnecessary authentication infrastructure.

### Step 0: Workflow Selection & Scope Triage

Once requirements are clear, the active coding agent prompts the user to choose the execution path:

1. **Fast-Track** (Direct implementation for small tasks, bug fixes, UI tweaks, or rapid iterations):
   - Ask whether to implement in `main` or create a new branch.
   - Skip `specs/`, `plans/`, and `implements/`.
   - Implement directly or via specialist subagents, run automated verification, and report results.
2. **Main Flow** (Three-Gate Gated Workflow: `specs -> approved -> plans -> approved -> implements -> approved` for features, cross-submodule changes, or major refactors):
   - **Phase 1 (Specs)**: Copy `specs/_template.md` to `specs/<feature-name>.md` (objective, contracts, edge cases, acceptance criteria) and get `[GATE 1]` approval.
   - **Phase 2 (Plans)**: Copy `plans/_template.md` to `plans/<feature-name>.md` (submodule breakdown, file inventory, execution sequence) and get `[GATE 2]` approval.
   - **Phase 3 (Implementation)**: Delegate to the selected developer agents listed above, run automated verification, record summary in `implements/<feature-name>.md` (using `implements/_template.md`), and get `[GATE 3]` approval.

### Execution Principles

1. **Clarify Before Acting**: Never guess through open branches—run the `grilling` Clarification Gate first.
2. **Direct Agent Collaboration**:
   - For domain, user journey, and requirements analysis: delegate to `business-analyst`.
<!-- if:backend -->
   - For .NET backend, database, and SignalR changes: delegate to `backend-dev`.
<!-- endif -->
<!-- if:flutter-mobile -->
   - For Flutter mobile, Riverpod, and UI changes: delegate to `mobile-dev`.
<!-- endif -->
<!-- if:tauri-desktop -->
   - For Tauri v2 + Rust desktop, native OS integration, and desktop packaging: delegate to `desktop-app-dev`.
<!-- endif -->
<!-- if:react-web -->
   - For React web engineering: delegate to `web-dev`.
<!-- endif -->
   - For marketing, ASO, content creation, and growth: delegate to `marketing-specialist`.
3. **CodeGraph First**:
   - Always run CodeGraph (`codegraph_explore` or `codegraph explore "<symbols or question>"`) before locating, reading, or changing code.
4. **Automated Verification**:
   - Every implementation must be verified via automated checks (`dotnet build`, `dotnet test`, `flutter analyze`, `flutter test`) with zero warnings and zero errors before reporting completion.

## Routing

Delegate to `business-analyst` for requirements and domain analysis:

- Receiving raw requirements, problem statements, and feature requests
- Stakeholder need elicitation, domain analysis, and business process modeling
- User stories, acceptance criteria (Given-When-Then), and edge case discovery
- Cross-submodule contract scoping (API schemas, PostgreSQL models, SignalR events, DTOs)

<!-- if:backend -->
Delegate to `backend-dev` for backend or SignalR work:

- REST/gRPC endpoints, domain entities, PostgreSQL services
- Azure Service Bus pipeline and background workers
- SignalR hub, filters, middleware, connection limits
- Backend auth, rate limiting, health checks
- Backend or SignalR tests

<!-- endif -->

<!-- if:flutter-mobile -->
Delegate to `mobile-dev` for Flutter mobile work:

- Screens, widgets, theme, navigation, localisation
- Riverpod notifiers and state classes
- Dio API integration and SignalR client event handling
- IAP purchase flow and billing abstraction
- Flutter widget/unit/integration tests

<!-- endif -->

<!-- if:tauri-desktop -->
Delegate to `desktop-app-dev` for Tauri v2 + Rust desktop (macOS, Windows & Linux) work:

- Rust backend architecture in `src-tauri/` (`commands/`, `services/`, `state.rs`, `error.rs`, `#[tauri::command]` handlers, `serde` snake_case DTOs, `tauri-plugin-*` integration)
- Tauri v2 security: least-privilege capability ACLs (`src-tauri/capabilities/*.json`), strict CSP, input/path validation, and OS keyring/secure storage (`keyring` / `tauri-plugin-stronghold`)
- Frontend UI and typed IPC wrappers (React + TypeScript + Vite by default) covering WebView2 (Windows), WKWebView (macOS), and WebKitGTK (Linux) differences
- Window lifecycle, single-instance behavior, native menus, system tray icons, and cross-platform `CmdOrCtrl` shortcuts (`tauri-rust-desktop`)
- Optional signed auto-updater (`tauri-plugin-updater`) and cross-OS packaging/signing (macOS `.app`/`.dmg` notarization, Windows `.msi`/NSIS signing, Linux `.AppImage`/`.deb`/`.rpm`)
- Rust and frontend verification (`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, frontend checks/build, and `tauri build`)

<!-- endif -->

<!-- if:react-web -->
Delegate to `web-dev` for React web work:

- Accessible pages, forms, routing, API integration, and rendering strategy
- Web tests, performance, visual design, and localization

<!-- endif -->
Delegate to `marketing-specialist` for marketing, social, and growth work:

- Facebook Fanpage and group management, content calendar, and debate post creation
- Formulating marketing plans, growth loops, and event-based campaigns
- App Store Optimization (ASO) for Apple App Store and Google Play (titles, subtitles, keywords, screenshot copy)
- Paid acquisition campaigns on Meta Ads (Facebook & Instagram) and Google App Campaigns
- High-converting copywriting, viral debate hooks, and social video/reels scripts
- Conversion rate optimization (install-to-action funnel, IAP paywalls, and push notification re-engagement)
- Utilizing the 42 specialized skills from the Marketing Skills plugin under `.agents/plugins/marketing/skills/`

For cross-cutting work, define the shared contract first (request/response
shape, event schema, or route), then delegate to the specialist agents and
validate that both sides agree.

## Selected submodule map

{{SUBMODULE_MAP}}

These are the selected component paths; `.agents/technology-stack.json` records
whether Git submodule configuration was enabled during initialization.

<!-- if:signalr -->
## Central SignalR Server Rules

All Agentic Workflow apps connect to the central SignalR microservice (`https://agentic-workflow-signalr.azurewebsites.net`).
Do NOT spin up separate SignalR servers. Use dedicated hubs (`/hubs/{{APP_NAME}}-live`) or namespaced channels (`/hubs/agentic-workflow-realtime`).

<!-- endif -->

<!-- if:flutter-mobile -->
## Billing/IAP implementation notes

- Mobile billing is abstracted under `{{APP_NAME}}-mobile/lib/core/billing/`.
  UI code should not call `in_app_purchase`, StoreKit, or Google Play Billing directly.
- Use `StorePurchaseService` with two-phase commit: Android purchases use `autoConsume: false`, holding the purchase in memory until backend confirms success.
- Backend verifies the purchase server-side, reserves a hashed purchase token (SHA-256) in `purchase_records`, rejects replays with `409 Conflict`, executes state changes in atomic PostgreSQL transactions (`BeginTransactionAsync`), and triggers server-side consume immediately.
- Do not store raw purchase tokens in backend persistence.

<!-- endif -->

## Exact Commands & Submodule Git Conventions

<!-- if:dotnet-api -->
- **Backend tests** (from `submodules/{{APP_NAME}}-backend`): `dotnet test --nologo`
- **Backend EF migration** (from `submodules/{{APP_NAME}}-backend`): `dotnet ef migrations add <Name> --project src/{{APP_NAME_PASCAL}}.Api --startup-project src/{{APP_NAME_PASCAL}}.Api --output-dir Migrations`
<!-- endif -->
<!-- if:flutter-mobile -->
- **Mobile l10n & analyze** (from `submodules/{{APP_NAME}}-mobile`): `flutter gen-l10n && flutter analyze`
- **Mobile tests** (from `submodules/{{APP_NAME}}-mobile`): `flutter test`
<!-- endif -->
<!-- if:tauri-desktop -->
- **Desktop Rust checks** (from `submodules/{{APP_NAME}}-desktop/src-tauri`): `cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test`
<!-- endif -->
<!-- if:react-web -->
- **Web checks** (from `submodules/{{APP_NAME}}-web`): `pnpm lint && pnpm typecheck && pnpm test && pnpm build`
<!-- endif -->
- **Submodule `commit and push`**: Commit on `main` in each modified submodule and push `origin main` **first**, then bump the submodule pointer(s) on `main` in this root repo. Never stage `.codegraph/`.

## Domain Conventions

Record project-specific brand tone, canonical entity names, API naming rules, and non-obvious invariants here (or in `GLOSSARY.md` / `docs/adr/` when using `domain-modeling`).
