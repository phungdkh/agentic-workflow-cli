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
- `.codex/agents/*.toml` defines eight native Codex roles, loading the same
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

If you prefer to run standalone scripts without linking:

- **macOS / Linux / WSL**:
  ```bash
  ./init-agent-workflow.sh my-app -t ../my-app-ai-agents -y
  ```

- **Windows PowerShell**:
  ```powershell
  .\init-agent-workflow.ps1 -AppName my-app -TargetDir ..\my-app-ai-agents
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

The CLI will prompt you interactively:

```text
==================================================================
🚀 Software Factory AI Agent Workflow Initializer
==================================================================

? Application identifier (kebab-case): my-app
? Application display name (My App): My Application
? One-line app description / domain focus: Real-time application with AI agent workflow and cloud backend.
? Target directory to initialize (.): .
? Configure Git submodules (backend, mobile, Software Factory-signalr)? (Y/n): Y
  Backend repository Git URL (git@github.com:your-org/my-app-backend.git): 
  Mobile repository Git URL (git@github.com:your-org/my-app-mobile.git): 
  Shared SignalR repository Git URL (git@github.com:your-org/Software Factory-signalr.git): 
? Install complete 97 specialized skills suite into .agents/skills? (Y/n): Y
? Initialize Git repository & create initial commit? (Y/n): Y

--- Plan Summary ---
  App Identifier:     my-app
  Display Name:       My Application (MyApp)
  Description:        Real-time application with AI agent workflow and cloud backend.
  Target Directory:   /path/to/my-app-ai-agents
  Install Skills:     Yes (97 skills)
  Submodules:         Enabled
    • Backend:  git@github.com:your-org/my-app-backend.git
    • Mobile:   git@github.com:your-org/my-app-mobile.git
    • SignalR:  git@github.com:your-org/Software Factory-signalr.git
  Git Commit:         Enabled
--------------------

? Proceed with initialization? (Y/n): Y

📦 Ensuring target directory...
  Initialized git repository with branch main
📄 Generating parameterized workflow and agent definitions...
🧠 Installing skills library (97 skills)...
  Skills installed into .agents/skills/
🔗 Configuring submodules...
  ✅ Linked Backend (submodules/my-app-backend)
  ✅ Linked Mobile (submodules/my-app-mobile)
  ✅ Linked Shared SignalR (submodules/Software Factory-signalr)
💾 Recording initial commit in target repository...

==================================================================
🎉 Successfully initialized My Application AI Agent Workflow!
==================================================================
```

### 2. Fast / Scripted Mode

You can also pass arguments directly or use `-y` / `--yes` to accept defaults:

```bash
# Initialize a new app specifying name and target directory:
Software Factory init my-app --target ../my-app-ai-agents --display-name "My Application" -y

# Skip skills for an ultra-fast lightweight setup:
Software Factory init my-app --skip-skills -y
```

### CLI Options

| Flag | Description | Default |
|---|---|---|
| `[app_name]` | Application identifier in `kebab-case` | Prompts interactively / current dir |
| `-t, --target <dir>` | Path to target repository directory | Current directory (`.`) |
| `-d, --display-name <name>` | Formatted display name (e.g. "My Application") | TitleCase of `app_name` |
| `--desc <description>` | One-line app description and domain focus | Default platform description |
| `--with-desktop` | Include optional desktop submodule (`<app>-desktop` for macOS & Windows) | `false` |
| `--desktop-repo <url>` | Custom Git URL for the desktop submodule (implies `--with-desktop`) | `git@github.com:your-org/<app>-desktop.git` |
| `--skip-skills` | Skip installing the 97 skills library | `false` |
| `--skip-submodules` | Skip git submodule configuration | `false` |
| `-y, --yes` | Non-interactive mode (use defaults) | `false` |
| `-h, --help` | Display command-line help | |
| `-v, --version` | Output current CLI version | |

---

## 🤖 What Gets Generated

Running `Software Factory init` generates a self-contained AI agent workspace:

| Component | Path | Purpose |
|---|---|---|
| **Workflow Rules** | `AGENTS.md` | Shared rules, `grilling` clarification gate, CodeGraph-first instructions, and submodule routing for Antigravity and Codex. |
| **Codex Configuration** | `.codex/agents/*.toml`, `.codex/hooks.json` | Eight native agent roles and a shell command guard; inherits session model and permissions. |
| **`business-analyst`** | `.agents/agents/business-analyst.md` | Requirements elicitation (`grilling` + `domain-modeling`), BPMN/Mermaid process modeling, and contract scoping. |
| **`backend-dev`** | `.agents/agents/backend-dev.md` | ASP.NET Core 10 Minimal APIs, PostgreSQL 16+ (EF Core 10, JSONB), IMemoryCache, Service Bus worker, SignalR. |
| **`mobile-dev`** | `.agents/agents/mobile-dev.md` | Flutter 3.x, Riverpod 3 code-gen, billing abstraction (two-phase commit), dynamic localization, SignalR client. |
| **`os-dev`** | `.agents/agents/os-dev.md` | Flutter Desktop (macOS & Windows), adaptive desktop layouts, window/tray management, native FFI/MethodChannel bridges, desktop packaging & signing. |
| **`marketing-specialist`** | `.agents/agents/marketing-specialist.md` | Facebook Fanpage management, viral debate campaigns, App Store Optimization (ASO), paid ads, and growth loops. |
| **Safety Guard Hook** | `.agents/hooks.json`<br/>`.agents/scripts/command_guard.cjs`<br/>`.agents/scripts/command_guard.py` | Cross-platform lifecycle `PreToolUse` hook protecting against destructive shell commands on macOS, Linux, and Windows. |
| **Product Marketing** | `.agents/product-marketing.md` | Customized positioning, audience personas, brand voice, and operating rules for marketing. |
| **IDE Settings** | `.vscode/settings.json` | Optimized execution policies for Antigravity. |
| **Skills Library** | `.agents/skills/` | Complete library of 97 specialized skills (grilling, domain modeling, architecture, dotnet, flutter, desktop macOS/Windows, marketing). |
| **Submodules** | `submodules/` | Standard submodules for backend, mobile, optional desktop (`<app>-desktop`), and central `Software Factory-signalr`. |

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
├── init-agent-workflow.ps1      # Standalone PowerShell initializer (Windows & macOS pwsh)
├── init-agent-workflow.sh       # Standalone Bash initializer (macOS, Linux, WSL)
├── .gitattributes               # Cross-platform line-ending enforcement (LF vs CRLF)
├── workflow-template/           # Parameterized template files for new projects
│   ├── AGENTS.md                # Template workflow instructions
│   ├── .agents/
│   │   ├── agents/              # 5 specialized subagent definitions
│   │   ├── scripts/             # command_guard.cjs (Node) & command_guard.py (Python)
│   │   ├── hooks.json           # Antigravity hook configuration
│   │   └── product-marketing.md # Product marketing context template
│   ├── .vscode/                 # Antigravity IDE policy settings
│   ├── .gitignore               # Standard ignore patterns
│   └── .gitattributes           # Gitattributes for target repository
├── test/
│   └── cli.test.js              # Automated test suite (npm test)
└── skills/                      # 97 specialized skills
```
