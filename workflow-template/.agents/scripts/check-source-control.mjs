import { spawnSync } from 'node:child_process';

let pending = false;
function check(label, args) {
  const result = spawnSync('git', args, {
    encoding: 'utf8', timeout: 15000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o ConnectTimeout=10' },
  });
  const ok = result.status === 0 && Boolean(result.stdout?.trim());
  console.log(`${ok ? 'OK' : 'PENDING'}: ${label}`);
  if (!ok) pending = true;
  return ok;
}
check('Git commit identity', ['var', 'GIT_AUTHOR_IDENT']);
if (check('origin remote configured', ['remote', 'get-url', 'origin'])) {
  // Empty repositories can return no refs, so check the exit status directly.
  const result = spawnSync('git', ['ls-remote', 'origin'], {
    stdio: 'ignore', timeout: 15000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o ConnectTimeout=10' },
  });
  console.log(`${result.status === 0 ? 'OK' : 'PENDING'}: Git remote read access`);
  pending ||= result.status !== 0;
  const push = spawnSync('git', ['push', '--dry-run', 'origin', 'HEAD'], {
    stdio: 'ignore', timeout: 15000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o ConnectTimeout=10' },
  });
  console.log(`${push.status === 0 ? 'OK' : 'PENDING'}: Git push dry run (branch policies still apply)`);
  pending ||= push.status !== 0;
}
console.log('MCP: verify sign-in and repository creation/write tools in each client; see .agents/source-control.md.');
process.exitCode = pending ? 1 : 0;
