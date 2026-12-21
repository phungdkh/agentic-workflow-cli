import path from 'node:path';
import { repositoryUrl } from './source-control.js';

export const TECHNOLOGIES = [
  { id: 'dotnet-api', label: '.NET API', agent: 'backend-dev', architecture: 'dotnet-api.md', suffix: 'backend', repoOption: 'backendRepo' },
  { id: 'flutter-mobile', label: 'Flutter mobile (iOS/Android)', agent: 'mobile-dev', architecture: 'flutter-mobile.md', suffix: 'mobile', repoOption: 'mobileRepo' },
  { id: 'tauri-desktop', label: 'Tauri desktop (Rust)', agent: 'desktop-app-dev', architecture: 'tauri-desktop.md', suffix: 'desktop', repoOption: 'desktopRepo' },
  { id: 'react-web', label: 'React web (Vite or Next.js)', agent: 'web-dev', architecture: 'react-web.md', suffix: 'web', repoOption: 'webRepo' },
];

export const SHARED_AGENTS = ['business-analyst', 'security-auditor', 'marketing-specialist', 'product-marketing'];

export function parseTechnologies(value) {
  const ids = (Array.isArray(value) ? value : String(value ?? '').split(','))
    .map(id => id.trim().toLowerCase());
  if (!ids.length || ids.some(id => !TECHNOLOGIES.some(tech => tech.id === id))) {
    throw new Error(`Select technologies using --technologies <list>. Supported: ${TECHNOLOGIES.map(tech => tech.id).join(', ')}.`);
  }
  return TECHNOLOGIES.filter(tech => ids.includes(tech.id));
}

export function createTechnologySelection(technologies, signalr, appName, options) {
  const agents = [...SHARED_AGENTS, ...technologies.map(tech => tech.agent)];
  if (signalr && !agents.includes('backend-dev')) agents.push('backend-dev');
  const architectures = technologies.map(tech => tech.architecture);
  if (signalr && !architectures.includes('dotnet-api.md')) architectures.push('dotnet-api.md');
  const submodules = technologies.map(tech => ({
    name: tech.label,
    path: `submodules/${appName}-${tech.suffix}`,
    url: options[tech.repoOption] || (options.sourceControl ? repositoryUrl(`${appName}-${tech.suffix}`, options.sourceControl) : `git@github.com:your-org/${appName}-${tech.suffix}.git`),
  }));
  if (signalr) submodules.push({
    name: 'Shared SignalR',
    path: 'submodules/Software Factory-signalr',
    url: options.signalrRepo || (options.sourceControl ? repositoryUrl('Software Factory-signalr', options.sourceControl) : 'git@github.com:your-org/Software Factory-signalr.git'),
  });
  return { technologies: technologies.map(tech => tech.id), signalr, agents, architectures, submodules };
}

export function includeTechnologyFile(relativePath, selection) {
  const relative = relativePath.split(path.sep).join('/');
  const role = relative.match(/^(?:\.agents\/agents\/(.+)\.md|\.codex\/agents\/(.+)\.toml)$/);
  if (role) return selection.agents.includes(role[1] || role[2]);
  if (relative.startsWith('.agents/architectures/')) return selection.architectures.includes(path.basename(relative));
  return true;
}

// Conditional documentation keeps generated routing aligned with installed roles.
export function selectTechnologyContent(content, selection) {
  const enabled = new Set([...selection.technologies, ...(selection.signalr ? ['signalr'] : [])]);
  if (selection.agents.includes('backend-dev')) enabled.add('backend');
  const active = [true];
  return content.split('\n').filter(line => {
    const start = line.trim().match(/^<!-- if:([a-z-]+) -->$/);
    if (start) { active.push(active.at(-1) && enabled.has(start[1])); return false; }
    if (line.trim() === '<!-- endif -->') { active.pop(); return false; }
    return active.at(-1);
  }).join('\n');
}
