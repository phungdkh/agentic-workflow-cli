# Plan: <Feature Title>

- **Feature slug:** `<feature-name>`
- **Spec:** [<feature-name>.md](../specs/<feature-name>.md)
- **Status:** Draft — awaiting `[GATE 2]` approval

## 1. Submodule Breakdown & Execution Sequence

1. **<First submodule / agent>** — lock contracts & migrations first.
2. **<Next submodule / agent>** — integrate against approved contracts.
3. **Automated verification** — run build, analyze/lint, and tests for each modified submodule.
4. **Implementation report** — record summary in `implements/<feature-name>.md` and request `[GATE 3]`.

## 2. File Inventory

| Submodule / File | Planned Change |
| --- | --- |
| `<path/to/file>` | <concise summary of change> |

## 3. Verification Steps

- List exact build, migration, code-gen, analyze/lint, and test commands per affected submodule.

## 4. Risks & Notes

- Rollback / migration safety notes
- Existing test keys or contracts to preserve
- Out-of-scope items intentionally skipped
