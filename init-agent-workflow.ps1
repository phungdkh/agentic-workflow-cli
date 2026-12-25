<#
.SYNOPSIS
Initializes a product workspace using the shared Node.js 18+ initializer.
.EXAMPLE
./init-agent-workflow.ps1 -AppName my-app -Technologies dotnet-api,flutter-mobile -Yes
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$AppName,
    [Parameter(Position = 1)]
    [string]$TargetDir,
    [string[]]$Technologies,
    [string]$SourceServer,
    [string]$SourceOwner,
    [string]$SourceProject,
    [string]$McpUrl,
    [string]$DisplayName,
    [string]$Domain,
    [string]$Description,
    [string]$BackendRepoUrl,
    [string]$MobileRepoUrl,
    [string]$DesktopRepoUrl,
    [string]$WebRepoUrl,
    [string]$SignalRRepoUrl,
    [switch]$WithDesktop,
    [switch]$WithSignalR,
    [switch]$WithoutSignalR,
    [switch]$SkipSkills,
    [switch]$SkipSubmodules,
    [switch]$NoGit,
    [switch]$Yes,
    [switch]$Help
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 18+ is required.' }
$cliArgs = @('init')
if ($AppName) { $cliArgs += $AppName }
$values = @{
    '--source-server' = $SourceServer; '--source-owner' = $SourceOwner
    '--source-project' = $SourceProject; '--mcp-url' = $McpUrl
    '--target' = $TargetDir; '--technologies' = ($Technologies -join ',')
    '--display-name' = $DisplayName; '--domain' = $Domain; '--desc' = $Description
    '--backend-repo' = $BackendRepoUrl; '--mobile-repo' = $MobileRepoUrl
    '--desktop-repo' = $DesktopRepoUrl; '--web-repo' = $WebRepoUrl
    '--signalr-repo' = $SignalRRepoUrl
}
foreach ($flag in $values.Keys) {
    if ($values[$flag]) { $cliArgs += @($flag, $values[$flag]) }
}
$switches = @{
    '--with-desktop' = $WithDesktop; '--with-signalr' = $WithSignalR
    '--without-signalr' = $WithoutSignalR; '--skip-skills' = $SkipSkills
    '--skip-submodules' = $SkipSubmodules; '--no-git' = $NoGit
    '--yes' = $Yes; '--help' = $Help
}
if ($WithSignalR -and $WithoutSignalR) { throw 'Choose either -WithSignalR or -WithoutSignalR.' }
foreach ($flag in $switches.Keys) {
    if ($switches[$flag]) { $cliArgs += $flag }
}
& node (Join-Path $PSScriptRoot 'bin/software-factory.js') @cliArgs
exit $LASTEXITCODE
