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
${c.bold(c.cyan('Software Factory CLI'))} ${c.dim(`v${pkg.version}`)}
${c.gray('Scaffolding and AI agent workflow generator for new product repositories')}

${c.bold('USAGE:')}
  ${c.green('software-factory')} <command> [arguments] [options]

${c.bold('COMMANDS:')}
  ${c.cyan('init')} [app_name]     Initialize the AI agent workflow in a repository (interactive by default)

${c.bold('OPTIONS:')}
  ${c.yellow('-t, --target <dir>')}         Target directory path (defaults to current directory)
  ${c.yellow('-d, --display-name <name>')}   Display name of the application (e.g. "My Application")
  ${c.yellow('--desc <description>')}        One-line app description / domain focus
  ${c.yellow('--with-desktop')}              Include optional desktop submodule (<app>-desktop for macOS & Windows)
  ${c.yellow('--desktop-repo <url>')}        Custom Git URL for the desktop submodule (implies --with-desktop)
  ${c.yellow('--skip-skills')}               Skip copying the 97 skills library
  ${c.yellow('--skip-submodules')}           Skip adding git submodules
  ${c.yellow('-y, --yes')}                   Non-interactive mode (use defaults for unprovided options)
  ${c.yellow('-v, --version')}               Output the version number
  ${c.yellow('-h, --help')}                  Display this help message

${c.bold('EXAMPLES:')}
  ${c.dim('# Interactive setup inside an empty directory:')}
  $ ${c.green('software-factory init')}

  ${c.dim('# Initialize a new app with name:')}
  $ ${c.green('software-factory init my-app')}

  ${c.dim('# Fast scripted initialization:')}
  $ ${c.green('software-factory init my-app --target ./my-app-ai-agents -y')}
`);
}

function parseOptions(rawArgs) {
  const options = {};
  const positional = [];

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-v' || arg === '--version') {
      options.version = true;
    } else if (arg === '-y' || arg === '--yes') {
      options.yes = true;
    } else if (arg === '--skip-skills') {
      options.skipSkills = true;
    } else if (arg === '--skip-submodules') {
      options.skipSubmodules = true;
    } else if (arg === '--with-desktop') {
      options.withDesktop = true;
    } else if (arg === '--codegraph') {
      options.codegraph = true;
    } else if (arg === '--xerj') {
      options.xerj = true;
    } else if (arg === '--desktop-repo') {
      options.desktopRepo = rawArgs[++i];
    } else if (arg.startsWith('--desktop-repo=')) {
      options.desktopRepo = arg.split('=')[1];
    } else if (arg === '-t' || arg === '--target') {
      options.target = rawArgs[++i];
    } else if (arg === '-d' || arg === '--display-name') {
      options.displayName = rawArgs[++i];
    } else if (arg === '--desc' || arg === '--description') {
      options.description = rawArgs[++i];
    } else if (arg.startsWith('--target=')) {
      options.target = arg.split('=')[1];
    } else if (arg.startsWith('--display-name=')) {
      options.displayName = arg.split('=')[1];
    } else if (arg.startsWith('--desc=')) {
      options.description = arg.split('=')[1];
    } else if (!arg.startsWith('-')) {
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

main();
