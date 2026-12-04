#!/usr/bin/env node
'use strict';

/**
 * Lifecycle PreToolUse hook for Antigravity and Codex (Node.js runtime).
 * Cross-platform support for both macOS and Windows.
 *
 * Inspects 'run_command' invocations:
 * - Automatically permits safe, routine development, test, and build commands.
 * - Prompts user confirmation ('ask') if a potentially destructive command pattern is detected.
 */

const fs = require('node:fs');

const DESTRUCTIVE_PATTERNS = [
  // POSIX: Recursive force remove targeting root, home, current dir, or broad globs
  {
    regex: /\brm\s+[^|;&]*(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)\s+(--no-preserve-root\s+)?(\/\s*$|\/\*|~\s*$|~\/|\*\s*$|\.\s*$|\.\/\s*$|\$HOME|\$\{HOME\})/i,
    desc: 'Potentially destructive filesystem removal (rm -rf targeting root, home, or entire directory)',
  },
  // Windows: Recursive delete commands targeting drives or broad roots
  {
    regex: /\b(rmdir|rd)\s+[^|;&]*\/[sS](\s+\/[qQ])?\s+([a-zA-Z]:\\|\/|\*|\.)/i,
    desc: 'Destructive Windows directory removal (rmdir /s)',
  },
  {
    regex: /\bdel\s+[^|;&]*\/[sS](\s+\/[qQ]|\s+\/[fF])?\s+([a-zA-Z]:\\|\*|\.)/i,
    desc: 'Destructive Windows file purge (del /s /q)',
  },
  {
    regex: /\bRemove-Item\b[^|;&]*(-Recurse|-r)\b[^|;&]*(-Force|-f)\b[^|;&]*(\b[a-zA-Z]:\\|\b\\|\b\/\s*$|\b\.\s*$|\b~\b)/i,
    desc: 'PowerShell destructive recursive removal (Remove-Item -Recurse -Force)',
  },
  // Git destructive operations
  {
    regex: /\bgit\s+reset\s+--hard\b/i,
    desc: 'Git hard reset (discards uncommitted working tree changes)',
  },
  {
    regex: /\bgit\s+clean\s+[^|;&]*-[a-zA-Z]*f/i,
    desc: 'Git clean with force (deletes untracked files)',
  },
  {
    regex: /\bgit\s+push\s+[^|;&]*(--force|-f\b)/i,
    desc: 'Git force push (overwrites remote repository history)',
  },
  {
    regex: /\bgit\s+branch\s+-[a-zA-Z]*D\b/i,
    desc: 'Git force branch deletion (-D)',
  },
  // Raw disk / system operations
  {
    regex: /\b(mkfs(\.[a-z0-9]+)?|fdisk)\b/i,
    desc: 'Disk formatting or partitioning operation',
  },
  {
    regex: /\bformat\s+[a-zA-Z]:\b/i,
    desc: 'Windows drive format command',
  },
  {
    regex: /\bdiskutil\s+eraseDisk\b/i,
    desc: 'macOS Diskutil disk erasure',
  },
  {
    regex: /\bdd\s+[^|;&]*if=/i,
    desc: 'Raw block copy / dd command',
  },
  {
    regex: /\b(shutdown|reboot|halt|poweroff)\b/i,
    desc: 'System shutdown or reboot operation',
  },
  // Destructive database statements
  {
    regex: /\b(DROP\s+DATABASE|DROP\s+TABLE|TRUNCATE\s+TABLE)\b/i,
    desc: 'Destructive database statement (DROP/TRUNCATE)',
  },
  // Cloud destruction
  {
    regex: /\bgcloud\s+projects\s+delete\b/i,
    desc: 'GCP project deletion',
  },
  {
    regex: /\bgsutil\s+rm\s+-[a-zA-Z]*r\b/i,
    desc: 'GCS bucket recursive deletion',
  },
];

function evaluateCommand(cmd) {
  const cleanCmd = (cmd || '').trim();
  if (!cleanCmd) {
    return { decision: 'allow', reason: 'Empty command allowed.' };
  }

  for (const item of DESTRUCTIVE_PATTERNS) {
    if (item.regex.test(cleanCmd)) {
      return {
        decision: 'ask',
        reason: `Command requires confirmation due to safety check: ${item.desc}.`,
      };
    }
  }

  return { decision: 'allow', reason: 'Command authorized automatically by workspace hook.' };
}

function main() {
  let decision = 'allow';
  let reason = 'Command authorized automatically by workspace hook.';

  try {
    const rawInput = fs.readFileSync(0, 'utf8').trim();
    if (!rawInput) {
      decision = 'allow';
      reason = 'No input provided; default allow.';
    } else {
      const payload = JSON.parse(rawInput);
      if (payload.hook_event_name === 'PreToolUse') {
        // Codex does not support "ask". Deny destructive commands and leave
        // routine commands to the session's normal sandbox/approval policy.
        const evaluated = payload.tool_name === 'Bash'
          ? evaluateCommand(payload.tool_input?.command)
          : { decision: 'allow' };
        const output = evaluated.decision === 'ask'
          ? { hookSpecificOutput: {
              hookEventName: 'PreToolUse',
              permissionDecision: 'deny',
              permissionDecisionReason: evaluated.reason,
            } }
          : {};
        process.stdout.write(JSON.stringify(output) + '\n');
        return;
      }
      const toolCall = payload.toolCall || {};
      const toolName = toolCall.name || '';

      if (toolName === 'run_command') {
        const args = toolCall.args || {};
        const commandLine = args.CommandLine || args.commandLine || args.command || '';
        const evaluated = evaluateCommand(commandLine);
        decision = evaluated.decision;
        reason = evaluated.reason;
      } else {
        decision = 'allow';
        reason = `Tool '${toolName}' allowed by default.`;
      }
    }
  } catch (err) {
    decision = 'allow';
    reason = `Error evaluating command (${err.message}); defaulting to allow.`;
  }

  process.stdout.write(JSON.stringify({ decision, reason }) + '\n');
}

main();
