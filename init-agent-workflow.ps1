<#
.SYNOPSIS
    Software Factory AI Agent Workflow Initializer for PowerShell (Cross-platform Windows & macOS / Linux)

.DESCRIPTION
    Initializes the 5-agent workflow (business-analyst, backend-dev, mobile-dev, os-dev, marketing-specialist)
    and Software Factory workspace structure into any new empty repository. Works seamlessly in both
    Windows PowerShell and PowerShell Core (pwsh) on macOS and Linux.

.PARAMETER AppName
    The name of the application (e.g., 'my-app', 'trivia').

.PARAMETER TargetDir
    The path to the target repository. Defaults to current directory or '..\<AppName>-ai-agents'.

.PARAMETER DisplayName
    Optional display name for the application (e.g. 'My Application').

.PARAMETER Description
    Optional one-line app description.

.PARAMETER BackendRepoUrl
    Optional Git URL for the backend repository.

.PARAMETER MobileRepoUrl
    Optional Git URL for the mobile repository.

.PARAMETER DesktopRepoUrl
    Optional Git URL for the desktop repository (implies -WithDesktop).

.PARAMETER SignalRRepoUrl
    Optional Git URL for the shared SignalR repository.

.PARAMETER WithDesktop
    Optional switch to include the optional desktop submodule (<AppName>-desktop for macOS & Windows).

.PARAMETER SkipSkills
    Optional switch to skip copying the skills library into .agents/skills/ for faster initial setup.

.PARAMETER SkipSubmodules
    Optional switch to skip adding Git submodules.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0, HelpMessage = "Application name (e.g., my-app)")]
    [ValidateNotNullOrEmpty()]
    [string]$AppName,

    [Parameter(Position = 1)]
    [string]$TargetDir = "",

    [string]$DisplayName = "",
    [string]$Description = "",
    [string]$BackendRepoUrl = "",
    [string]$MobileRepoUrl = "",
    [string]$DesktopRepoUrl = "",
    [string]$SignalRRepoUrl = "git@github.com:your-org/Software Factory-signalr.git",

    [switch]$WithDesktop,
    [switch]$SkipSkills,
    [switch]$SkipSubmodules
)

$ErrorActionPreference = "Stop"

# Sanitize app name to lowercase kebab-case
$AppName = $AppName.ToLowerInvariant().Replace('_', '-').Trim().Trim('-')

# Compute PascalCase
$AppNamePascal = -join ($AppName.Split('-') | ForEach-Object {
    if ($_.Length -gt 0) {
        $_.Substring(0, 1).ToUpperInvariant() + $_.Substring(1).ToLowerInvariant()
    }
})

# Compute DisplayName
if ([string]::IsNullOrWhiteSpace($DisplayName)) {
    $DisplayName = ($AppName.Split('-') | ForEach-Object {
        if ($_.Length -gt 0) {
            $_.Substring(0, 1).ToUpperInvariant() + $_.Substring(1).ToLowerInvariant()
        }
    }) -join ' '
}

# Compute Description
if ([string]::IsNullOrWhiteSpace($Description)) {
    $Description = "$DisplayName real-time application with AI agent workflow and cloud backend."
}

# Locate root directory of ai-agent-skills
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = $ScriptDir

if (-not (Test-Path (Join-Path $RepoRoot "workflow-template")) -and (Test-Path (Join-Path $ScriptDir "..\workflow-template"))) {
    $RepoRoot = (Resolve-Path (Join-Path $ScriptDir "..")).Path
}

$TemplateDir = Join-Path $RepoRoot "workflow-template"
$SkillsDir = Join-Path $RepoRoot "skills"

if (-not (Test-Path $TemplateDir)) {
    Write-Error "workflow-template directory not found at $TemplateDir"
    return
}

# Determine target directory
if ([string]::IsNullOrWhiteSpace($TargetDir)) {
    $TargetDir = $PWD.Path
}

if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}
$TargetDir = (Resolve-Path $TargetDir).Path

if ([string]::IsNullOrWhiteSpace($BackendRepoUrl)) {
    $BackendRepoUrl = "git@github.com:your-org/$AppName-backend.git"
}
if ([string]::IsNullOrWhiteSpace($MobileRepoUrl)) {
    $MobileRepoUrl = "git@github.com:your-org/$AppName-mobile.git"
}
$IncludeDesktop = $WithDesktop.IsPresent -or (-not [string]::IsNullOrWhiteSpace($DesktopRepoUrl))
if ($IncludeDesktop -and [string]::IsNullOrWhiteSpace($DesktopRepoUrl)) {
    $DesktopRepoUrl = "git@github.com:your-org/$AppName-desktop.git"
}

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "🚀 Initializing Software Factory AI Agent Workflow" -ForegroundColor Green
Write-Host "📱 App Identifier:    $AppName"
Write-Host "🏷️  Display Name:      $DisplayName ($AppNamePascal)"
Write-Host "📁 Target Directory:  $TargetDir"
Write-Host "📡 Shared SignalR:    $SignalRRepoUrl"
Write-Host "==================================================================" -ForegroundColor Cyan

# 1. Initialize Git repository if needed
if (-not (Test-Path (Join-Path $TargetDir ".git"))) {
    Write-Host "📦 Initializing git repository in $TargetDir..." -ForegroundColor Yellow
    git -C $TargetDir init -b main 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        git -C $TargetDir init 2>&1 | Out-Null
        git -C $TargetDir branch -M main 2>&1 | Out-Null
    }
}

# 2. Create required directory tree (cross-platform path separators)
Write-Host "📁 Creating folder structure..." -ForegroundColor Gray
$submodulesDir = Join-Path $TargetDir "submodules"
$agentsDir = Join-Path $TargetDir ".agents"
$agentsSubDir = Join-Path $agentsDir "agents"
$scriptsDir = Join-Path $agentsDir "scripts"
$targetSkillsDir = Join-Path $agentsDir "skills"
$vscodeDir = Join-Path $TargetDir ".vscode"

foreach ($f in @($submodulesDir, $agentsDir, $agentsSubDir, $scriptsDir, $targetSkillsDir, $vscodeDir)) {
    if (-not (Test-Path $f)) {
        New-Item -ItemType Directory -Path $f -Force | Out-Null
    }
}

# Function for string replacement
function Replace-TemplatePlaceholders([string]$content) {
    return $content `
        -replace '\{\{APP_NAME\}\}', $AppName `
        -replace '\{\{APP_NAME_PASCAL\}\}', $AppNamePascal `
        -replace '\{\{APP_NAME_DISPLAY\}\}', $DisplayName `
        -replace '\{\{APP_DESCRIPTION\}\}', $Description `
        -replace '<AppName>', $AppNamePascal `
        -replace '<app>', $AppName `
        -replace '\$\{APP_NAME\}', $AppName `
        -replace '\$\{APP_NAME_PASCAL\}', $AppNamePascal
}

# 3. Copy and parameterize AGENTS.md
Write-Host "📜 Generating AGENTS.md..." -ForegroundColor Yellow
$agentsTemplate = Get-Content -Raw -Path (Join-Path $TemplateDir "AGENTS.md")
$agentsReplaced = Replace-TemplatePlaceholders $agentsTemplate
Set-Content -Path (Join-Path $TargetDir "AGENTS.md") -Value $agentsReplaced -Encoding UTF8
$syncContent = Replace-TemplatePlaceholders (Get-Content -Raw -LiteralPath (Join-Path $TemplateDir "sync.mjs"))
[System.IO.File]::WriteAllText((Join-Path $TargetDir "sync.mjs"), $syncContent.Replace("`r`n", "`n"), (New-Object System.Text.UTF8Encoding $false))

# 4. Copy and parameterize subagent definitions
Write-Host "🤖 Generating specialized subagent configurations..." -ForegroundColor Yellow
$templateAgentsDir = Join-Path (Join-Path $TemplateDir ".agents") "agents"
$agentFiles = Get-ChildItem -Path (Join-Path $templateAgentsDir "*.md")
foreach ($af in $agentFiles) {
    $content = Get-Content -Raw -Path $af.FullName
    $replaced = Replace-TemplatePlaceholders $content
    Set-Content -Path (Join-Path $agentsSubDir $af.Name) -Value $replaced -Encoding UTF8
}

# Codex native agent definitions and lifecycle hook (shared Markdown prompts).
$codexDir = Join-Path $TargetDir ".codex"
$codexAgentsDir = Join-Path $codexDir "agents"
New-Item -ItemType Directory -Path $codexAgentsDir -Force | Out-Null
Get-ChildItem -Path (Join-Path $TemplateDir ".codex/agents/*.toml") | ForEach-Object {
    $content = Replace-TemplatePlaceholders (Get-Content -Raw -LiteralPath $_.FullName)
    [System.IO.File]::WriteAllText((Join-Path $codexAgentsDir $_.Name), $content.Replace("`r`n", "`n"), (New-Object System.Text.UTF8Encoding $false))
}
Copy-Item -LiteralPath (Join-Path $TemplateDir ".codex/hooks.json") -Destination (Join-Path $codexDir "hooks.json") -Force

# 5. Copy and parameterize product marketing context
$marketingTemplate = Join-Path (Join-Path $TemplateDir ".agents") "product-marketing.md"
if (Test-Path $marketingTemplate) {
    $content = Get-Content -Raw -Path $marketingTemplate
    $replaced = Replace-TemplatePlaceholders $content
    Set-Content -Path (Join-Path $agentsDir "product-marketing.md") -Value $replaced -Encoding UTF8
}

# 6. Copy hooks, guard scripts, vscode settings, gitignore, and gitattributes
Write-Host "🛡️ Installing hooks and guard configurations..." -ForegroundColor Gray
$templateAgents = Join-Path $TemplateDir ".agents"
$templateScripts = Join-Path $templateAgents "scripts"

Copy-Item -Path (Join-Path $templateAgents "hooks.json") -Destination (Join-Path $agentsDir "hooks.json") -Force
if (Test-Path (Join-Path $templateScripts "command_guard.cjs")) {
    Copy-Item -Path (Join-Path $templateScripts "command_guard.cjs") -Destination (Join-Path $scriptsDir "command_guard.cjs") -Force
}
if (Test-Path (Join-Path $templateScripts "command_guard.py")) {
    Copy-Item -Path (Join-Path $templateScripts "command_guard.py") -Destination (Join-Path $scriptsDir "command_guard.py") -Force
}
Copy-Item -Path (Join-Path (Join-Path $TemplateDir ".vscode") "settings.json") -Destination (Join-Path $vscodeDir "settings.json") -Force

$targetGitIgnore = Join-Path $TargetDir ".gitignore"
if (-not (Test-Path $targetGitIgnore) -and (Test-Path (Join-Path $TemplateDir ".gitignore"))) {
    Copy-Item -Path (Join-Path $TemplateDir ".gitignore") -Destination $targetGitIgnore -Force
}

$templateGitAttributes = Join-Path $TemplateDir ".gitattributes"
if (Test-Path $templateGitAttributes) {
    Copy-Item -Path $templateGitAttributes -Destination (Join-Path $TargetDir ".gitattributes") -Force
}

# 7. Install skills library
if (-not $SkipSkills -and (Test-Path $SkillsDir)) {
    Write-Host "🧠 Installing specialized skills library (97 skills)..." -ForegroundColor Yellow
    Get-ChildItem -Path $SkillsDir | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination $targetSkillsDir -Recurse -Force
    }
}

# 8. Add Git Submodules
if (-not $SkipSubmodules) {
    function Add-OrInitSubmodule([string]$subPath, [string]$repoUrl, [string]$name) {
        $fullSubPath = [System.IO.Path]::Combine($TargetDir, $subPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if ((Test-Path $fullSubPath) -and (Test-Path (Join-Path $fullSubPath ".git"))) {
            Write-Host "ℹ️ Submodule $subPath already exists." -ForegroundColor Gray
            return
        }

        Write-Host "🔗 Linking submodule $name ($subPath)..." -ForegroundColor Yellow
        $addResult = git -C $TargetDir submodule add $repoUrl $subPath 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "⚠️ Remote repo $repoUrl not reachable or empty. Creating local placeholder..." -ForegroundColor DarkYellow
            if (-not (Test-Path $fullSubPath)) {
                New-Item -ItemType Directory -Path $fullSubPath -Force | Out-Null
            }
            if (-not (Test-Path (Join-Path $fullSubPath ".git"))) {
                git -C $fullSubPath init -b main 2>&1 | Out-Null
                git -C $fullSubPath commit --allow-empty -m "chore: initial commit for $name" 2>&1 | Out-Null
            }
            git -C $TargetDir submodule add $repoUrl $subPath 2>&1 | Out-Null
        } else {
            Write-Host "✅ Successfully linked submodule $subPath" -ForegroundColor Green
        }
    }

    Add-OrInitSubmodule "submodules/$AppName-backend" $BackendRepoUrl "Backend ($AppName-backend)"
    Add-OrInitSubmodule "submodules/$AppName-mobile" $MobileRepoUrl "Mobile ($AppName-mobile)"
    if ($IncludeDesktop) {
        Add-OrInitSubmodule "submodules/$AppName-desktop" $DesktopRepoUrl "Desktop ($AppName-desktop)"
    }
    Add-OrInitSubmodule "submodules/Software Factory-signalr" $SignalRRepoUrl "Shared SignalR (Software Factory-signalr)"
}

# 9. Initial Git Commit
Write-Host "💾 Creating initial commit in target repository..." -ForegroundColor Gray
git -C $TargetDir add -A 2>&1 | Out-Null
git -C $TargetDir commit -m "feat: initialize $AppName AI agent workflow and workspace structure" 2>&1 | Out-Null

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "🎉 Successfully initialized $DisplayName AI Agent Workflow!" -ForegroundColor Green
Write-Host "📂 Path: $TargetDir"
Write-Host "🤖 Active Subagents:"
Write-Host "   - business-analyst     (Domain & requirements analysis, process modeling)"
Write-Host "   - backend-dev          (.NET 10 Minimal APIs, PostgreSQL, SignalR)"
Write-Host "   - mobile-dev           (Flutter 3.x, Riverpod 3, billing, SignalR)"
Write-Host "   - os-dev               (Flutter Desktop for macOS & Windows, native bridges, packaging)"
Write-Host "   - marketing-specialist (Facebook fanpage, ASO, campaigns, growth)"
Write-Host "📜 Workflow Rules:        $(Join-Path $TargetDir 'AGENTS.md')"
Write-Host "🧠 Installed Skills:      $targetSkillsDir"
Write-Host "==================================================================" -ForegroundColor Cyan
