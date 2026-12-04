import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { c } from './colors.js';
import {
  toKebabCase,
  toPascalCase,
  toTitleCase,
  replacePlaceholders,
  copyDirectory,
  runGit,
} from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..');

export async function runInit(positionalAppName, options = {}) {
  const isInteractive = Boolean(process.stdin.isTTY && !options.yes);
  const rl = isInteractive
    ? readline.createInterface({ input: process.stdin, output: process.stdout })
    : null;

  try {
    console.log();
    console.log(c.cyan('=================================================================='));
    console.log(c.bold(c.green('🚀 Software Factory AI Agent Workflow Initializer')));
    console.log(c.cyan('=================================================================='));
    console.log();

    // 1. App Identifier (Required)
    let appName = positionalAppName ? toKebabCase(positionalAppName) : '';
    if (!appName && isInteractive) {
      const currentDir = path.basename(process.cwd());
      const suggestedName = currentDir.endsWith('-agent-workflows')
        ? currentDir.replace(/-agent-workflows$/, '')
        : (currentDir.endsWith('-ai-agents')
          ? currentDir.replace(/-ai-agents$/, '')
          : (currentDir !== 'ai-agent-skills' && currentDir !== 'Software Factory-cli' ? toKebabCase(currentDir) : ''));

      while (!appName) {
        const promptText = suggestedName
          ? `${c.bold('?')} Application identifier (kebab-case) ${c.dim(`(${suggestedName})`)}: `
          : `${c.bold('?')} Application identifier (kebab-case, e.g. my-app): `;
        
        const input = (await rl.question(promptText)).trim();
        const candidate = input || suggestedName;
        const sanitized = toKebabCase(candidate);

        if (!sanitized) {
          console.log(c.yellow('  ⚠️ Application identifier is required. Please provide a name.'));
        } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(sanitized)) {
          console.log(c.yellow('  ⚠️ Identifier must contain only lowercase alphanumeric characters and hyphens.'));
        } else {
          appName = sanitized;
        }
      }
    } else if (!appName) {
      if (options.yes) {
        appName = 'new-app';
      } else {
        throw new Error('Application identifier is required.');
      }
    }

    const appNamePascal = toPascalCase(appName);

    // 2. Display Name (Required)
    let displayName = options.displayName ? options.displayName.trim() : '';
    if (!displayName && isInteractive) {
      const suggestedDisplay = toTitleCase(appName);
      while (!displayName) {
        const input = (
          await rl.question(
            `${c.bold('?')} Application display name ${c.dim(`(${suggestedDisplay})`)}: `
          )
        ).trim();
        displayName = input || suggestedDisplay;
      }
    } else if (!displayName) {
      displayName = toTitleCase(appName);
    }

    // 3. One-line description / domain purpose (Required)
    let description = options.description ? options.description.trim() : '';
    if (!description && isInteractive) {
      const suggestedDesc = `${displayName} real-time application with AI agent workflow and cloud backend.`;
      while (!description) {
        const input = (
          await rl.question(
            `${c.bold('?')} One-line app description / domain focus ${c.dim(`(${suggestedDesc})`)}: `
          )
        ).trim();
        description = input || suggestedDesc;
      }
    } else if (!description) {
      description = `${displayName} real-time application with AI agent workflow and cloud backend.`;
    }

    // 4. Target Directory (Required)
    let rawTargetDir = options.target ? options.target.trim() : '';
    if (!rawTargetDir && isInteractive) {
      const suggestedTarget = '.';
      const input = (
        await rl.question(
          `${c.bold('?')} Target directory to initialize ${c.dim(`(${suggestedTarget})`)}: `
        )
      ).trim();
      rawTargetDir = input || suggestedTarget;
    } else if (!rawTargetDir) {
      rawTargetDir = '.';
    }

    const targetDir = path.resolve(process.cwd(), rawTargetDir);

    // 5. Configure Submodules (Required)
    let setupSubmodules = !options.skipSubmodules;
    let includeDesktop = Boolean(options.withDesktop || options.desktopRepo);
    let backendUrl = `git@github.com:your-org/${appName}-backend.git`;
    let mobileUrl = `git@github.com:your-org/${appName}-mobile.git`;
    let desktopUrl = options.desktopRepo || `git@github.com:your-org/${appName}-desktop.git`;
    let signalrUrl = `git@github.com:your-org/Software Factory-signalr.git`;

    if (isInteractive && options.skipSubmodules === undefined) {
      const answer = (
        await rl.question(
          `${c.bold('?')} Configure Git submodules (backend, mobile, Software Factory-signalr)? ${c.dim('(Y/n)')}: `
        )
      ).trim().toLowerCase();
      setupSubmodules = answer !== 'n' && answer !== 'no';

      if (setupSubmodules) {
        const inputBackend = (
          await rl.question(`  ${c.dim('Backend repository Git URL')} ${c.dim(`(${backendUrl})`)}: `)
        ).trim();
        if (inputBackend) backendUrl = inputBackend;

        const inputMobile = (
          await rl.question(`  ${c.dim('Mobile repository Git URL')} ${c.dim(`(${mobileUrl})`)}: `)
        ).trim();
        if (inputMobile) mobileUrl = inputMobile;

        if (!includeDesktop) {
          const desktopAnswer = (
            await rl.question(
              `  ${c.bold('?')} Include optional desktop submodule (${appName}-desktop for macOS & Windows)? ${c.dim('(y/N)')}: `
            )
          ).trim().toLowerCase();
          includeDesktop = desktopAnswer === 'y' || desktopAnswer === 'yes';
        }

        if (includeDesktop && !options.desktopRepo) {
          const inputDesktop = (
            await rl.question(`  ${c.dim('Desktop repository Git URL')} ${c.dim(`(${desktopUrl})`)}: `)
          ).trim();
          if (inputDesktop) desktopUrl = inputDesktop;
        }

        const inputSignalR = (
          await rl.question(`  ${c.dim('Shared SignalR repository Git URL')} ${c.dim(`(${signalrUrl})`)}: `)
        ).trim();
        if (inputSignalR) signalrUrl = inputSignalR;
      }
    }

    // 6. Install Skills Library (Required)
    let installSkills = !options.skipSkills;
    if (isInteractive && options.skipSkills === undefined) {
      const answer = (
        await rl.question(
          `${c.bold('?')} Install complete 97 specialized skills suite into .agents/skills? ${c.dim('(Y/n)')}: `
        )
      ).trim().toLowerCase();
      installSkills = answer !== 'n' && answer !== 'no';
    }

    // 7. Git Initialization & Initial Commit (Required)
    let initGit = true;
    if (isInteractive) {
      const answer = (
        await rl.question(
          `${c.bold('?')} Initialize Git repository & create initial commit? ${c.dim('(Y/n)')}: `
        )
      ).trim().toLowerCase();
      initGit = answer !== 'n' && answer !== 'no';
    }

    // Plan Summary
    console.log();
    console.log(c.cyan('--- Plan Summary ---'));
    console.log(`  ${c.bold('App Identifier:')}     ${c.green(appName)}`);
    console.log(`  ${c.bold('Display Name:')}       ${c.green(displayName)} (${appNamePascal})`);
    console.log(`  ${c.bold('Description:')}        ${c.gray(description)}`);
    console.log(`  ${c.bold('Target Directory:')}   ${c.yellow(targetDir)}`);
    console.log(`  ${c.bold('Install Skills:')}     ${installSkills ? c.green('Yes (97 skills)') : c.gray('Skipped')}`);
    console.log(`  ${c.bold('Submodules:')}         ${setupSubmodules ? c.green('Enabled') : c.gray('Disabled')}`);
    if (setupSubmodules) {
      console.log(`    ${c.dim('• Backend:')}  ${c.gray(backendUrl)}`);
      console.log(`    ${c.dim('• Mobile:')}   ${c.gray(mobileUrl)}`);
      if (includeDesktop) {
        console.log(`    ${c.dim('• Desktop:')}  ${c.gray(desktopUrl)}`);
      }
      console.log(`    ${c.dim('• SignalR:')}  ${c.gray(signalrUrl)}`);
    }
    console.log(`  ${c.bold('Git Commit:')}         ${initGit ? c.green('Enabled') : c.gray('Disabled')}`);
    const useImpeccable = Boolean(options.impeccable);
    const useCodegraph = Boolean(options.codegraph);
    const useXerj = Boolean(options.xerj);
    let installImpeccable = useImpeccable;
    let installCodegraph = useCodegraph;
    let installXerj = useXerj;

    if (isInteractive) {
      if (!useImpeccable) {
        const ans = (await rl.question(`${c.bold('?')} Initialize impeccable design system? ${c.dim('(y/N)')}: `)).trim().toLowerCase();
        installImpeccable = ans === 'y' || ans === 'yes';
      }
      if (!useCodegraph) {
        const ans = (await rl.question(`${c.bold('?')} Initialize CodeGraph index? ${c.dim('(y/N)')}: `)).trim().toLowerCase();
        installCodegraph = ans === 'y' || ans === 'yes';
      }
      if (!useXerj) {
        const ans = (await rl.question(`${c.bold('?')} Initialize XERJ hybrid search & memory? ${c.dim('(y/N)')}: `)).trim().toLowerCase();
        installXerj = ans === 'y' || ans === 'yes';
      }
    }

    console.log(`  ${c.bold('Impeccable:')}         ${installImpeccable ? c.green('Enabled') : c.gray('Skipped')}`);
    console.log(`  ${c.bold('CodeGraph:')}          ${installCodegraph ? c.green('Enabled') : c.gray('Skipped')}`);
    console.log(`  ${c.bold('XERJ:')}               ${installXerj ? c.green('Enabled') : c.gray('Skipped')}`);
    console.log(c.cyan('--------------------'));
    console.log();

    if (isInteractive) {
      const confirm = (
        await rl.question(`${c.bold('?')} Proceed with initialization? ${c.dim('(Y/n)')}: `)
      ).trim().toLowerCase();
      if (confirm === 'n' || confirm === 'no') {
        console.log(c.yellow('\n⚠️ Initialization cancelled by user.'));
        return;
      }
    }

    // EXECUTION
    const templateDir = path.join(PACKAGE_ROOT, 'workflow-template');
    const skillsSourceDir = path.join(PACKAGE_ROOT, 'skills');

    if (!fs.existsSync(templateDir)) {
      throw new Error(`Template directory not found at: ${templateDir}`);
    }

    console.log(c.blue('\n📦 Ensuring target directory...'));
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    if (initGit) {
      const hasGit = fs.existsSync(path.join(targetDir, '.git'));
      if (!hasGit) {
        let gitInitRes = runGit(['init', '-b', 'main'], targetDir);
        if (!gitInitRes.success) {
          gitInitRes = runGit(['init'], targetDir);
          runGit(['branch', '-M', 'main'], targetDir);
        }
        if (gitInitRes.success) {
          console.log(c.gray('  Initialized git repository with branch main'));
        }
      }
    }

    console.log(c.blue('📄 Generating parameterized workflow and agent definitions...'));
    const templateVars = {
      appName,
      appNamePascal,
      displayName,
      description,
    };

    // Copy workflow-template with placeholder replacement and LF line endings
    copyDirectory(templateDir, targetDir, (content) =>
      replacePlaceholders(content, templateVars)
    );

    // Ensure guard scripts are executable (macOS / Linux / POSIX)
    const guardScripts = [
      path.join(targetDir, '.agents', 'scripts', 'command_guard.cjs'),
      path.join(targetDir, '.agents', 'scripts', 'command_guard.py'),
    ];
    for (const sPath of guardScripts) {
      if (fs.existsSync(sPath)) {
        try {
          fs.chmodSync(sPath, 0o755);
        } catch (_) {}
      }
    }

    // Install skills if requested
    if (installSkills && fs.existsSync(skillsSourceDir)) {
      console.log(c.blue('🧠 Installing skills library (97 skills)...'));
      const targetSkillsDir = path.join(targetDir, '.agents', 'skills');
      copyDirectory(skillsSourceDir, targetSkillsDir);
      console.log(c.gray('  Skills installed into .agents/skills/'));
    }

    // Configure submodules if requested
    if (setupSubmodules) {
      console.log(c.blue('🔗 Configuring submodules...'));
      const submodules = [
        { path: `submodules/${appName}-backend`, url: backendUrl, name: 'Backend' },
        { path: `submodules/${appName}-mobile`, url: mobileUrl, name: 'Mobile' },
        ...(includeDesktop
          ? [{ path: `submodules/${appName}-desktop`, url: desktopUrl, name: 'Desktop' }]
          : []),
        { path: 'submodules/Software Factory-signalr', url: signalrUrl, name: 'Shared SignalR' },
      ];

      for (const sub of submodules) {
        const fullSubPath = path.join(targetDir, ...sub.path.split('/'));
        if (fs.existsSync(fullSubPath) && fs.existsSync(path.join(fullSubPath, '.git'))) {
          console.log(c.gray(`  Submodule ${sub.path} already exists.`));
          continue;
        }

        const addRes = runGit(['submodule', 'add', sub.url, sub.path], targetDir);
        if (addRes.success) {
          console.log(c.green(`  ✅ Linked ${sub.name} (${sub.path})`));
        } else {
          // Create local placeholder submodule if remote is empty or unreachable
          console.log(c.yellow(`  ⚠️ Remote ${sub.url} not reachable. Initializing local placeholder...`));
          if (!fs.existsSync(fullSubPath)) {
            fs.mkdirSync(fullSubPath, { recursive: true });
          }
          runGit(['init', '-b', 'main'], fullSubPath);
          runGit(['commit', '--allow-empty', '-m', `chore: initial commit for ${sub.name}`], fullSubPath);
          const retryAdd = runGit(['submodule', 'add', sub.url, sub.path], targetDir);
          if (retryAdd.success) {
            console.log(c.gray(`  Created placeholder submodule for ${sub.name}`));
          } else {
            console.log(c.gray(`  Created local placeholder repository for ${sub.name}`));
          }
        }
      }
    }

    // Initial git commit in target repo
    if (initGit) {
      console.log(c.blue('💾 Recording initial commit in target repository...'));
      runGit(['add', '-A'], targetDir);
      runGit(['commit', '-m', `feat: initialize ${appName} AI agent workflow and workspace structure`], targetDir);
    }

    // Optional tooling initialization (warn-and-continue if unavailable)
    const optionalTools = [
      { enabled: installImpeccable, label: 'impeccable', cmd: 'npx', args: ['--yes', 'impeccable', 'init'] },
    ];
    for (const tool of optionalTools) {
      if (!tool.enabled) continue;
      console.log(c.blue(`🔧 Initializing ${tool.label}...`));
      const res = spawnSync(tool.cmd, tool.args, {
        cwd: targetDir,
        stdio: 'inherit',
        shell: process.platform === 'win32',
      });
      if (res.status !== 0) {
        console.log(c.yellow(`  ⚠️ Could not initialize ${tool.label} (is it installed?). Continuing...`));
      }
    }

    if (installCodegraph) {
      console.log(c.blue('🔧 Initializing codegraph...'));
      const checkRes = spawnSync('codegraph', ['--version'], {
        cwd: targetDir,
        stdio: 'ignore',
        shell: process.platform === 'win32',
      });
      if (checkRes.status !== 0) {
        console.log(c.gray('  Installing @colbymchenry/codegraph globally...'));
        const installRes = spawnSync('npm', ['install', '-g', '@colbymchenry/codegraph'], {
          cwd: targetDir,
          stdio: 'inherit',
          shell: process.platform === 'win32',
        });
        if (installRes.status !== 0) {
          console.log(c.yellow('  ⚠️ Could not install @colbymchenry/codegraph. Continuing...'));
        }
      }
      const initRes = spawnSync('codegraph', ['init'], {
        cwd: targetDir,
        stdio: 'inherit',
        shell: process.platform === 'win32',
      });
      if (initRes.status !== 0) {
        console.log(c.yellow('  ⚠️ Could not initialize codegraph in target directory. Continuing...'));
      }
    }

    if (installXerj) {
      console.log(c.blue('🔧 Initializing XERJ (hybrid search & memory)...'));
      const checkRes = spawnSync('xerj', ['--version'], {
        cwd: targetDir,
        stdio: 'ignore',
        shell: process.platform === 'win32',
      });
      if (checkRes.status !== 0) {
        console.log(c.gray('  Installing XERJ via official installer...'));
        const isWin = process.platform === 'win32';
        const installRes = isWin
          ? spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'irm https://xerj.org/get.ps1 | iex'], {
              cwd: targetDir,
              stdio: 'inherit',
            })
          : spawnSync('sh', ['-c', 'curl -fsSL https://xerj.org/get | sh'], {
              cwd: targetDir,
              stdio: 'inherit',
            });
        if (installRes.status !== 0) {
          console.log(c.yellow('  ⚠️ Could not install XERJ automatically. Install from https://github.com/xerj-org/xerj and continue...'));
        }
      }
    }

    // Final Success Output
    console.log();
    console.log(c.cyan('=================================================================='));
    console.log(c.bold(c.green(`🎉 Successfully initialized ${displayName} AI Agent Workflow!`)));
    console.log(`📂 Location: ${c.yellow(targetDir)}`);
    console.log();
    console.log(c.bold('🤖 Configured Subagents:'));
    console.log(`   ${c.cyan('• business-analyst')}     Requirements elicitation, domain analysis & process flows`);
    console.log(`   ${c.cyan('• backend-dev')}          .NET 10 Minimal APIs, PostgreSQL 16+ EF Core, SignalR`);
    console.log(`   ${c.cyan('• mobile-dev')}           Flutter 3.x, Riverpod 3, billing, dynamic localization`);
    console.log(`   ${c.cyan('• os-dev')}               Flutter Desktop (macOS & Windows), native OS bridges, packaging`);
    console.log(`   ${c.cyan('• web-dev')}              Next.js 15, React 19, Tailwind CSS, Impeccable design system`);
    console.log(`   ${c.cyan('• security-auditor')}     Cloudflare security-audit methodology & threat modeling`);
    console.log(`   ${c.cyan('• marketing-specialist')} Facebook fanpage, ASO, debate campaigns, growth loops`);
    console.log(`   ${c.cyan('• product-marketing')}    Positioning, messaging, pricing/paywalls, launch strategy`);
    console.log();
    console.log(c.bold('📜 Core Files Created:'));
    console.log(`   • ${path.join(targetDir, 'AGENTS.md')}            Shared workflow rules for Antigravity and Codex`);
    console.log(`   • ${path.join(targetDir, '.agents', 'agents')}    8 specialized subagent system prompts`);
    console.log(`   • ${path.join(targetDir, '.agents', 'plugins')}   Bundled plugins (ponytail YAGNI discipline)`);
    console.log(`   • ${path.join(targetDir, '.agents', 'hooks.json')} Command runner safety guard hook`);
    console.log(`   • ${path.join(targetDir, '.codex')} Native Codex agents and command guard hook`);
    console.log(`   • ${path.join(targetDir, '.agents', 'skills')}    Installed skills library`);
    console.log(`   • ${path.join(targetDir, '.vscode', 'settings.json')} Antigravity automated execution policy`);
    console.log();
    console.log(c.bold('👉 Next Steps:'));
    console.log(`   1. Open the repository: ${c.yellow(`code "${targetDir}"`)}`);
    console.log(`   2. Start Antigravity or Codex at the workspace root to load ${c.cyan('AGENTS.md')} and specialized agents.`);
    console.log(c.cyan('=================================================================='));
    console.log();
  } finally {
    if (rl) rl.close();
  }
}
