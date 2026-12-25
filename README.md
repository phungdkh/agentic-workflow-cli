# Software Factory AI Agent Workflow & CLI (`Software Factory`)

A centralized repository of specialized AI agent workflows, initialization tooling, blueprints, and skills for the **Software Factory** ecosystem.

Designed from the ground up to support **both macOS and Windows** (as well as Linux and WSL).

It includes the **`Software Factory`** command-line interface to scaffold and initialize the AI agent workflow in any new repository with an interactive prompt.

## Syncing workspace repositories

All initializers include `sync.mjs`. It runs on Linux, macOS, and Windows with
Node.js 18+ and Git; no .NET SDK or npm packages are required.

```sh
node sync.mjs --dry-run
node sync.mjs
node sync.mjs --main --include-root
node sync.mjs --filter backend --parallel 2
node sync.mjs --help
```

By default it syncs registered submodules and repositories under `submodules/`
in parallel, using each `.gitmodules` branch setting or `main`. It initializes
missing registered submodules, switches to the target branch, and pulls with
rebase. The root repository is included only with `--include-root`.

Tracked local edits are automatically stashed and re-applied after success;
the stash remains as a backup. Use `--include-untracked` to stash untracked
files too, `--pop` to remove the backup after successful restoration, or
`--no-stash` to disable automatic stashing. Failed pulls retain the stash and
report its commit ID. `--no-checkout` preserves the current branch;
`--no-auto-attach` rejects detached HEADs rather than switching them.

`--force-main` (alias `--reset-main`) is destructive: it resets the target branch
to `origin/<branch>`, deletes untracked and ignored files, and removes merged
local branches or local branches missing from origin, excluding branches used
by worktrees. Use `--dry-run` to inspect the targets first.

This replaces the former `sync.cs`; use `node sync.mjs` instead of the old
`dotnet` command. The `--bat` and `--use-bat` options have been removed.
For an existing workspace, copy `workflow-template/sync.mjs` to its root and
replace `{{APP_NAME_PASCAL}}` with its display name. Reinitializing an existing
workspace is not required.

## Codex and Antigravity

All three initializers generate support for both agents by default. Run `codex`
from the generated workspace root, or open that root in the Codex app/IDE.

- `AGENTS.md` provides shared workflow instructions.
- `.codex/agents/*.toml` defines the selected native Codex roles, loading the same
  `.agents/agents/*.md` role instructions used by Antigravity.
- `.agents/skills/` contains shared skills discovered by Codex. `--skip-skills`
  skips the source skills library; install it before invoking dependent workflows.
- `.codex/hooks.json` runs the shared Node.js command guard for shell commands.
  Review and trust the project and hook when prompted. Known destructive command
  patterns are denied; routine commands keep normal session permission handling.
- Model selection, approval policy, and sandbox settings inherit from your Codex
  session. Antigravity keeps its existing hooks and IDE settings.

Keep the coordinating Codex session at the workspace root for work across
submodules. A session launched inside a submodule uses that repository's own
configuration. The bundled `.agents/plugins/` manifests are not installed as
Codex plugins; their skills and rules can be loaded by path.

When contributing to this CLI itself, follow the root `AGENTS.md`, load source
skills directly from `skills/`, and trust the repository's `.codex/hooks.json`
to enable the same guard. Application role templates apply to generated apps.

See the official [custom agent configuration](https://learn.chatgpt.com/docs/agent-configuration/subagents)
and [hook contract](https://learn.chatgpt.com/docs/hooks). Codex currently does not
support the hook decision `ask`, so its guard denies destructive patterns rather
than silently allowing them.

---

## 💻 Cross-Platform Support (macOS & Windows)

This CLI is fully configured and tested for seamless execution across operating systems:

| Feature | macOS & Linux | Windows (CMD & PowerShell) |
|---|---|---|
| **CLI Binary** | `bin/Software Factory` (POSIX shell) & `bin/Software Factory.js` | `bin/Software Factory.cmd` & `bin/Software Factory.ps1` |
| **npm Global Link** | `npm link` / `npm install -g .` | `npm link` / `npm install -g .` |
| **Direct Script** | `./init-agent-workflow.sh <app>` | `.\init-agent-workflow.ps1 -AppName <app>` |
| **Safety Guard Hook** | Node.js (`command_guard.cjs`) & Python (`command_guard.py`) | Node.js (`command_guard.cjs`) & Python (`command_guard.py`) |
| **Line Endings** | Normalized to LF via `.gitattributes` | CRLF for batch, LF for scripts & code |
| **Path Formatting** | POSIX `/` standard paths | Native Windows backslash & forward slash compatibility |

---

## 📦 Packaging & Installation

To make the `Software Factory` command available anywhere on your machine, install or link it globally via npm:

### Option 1: Global Link (Recommended for Development)

From the root of this repository:

**On macOS / Linux:**
```bash
cd /path/to/Software Factory-cli
npm link
```

**On Windows:**
```powershell
cd D:\workspaces\Software Factory\Software Factory-cli
npm link
```

> **Note**: `npm link` registers the `Software Factory` command globally into your system path. Any future edits in this repository are immediately reflected in the CLI.

### Option 2: Global Install

```bash
npm install -g .
```

### Option 3: Direct Script Execution (Without npm linking)

Both scripts use the same Node.js 18+ initializer as the CLI, without requiring npm linking:

- **macOS / Linux / WSL**:
  ```bash
  ./init-agent-workflow.sh my-app --technologies dotnet-api,flutter-mobile -t ../my-app-ai-agents -y
  ```

- **Windows PowerShell**:
  ```powershell
  .\init-agent-workflow.ps1 -AppName my-app -Technologies dotnet-api,flutter-mobile -TargetDir ..\my-app-ai-agents -Yes
  ```

### Option 4: Publishing to Registry (Optional)

If published to npm or GitHub Packages:

```bash
npx Software Factory init
```

---

## 🚀 Using the CLI: `Software Factory init`

### 1. Interactive Mode

Create or enter a new empty directory and run `Software Factory init`:

**macOS / Linux:**
```bash
cd ~/workspaces/my-app-ai-agents
Software Factory init
```

**Windows:**
```powershell
cd C:\workspaces\my-app-ai-agents
Software Factory init
```

All three entry points ask which technologies the product will use. Select one or
more IDs, separated by commas, and choose whether to include the shared .NET
SignalR service (off by default). Repository prompts cover only selected components.

| Technology ID | Developer agent | Architecture file |
|---|---|---|
| `dotnet-api` | `backend-dev` | `.agents/architectures/dotnet-api.md` |
| `flutter-mobile` | `mobile-dev` | `.agents/architectures/flutter-mobile.md` |
| `tauri-desktop` | `desktop-app-dev` | `.agents/architectures/tauri-desktop.md` |
| `react-web` | `web-dev` | `.agents/architectures/react-web.md` |

Initialization writes `.agents/technology-stack.json` with the selected technologies,
architecture references, developer agents, and repository paths. Matching Markdown
and native Codex developer roles are installed alongside the shared business
analysis, security, and marketing roles. With SignalR selected, `backend-dev` and
the .NET architecture are also included, even for a client-only product.
React web products use `submodules/<app>-web`; the architecture asks for Vite versus
Next.js according to rendering requirements.

For an existing generated workspace, changing to a stack that excludes installed
developer roles requires an explicit migration or a fresh target; initialization
does not delete existing agent files.

### 2. Fast / Scripted Mode

Scripted runs (`--yes` or redirected input) require `--technologies`; the stack has no implicit default. Add `--with-signalr` to enable SignalR. PowerShell accepts `-Technologies`, `-WithSignalR`, and `-Yes`.

```bash
# Initialize a new app specifying name and target directory:
software-factory init my-app --technologies dotnet-api,flutter-mobile --target ../my-app-ai-agents --display-name "My Application" -y

# Skip skills for an ultra-fast lightweight setup:
software-factory init my-app --technologies react-web --skip-skills --skip-submodules -y
```

### CLI Options

Init asks for the source control server first: GitHub, Azure DevOps, GitLab,
Bitbucket, or Other. It then asks for the organization/group/workspace and, for
Azure DevOps, the project. Component SSH URL suggestions use that selection;
explicit component URLs take precedence. GitHub remains the scripted default.

Init configures source control MCP in `.codex/config.toml`, `.mcp.json` (Claude
Code), and `.vscode/mcp.json` (GitHub Copilot), preserving unrelated MCP entries.
See the generated `.agents/source-control.md` for authentication, required
repository creation/write permissions, and provider CLI/API fallbacks when MCP
does not expose repository creation. GitHub MCP uses `GITHUB_MCP_TOKEN` from the
client environment; no token is written to tracked settings. Other built-in
providers use client sign-in; Azure DevOps's local MCP requires Node.js 20+.

Interactive init checks Git identity and remote access. Rerun
`node .agents/scripts/check-source-control.mjs` inside the workspace or a component
repository after configuring credentials. It checks origin read access and a
push dry run, without changing the remote. MCP access must be verified in each
client. Init reports authentication as pending rather than assuming permissions
from configuration; it does not create remote repositories or push code.

```bash
software-factory init my-app --source-server azure-devops --source-owner my-org --source-project MyProject --technologies react-web -y
software-factory init my-app --source-server gitlab --source-owner my-group --technologies react-web -y
```

PowerShell equivalents: `-SourceServer`, `-SourceOwner`, `-SourceProject`, `-McpUrl`.
Use `--mcp-url` for a custom HTTPS MCP endpoint (required for Other). For Other,
supply component Git URLs explicitly. Self-managed GitLab can use its own
`https://gitlab.example.com/api/v4/mcp` endpoint.

| Flag | Description | Default |
|---|---|---|
| `--source-server <provider>` | `github`, `azure-devops`, `gitlab`, `bitbucket`, `other` | `github` |
| `--source-owner <namespace>` | Organization/group/workspace; required for scripted Azure DevOps | `your-org` |
| `--source-project <project>` | Azure DevOps project | `your-project` |
| `--mcp-url <https-url>` | Custom MCP endpoint without embedded credentials | Provider endpoint |
| `[app_name]` | Application identifier in `kebab-case` | Prompts interactively / current dir |
| `-t, --target <dir>` | Path to target repository directory | Current directory (`.`) |
| `-d, --display-name <name>` | Formatted display name (e.g. "My Application") | TitleCase of `app_name` |
| `--domain <domain>` | Primary domain for package naming (e.g. `example.com` → `com.example.*`) | `example.com` |
| `--desc <description>` | One-line app description and domain focus | Default platform description |
| `--technologies <list>` | Comma-separated technology IDs from the table above | Required in scripted mode |
| `--with-signalr` | Include the shared .NET SignalR service | `false` |
| `--without-signalr` | Skip the SignalR prompt in interactive mode | |
| `--backend-repo`, `--mobile-repo`, `--web-repo`, `--signalr-repo` | Custom Git URL for a selected component | SSH URL under `your-org` |
| `--no-git` | Skip Git initialization and initial commit | `false` |
| `--with-desktop` | Include optional desktop submodule (`<app>-desktop` for macOS, Windows & Linux) | `false` |
| `--desktop-repo <url>` | Custom Git URL for the desktop submodule (implies `--with-desktop`) | `git@github.com:your-org/<app>-desktop.git` |
| `--skip-skills` | Skip installing the 55 core & dev skills library | `false` |
| `--skip-submodules` | Skip git submodule configuration | `false` |
| `-y, --yes` | Non-interactive mode (requires `--technologies`) | `false` |
| `-h, --help` | Display command-line help | |
| `-v, --version` | Output current CLI version | |

---

## 🤖 What Gets Generated

Running `Software Factory init` generates a self-contained AI agent workspace:

| Component | Path | Purpose |
|---|---|---|
| **Workflow Rules** | `AGENTS.md` | Shared rules, `grilling` clarification gate, CodeGraph-first instructions, and submodule routing for Antigravity and Codex. |
| **Codex Configuration** | `.codex/agents/*.toml`, `.codex/hooks.json` | Selected developer roles, four shared roles, and a shell command guard; inherits session model and permissions. |
| **Technology Selection** | `.agents/technology-stack.json` | Selected technologies, architecture references, roles, and submodule configuration. |
| **Architectures** | `.agents/architectures/*.md` | Selected .NET, Flutter mobile, Tauri + Rust desktop, and React guidance, referenced by developer agents. |
| **`business-analyst`** | `.agents/agents/business-analyst.md` | Requirements elicitation (`grilling` + `domain-modeling`), BPMN/Mermaid process modeling, and contract scoping. |
| **`backend-dev`** | `.agents/agents/backend-dev.md` | ASP.NET Core 10 Minimal APIs, PostgreSQL 16+ (EF Core 10, JSONB), IMemoryCache, Service Bus worker, SignalR. |
| **`mobile-dev`** | `.agents/agents/mobile-dev.md` | Flutter 3.x, Riverpod 3 code-gen, billing abstraction (two-phase commit), dynamic localization, SignalR client. |
| **`desktop-app-dev`** | `.agents/agents/desktop-app-dev.md` | Tauri v2 + Rust desktop (macOS, Windows & Linux), typed frontend IPC, capability ACLs/CSP, window/tray management, desktop packaging & signing. |
| **`web-dev`** | `.agents/agents/web-dev.md` | React and TypeScript, accessible forms, rendering strategy, API integration, and visual design. |
| **`marketing-specialist`** | `.agents/agents/marketing-specialist.md` | Facebook Fanpage management, viral debate campaigns, App Store Optimization (ASO), paid ads, and growth loops. |
| **Safety Guard Hook** | `.agents/hooks.json`<br/>`.agents/scripts/command_guard.cjs`<br/>`.agents/scripts/command_guard.py` | Cross-platform lifecycle `PreToolUse` hook protecting against destructive shell commands on macOS, Linux, and Windows. |
| **Product Marketing** | `.agents/product-marketing.md` | Customized positioning, audience personas, brand voice, and operating rules for marketing. |
| **IDE Settings** | `.vscode/settings.json` | Optimized execution policies for Antigravity. |
| **Skills Library** | `.agents/skills/` | Core & dev library of 55 specialized skills (grilling, domain modeling, architecture, dotnet, flutter, Tauri/Rust desktop). |
| **Marketing Plugin** | `.agents/plugins/marketing/skills/` | Optional plugin bundling all 42 marketing, ASO, SEO, CRO, copywriting, ads, and analytics skills to keep default skill context lean. |
| **Submodules** | `submodules/` | Only selected backend, mobile, desktop, and web components; central `agentic-workflow-signalr` is opt-in. |

---

## 📂 Repository Structure

```
Software Factory-cli/
├── bin/
│   ├── Software Factory                # macOS/Linux POSIX shell launcher
│   ├── Software Factory.js             # Cross-platform Node.js CLI executable
│   ├── Software Factory.cmd            # Windows CMD launcher
│   └── Software Factory.ps1            # Windows & pwsh PowerShell launcher
├── lib/
│   ├── init.js                  # Interactive prompt & workflow generator engine
│   ├── utils.js                 # Case converters, template replacer, file copy utils
│   └── colors.js                # ANSI terminal styling
├── package.json                 # npm CLI package definition ("bin": { "Software Factory": ... })
├── init-agent-workflow.ps1      # PowerShell entry point to the shared Node.js initializer
├── init-agent-workflow.sh       # Bash entry point to the shared Node.js initializer
├── .gitattributes               # Cross-platform line-ending enforcement (LF vs CRLF)
├── workflow-template/           # Parameterized template files for new projects
│   ├── AGENTS.md                # Template workflow instructions
│   ├── .agents/
│   │   ├── agents/              # Selectable developer and shared subagent definitions
│   │   ├── architectures/       # Technology architecture source documents
│   │   ├── scripts/             # command_guard.cjs (Node) & command_guard.py (Python)
│   │   ├── hooks.json           # Antigravity hook configuration
│   │   └── product-marketing.md # Product marketing context template
│   ├── .vscode/                 # Antigravity IDE policy settings
│   ├── .gitignore               # Standard ignore patterns
│   └── .gitattributes           # Gitattributes for target repository
├── test/
│   └── cli.test.js              # Automated test suite (npm test)
└── skills/                      # 55 core & dev skills (42 marketing skills live in workflow-template/.agents/plugins/marketing/skills/)
```
