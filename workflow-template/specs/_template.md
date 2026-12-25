# Spec: <Feature Title>

- **Feature slug:** `<feature-name>`
- **Status:** Draft — awaiting `[GATE 1]` approval
- **Scope:** `<affected submodules, e.g. submodules/app-backend, submodules/app-mobile>`

## 1. Objective

Describe the problem, user value, and measurable outcome in a short numbered list.

## 2. Contracts & Data Model

### 2.1 Backend / API (if applicable)

- Data model / migration changes
- Endpoints table (`Method & Route | Changes | Auth/Access`)
- Error codes & idempotency rules

### 2.2 Client / UI (if applicable)

- Affected screens/components and state transitions (idle, loading, success, error, empty)
- Localization keys / terminology rules
- Responsive, orientation, accessibility, and tooltip expectations

### 2.3 Real-Time / Shared Contracts (if applicable)

- Events, DTOs, and versioned payloads

## 3. Edge Cases & Failure Modes

- Duplicate / concurrent / retry requests
- Offline, timeout, partial API failure
- Backward compatibility with existing data
- Permission / role / auth boundaries

## 4. Acceptance Criteria

- **AC1:** ...
- **AC2:** ...
- **AC3:** Automated build, lint/analyze, and tests pass for every modified submodule with zero errors.
