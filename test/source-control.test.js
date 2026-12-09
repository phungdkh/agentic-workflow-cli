import { it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { sourceControlSettings, repositoryUrl, writeSourceControl } from '../lib/source-control.js';

it('selects provider endpoints and repository URL formats, rejecting incomplete or unsafe configuration', () => {
  const cases = [
    ['github', 'git@github.com:team/demo.git', 'https://api.githubcopilot.com/mcp/'],
    ['gitlab', 'git@gitlab.com:team/demo.git', 'https://gitlab.com/api/v4/mcp'],
    ['bitbucket', 'git@bitbucket.org:team/demo.git', 'https://mcp.atlassian.com/v2/mcp'],
    ['azure-devops', 'git@ssh.dev.azure.com:v3/team/My%20Project/demo', undefined],
  ];
  for (const [sourceServer, url, endpoint] of cases) {
    const source = sourceControlSettings({ sourceServer, sourceOwner: 'team', sourceProject: 'My Project' });
    assert.equal(repositoryUrl('demo', source), url);
    assert.equal(source.mcp.url, endpoint);
  }
  assert.throws(() => sourceControlSettings({ sourceServer: 'invalid' }), /--source-server/);
  assert.throws(() => sourceControlSettings({ sourceServer: 'azure-devops' }), /--source-owner/);
  assert.throws(() => sourceControlSettings({ sourceServer: 'other' }), /--mcp-url/);
  for (const mcpUrl of ['http://host/mcp', 'https://user:secret@host/mcp', 'https://host/mcp?token=secret']) {
    assert.throws(() => sourceControlSettings({ mcpUrl }));
  }
  const selfManaged = sourceControlSettings({ sourceServer: 'gitlab', sourceOwner: 'team/group', mcpUrl: 'https://git.example.com/api/v4/mcp' });
  assert.equal(repositoryUrl('demo', selfManaged), 'git@git.example.com:team/group/demo.git');
});

it('writes all three client formats without storing secrets and preserves unrelated settings on reruns', () => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-mcp-'));
  try {
    fs.mkdirSync(path.join(target, '.agents'));
    fs.mkdirSync(path.join(target, '.codex'));
    fs.writeFileSync(path.join(target, '.mcp.json'), JSON.stringify({ mcpServers: { existing: { type: 'http', url: 'https://example.com/mcp' } } }));
    fs.writeFileSync(path.join(target, '.codex/config.toml'), 'model = "existing-model"\n');
    const source = sourceControlSettings();
    writeSourceControl(target, source);
    writeSourceControl(target, source);
    const claude = JSON.parse(fs.readFileSync(path.join(target, '.mcp.json')));
    const vscode = JSON.parse(fs.readFileSync(path.join(target, '.vscode/mcp.json')));
    const codex = fs.readFileSync(path.join(target, '.codex/config.toml'), 'utf8');
    assert.ok(claude.mcpServers.existing);
    assert.equal(claude.mcpServers['source-control'].headers.Authorization, 'Bearer ${GITHUB_MCP_TOKEN}');
    assert.equal(vscode.servers['source-control'].headers.Authorization, 'Bearer ${env:GITHUB_MCP_TOKEN}');
    assert.match(codex, /model = "existing-model"/);
    assert.match(codex, /bearer_token_env_var = "GITHUB_MCP_TOKEN"/);
    assert.equal(codex.split('[mcp_servers.source-control]').length, 2);
    assert.throws(() => writeSourceControl(target, sourceControlSettings({ sourceServer: 'gitlab' })), /different/);
    assert.equal(fs.readFileSync(path.join(target, '.codex/config.toml'), 'utf8'), codex);
  } finally { fs.rmSync(target, { recursive: true, force: true }); }
});

it('checks local Git read and push access without modifying a remote', () => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-git-access-'));
  const checker = path.resolve('workflow-template/.agents/scripts/check-source-control.mjs');
  const git = args => execFileSync('git', args, { cwd: target, stdio: 'pipe' });
  try {
    const missing = spawnSync(process.execPath, [checker], { cwd: target, encoding: 'utf8' });
    assert.equal(missing.status, 1);
    assert.match(missing.stdout, /PENDING: origin/);
    git(['init', '-b', 'main']);
    git(['config', 'user.name', 'Test']);
    git(['config', 'user.email', 'test@example.com']);
    git(['commit', '--allow-empty', '-m', 'Initial']);
    git(['init', '--bare', 'remote.git']);
    git(['remote', 'add', 'origin', path.join(target, 'remote.git')]);
    const result = spawnSync(process.execPath, [checker], { cwd: target, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /OK: Git push dry run/);
    assert.equal(git(['ls-remote', 'origin']).toString().trim(), '');
  } finally { fs.rmSync(target, { recursive: true, force: true }); }
});

it('initializes each provider through the CLI with matching MCP and component settings', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-source-cli-'));
  try {
    for (const provider of ['github', 'azure-devops', 'gitlab', 'bitbucket', 'other']) {
      const target = path.join(temp, provider);
      execFileSync(process.execPath, ['bin/software-factory.js', 'init', 'demo', '--source-server', provider,
        '--source-owner', 'team', '--source-project', 'Demo', '--technologies', 'react-web', '--target', target,
        '--skip-skills', '--skip-submodules', '--no-git', '-y',
        ...(provider === 'other' ? ['--mcp-url', 'https://custom.example.com/mcp'] : [])], { stdio: 'pipe' });
      const metadata = JSON.parse(fs.readFileSync(path.join(target, '.agents/source-control.json')));
      assert.equal(metadata.server, provider);
      assert.equal(metadata.authentication, 'pending-client-sign-in');
      const claude = JSON.parse(fs.readFileSync(path.join(target, '.mcp.json'))).mcpServers['source-control'];
      if (provider === 'azure-devops') assert.deepEqual(claude.args, ['-y', '@azure-devops/mcp', 'team']);
      else assert.equal(claude.type, 'http');
      const stack = JSON.parse(fs.readFileSync(path.join(target, '.agents/technology-stack.json')));
      assert.equal(stack.submodules[0].url, repositoryUrl('demo-web', sourceControlSettings({ sourceServer: provider, sourceOwner: 'team', sourceProject: 'Demo', ...(provider === 'other' ? { mcpUrl: 'https://custom.example.com/mcp' } : {}) })));
    }
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});
