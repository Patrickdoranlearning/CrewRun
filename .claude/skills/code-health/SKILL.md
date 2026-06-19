---
name: code-health
description: Quick codebase health scan. Checks for any types, console.log usage, missing auth, and missing org_id filtering. Lighter than a full audit — run anytime to spot-check code quality.
disable-model-invocation: true
user-invocable: true
---

# Code Health — Quick Health Scorecard

A fast, lightweight health check. Run anytime to spot-check codebase quality without a full audit.

## Step 1: Scan for `any` Types

```
Grep: ": any" and "as any" in src/ — count instances per file
```

- Target: Zero in recently modified files
- Acceptable: `as unknown as Type` with justification comment

## Step 2: Scan for Console Statements

```
Grep: "console\.(log|error|warn)" in src/ — exclude src/lib/log.ts and src/server/utils/logger.ts
```

- Target: Zero in production code
- Replace with `logError`/`logInfo` from `@/lib/log` or `logger.module.*` from `@/server/utils/logger`

## Step 3: Auth Coverage

```
Grep: files in src/app/api/**/route.ts that do NOT contain "getUserAndOrg"
Grep: files in src/app/actions/*.ts that do NOT contain "getUserAndOrg"
```

- Every route handler and server action MUST call `getUserAndOrg()`
- Flag any missing auth as CRITICAL

## Step 4: org_id Filtering

```
Grep: .from(" in src/app/actions/ and src/app/api/ — check each query has .eq("org_id"
```

- Every business table query must include `.eq("org_id", orgId)`
- Exception: public lookup tables without org_id column

## Step 5: Dead Imports

```
Look for imported but unused variables in recently changed files
```

## Step 6: Report

```markdown
## Code Health Report

**Date**: [date]
**Score**: [X/5]

| Check | Count | Status |
|-------|-------|--------|
| `any` types | [N] | [PASS if 0, WARN if <5, FAIL if 5+] |
| `console.*` | [N] | [PASS if 0, WARN if <3, FAIL if 3+] |
| Missing auth | [N] | [PASS if 0, FAIL if any] |
| Missing org_id | [N] | [PASS if 0, FAIL if any] |
| Dead imports | [N] | [WARN if any] |

### Top Issues
1. [file:line — issue — severity]

### Quick Fixes
- [actionable fix suggestions]
```
