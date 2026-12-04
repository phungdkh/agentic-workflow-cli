#!/usr/bin/env bash
# ==============================================================================
# Software Factory AI Agent Workflow Initializer
# Cross-platform Bash script (macOS, Linux, WSL)
#
# Usage:
#   ./init-agent-workflow.sh <app_name> [options]
#   ./init-agent-workflow.sh <app_name> [target_dir] [backend_repo_url] [mobile_repo_url] [signalr_repo_url]
#
# Options:
#   -t, --target <dir>         Target directory path (default: . or ../<app>-ai-agents)
#   -d, --display-name <name>  Application display name
#   --desc <description>       One-line description
#   --with-desktop             Include optional desktop submodule (<app>-desktop)
#   --desktop-repo <url>       Desktop repository Git URL (implies --with-desktop)
#   --skip-skills              Skip copying 97 skills
#   --skip-submodules          Skip adding git submodules
#   -y, --yes                  Non-interactive / use defaults
#   -h, --help                 Show help
# ==============================================================================

set -euo pipefail

show_help() {
  cat << 'EOF'
Software Factory AI Agent Workflow Initializer (Bash)

Usage:
  ./init-agent-workflow.sh <app_name> [options]

Options:
  -t, --target <dir>         Target directory path (default: current directory or ../<app>-ai-agents)
  -d, --display-name <name>  Application display name (e.g. "My Application")
  --desc <description>       One-line app description / domain focus
  --with-desktop             Include optional desktop submodule (<app>-desktop for macOS & Windows)
  --desktop-repo <url>       Desktop repository Git URL (implies --with-desktop)
  --skip-skills              Skip copying the 97 skills library
  --skip-submodules          Skip adding git submodules
  -y, --yes                  Non-interactive mode
  -h, --help                 Display this help message

Examples:
  ./init-agent-workflow.sh my-app
  ./init-agent-workflow.sh my-app -t ../my-app-ai-agents -d "My Application" -y
EOF
}

APP_NAME=""
TARGET_DIR=""
DISPLAY_NAME=""
DESCRIPTION=""
BACKEND_REPO_URL=""
MOBILE_REPO_URL=""
DESKTOP_REPO_URL=""
SIGNALR_REPO_URL="git@github.com:your-org/Software Factory-signalr.git"
WITH_DESKTOP=false
SKIP_SKILLS=false
SKIP_SUBMODULES=false

POSITIONAL_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      show_help
      exit 0
      ;;
    -t|--target)
      TARGET_DIR="$2"
      shift 2
      ;;
    --target=*)
      TARGET_DIR="${1#*=}"
      shift
      ;;
    -d|--display-name)
      DISPLAY_NAME="$2"
      shift 2
      ;;
    --display-name=*)
      DISPLAY_NAME="${1#*=}"
      shift
      ;;
    --desc|--description)
      DESCRIPTION="$2"
      shift 2
      ;;
    --desc=*|--description=*)
      DESCRIPTION="${1#*=}"
      shift
      ;;
    --with-desktop)
      WITH_DESKTOP=true
      shift
      ;;
    --desktop-repo)
      DESKTOP_REPO_URL="$2"
      WITH_DESKTOP=true
      shift 2
      ;;
    --desktop-repo=*)
      DESKTOP_REPO_URL="${1#*=}"
      WITH_DESKTOP=true
      shift
      ;;
    --skip-skills)
      SKIP_SKILLS=true
      shift
      ;;
    --skip-submodules)
      SKIP_SUBMODULES=true
      shift
      ;;
    -y|--yes)
      shift
      ;;
    -*)
      echo "⚠️ Unknown option: $1"
      shift
      ;;
    *)
      POSITIONAL_ARGS+=("$1")
      shift
      ;;
  esac
done

if [[ ${#POSITIONAL_ARGS[@]} -gt 0 ]]; then
  APP_NAME="${POSITIONAL_ARGS[0]}"
fi
if [[ -z "$TARGET_DIR" && ${#POSITIONAL_ARGS[@]} -gt 1 ]]; then
  TARGET_DIR="${POSITIONAL_ARGS[1]}"
fi
if [[ -z "$BACKEND_REPO_URL" && ${#POSITIONAL_ARGS[@]} -gt 2 ]]; then
  BACKEND_REPO_URL="${POSITIONAL_ARGS[2]}"
fi
if [[ -z "$MOBILE_REPO_URL" && ${#POSITIONAL_ARGS[@]} -gt 3 ]]; then
  MOBILE_REPO_URL="${POSITIONAL_ARGS[3]}"
fi
if [[ ${#POSITIONAL_ARGS[@]} -gt 4 ]]; then
  SIGNALR_REPO_URL="${POSITIONAL_ARGS[4]}"
fi

if [[ -z "$APP_NAME" ]]; then
  echo "❌ Error: App name is required."
  echo "Usage: $0 <app_name> [options]"
  exit 1
fi

# Sanitize app name to lowercase kebab-case
APP_NAME="$(echo "$APP_NAME" | tr '[:upper:]' '[:lower:]' | tr '_' '-' | sed 's/--*/-/g' | sed 's/^-//;s/-$//')"

# Compute PascalCase
if command -v node >/dev/null 2>&1; then
  APP_NAME_PASCAL="$(node -e 'console.log(process.argv[1].split(/[-_]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(""))' "$APP_NAME")"
elif command -v python3 >/dev/null 2>&1; then
  APP_NAME_PASCAL="$(python3 -c "import sys; print(''.join(w.capitalize() for w in sys.argv[1].replace('-', '_').split('_') if w))" "$APP_NAME")"
else
  APP_NAME_PASCAL="$(echo "$APP_NAME" | awk -F'-' '{for(i=1;i<=NF;i++) if(length($i)>0) $i=toupper(substr($i,1,1)) tolower(substr($i,2))}1' OFS="")"
fi

# Compute Display Name
if [[ -z "$DISPLAY_NAME" ]]; then
  if command -v node >/dev/null 2>&1; then
    DISPLAY_NAME="$(node -e 'console.log(process.argv[1].split(/[-_]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" "))' "$APP_NAME")"
  else
    DISPLAY_NAME="$APP_NAME_PASCAL"
  fi
fi

# Compute Description
if [[ -z "$DESCRIPTION" ]]; then
  DESCRIPTION="${DISPLAY_NAME} real-time application with AI agent workflow and cloud backend."
fi

# Locate root directory of ai-agent-skills repository
SCRIPT_SOURCE="${BASH_SOURCE[0]:-$0}"
SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_SOURCE")" && pwd)"
REPO_ROOT="$SCRIPT_DIR"
if [ ! -d "$REPO_ROOT/workflow-template" ] && [ -d "$SCRIPT_DIR/../workflow-template" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
fi

TEMPLATE_DIR="$REPO_ROOT/workflow-template"
SKILLS_DIR="$REPO_ROOT/skills"

if [ ! -d "$TEMPLATE_DIR" ]; then
  echo "❌ Error: workflow-template directory not found at $TEMPLATE_DIR"
  exit 1
fi

# Determine target directory
if [ -z "$TARGET_DIR" ]; then
  TARGET_DIR="$PWD"
fi

mkdir -p "$TARGET_DIR"
TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"

if [ -z "$BACKEND_REPO_URL" ]; then
  BACKEND_REPO_URL="git@github.com:your-org/${APP_NAME}-backend.git"
fi
if [ -z "$MOBILE_REPO_URL" ]; then
  MOBILE_REPO_URL="git@github.com:your-org/${APP_NAME}-mobile.git"
fi
if [ "$WITH_DESKTOP" = true ] && [ -z "$DESKTOP_REPO_URL" ]; then
  DESKTOP_REPO_URL="git@github.com:your-org/${APP_NAME}-desktop.git"
fi

echo "=================================================================="
echo "🚀 Initializing Software Factory AI Agent Workflow"
echo "📱 App Identifier:    ${APP_NAME}"
echo "🏷️  Display Name:      ${DISPLAY_NAME} (${APP_NAME_PASCAL})"
echo "📁 Target Directory:  ${TARGET_DIR}"
echo "📡 Shared SignalR:    ${SIGNALR_REPO_URL}"
echo "=================================================================="

# 1. Initialize Git repository if needed
if [ ! -d "$TARGET_DIR/.git" ]; then
  echo "📦 Initializing git repository in $TARGET_DIR..."
  git -C "$TARGET_DIR" init -b main 2>/dev/null || (git -C "$TARGET_DIR" init && git -C "$TARGET_DIR" branch -M main)
fi

# 2. Create required directory tree
echo "📁 Creating folder structure..."
mkdir -p "$TARGET_DIR/submodules"
mkdir -p "$TARGET_DIR/.agents/agents"
mkdir -p "$TARGET_DIR/.agents/scripts"
mkdir -p "$TARGET_DIR/.agents/skills"
mkdir -p "$TARGET_DIR/.vscode"

# Helper function to substitute all placeholders
substitute_placeholders() {
  local src_file="$1"
  local dst_file="$2"
  
  if command -v node >/dev/null 2>&1; then
    node -e '
      const fs = require("fs");
      let content = fs.readFileSync(process.argv[1], "utf8");
      const vars = {
        "{{APP_NAME}}": process.argv[3],
        "{{APP_NAME_PASCAL}}": process.argv[4],
        "{{APP_NAME_DISPLAY}}": process.argv[5],
        "{{APP_DESCRIPTION}}": process.argv[6],
        "<AppName>": process.argv[4],
        "<app>": process.argv[3],
        "${APP_NAME}": process.argv[3],
        "${APP_NAME_PASCAL}": process.argv[4]
      };
      for (const [k, v] of Object.entries(vars)) {
        content = content.split(k).join(v);
      }
      content = content.replace(/\r\n/g, "\n");
      fs.writeFileSync(process.argv[2], content, "utf8");
    ' "$src_file" "$dst_file" "$APP_NAME" "$APP_NAME_PASCAL" "$DISPLAY_NAME" "$DESCRIPTION"
  else
    sed -e "s/{{APP_NAME}}/${APP_NAME}/g" \
        -e "s/{{APP_NAME_PASCAL}}/${APP_NAME_PASCAL}/g" \
        -e "s/{{APP_NAME_DISPLAY}}/${DISPLAY_NAME}/g" \
        -e "s/{{APP_DESCRIPTION}}/${DESCRIPTION}/g" \
        -e "s/<AppName>/${APP_NAME_PASCAL}/g" \
        -e "s/<app>/${APP_NAME}/g" \
        "$src_file" | tr -d '\r' > "$dst_file"
  fi
}

# 3. Copy and parameterize AGENTS.md
echo "📜 Generating AGENTS.md..."
substitute_placeholders "$TEMPLATE_DIR/AGENTS.md" "$TARGET_DIR/AGENTS.md"
substitute_placeholders "$TEMPLATE_DIR/sync.mjs" "$TARGET_DIR/sync.mjs"

# 4. Copy and parameterize subagent definitions
echo "🤖 Generating specialized subagent configurations..."
for agent_file in "$TEMPLATE_DIR/.agents/agents"/*.md; do
  [ -f "$agent_file" ] || continue
  fname="$(basename "$agent_file")"
  substitute_placeholders "$agent_file" "$TARGET_DIR/.agents/agents/$fname"
done

# 5. Copy and parameterize product marketing context
mkdir -p "$TARGET_DIR/.codex/agents"
for agent_file in "$TEMPLATE_DIR/.codex/agents"/*.toml; do
  [ -f "$agent_file" ] || continue
  substitute_placeholders "$agent_file" "$TARGET_DIR/.codex/agents/$(basename "$agent_file")"
done
cp "$TEMPLATE_DIR/.codex/hooks.json" "$TARGET_DIR/.codex/hooks.json"

if [ -f "$TEMPLATE_DIR/.agents/product-marketing.md" ]; then
  substitute_placeholders "$TEMPLATE_DIR/.agents/product-marketing.md" "$TARGET_DIR/.agents/product-marketing.md"
fi

# 6. Copy hooks, guard scripts, vscode settings, gitignore, and gitattributes
echo "🛡️ Installing hooks and guard configurations..."
cp "$TEMPLATE_DIR/.agents/hooks.json" "$TARGET_DIR/.agents/hooks.json"

if [ -f "$TEMPLATE_DIR/.agents/scripts/command_guard.cjs" ]; then
  cp "$TEMPLATE_DIR/.agents/scripts/command_guard.cjs" "$TARGET_DIR/.agents/scripts/command_guard.cjs"
  chmod +x "$TARGET_DIR/.agents/scripts/command_guard.cjs" || true
fi

if [ -f "$TEMPLATE_DIR/.agents/scripts/command_guard.py" ]; then
  cp "$TEMPLATE_DIR/.agents/scripts/command_guard.py" "$TARGET_DIR/.agents/scripts/command_guard.py"
  chmod +x "$TARGET_DIR/.agents/scripts/command_guard.py" || true
fi

cp "$TEMPLATE_DIR/.vscode/settings.json" "$TARGET_DIR/.vscode/settings.json"

if [ -f "$TEMPLATE_DIR/.gitignore" ] && [ ! -f "$TARGET_DIR/.gitignore" ]; then
  cp "$TEMPLATE_DIR/.gitignore" "$TARGET_DIR/.gitignore"
fi

if [ -f "$TEMPLATE_DIR/.gitattributes" ]; then
  cp "$TEMPLATE_DIR/.gitattributes" "$TARGET_DIR/.gitattributes"
fi

# 7. Install skills library
if [ "$SKIP_SKILLS" = false ] && [ -d "$SKILLS_DIR" ]; then
  echo "🧠 Installing specialized skills library (97 skills)..."
  cp -R "$SKILLS_DIR"/. "$TARGET_DIR/.agents/skills/" 2>/dev/null || rsync -a "$SKILLS_DIR/" "$TARGET_DIR/.agents/skills/" 2>/dev/null || true
fi

# 8. Add Git Submodules
if [ "$SKIP_SUBMODULES" = false ]; then
  add_or_init_submodule() {
    local sub_path="$1"
    local repo_url="$2"
    local name="$3"

    if [ -d "$TARGET_DIR/$sub_path" ] && [ -f "$TARGET_DIR/$sub_path/.git" -o -d "$TARGET_DIR/$sub_path/.git" ]; then
      echo "ℹ️  Submodule $sub_path already exists."
      return 0
    fi

    echo "🔗 Linking submodule $name ($sub_path)..."
    if git -C "$TARGET_DIR" submodule add "$repo_url" "$sub_path" 2>/dev/null; then
      echo "✅ Successfully added submodule $sub_path"
    else
      echo "⚠️  Remote repo $repo_url not reachable or empty. Creating local submodule placeholder..."
      mkdir -p "$TARGET_DIR/$sub_path"
      (
        cd "$TARGET_DIR/$sub_path"
        if [ ! -d ".git" ]; then
          git init -b main 2>/dev/null || (git init && git branch -M main)
          git commit --allow-empty -m "chore: initial commit for $name" 2>/dev/null || true
        fi
      )
      git -C "$TARGET_DIR" submodule add "$repo_url" "$sub_path" 2>/dev/null || true
    fi
  }

  add_or_init_submodule "submodules/${APP_NAME}-backend" "$BACKEND_REPO_URL" "Backend (${APP_NAME}-backend)"
  add_or_init_submodule "submodules/${APP_NAME}-mobile" "$MOBILE_REPO_URL" "Mobile (${APP_NAME}-mobile)"
  if [ "$WITH_DESKTOP" = true ]; then
    add_or_init_submodule "submodules/${APP_NAME}-desktop" "$DESKTOP_REPO_URL" "Desktop (${APP_NAME}-desktop)"
  fi
  add_or_init_submodule "submodules/Software Factory-signalr" "$SIGNALR_REPO_URL" "Shared SignalR (Software Factory-signalr)"
fi

# 9. Initial Commit
echo "💾 Recording initial commit in target repository..."
(
  cd "$TARGET_DIR"
  git add -A 2>/dev/null || true
  git commit -m "feat: initialize ${APP_NAME} AI agent workflow and workspace structure" 2>/dev/null || true
)

echo "=================================================================="
echo "🎉 Successfully initialized ${DISPLAY_NAME} AI Agent Workflow!"
echo "📂 Path: ${TARGET_DIR}"
echo "🤖 Active Subagents:"
echo "   - business-analyst     (Domain & requirements analysis, process modeling)"
echo "   - backend-dev          (.NET 10 Minimal APIs, PostgreSQL, SignalR)"
echo "   - mobile-dev           (Flutter 3.x, Riverpod 3, billing, SignalR)"
echo "   - os-dev               (Flutter Desktop for macOS & Windows, native bridges, packaging)"
echo "   - marketing-specialist (Facebook fanpage, ASO, campaigns, growth)"
echo "📜 Workflow Rules:        ${TARGET_DIR}/AGENTS.md"
echo "🧠 Installed Skills:      ${TARGET_DIR}/.agents/skills/"
echo "=================================================================="
