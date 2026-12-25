#!/usr/bin/env node

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInit } from '../lib/init.js';
import { c } from '../lib/colors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageJsonPath = path.resolve(__dirname, '../package.json');
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

const args = process.argv.slice(2);

function showHelp() {
  console.log(`
${c.bold(c.cyan('Agentic Workflow CLI'))} ${c.dim(`v${pkg.version}`)}
${c.gray('Scaffolding and AI agent workflow generator for new product repositories')}

${c.bold('USAGE:')}
  ${c.green('software-factory')} <command> [arguments] [options]

${c.bold('COMMANDS:')}
  ${c.cyan('init')} [app_name]     Initialize the AI agent workflow in a repository (interactive by default)

${c.bold('OPTIONS:')}
  --source-server <provider>       github (default), azure-devops, gitlab, bitbucket, other
  --source-owner <namespace>       Organization, group, or workspace (default: your-org)
  --source-project <project>       Azure DevOps project (default: your-project)
  --mcp-url <https-url>            Override MCP endpoint; required for other
  ${c.yellow('--technologies <list>')}       Comma-separated: dotnet-api,flutter-mobile,tauri-desktop,react-web
  ${c.yellow('--with-signalr')}              Include the shared .NET SignalR service (default: off)
  ${c.yellow('--without-signalr')}           Skip the SignalR question in interactive setup
  ${c.yellow('--backend-repo <url>')}        Custom backend Git URL (also --mobile-repo, --web-repo, --signalr-repo)
  ${c.yellow('-t, --target <dir>')}         Target directory path (defaults to current directory)
  ${c.yellow('-d, --display-name <name>')}   Display name of the application (e.g. "My Application")
  ${c.yellow('--domain <domain>')}           Primary domain for package naming (e.g. example.com -> com.example.*)
  ${c.yellow('--desc <description>')}        One-line app description / domain focus
  ${c.yellow('--with-desktop')}              Include optional desktop submodule (<app>-desktop for macOS, Windows & Linux)
  ${c.yellow('--desktop-repo <url>')}        Custom Git URL for the desktop submodule (implies --with-desktop)
  ${c.yellow('--skip-skills')}               Skip copying the 55 core & dev skills library
  ${c.yellow('--skip-submodules')}           Skip adding git submodules
  ${c.yellow('--no-git')}                    Skip Git initialization and initial commit
  ${c.yellow('-y, --yes')}                   Non-interactive mode (use defaults for unprovided options)
  ${c.yellow('-v, --version')}               Output the version number
  ${c.yellow('-h, --help')}                  Display this help message

${c.bold('EXAMPLES:')}
  ${c.dim('# Interactive setup inside an empty directory:')}
  $ ${c.green('software-factory init')}

  ${c.dim('# Initialize a new app with name:')}
  $ ${c.green('software-factory init my-app')}

  ${c.dim('# Fast scripted initialization:')}
  $ ${c.green('software-factory init my-app --technologies dotnet-api,flutter-mobile --target ./my-app-ai-agents -y')}
`);
}

function parseOptions(rawArgs) {
  const options = {};
  const positional = [];
  const valueOptions = {
    '--source-server': 'sourceServer', '--source-owner': 'sourceOwner',
    '--source-project': 'sourceProject', '--mcp-url': 'mcpUrl',
    '--technologies': 'technologies', '--backend-repo': 'backendRepo',
    '--mobile-repo': 'mobileRepo', '--desktop-repo': 'desktopRepo',
    '--web-repo': 'webRepo', '--signalr-repo': 'signalrRepo',
    '-t': 'target', '--target': 'target', '-d': 'displayName', '--display-name': 'displayName',
    '--domain': 'domain', '--desc': 'description', '--description': 'description',
  };
  const switches = {
    '-h': 'help', '--help': 'help', '-v': 'version', '--version': 'version',
    '-y': 'yes', '--yes': 'yes', '--skip-skills': 'skipSkills', '--skip-submodules': 'skipSubmodules',
    '--no-git': 'noGit', '--with-desktop': 'withDesktop', '--with-signalr': 'withSignalr',
    '--codegraph': 'codegraph', '--xerj': 'xerj', '--impeccable': 'impeccable',
  };
  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    const [flag, ...inlineValue] = arg.split('=');
    if (Object.hasOwn(valueOptions, flag)) {
      const value = inlineValue.length ? inlineValue.join('=') : rawArgs[++i];
      if (!value || value.startsWith('-')) throw new Error(flag + ' requires a value.');
      options[valueOptions[flag]] = value;
    } else if (arg === '--without-signalr') {
      options.withSignalr = false;
    } else if (Object.hasOwn(switches, arg)) {
      options[switches[arg]] = true;
    } else if (arg.startsWith('-')) {
      throw new Error('Unknown option: ' + arg);
    } else {
      positional.push(arg);
    }
  }
  return { options, positional };
}

async function main() {
  const { options, positional } = parseOptions(args);

  if (options.version) {
    console.log(pkg.version);
    process.exit(0);
  }

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  const command = positional[0];

  if (!command || command === 'init') {
    const appNameArg = command === 'init' ? positional[1] : positional[0];
    try {
      await runInit(appNameArg, options);
    } catch (err) {
      console.error(`\n${c.red('❌ Error:')} ${err.message}`);
      process.exit(1);
    }
  } else {
    console.error(`\n${c.red('❌ Unknown command:')} ${command}`);
    showHelp();
    process.exit(1);
  }
}

main().catch(err => {
  console.error(`\n${c.red('❌ Error:')} ${err.message}`);
  process.exitCode = 1;
});
