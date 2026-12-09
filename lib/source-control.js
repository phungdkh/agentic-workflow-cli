import fs from 'node:fs';
import path from 'node:path';

export const SOURCE_SERVERS = ['github', 'azure-devops', 'gitlab', 'bitbucket', 'other'];

export function sourceControlSettings(options = {}) {
  const server = String(options.sourceServer || 'github').trim().toLowerCase();
  if (!SOURCE_SERVERS.includes(server)) throw new Error('--source-server must be one of: ' + SOURCE_SERVERS.join(', '));
  const owner = String(options.sourceOwner || 'your-org').trim();
  const project = String(options.sourceProject || 'your-project').trim();
  if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(owner) || !/^[\w .-]+$/.test(project)) {
    throw new Error('Source owner/project contains unsupported characters.');
  }
  if (server === 'azure-devops' && (!options.sourceOwner || owner.includes('/'))) {
    throw new Error('Azure DevOps requires --source-owner <organization> (without a URL).');
  }
  let url = options.mcpUrl || ({
    github: 'https://api.githubcopilot.com/mcp/',
    gitlab: 'https://gitlab.com/api/v4/mcp',
    bitbucket: 'https://mcp.atlassian.com/v2/mcp',
  })[server];
  if (server === 'other' && !url) throw new Error('Other source servers require --mcp-url <https-url>. Supply component repository URLs explicitly.');
  if (url) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error('--mcp-url must be an HTTPS URL without credentials, query parameters, or a fragment.');
    }
    url = parsed.href;
  }
  return { server, owner, project, mcp: url ? { type: 'http', url } : {
    type: 'stdio', command: 'npx', args: ['-y', '@azure-devops/mcp', owner],
  } };
}

export function repositoryUrl(name, source) {
  const repo = encodeURIComponent(name);
  if (source.server === 'azure-devops') return `git@ssh.dev.azure.com:v3/${source.owner}/${encodeURIComponent(source.project)}/${repo}`;
  if (source.server === 'other') return '';
  const host = source.server === 'gitlab' ? new URL(source.mcp.url).hostname : source.server === 'bitbucket' ? 'bitbucket.org' : 'github.com';
  return `git@${host}:${source.owner}/${repo}.git`;
}

export function writeSourceControl(target, source) {
  const name = 'source-control';
  const writes = [];
  for (const [relative, key] of [['.mcp.json', 'mcpServers'], ['.vscode/mcp.json', 'servers']]) {
    const file = path.join(target, relative);
    const config = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    config[key] ||= {};
    const server = source.server === 'github' ? { ...source.mcp, headers: {
      Authorization: relative === '.mcp.json' ? 'Bearer ${GITHUB_MCP_TOKEN}' : 'Bearer ${env:GITHUB_MCP_TOKEN}',
    } } : source.mcp;
    if (config[key][name] && JSON.stringify(config[key][name]) !== JSON.stringify(server)) {
      throw new Error(`Existing ${relative} has a different source-control MCP server. Resolve it before reinitializing.`);
    }
    config[key][name] = server;
    writes.push([file, JSON.stringify(config, null, 2) + '\n']);
  }
  const codexFile = path.join(target, '.codex/config.toml');
  const existing = fs.existsSync(codexFile) ? fs.readFileSync(codexFile, 'utf8') : '';
  const toml = '[mcp_servers.source-control]\n' + (source.mcp.url
    ? `url = ${JSON.stringify(source.mcp.url)}\n` + (source.server === 'github' ? 'bearer_token_env_var = "GITHUB_MCP_TOKEN"\n' : '')
    : `command = "npx"\nargs = ${JSON.stringify(source.mcp.args)}\n`);
  if (/\[mcp_servers[.\s]/.test(existing) && existing.includes('source-control') && !existing.includes(toml)) {
    throw new Error('Existing .codex/config.toml has a different source-control MCP configuration.');
  }
  if (!existing.includes(toml)) writes.push([codexFile, existing + '\n' + toml]);
  for (const [file, content] of writes) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  const login = source.server === 'github'
    ? 'GitHub MCP: set GITHUB_MCP_TOKEN in the environment before starting each client. Use a GitHub token with the required repository permissions; do not write the token into workspace files.\n'
    : source.mcp.url
    ? 'Codex: run `codex mcp login source-control` from this trusted workspace.\n'
    : 'Azure DevOps: install Node.js 20+, then start the MCP server in your client; the first tool call opens Microsoft sign-in.\n';
  const provider = {
    github: 'GitHub: use `gh auth login` and `gh auth setup-git` for HTTPS, or configure an SSH key for the suggested SSH URLs. Grant repository creation and Contents write access, including organization approval when required.',
    'azure-devops': 'Azure DevOps: grant Create repository and Contribute in the target project. Configure an Azure DevOps SSH key or Git Credential Manager separately. Use `az repos create` if repository creation is unavailable through MCP.',
    gitlab: 'GitLab: enable MCP access for the group/instance and authorize the client using OAuth. Use `glab auth login` for CLI/API operations and configure an SSH key for Git. Repository creation may require `glab repo create`; GitLab MCP tools vary by instance.',
    bitbucket: 'Bitbucket: authorize Atlassian MCP for the correct linked workspace. Grant repository creation and write permissions. Configure an SSH key separately. Use the Bitbucket REST API if repository creation is unavailable through MCP.',
    other: 'Custom provider: authorize your configured MCP endpoint and grant repository creation/write access. Supply explicit Git URLs and configure your provider’s Git credentials.',
  }[source.server];
  const guide = `# Source control setup\n\nProvider: ${source.server}\nNamespace: ${source.owner}\nProject: ${source.project}\n\n${login}\nClaude Code: open this workspace, approve its MCP configuration, then use \`/mcp\` to authenticate.\nVS Code / GitHub Copilot: trust this workspace, run **MCP: List Servers**, start **source-control**, and complete sign-in.\n\n${provider}\n\nKeep tokens in the client credential store or environment, never in tracked configuration. MCP sign-in does not configure Git credentials or grant account permissions.\n\n## Verify before development\n\nRun \`node .agents/scripts/check-source-control.mjs\` from the workspace (or a component repository) to check commit identity and Git remote access.\nIn each client, use source-control MCP to list repositories in the selected namespace. Confirm that repository creation and write tools are available and that your account has the required permissions. A successful listing proves read access only.\nUse the provider CLI/API when its MCP server lacks repository creation. After creating an authorized repository, set its Git remote and rerun the check. Repository creation is not performed by init.\n\nCommit and push authorized development changes using Git. A dry-run push checks transport access but cannot guarantee branch policy acceptance; only an actual authorized push establishes that.\n\nReferences: [GitHub](https://github.com/github/github-mcp-server), [Azure DevOps](https://github.com/microsoft/azure-devops-mcp), [GitLab](https://docs.gitlab.com/user/model_context_protocol/mcp_server/), [Bitbucket](https://support.atlassian.com/bitbucket-cloud/docs/connect-your-ai-coding-tools-to-bitbucket-cloud/).\n`;
  fs.writeFileSync(path.join(target, '.agents/source-control.md'), guide);
  fs.writeFileSync(path.join(target, '.agents/source-control.json'), JSON.stringify({ server: source.server, owner: source.owner, project: source.project, authentication: 'pending-client-sign-in' }, null, 2) + '\n');
  console.log('  MCP configured for Codex, Claude Code, and VS Code. Authentication/remote write permissions pending verification.');
  console.log(login.trim());
  console.log(provider);
  console.log('  See .agents/source-control.md; run node .agents/scripts/check-source-control.mjs to check Git access.');
}
