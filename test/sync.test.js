import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../workflow-template/sync.mjs', import.meta.url));
const env = { ...process.env, GIT_AUTHOR_NAME: 'Sync Test', GIT_AUTHOR_EMAIL: 'sync@example.test',
  GIT_COMMITTER_NAME: 'Sync Test', GIT_COMMITTER_EMAIL: 'sync@example.test',
  GIT_CONFIG_COUNT: '3', GIT_CONFIG_KEY_0: 'protocol.file.allow', GIT_CONFIG_VALUE_0: 'always',
  GIT_CONFIG_KEY_1: 'commit.gpgsign', GIT_CONFIG_VALUE_1: 'false',
  GIT_CONFIG_KEY_2: 'core.autocrlf', GIT_CONFIG_VALUE_2: 'false', GIT_TERMINAL_PROMPT: '0' };
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function fixture(run) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sync workspace space-'));
  const root = path.join(temp, 'workspace');
  const remote = path.join(temp, 'remote.git');
  const upstream = path.join(temp, 'upstream');
  fs.mkdirSync(root);
  try {
    git(temp, 'init', '--bare', '-b', 'main', remote);
    git(temp, 'clone', remote, upstream);
    fs.writeFileSync(path.join(upstream, 'tracked.txt'), 'initial\n');
    git(upstream, 'add', '.');
    git(upstream, 'commit', '-m', 'initial');
    git(upstream, 'push', 'origin', 'main');
    git(root, 'init', '-b', 'main');
    fs.copyFileSync(SOURCE, path.join(root, 'sync.mjs'));
    // Nontrivial names and spaces exercise Git config parsing and argv handling.
    git(root, 'submodule', 'add', '--name', 'backend.with.dots', remote, 'submodules/backend space');
    git(root, 'add', '.');
    git(root, 'commit', '-m', 'workspace');
    const repo = path.join(root, 'submodules/backend space');
    const sync = (...args) => spawnSync(process.execPath, [path.join(root, 'sync.mjs'), ...args], { cwd: root, env, encoding: 'utf8' });
    const publish = (name = 'remote.txt', content = 'remote change\n') => {
      fs.writeFileSync(path.join(upstream, name), content);
      git(upstream, 'add', '.');
      git(upstream, 'commit', '-m', 'remote change');
      git(upstream, 'push');
    };
    run({ temp, root, repo, remote, upstream, sync, publish });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function success(result) {
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

describe('Portable repository sync', () => {
  it('runs as an ES module and rejects removed or invalid options', () => {
    success(spawnSync(process.execPath, [SOURCE, '--help'], { encoding: 'utf8' }));
    for (const args of [['--bat'], ['--use-bat'], ['--parallel', '0'], ['--parallel', '1.5'], ['--branch']]) {
      const result = spawnSync(process.execPath, [SOURCE, ...args], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Unknown option|positive integer|requires a value/);
    }
  });

  it('pulls main and restores tracked/untracked edits while keeping the stash backup', () => fixture(({ repo, sync, publish }) => {
    publish();
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'local edit\n');
    fs.writeFileSync(path.join(repo, 'local.txt'), 'untracked\n');
    success(sync('--include-untracked', '--parallel', '2'));
    assert.equal(fs.readFileSync(path.join(repo, 'remote.txt'), 'utf8'), 'remote change\n');
    assert.equal(fs.readFileSync(path.join(repo, 'tracked.txt'), 'utf8'), 'local edit\n');
    assert.equal(fs.readFileSync(path.join(repo, 'local.txt'), 'utf8'), 'untracked\n');
    assert.match(git(repo, 'stash', 'list'), /sync-auto-stash/);
  }));

  it('pops only its own automatic stash and preserves existing stashes', () => fixture(({ repo, sync, publish }) => {
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'older edit\n');
    git(repo, 'stash', 'push', '-m', 'older stash');
    const old = git(repo, 'rev-parse', 'refs/stash');
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'current edit\n');
    publish();
    success(sync('--pop', '--autostash'));
    assert.equal(git(repo, 'rev-parse', 'refs/stash'), old);
    assert.equal(fs.readFileSync(path.join(repo, 'tracked.txt'), 'utf8'), 'current edit\n');
  }));

  it('keeps dirty work and branches untouched in dry runs from nested directories', () => fixture(({ root, repo, sync }) => {
    git(repo, 'checkout', '-b', 'feature');
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'unsaved\n');
    const before = git(repo, 'status', '--porcelain');
    const result = spawnSync(process.execPath, [path.join(root, 'sync.mjs'), '--force-main', '--dry-run'], { cwd: repo, env, encoding: 'utf8' });
    success(result);
    assert.match(result.stdout, /reset --hard origin\/main/);
    assert.equal(git(repo, 'branch', '--show-current'), 'feature');
    assert.equal(git(repo, 'status', '--porcelain'), before);
    assert.equal(git(repo, 'stash', 'list'), '');
    success(sync('--filter', 'no-such-repo'));
  }));

  it('honors configured branches, explicit main, no-checkout, and detached HEAD controls', () => fixture(({ root, repo, upstream, sync }) => {
    git(upstream, 'checkout', '-b', 'release');
    git(upstream, 'push', '-u', 'origin', 'release');
    git(repo, 'fetch');
    git(root, 'config', '-f', '.gitmodules', 'submodule.backend.with.dots.branch', 'release');
    success(sync());
    assert.equal(git(repo, 'branch', '--show-current'), 'release');
    success(sync('--no-checkout'));
    assert.equal(git(repo, 'branch', '--show-current'), 'release');
    success(sync('--main'));
    assert.equal(git(repo, 'branch', '--show-current'), 'main');
    git(repo, 'checkout', '--detach');
    assert.equal(sync('--no-auto-attach').status, 1);
    assert.equal(sync('--no-checkout').status, 1);
    assert.equal(git(repo, 'branch', '--show-current'), '');
    success(sync('--branch', 'main'));
    assert.equal(git(repo, 'branch', '--show-current'), 'main');
  }));

  it('initializes missing submodules without parallel parent index writes', () => fixture(({ root, repo, remote, sync }) => {
    git(root, 'submodule', 'add', remote, 'submodules/second repo');
    git(root, 'add', '.');
    git(root, 'commit', '-m', 'second submodule');
    git(root, 'submodule', 'deinit', '-f', '--all');
    success(sync('--max-parallel', '2'));
    assert.equal(git(repo, 'branch', '--show-current'), 'main');
    assert.equal(git(path.join(root, 'submodules/second repo'), 'branch', '--show-current'), 'main');
  }));

  it('reports pull conflicts and retains the automatic stash for recovery', () => fixture(({ repo, sync, publish }) => {
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'local commit\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '-m', 'local commit');
    fs.writeFileSync(path.join(repo, 'extra.txt'), 'precious untracked\n');
    publish('tracked.txt', 'conflicting remote\n');
    const result = sync('-u');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /backed up in stash/);
    assert.match(git(repo, 'stash', 'show', '--include-untracked', '-p'), /precious untracked/);
  }));

  it('restores changes if checkout fails and refuses dirty pulls with --no-stash', () => fixture(({ repo, sync, publish }) => {
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'local edit\n');
    const failedCheckout = sync('--branch', 'missing-branch');
    assert.equal(failedCheckout.status, 1);
    assert.equal(fs.readFileSync(path.join(repo, 'tracked.txt'), 'utf8'), 'local edit\n');
    const stash = git(repo, 'rev-parse', 'refs/stash');
    publish();
    assert.equal(sync('--no-stash').status, 1);
    assert.equal(git(repo, 'rev-parse', 'refs/stash'), stash);
    assert.equal(fs.readFileSync(path.join(repo, 'tracked.txt'), 'utf8'), 'local edit\n');
  }));

  it('force-resets only selected repositories and preserves branches used by worktrees', () => fixture(({ root, repo, temp, sync, publish }) => {
    git(repo, 'branch', 'merged');
    git(repo, 'branch', 'in-use');
    git(repo, 'worktree', 'add', path.join(temp, 'active worktree'), 'in-use');
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'discarded\n');
    fs.writeFileSync(path.join(repo, 'discard.txt'), 'discarded\n');
    fs.writeFileSync(path.join(root, 'keep.txt'), 'root stays untouched\n');
    publish();
    success(sync('--reset-main', '--filter', 'BACKEND'));
    assert.equal(fs.existsSync(path.join(repo, 'discard.txt')), false);
    assert.equal(git(repo, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/main'));
    const branches = git(repo, 'branch', '--format=%(refname:short)');
    assert.doesNotMatch(branches, /merged/);
    assert.match(branches, /in-use/);
    assert.equal(fs.existsSync(path.join(root, 'keep.txt')), true);
  }));

  it('includes the root only on request and rejects paths outside the workspace', () => fixture(({ root, repo, sync }) => {
    success(sync('--include-root', '--dry-run'));
    assert.match(sync('--root', '--dry-run').stdout, /Targets selected: 2/);
    git(root, 'config', '-f', '.gitmodules', 'submodule.escape.path', '../outside');
    const before = git(repo, 'rev-parse', 'HEAD');
    const result = sync();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /must stay inside the workspace/);
    assert.equal(git(repo, 'rev-parse', 'HEAD'), before);
  }));

  it('updates the root when requested and discovers repositories outside .gitmodules', () => fixture(({ temp, root, repo, remote, sync }) => {
    const rootRemote = path.join(temp, 'root.git');
    const rootPublisher = path.join(temp, 'root publisher');
    git(temp, 'clone', '--bare', root, rootRemote);
    git(root, 'remote', 'add', 'origin', rootRemote);
    git(root, 'fetch', 'origin');
    git(root, 'branch', '--set-upstream-to=origin/main', 'main');
    git(temp, 'clone', rootRemote, rootPublisher);
    fs.writeFileSync(path.join(rootPublisher, 'root-update.txt'), 'root update\n');
    git(rootPublisher, 'add', '.');
    git(rootPublisher, 'commit', '-m', 'root update');
    git(rootPublisher, 'push');
    const extra = path.join(root, 'submodules/extra repo');
    git(root, 'clone', remote, extra);
    success(sync('--root', '--parallel', '2'));
    assert.equal(fs.readFileSync(path.join(root, 'root-update.txt'), 'utf8'), 'root update\n');
    assert.equal(git(extra, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'HEAD'));
  }));
});
