#!/usr/bin/env node
// Parallel repository sync for {{APP_NAME_PASCAL}}. Requires only Node.js and Git.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const HELP = `{{APP_NAME_PASCAL}} Parallel Repository & Submodule Sync
Usage: node sync.mjs [options]

  -p, --parallel <n>       Maximum parallel syncs (default: logical CPU count)
  -f, --filter <text>      Filter targets by name or path (case-insensitive)
  -b, --branch <name>      Target branch (default: .gitmodules branch or main)
  --main, --checkout-main  Explicitly target main
  --force-main            Fetch, reset to origin/<target>, clean -fdx, prune local branches
                          WARNING: discards local changes, untracked and ignored files
  --no-checkout           Pull the current branch without switching branches
  --no-auto-attach        Do not automatically attach detached HEAD repositories
  --no-stash              Disable automatic stashing before checkout/pull
  --pop, --stash-pop      Pop the automatic stash after success (default: apply and keep)
  -u, --include-untracked Include untracked files in the automatic stash
  --autostash             Pass --autostash to git pull --rebase
  --include-root, --root  Also sync the workspace root repository
  -d, --dry-run           Show planned operations without changing repositories
  -v, --verbose           Print Git output for successful syncs as well as failures
  -h, --help              Show this help

Aliases: --max-parallel, --reset-main, --no-branch-switch.
`;

function parseOptions(args) {
  const options = { parallel: os.cpus().length || 1 };
  const flags = {
    '-v': 'verbose', '--verbose': 'verbose', '-d': 'dryRun', '--dry-run': 'dryRun',
    '--force-main': 'forceMain', '--reset-main': 'forceMain', '--autostash': 'autostash',
    '--main': 'main', '--checkout-main': 'main', '--no-checkout': 'noCheckout',
    '--no-branch-switch': 'noCheckout', '--no-auto-attach': 'noAutoAttach',
    '--no-stash': 'noStash', '--pop': 'pop', '--stash-pop': 'pop',
    '-u': 'untracked', '--include-untracked': 'untracked',
    '--include-root': 'root', '--root': 'root', '-h': 'help', '--help': 'help',
  };
  const values = { '-p': 'parallel', '--parallel': 'parallel', '--max-parallel': 'parallel',
    '-f': 'filter', '--filter': 'filter', '-b': 'branch', '--branch': 'branch' };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (Object.hasOwn(flags, arg)) options[flags[arg]] = true;
    else if (Object.hasOwn(values, arg)) {
      const value = args[++i];
      if (!value || value.startsWith('-')) throw new Error(`${arg} requires a value.`);
      options[values[arg]] = value;
    } else throw new Error(`Unknown option: ${arg}. Use --help for available options.`);
  }
  if (!/^\d+$/.test(String(options.parallel)) || !Number.isSafeInteger(Number(options.parallel)) || Number(options.parallel) < 1) {
    throw new Error('--parallel must be a positive integer.');
  }
  options.parallel = Number(options.parallel);
  if (options.main) options.branch = 'main';
  return options;
}

function git(cwd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, { cwd, shell: false, windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' } });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (data) => { stdout += data; });
    child.stderr.setEncoding('utf8').on('data', (data) => { stderr += data; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 1, stdout: stdout.trimEnd(), stderr: stderr.trimEnd() }));
  });
}

async function checkedGit(cwd, args, log = []) {
  const result = await git(cwd, args);
  log.push(result.stdout, result.stderr);
  if (result.code !== 0) throw new Error(`git ${args.join(' ')} failed (${result.code}): ${result.stderr || result.stdout}`);
  return result.stdout;
}

function findRoot(start) {
  for (let dir = start; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.gitmodules')) || fs.existsSync(path.join(dir, 'submodules')) ||
        fs.existsSync(path.join(dir, '.git'))) return dir;
    if (dir === path.dirname(dir)) return null;
  }
}

async function discoverTargets(root) {
  const targets = new Map();
  const add = (relativePath, branch = 'main', configured = false) => {
    const dir = path.resolve(root, relativePath);
    const relative = path.relative(root, dir);
    if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      throw new Error(`Submodule path must stay inside the workspace: ${relativePath}`);
    }
    targets.set(dir, { dir, relativePath, name: path.basename(dir), branch, configured });
  };
  if (fs.existsSync(path.join(root, '.gitmodules'))) {
    // Ask Git to parse its own config format, including quoted names and paths.
    const result = await git(root, ['config', '-z', '--file', '.gitmodules', '--get-regexp', '^submodule\..*\.(path|branch)$']);
    if (result.code !== 0 && result.code !== 1) throw new Error(result.stderr);
    const modules = new Map();
    for (const record of result.stdout.split('\0').filter(Boolean)) {
      const newline = record.indexOf('\n');
      const key = record.slice(0, newline);
      const value = record.slice(newline + 1);
      const dot = key.lastIndexOf('.');
      const name = key.slice(0, dot);
      if (!modules.has(name)) modules.set(name, {});
      modules.get(name)[key.slice(dot + 1)] = value;
    }
    for (const module of modules.values()) {
      if (module.path) add(module.path, module.branch || 'main', true);
    }
  }
  const submodules = path.join(root, 'submodules');
  if (fs.existsSync(submodules)) {
    for (const entry of fs.readdirSync(submodules, { withFileTypes: true })) {
      const dir = path.join(submodules, entry.name);
      if (entry.isDirectory() && !targets.has(dir)) add(path.join('submodules', entry.name));
    }
  }
  return [...targets.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function forceSync(target, branch, log) {
  const run = (args) => checkedGit(target.dir, args, log);
  await run(['fetch', '--prune', 'origin']);
  await run(['show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`]);
  await run(['checkout', '-B', branch, `origin/${branch}`]);
  await run(['reset', '--hard', `origin/${branch}`]);
  await run(['clean', '-fdx']);
  const branches = await run(['for-each-ref', '--format=%(refname:short)|%(worktreepath)', 'refs/heads/']);
  for (const line of branches.split('\n').filter(Boolean)) {
    const [localBranch, worktree] = line.split('|');
    if (localBranch === branch || worktree) continue;
    const merged = await git(target.dir, ['merge-base', '--is-ancestor', localBranch, branch]);
    if (merged.code !== 0 && merged.code !== 1) throw new Error(merged.stderr);
    if (merged.code === 0) await run(['branch', '-d', '--', localBranch]);
    else {
      const remote = await git(target.dir, ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${localBranch}`]);
      if (remote.code === 1) await run(['branch', '-D', '--', localBranch]);
      else if (remote.code !== 0) throw new Error(remote.stderr);
    }
  }
}

async function syncTarget(target, options) {
  const log = [];
  const run = (args) => checkedGit(target.dir, args, log);
  let stash;
  try {
    const branch = options.noCheckout ? null : (options.branch || target.branch);
    if (options.forceMain) await forceSync(target, branch || 'main', log);
    else {
      const current = await run(['branch', '--show-current']);
      const checkout = options.noCheckout || (!current && options.noAutoAttach) ? null
        : (branch && current !== branch ? branch : null);
      if (!current && !checkout) throw new Error('Detached HEAD; check out a branch or allow automatic branch switching.');
      if (!options.noStash) {
        const status = await run(['status', '--porcelain', ...(options.untracked ? [] : ['--untracked-files=no'])]);
        if (status) {
          const before = await git(target.dir, ['rev-parse', '--verify', '--quiet', 'refs/stash']);
          await run(['stash', 'push', ...(options.untracked ? ['-u'] : []), '-m', `sync-auto-stash-${Date.now()}`]);
          const after = await run(['rev-parse', '--verify', 'refs/stash']);
          if (after !== before.stdout) stash = after;
        }
      }
      if (checkout) {
        try {
          await run(['checkout', checkout]);
        } catch (error) {
          if (stash) {
            await run(['stash', 'apply', stash]);
            log.push(`Re-applied changes after checkout failure; backup kept in stash ${stash}.`);
          }
          throw error;
        }
      }
      await run(['pull', '--rebase', ...(options.autostash ? ['--autostash'] : [])]);
      if (stash) {
        // Use the exact stash created by this run, never an unrelated stash@{0}.
        if (options.pop) {
          const stashes = await run(['stash', 'list', '--format=%H']);
          const index = stashes.split('\n').indexOf(stash);
          if (index < 0) throw new Error(`Automatic stash ${stash} is missing.`);
          await run(['stash', 'pop', `stash@{${index}}`]);
        } else await run(['stash', 'apply', stash]);
      }
    }
    console.log(`[${target.name}] Succeeded`);
    if (options.verbose) console.log(log.filter(Boolean).join('\n'));
    return true;
  } catch (error) {
    console.error(`[${target.name}] Failed: ${error.message}`);
    if (stash) console.error(`Local changes are backed up in stash ${stash}.`);
    if (options.verbose) console.error(log.filter(Boolean).join('\n'));
    return false;
  }
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) { console.log(HELP); return 0; }
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const root = findRoot(scriptDir) || findRoot(process.cwd());
  if (!root) throw new Error('Could not locate the workspace root. Run the generated sync.mjs from a Git workspace.');
  await checkedGit(root, ['--version']);
  let targets = await discoverTargets(root);
  if (options.root) targets.unshift({ name: `${path.basename(root)} (root)`, dir: root, relativePath: '.', branch: 'main' });
  if (options.filter) {
    const filter = options.filter.toLowerCase();
    targets = targets.filter((target) => `${target.name}\n${target.relativePath}`.toLowerCase().includes(filter));
  }
  for (const target of targets) {
    if (target.branch === '.') target.branch = await checkedGit(root, ['branch', '--show-current']);
    const branch = options.branch || target.branch;
    await checkedGit(root, ['check-ref-format', '--branch', branch]);
    if (branch.startsWith('-') || branch.startsWith('@{-')) throw new Error(`Invalid target branch: ${branch}`);
  }
  console.log(`{{APP_NAME_PASCAL}} Submodule Sync${options.dryRun ? ' [DRY RUN]' : ''}`);
  console.log(`Root: ${root}\nTargets selected: ${targets.length}\nMax parallelism: ${options.parallel}`);
  if (!targets.length) { console.log('No matching submodules found.'); return 0; }
  if (options.dryRun) {
    for (const target of targets) {
      const branch = options.noCheckout ? '(current branch)' : (options.branch || target.branch);
      const pipeline = options.forceMain ? `fetch, checkout -B, reset --hard origin/${options.noCheckout ? 'main' : branch}, clean -fdx, prune branches`
        : `${options.noStash ? '' : 'stash changes -> '}${options.noCheckout ? '' : `checkout ${branch} -> `}pull --rebase${options.autostash ? ' --autostash' : ''}${options.noStash ? '' : ` -> stash ${options.pop ? 'pop' : 'apply'}`}`;
      console.log(` - ${target.relativePath}: ${fs.existsSync(path.join(target.dir, '.git')) ? '' : 'initialize submodule -> '}${pipeline}`);
    }
    console.log('Dry run completed. No repositories were changed.');
    return 0;
  }
  // Submodule initialization updates the parent's config/index; serialize it.
  const ready = [];
  let succeeded = 0;
  for (const target of targets) {
    try {
      if (!fs.existsSync(path.join(target.dir, '.git'))) {
        if (!target.configured) throw new Error('Not an initialized Git repository.');
        await checkedGit(root, ['submodule', 'update', '--init', '--', target.relativePath]);
      }
      ready.push(target);
    } catch (error) { console.error(`[${target.name}] Failed: ${error.message}`); }
  }
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(options.parallel, ready.length) }, async () => {
    while (next < ready.length) {
      const target = ready[next++];
      if (await syncTarget(target, options)) succeeded++;
    }
  }));
  console.log(`Summary: ${succeeded} succeeded, ${targets.length - succeeded} failed, ${targets.length} total.`);
  return succeeded === targets.length ? 0 : 1;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exitCode = 1;
});
