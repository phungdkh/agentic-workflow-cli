# Software Factory CLI (`software-factory`)

This repository contains the `software-factory` CLI (`bin/`, `lib/`), cross-platform initializers (`init-agent-workflow.ps1`, `init-agent-workflow.sh`), parameterized workspace templates (`workflow-template/`), and the bundled skills suite (`skills/`).

## Clarification Gate (`grilling` First)

Before creating a plan, delegating to subagents, or modifying files on any feature, design, or ambiguous request:

1. **Gather Facts First**: Inspect the relevant repo files (`bin/`, `lib/`, `workflow-template/`, `skills/`, `test/`) so you never ask the user for facts you can look up directly.
2. **Grill Open Decisions**: Load and follow `skills/grilling/SKILL.md` (`grilling`) whenever the request has unresolved design decisions, unclear scope, or meaningful trade-offs:
   - Work the decision tree in **rounds**, asking only the current **frontier** (questions whose prerequisites are settled).
   - Format each question with `❓ **Q1** - **<title>**: ...` and a `➡️ <recommended answer>` phrased so `"yes"` accepts it.
   - Wait for the user's confirmation before proceeding to the next step.
3. **Domain Docs (Optional)**: When domain terminology or hard-to-reverse architectural trade-offs surface, also apply `skills/domain-modeling/SKILL.md` (`grill-with-docs`).
4. **Skip Only When Unambiguous**: Explicit mechanical requests (e.g., running `npm test`, `git commit`/`push`, or exact single-location edits with no open branches) proceed immediately without grilling.

## Verification

- Run `npm test` after edits to verify CLI utilities, cross-platform LF/CRLF rules, command guard hooks, templates, and skills.

## Codex

- Start Codex at this repository root and follow this `AGENTS.md`.
- Source skills live under `skills/`; load the matching `SKILL.md` directly. The `.agents/skills.json` catalog belongs to the existing agent integration and is not Codex skill discovery configuration.
- Review and trust `.codex/hooks.json` to enable the shared Node.js command guard from `workflow-template/.agents/scripts/command_guard.cjs`. It denies known destructive shell patterns while preserving normal session permissions for routine commands.
- Keep model selection, sandbox permissions, and approval policy in the active Codex session or user configuration.
- Application-specific agents under `workflow-template/` are for generated workspaces; do not apply their submodule scopes to this CLI repository.
