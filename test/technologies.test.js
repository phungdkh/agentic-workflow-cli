import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';
import { runInit } from '../lib/init.js';
import { parseTechnologies, createTechnologySelection } from '../lib/technologies.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CLI = path.join(ROOT, 'bin/software-factory.js');
const roles = ['backend-dev', 'mobile-dev', 'desktop-app-dev', 'web-dev'];
const profiles = ['dotnet-api', 'flutter-mobile', 'tauri-desktop', 'react-web'];

function verifySelection(target, expectedProfiles, signalr = false) {
  const selection = JSON.parse(fs.readFileSync(path.join(target, '.agents/technology-stack.json'), 'utf8'));
  assert.deepEqual(selection.technologies, expectedProfiles);
  assert.equal(selection.signalr, signalr);
  const instructions = fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8');
  assert.doesNotMatch(instructions, /\{\{|<!-- (?:if:|endif)/);
  for (const [index, profile] of profiles.entries()) {
    const included = expectedProfiles.includes(profile) || (signalr && profile === 'dotnet-api');
    for (const relative of [`.agents/agents/${roles[index]}.md`, `.codex/agents/${roles[index]}.toml`, `.agents/architectures/${profile}.md`]) {
      assert.equal(fs.existsSync(path.join(target, relative)), included, relative);
      if (included) assert.doesNotMatch(fs.readFileSync(path.join(target, relative), 'utf8'), /\{\{|\r/);
    }
    if (included) {
      assert.ok(instructions.includes(`.agents/architectures/${profile}.md`));
      assert.ok(fs.readFileSync(path.join(target, `.agents/agents/${roles[index]}.md`), 'utf8').includes(`.agents/architectures/${profile}.md`));
    } else {
      assert.ok(!instructions.includes(roles[index]), `Unselected agent ${roles[index]} is still referenced`);
    }
  }
  for (const shared of ['business-analyst', 'security-auditor', 'marketing-specialist', 'product-marketing']) {
    assert.ok(fs.existsSync(path.join(target, `.agents/agents/${shared}.md`)));
    assert.ok(fs.existsSync(path.join(target, `.codex/agents/${shared}.toml`)));
  }
  return selection;
}

describe('Technology and architecture selection', () => {
  it('asks for technologies interactively, retries invalid input, and asks about SignalR', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory interactive-'));
    const descriptor = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
    const originalCreate = readline.createInterface;
    const answers = ['', '', 'apps4life.net', '', 'react-web', 'yes', 'n', 'n', 'n', 'y'];
    const prompts = [];
    let closed = false;
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
    readline.createInterface = () => ({
      question: async prompt => { prompts.push(prompt); assert.ok(answers.length); return answers.shift(); },
      close: () => { closed = true; },
    });
    try {
      await runInit('interactive-app', { target, displayName: 'Interactive', description: 'Test product', skipSkills: true, skipSubmodules: true, noGit: true });
      verifySelection(target, ['react-web'], true);
      assert.match(prompts[0], /Source control server/);
      assert.ok(prompts.some(prompt => prompt.includes('Primary domain')));
      assert.equal(prompts.filter(prompt => prompt.includes('Which technologies')).length, 2);
      assert.ok(prompts.some(prompt => prompt.includes('SignalR')));
      assert.equal(answers.length, 0);
      assert.equal(closed, true);
    } finally {
      readline.createInterface = originalCreate;
      if (descriptor) Object.defineProperty(process.stdin, 'isTTY', descriptor);
      else delete process.stdin.isTTY;
      fs.rmSync(target, { recursive: true, force: true });
    }
  });

  it('requires a supported explicit stack before writing files in scripted runs', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'factory invalid stack-'));
    try {
      const target = path.join(tmp, 'untouched');
      for (const technologies of [undefined, '', 'node-api', 'dotnet-api,', '../backend-dev']) {
        await assert.rejects(runInit('invalid', { target, technologies, yes: true }), /--technologies/);
        assert.equal(fs.existsSync(target), false);
      }
      const result = spawnSync(process.execPath, [CLI, 'init', 'invalid', '--technologies'], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /requires a value/);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });

  for (const profile of profiles) {
    it(`generates only ${profile} developer roles and architecture`, async () => {
      const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory selected stack-'));
      try {
        await runInit('selected-app', { target, technologies: profile, skipSkills: true, skipSubmodules: true, noGit: true, yes: true });
        const selection = verifySelection(target, [profile]);
        assert.equal(selection.submodulesConfigured, false);
        assert.equal(selection.submodules.length, 1);
        assert.match(selection.submodules[0].url, /^git@github\.com:your-org\/selected-app-/);
        assert.equal(fs.existsSync(path.join(target, '.gitmodules')), false);
      } finally { fs.rmSync(target, { recursive: true, force: true }); }
    });
  }

  it('deduplicates stack choices and retains the date/time, permission, and spatial rules', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory mixed stack-'));
    try {
      await runInit('mixed-app', { target, technologies: 'flutter-mobile,dotnet-api,flutter-mobile', skipSkills: true, skipSubmodules: true, noGit: true, yes: true });
      verifySelection(target, ['dotnet-api', 'flutter-mobile']);
      const mobile = fs.readFileSync(path.join(target, '.agents/architectures/flutter-mobile.md'), 'utf8');
      assert.match(mobile, /date\/time picker/);
      assert.match(mobile, /GPS\/location permission/);
      const api = fs.readFileSync(path.join(target, '.agents/architectures/dotnet-api.md'), 'utf8');
      assert.match(api, /PostgreSQL \+ PostGIS \+ NetTopologySuite/);
    } finally { fs.rmSync(target, { recursive: true, force: true }); }
  });

  it('rejects a stack change that would leave old developer roles installed', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory existing stack-'));
    const options = { target, skipSkills: true, skipSubmodules: true, noGit: true, yes: true };
    try {
      await runInit('existing-app', { ...options, technologies: 'flutter-mobile' });
      const before = fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8');
      await assert.rejects(runInit('existing-app', { ...options, technologies: 'react-web' }), /fresh target|migrate/);
      assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), before);
      verifySelection(target, ['flutter-mobile']);
    } finally { fs.rmSync(target, { recursive: true, force: true }); }
  });

  it('uses SSH defaults for selected component repositories and opt-in SignalR', () => {
    const selection = createTechnologySelection(parseTechnologies(profiles), true, 'my-app', {});
    assert.deepEqual(selection.submodules.map(sub => sub.url), [
      'git@github.com:your-org/my-app-backend.git', 'git@github.com:your-org/my-app-mobile.git',
      'git@github.com:your-org/my-app-desktop.git', 'git@github.com:your-org/my-app-web.git',
      'git@github.com:your-org/agentic-workflow-signalr.git',
    ]);
  });

  const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
  for (const shell of [
    { name: 'Bash', executable: bash, args: [path.join(ROOT, 'init-agent-workflow.sh').replaceAll('\\', '/'), 'selected-app', '--source-server', 'gitlab', '--source-owner', 'team', '--technologies', 'react-web', '--skip-skills', '--skip-submodules', '--no-git', '-y'], targetFlag: '--target' },
    { name: 'PowerShell', executable: 'pwsh', args: ['-NoProfile', '-File', path.join(ROOT, 'init-agent-workflow.ps1'), '-AppName', 'selected-app', '-SourceServer', 'gitlab', '-SourceOwner', 'team', '-Technologies', 'react-web', '-SkipSkills', '-SkipSubmodules', '-NoGit', '-Yes'], targetFlag: '-TargetDir' },
  ]) {
    const available = spawnSync(shell.executable, ['--version'], { stdio: 'ignore' }).status === 0;
    it(`filters roles and architectures through ${shell.name}`, { skip: !available }, () => {
      const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory shell selection-'));
      try {
        execFileSync(shell.executable, [...shell.args, shell.targetFlag, target.replaceAll('\\', '/')], { stdio: 'pipe' });
        verifySelection(target, ['react-web']);
      } finally { fs.rmSync(target, { recursive: true, force: true }); }
    });
  }

  it('configures only selected submodules and adds the backend agent for opt-in SignalR', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'factory local repos-'));
    try {
      const remote = path.join(tmp, 'local remote');
      fs.mkdirSync(remote);
      execFileSync('git', ['init', '-b', 'main', remote], { stdio: 'pipe' });
      execFileSync('git', ['-C', remote, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '--allow-empty', '-m', 'initial'], { stdio: 'pipe' });
      const target = path.join(tmp, 'product');
      execFileSync(process.execPath, [CLI, 'init', 'web-app', '--technologies=react-web', '--with-signalr', '--web-repo', remote, '--signalr-repo', remote, '--target', target, '--skip-skills', '-y'], {
        env: { ...process.env, GIT_ALLOW_PROTOCOL: 'file' }, stdio: 'pipe',
      });
      const selection = verifySelection(target, ['react-web'], true);
      assert.deepEqual(selection.submodules.map(sub => sub.path), ['submodules/web-app-web', 'submodules/agentic-workflow-signalr']);
      const modules = fs.readFileSync(path.join(target, '.gitmodules'), 'utf8');
      assert.match(modules, /web-app-web/);
      assert.match(modules, /agentic-workflow-signalr/);
      assert.doesNotMatch(modules, /web-app-(?:backend|mobile|desktop)/);
      assert.ok(fs.existsSync(path.join(target, 'submodules/web-app-web/.git')));
      assert.ok(fs.existsSync(path.join(target, 'submodules/agentic-workflow-signalr/.git')));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });

  it('replaces {{PACKAGE_PREFIX}} from --domain in generated mobile architecture', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory domain-'));
    try {
      await runInit('family-app', { target, domain: 'apps4life.net', technologies: 'flutter-mobile', skipSkills: true, skipSubmodules: true, noGit: true, yes: true });
      const mobileArch = fs.readFileSync(path.join(target, '.agents', 'architectures', 'flutter-mobile.md'), 'utf8');
      assert.match(mobileArch, /net\.apps4life\.family-app\/attestation/);
      assert.doesNotMatch(mobileArch, /Software Factory/i);
    } finally { fs.rmSync(target, { recursive: true, force: true }); }
  });
});
