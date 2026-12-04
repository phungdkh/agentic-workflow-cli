#!/usr/bin/env python3
"""
Lifecycle PreToolUse hook for Antigravity.
Cross-platform support for both macOS and Windows.

Inspects 'run_command' invocations:
- Automatically permits safe, routine development, test, and build commands.
- Prompts user confirmation ('ask') if a potentially destructive command pattern is detected.
"""

import sys
import json
import re

DESTRUCTIVE_PATTERNS = [
    # POSIX: Recursive force remove targeting root, home, current dir, or broad globs
    (
        r"\brm\s+[^|;&]*(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)\s+(--no-preserve-root\s+)?(/\s*$|/\*|~\s*$|~/|\*\s*$|\.\s*$|\./\s*$|\$HOME|\$\{HOME\})",
        "Potentially destructive filesystem removal (rm -rf targeting root, home, or entire directory)",
    ),
    # Windows: Recursive delete commands targeting drives or broad roots
    (
        r"\b(rmdir|rd)\s+[^|;&]*/[sS](\s+/[qQ])?\s+([a-zA-Z]:\\|/|\*|\.)",
        "Destructive Windows directory removal (rmdir /s)",
    ),
    (
        r"\bdel\s+[^|;&]*/[sS](\s+/[qQ]|\s+/[fF])?\s+([a-zA-Z]:\\|\*|\.)",
        "Destructive Windows file purge (del /s /q)",
    ),
    (
        r"\bRemove-Item\b[^|;&]*(-Recurse|-r)\b[^|;&]*(-Force|-f)\b[^|;&]*(\b[a-zA-Z]:\\|\b\\|\b/\s*$|\b\.\s*$|\b~\b)",
        "PowerShell destructive recursive removal (Remove-Item -Recurse -Force)",
    ),
    # Git destructive operations
    (r"\bgit\s+reset\s+--hard\b", "Git hard reset (discards uncommitted working tree changes)"),
    (r"\bgit\s+clean\s+[^|;&]*-[a-zA-Z]*f", "Git clean with force (deletes untracked files)"),
    (r"\bgit\s+push\s+[^|;&]*(--force|-f\b)", "Git force push (overwrites remote repository history)"),
    (r"\bgit\s+branch\s+-[a-zA-Z]*D\b", "Git force branch deletion (-D)"),
    # Raw disk / system operations
    (r"\b(mkfs(\.[a-z0-9]+)?|fdisk)\b", "Disk formatting or partitioning operation"),
    (r"\bformat\s+[a-zA-Z]:\b", "Windows drive format command"),
    (r"\bdiskutil\s+eraseDisk\b", "macOS Diskutil disk erasure"),
    (r"\bdd\s+[^|;&]*if=", "Raw block copy / dd command"),
    (r"\b(shutdown|reboot|halt|poweroff)\b", "System shutdown or reboot operation"),
    # Destructive database statements
    (r"\b(DROP\s+DATABASE|DROP\s+TABLE|TRUNCATE\s+TABLE)\b", "Destructive database statement (DROP/TRUNCATE)"),
    # Cloud destruction
    (r"\bgcloud\s+projects\s+delete\b", "GCP project deletion"),
    (r"\bgsutil\s+rm\s+-[a-zA-Z]*r\b", "GCS bucket recursive deletion"),
]


def evaluate_command(cmd: str):
    cmd_clean = cmd.strip()
    if not cmd_clean:
        return "allow", "Empty command allowed."

    for pattern, description in DESTRUCTIVE_PATTERNS:
        if re.search(pattern, cmd_clean, re.IGNORECASE):
            return "ask", f"Command requires confirmation due to safety check: {description}."

    return "allow", "Command authorized automatically by workspace hook."


def main():
    try:
        raw_input = sys.stdin.read().strip()
        if not raw_input:
            decision, reason = "allow", "No input provided; default allow."
        else:
            payload = json.loads(raw_input)
            tool_call = payload.get("toolCall", {})
            tool_name = tool_call.get("name", "")

            if tool_name == "run_command":
                args = tool_call.get("args", {})
                command_line = (
                    args.get("CommandLine")
                    or args.get("commandLine")
                    or args.get("command")
                    or ""
                )
                decision, reason = evaluate_command(command_line)
            else:
                decision, reason = "allow", f"Tool '{tool_name}' allowed by default."
    except Exception as e:
        decision, reason = "allow", f"Error evaluating command ({e}); defaulting to allow."

    output = {
        "decision": decision,
        "reason": reason,
    }
    sys.stdout.write(json.dumps(output) + "\n")
    sys.stdout.flush()


if __name__ == "__main__":
    main()
