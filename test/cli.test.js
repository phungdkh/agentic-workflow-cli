import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  toKebabCase,
  toPascalCase,
  toTitleCase,
  replacePlaceholders,
} from '../lib/utils.js';
import { runInit } from '../lib/init.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

describe('Case Converters & Template Replacer', () => {
  it('converts to kebab-case correctly', () => {
    assert.equal(toKebabCase('My Application'), 'my-application');
    assert.equal(toKebabCase('my_app_name'), 'my-app-name');
    assert.equal(toKebabCase('MyAppName'), 'my-app-name');
    assert.equal(toKebabCase('--trivia-game--'), 'trivia-game');
  });

  it('converts to PascalCase correctly', () => {
    assert.equal(toPascalCase('my-app'), 'MyApp');
    assert.equal(toPascalCase('trivia_game'), 'TriviaGame');
    assert.equal(toPascalCase('arena'), 'Arena');
  });

  it('converts to TitleCase correctly', () => {
    assert.equal(toTitleCase('my-app'), 'My App');
    assert.equal(toTitleCase('trivia_game'), 'Trivia Game');
  });

  it('replaces all template placeholders', () => {
    const template = 'Name: {{APP_NAME}} / {{APP_NAME_PASCAL}} / {{APP_NAME_DISPLAY}} / {{APP_DESCRIPTION}}';
    const replaced = replacePlaceholders(template, {
      appName: 'trivia-app',
      appNamePascal: 'TriviaApp',
      displayName: 'Trivia App',
      description: 'Trivia application description.',
    });
    assert.equal(
      replaced,
      'Name: trivia-app / TriviaApp / Trivia App / Trivia application description.'
    );
  });
});

describe('Cross-Platform Line Endings & Executables', () => {
  const lfFiles = [
    'bin/software-factory',
    'bin/software-factory.js',
    'init-agent-workflow.sh',
    'workflow-template/.agents/scripts/command_guard.cjs',
    'workflow-template/.agents/scripts/command_guard.py',
  ];

  for (const relativePath of lfFiles) {
    it(`${relativePath} must not contain Windows CRLF carriage returns`, () => {
      const fullPath = path.join(ROOT, relativePath);
      assert.ok(fs.existsSync(fullPath), `File should exist: ${relativePath}`);
      const content = fs.readFileSync(fullPath);
      const hasCR = content.includes(0x0d);
      assert.equal(hasCR, false, `${relativePath} must use LF (not CRLF) for cross-platform execution`);
    });
  }

  it('bin/software-factory.js has valid Node shebang on first line', () => {
    const content = fs.readFileSync(path.join(ROOT, 'bin/software-factory.js'), 'utf8');
    assert.ok(content.startsWith('#!/usr/bin/env node\n'), 'Must start with #!/usr/bin/env node');
  });

  it('bin/software-factory has valid POSIX sh shebang on first line', () => {
    const content = fs.readFileSync(path.join(ROOT, 'bin/software-factory'), 'utf8');
    assert.ok(content.startsWith('#!/usr/bin/env sh\n'), 'Must start with #!/usr/bin/env sh');
  });

  it('init-agent-workflow.sh has valid bash shebang on first line', () => {
    const content = fs.readFileSync(path.join(ROOT, 'init-agent-workflow.sh'), 'utf8');
    assert.ok(content.startsWith('#!/usr/bin/env bash\n'), 'Must start with #!/usr/bin/env bash');
  });
});

describe('Command Guard Cross-Platform Safety Hook', () => {
  const guardPath = path.join(ROOT, 'workflow-template/.agents/scripts/command_guard.cjs');

  it('command_guard.cjs parses and blocks destructive POSIX commands', () => {
    const input = JSON.stringify({
      toolCall: {
        name: 'run_command',
        args: { CommandLine: 'rm -rf /' },
      },
    });

    const output = execFileSync(process.execPath, [guardPath], {
      input,
      encoding: 'utf8',
    });
    const result = JSON.parse(output.trim());
    assert.equal(result.decision, 'ask');
  });

  it('command_guard.cjs parses and blocks destructive Windows commands', () => {
    const input = JSON.stringify({
      toolCall: {
        name: 'run_command',
        args: { CommandLine: 'rmdir /s /q C:\\' },
      },
    });

    const output = execFileSync(process.execPath, [guardPath], {
      input,
      encoding: 'utf8',
    });
    const result = JSON.parse(output.trim());
    assert.equal(result.decision, 'ask');
  });

  it('command_guard.cjs allows safe standard development commands', () => {
    const input = JSON.stringify({
      toolCall: {
        name: 'run_command',
        args: { CommandLine: 'npm test && dotnet build && flutter test' },
      },
    });

    const output = execFileSync(process.execPath, [guardPath], {
      input,
      encoding: 'utf8',
    });
    const result = JSON.parse(output.trim());
    assert.equal(result.decision, 'allow');
  });
});

describe('os-dev Subagent & Desktop Skill Templates', () => {
  it('defines os-dev subagent and references it in AGENTS.md', () => {
    const osDevPath = path.join(ROOT, 'workflow-template/.agents/agents/os-dev.md');
    const agentsMdPath = path.join(ROOT, 'workflow-template/AGENTS.md');
    assert.ok(fs.existsSync(osDevPath), 'os-dev.md template should exist');

    const osDev = fs.readFileSync(osDevPath, 'utf8');
    const agentsMd = fs.readFileSync(agentsMdPath, 'utf8');

    assert.match(osDev, /^name:\s*os-dev$/m);
    assert.match(osDev, /submodules\/\{\{APP_NAME\}\}-desktop\//);
    assert.match(osDev, /flutter-desktop-macos-windows/);
    assert.match(agentsMd, /`os-dev`/);
    assert.match(agentsMd, /submodules\/\{\{APP_NAME\}\}-desktop/);
  });

  it('includes flutter-desktop-macos-windows skill with valid frontmatter and packaging reference', () => {
    const skillPath = path.join(ROOT, 'skills/flutter-desktop-macos-windows/SKILL.md');
    const refPath = path.join(ROOT, 'skills/flutter-desktop-macos-windows/references/macos-windows-packaging.md');
    assert.ok(fs.existsSync(skillPath), 'flutter-desktop-macos-windows/SKILL.md should exist');
    assert.ok(fs.existsSync(refPath), 'macos-windows-packaging.md reference should exist');

    const skill = fs.readFileSync(skillPath, 'utf8');
    assert.match(skill, /^---\r?\nname:\s*flutter-desktop-macos-windows\r?\ndescription:/);
  });

  it('scaffolds os-dev.md with placeholders replaced during runInit', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'Software Factory-init-'));
    try {
      await runInit('sample-desk', {
        target: tmpRoot,
        displayName: 'Sample Desk',
        skipSkills: true,
        skipSubmodules: true,
        yes: true,
      });

      const generatedOsDev = fs.readFileSync(
        path.join(tmpRoot, '.agents/agents/os-dev.md'),
        'utf8'
      );
      const generatedAgents = fs.readFileSync(path.join(tmpRoot, 'AGENTS.md'), 'utf8');

      assert.match(generatedOsDev, /SampleDesk desktop application/);
      assert.match(generatedOsDev, /submodules\/sample-desk-desktop\//);
      assert.equal(generatedOsDev.includes('{{APP_NAME}}'), false);
      assert.match(generatedAgents, /submodules\/sample-desk-desktop/);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe('Grilling Clarification Gate & Skills Configuration', () => {
  it('bundles grilling, grill-me, grill-with-docs, and domain-modeling skills', () => {
    const requiredFiles = [
      'skills/grilling/SKILL.md',
      'skills/grilling/LICENSE',
      'skills/grill-me/SKILL.md',
      'skills/grill-with-docs/SKILL.md',
      'skills/domain-modeling/SKILL.md',
      'skills/domain-modeling/GLOSSARY-FORMAT.md',
      'skills/domain-modeling/ADR-FORMAT.md',
    ];

    for (const rel of requiredFiles) {
      const fullPath = path.join(ROOT, rel);
      assert.ok(fs.existsSync(fullPath), `${rel} should exist`);
    }

    const grilling = fs.readFileSync(path.join(ROOT, 'skills/grilling/SKILL.md'), 'utf8');
    assert.match(grilling, /^---\r?\nname:\s*grilling\r?\ndescription:/);

    const grillMe = fs.readFileSync(path.join(ROOT, 'skills/grill-me/SKILL.md'), 'utf8');
    assert.match(grillMe, /grilling\/SKILL\.md/);
  });

  it('configures grilling clarification gate in root AGENTS.md, .agents/skills.json, and workflow templates', () => {
    const rootAgents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
    const skillsConfig = JSON.parse(
      fs.readFileSync(path.join(ROOT, '.agents/skills.json'), 'utf8')
    );
    const templateAgents = fs.readFileSync(
      path.join(ROOT, 'workflow-template/AGENTS.md'),
      'utf8'
    );
    const baAgent = fs.readFileSync(
      path.join(ROOT, 'workflow-template/.agents/agents/business-analyst.md'),
      'utf8'
    );

    assert.match(rootAgents, /Clarification Gate \(`grilling` First\)/);
    assert.deepEqual(skillsConfig.entries[0].include_only, [
      'grilling',
      'grill-me',
      'grill-with-docs',
      'domain-modeling',
    ]);
    assert.match(templateAgents, /Clarification Gate \(`grilling` First\)/);
    assert.match(templateAgents, /\.agents\/skills\/grilling\/SKILL\.md/);
    assert.match(baAgent, /\.agents\/skills\/grilling\/SKILL\.md/);
    assert.match(baAgent, /\.agents\/skills\/domain-modeling\/SKILL\.md/);
  });
});

describe('Git Submodule Repository Protocol (SSH)', () => {
  it('defaults all Git submodule repository URLs to SSH format (git@github.com:)', () => {
    const initJs = fs.readFileSync(path.join(ROOT, 'lib/init.js'), 'utf8');
    const initSh = fs.readFileSync(path.join(ROOT, 'init-agent-workflow.sh'), 'utf8');
    const initPs1 = fs.readFileSync(path.join(ROOT, 'init-agent-workflow.ps1'), 'utf8');
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

    assert.doesNotMatch(initJs, /https:\/\/github\.com\/your-org/);
    assert.doesNotMatch(initSh, /https:\/\/github\.com\/your-org/);
    assert.doesNotMatch(initPs1, /https:\/\/github\.com\/your-org/);
    assert.doesNotMatch(readme, /https:\/\/github\.com\/your-org/);

    assert.match(initJs, /git@github\.com:your-org\/\$\{appName\}-backend\.git/);
    assert.match(initJs, /git@github\.com:your-org\/\$\{appName\}-mobile\.git/);
    assert.match(initJs, /git@github\.com:your-org\/Software Factory-signalr\.git/);

    assert.match(initSh, /git@github\.com:your-org\/\$\{APP_NAME\}-backend\.git/);
    assert.match(initSh, /git@github\.com:your-org\/Software Factory-signalr\.git/);

    assert.match(initPs1, /git@github\.com:your-org\/\$AppName-backend\.git/);
    assert.match(initPs1, /git@github\.com:your-org\/Software Factory-signalr\.git/);
  });
});

describe('Target Directory Default (Root / Current Directory)', () => {
  it('defaults to current directory (.) when target is not specified', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'Software Factory-target-'));
    const prevCwd = process.cwd();
    try {
      process.chdir(tmpRoot);
      await runInit('desk-app', {
        displayName: 'Desk App',
        skipSkills: true,
        skipSubmodules: true,
        yes: true,
      });

      assert.ok(fs.existsSync(path.join(tmpRoot, 'AGENTS.md')), 'AGENTS.md should exist in root of current directory');
      assert.ok(fs.existsSync(path.join(tmpRoot, '.agents')), '.agents should exist in root of current directory');
      assert.equal(fs.existsSync(path.join(tmpRoot, 'desk-app-ai-agents')), false, 'Should not create a nested desk-app-ai-agents directory');
    } finally {
      process.chdir(prevCwd);
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
