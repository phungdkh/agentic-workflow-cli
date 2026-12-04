import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInit } from '../lib/init.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TEMPLATE = path.join(ROOT, 'workflow-template');

describe('New Subagents, Ponytail Plugin, Security Audit & Workflow Gates', () => {
  it('includes web-dev and security-auditor subagents', () => {
    for (const agent of ['web-dev.md', 'security-auditor.md']) {
      const p = path.join(TEMPLATE, '.agents', 'agents', agent);
      assert.equal(fs.existsSync(p), true, `Missing ${agent}`);
    }
  });

  it('bundles ponytail plugin and security-audit skill', () => {
    assert.equal(fs.existsSync(path.join(TEMPLATE, '.agents', 'plugins', 'ponytail', 'plugin.json')), true);
    assert.equal(fs.existsSync(path.join(TEMPLATE, '.agents', 'skills', 'security-audit', 'SKILL.md')), true);
  });

  it('includes Step 0 workflow selection and specs/plans/implements directories', () => {
    const agentsMd = fs.readFileSync(path.join(TEMPLATE, 'AGENTS.md'), 'utf8');
    assert.match(agentsMd, /Step 0: Workflow Selection/);
    assert.match(agentsMd, /web-dev/);
    assert.match(agentsMd, /security-auditor/);
    assert.match(agentsMd, /ponytail/);
    for (const dir of ['specs', 'plans', 'implements']) {
      assert.equal(fs.existsSync(path.join(TEMPLATE, dir, '.gitkeep')), true, `Missing ${dir}/.gitkeep`);
    }
  });

  it('scaffolds new agents and workflow dirs with placeholders replaced', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'Software Factory-enhanced-'));
    try {
      await runInit('goat-pulse', {
        target: tmpDir,
        skipSkills: true,
        skipSubmodules: true,
        noGit: true,
        technologies: 'dotnet-api,flutter-mobile,flutter-desktop,react-web',
        yes: true,
      });
      const secAuditor = fs.readFileSync(path.join(tmpDir, '.agents', 'agents', 'security-auditor.md'), 'utf8');
      assert.match(secAuditor, /goat-pulse-backend/);
      assert.doesNotMatch(secAuditor, /\{\{APP_NAME\}\}/);
      assert.equal(fs.existsSync(path.join(tmpDir, 'specs', '.gitkeep')), true);
      assert.equal(fs.existsSync(path.join(tmpDir, 'sync.cs')), false);
      const syncScript = fs.readFileSync(path.join(tmpDir, 'sync.mjs'), 'utf8');
      assert.match(syncScript, /GoatPulse/);
      assert.doesNotMatch(syncScript, /\{\{APP_|WhoisGoat/i);
      assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'plugins', 'ponytail', 'plugin.json')), true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('handles optional impeccable and codegraph flags gracefully', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'Software Factory-tools-'));
    const previousPath = process.env.PATH;
    // Exercise unavailable tools without installing packages or contacting services.
    const mockBin = path.join(tmpDir, 'mock-bin');
    fs.mkdirSync(mockBin);
    for (const tool of ['npx', 'npm', 'codegraph']) {
      const windows = process.platform === 'win32';
      fs.writeFileSync(path.join(mockBin, tool + (windows ? '.cmd' : '')),
        windows ? '@exit /b 1\r\n' : '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    }
    process.env.PATH = mockBin + path.delimiter + previousPath;
    try {
      await runInit('tools-app', {
        target: tmpDir,
        skipSkills: true,
        skipSubmodules: true,
        noGit: true,
        technologies: 'dotnet-api,flutter-mobile,flutter-desktop,react-web',
        yes: true,
        impeccable: true,
        codegraph: true,
      });
      assert.equal(fs.existsSync(path.join(tmpDir, 'AGENTS.md')), true);
    } finally {
      process.env.PATH = previousPath;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
