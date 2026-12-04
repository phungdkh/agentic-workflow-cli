import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runInit } from '../lib/init.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TEMPLATE = path.join(ROOT, 'workflow-template');
const GUARD = path.join(TEMPLATE, '.agents/scripts/command_guard.cjs');

function verifyWorkspace(target) {
  const sync = fs.readFileSync(path.join(target, 'sync.mjs'), 'utf8');
  assert.match(sync, /CodexDemo/);
  assert.doesNotMatch(sync, /\{\{APP_|\r|^\uFEFF/);
  assert.match(execFileSync(process.execPath, [path.join(target, 'sync.mjs'), '--help'], { encoding: 'utf8' }), /Usage: node sync\.mjs/);
  const roles = fs.readdirSync(path.join(target, '.agents/agents'));
  for (const role of roles) {
    const toml = fs.readFileSync(path.join(target, '.codex/agents', role.replace('.md', '.toml')), 'utf8');
    // The generated TOML uses only basic strings; parse each value to verify escaping.
    const config = Object.fromEntries(toml.trim().split('\n').map((line) => {
      const [key, ...value] = line.split(' = ');
      return [key, JSON.parse(value.join(' = '))];
    }));
    assert.equal(config.name, role.replace('.md', ''));
    assert.ok(config.description);
    assert.ok(config.developer_instructions.includes(`.agents/agents/${role}`));
    assert.match(config.developer_instructions, /CodexDemo/);
    assert.doesNotMatch(toml, /\{\{APP_|\r|^\uFEFF/);
    assert.deepEqual(Object.keys(config).sort(), ['description', 'developer_instructions', 'name']);
  }
  const nested = path.join(target, 'nested directory');
  fs.mkdirSync(nested);
  const hooks = JSON.parse(fs.readFileSync(path.join(target, '.codex/hooks.json'), 'utf8'));
  const group = hooks.hooks.PreToolUse[0];
  assert.ok(new RegExp(group.matcher).test('Bash'));
  const output = execFileSync(group.hooks[0].command, {
    cwd: nested,
    shell: true,
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'git reset --hard' } }),
    encoding: 'utf8',
  });
  assert.equal(JSON.parse(output).hookSpecificOutput.permissionDecision, 'deny');
}

describe('Codex support', () => {
  it('adapts destructive and routine commands without auto-approving Codex calls', () => {
    for (const command of ['rm -rf /', 'rmdir /s /q C:\\', 'git reset --hard', 'npm test']) {
      const result = JSON.parse(execFileSync(process.execPath, [GUARD], {
        input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } }),
        encoding: 'utf8',
      }));
      if (command === 'npm test') assert.deepEqual(result, {});
      else assert.equal(result.hookSpecificOutput.permissionDecision, 'deny');
    }
  });

  it('configures this repository hook without model or permission overrides', () => {
    const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, '.codex/hooks.json'), 'utf8'));
    const command = hooks.hooks.PreToolUse[0].hooks[0].command;
    const output = execFileSync(command, {
      cwd: path.join(ROOT, 'lib'), shell: true, encoding: 'utf8',
      input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'git clean -fd' } }),
    });
    assert.equal(JSON.parse(output).hookSpecificOutput.permissionDecision, 'deny');
  });

  it('generates native roles and working hooks through the npm initializer', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'codex npm space-'));
    try {
      await runInit('codex-demo', { target, technologies: 'dotnet-api,flutter-mobile,flutter-desktop,react-web', skipSkills: true, skipSubmodules: true, yes: true });
      verifyWorkspace(target);
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  });

  const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
  const shells = [
    { name: 'PowerShell', executable: 'pwsh', args: ['-NoProfile', '-File', path.join(ROOT, 'init-agent-workflow.ps1'), '-AppName', 'codex-demo', '-SkipSkills', '-SkipSubmodules', '-Technologies', 'dotnet-api,flutter-mobile,flutter-desktop,react-web', '-Yes'], targetFlag: '-TargetDir' },
    { name: 'Bash', executable: bash, args: [path.join(ROOT, 'init-agent-workflow.sh').replaceAll('\\', '/'), 'codex-demo', '--skip-skills', '--skip-submodules', '--technologies', 'dotnet-api,flutter-mobile,flutter-desktop,react-web', '-y'], targetFlag: '--target' },
  ];
  for (const shell of shells) {
    const available = spawnSync(shell.executable, ['--version'], { stdio: 'ignore' }).status === 0;
    it(`generates native roles and working hooks through ${shell.name}`, { skip: !available }, () => {
      const target = fs.mkdtempSync(path.join(os.tmpdir(), 'codex shell space-'));
      try {
        execFileSync(shell.executable, [...shell.args, shell.targetFlag, target.replaceAll('\\', '/')], { cwd: ROOT, stdio: 'pipe' });
        verifyWorkspace(target);
      } finally {
        fs.rmSync(target, { recursive: true, force: true });
      }
    });
  }
});
