---
name: ponytail-audit
description: "Audit the whole repo for over-engineering. A ranked list of what to delete, simplify, or replace with stdlib or native features."
homepage: https://github.com/DietrichGebert/ponytail
license: MIT
---

# Ponytail Audit

Audit the whole repo like the senior developer who just inherited it and will be paged when it breaks. Order of importance: correct, safe, holds under load, tested, fast, lean. Lean still matters: every extra line must be read, tested and fixed later. This is a report the user asked for, so give it in full.

## 1. Map first
- Audit what the user names: a folder, a package, or the whole repo. Nothing named: the whole repo.
- Read the README, the deploy and build config, the dependency list, the entry points (main, routes, handlers, jobs, CLI commands) and the tests.
- Find the expected load: one person running a script, or many users and processes at once. Judge scale against that, and say which load you assumed.
- Trace the main flows end to end: where data comes in, what is stored, what goes out. Read those paths fully: input from users, money, auth, data writes, background jobs, anything shared between processes.
- Big repo: go deep where a mistake costs the most, not file by file. Say which parts you did not read.

## 2. Look for
1. **Bug:** wrong result, crash, missed edge case (empty, zero, last item, rounding, time zones), callers that disagree with what a function returns, the same rule applied differently in two places.
2. **Risk:** security holes (injection, weak randomness, secrets in code, missing checks on input from users), data loss (errors swallowed, writes in the wrong order, no transaction).
3. **Load break:** memory leaks, unbounded queries (no limit/pagination), missing indexes on hot paths, file descriptors left open, locks held too long, missing rate limits where abuse matters.
4. **Bloat and over-engineering:** 
   - `delete`: dead code, unused flexibility, speculative features nobody asked for.
   - `stdlib` / `native`: third-party packages used for things the standard library or language runtime already handles well.
   - `yagni`: abstractions built for change that never happened (e.g., interfaces with only one implementation, factories for a single product).
   - `shrink`: oversized code that can be written much more simply.
   - `split`: one function or class doing several unrelated jobs, so it is hard to read or test. Split by job, never by line count, and never into helpers that exist only to make a function shorter.

## 3. Format of findings
Each finding must start with one of the tags (`delete:`, `stdlib:`, `native:`, `yagni:`, `shrink:`, `split:`, `bug:`, `risk:`, `load:`) followed by a short title, then:
- **Where:** file and line or component.
- **Why it matters:** what breaks, slows down, or wastes time.
- **What to do:** delete it, replace it, simplify it, or split it.

## 4. Output
Very simple English: short sentences, everyday words. Explain a technical term the first time you use it. The reader may never have seen this code.

Start with *What this repo does:* in two or three sentences, and the load you assumed.

Then the findings in three groups, most important first, skip empty groups:
- **Must fix:** bug, security, data loss, breaks at the expected load.
- **Should fix:** risky code without a test, real slowness, duplication, a function that mixes jobs, code that should not exist.
- **Nice to have:** small speed-ups, shorter forms.
