---
name: pre-ship-checklist
description: Comprehensive pre-ship feature validation checklist. Run before marking a feature complete, before merging, or before deploying. Checks type safety, auth, logging, templates, and build health.
disable-model-invocation: true
user-invocable: true
---

# Pre-Ship Checklist

Run this before shipping any feature. Validates type safety, auth coverage, logging discipline, template compliance, and build health.

## Step 1: Identify Changed Files

Changed files (auto-injected):
!`git diff --name-only HEAD~5`

Staged files:
!`git diff --cached --name-only`

Collect all changed/new `.ts` and `.tsx` files from above for scanning.

## Step 2: Type Safety Scan

```
Grep: ": any" in changed files → count instances
Grep: "as any" in changed files → count instances
```

- **Target**: Zero `any` types in changed files
- If any found: list each with file:line and suggest replacement (see `.claude/skills/type-safety/`)
- `as unknown as Type` with a justification comment is acceptable

## Step 3: Auth Verification

For each new/modified file in `src/app/api/**/route.ts`:
```
Grep: "getUserAndOrg" in the file
```
- Must appear before any data operation
- Flag any route without auth as CRITICAL

For each new/modified server action (`"use server"`):
```
Grep: "getUserAndOrg" in the file
```
- Must be called at the start of every exported function

## Step 4: Logging Discipline

```
Grep: "console\.(log|error|warn)" in changed files → count instances
```

- **Target**: Zero console.log/error/warn in production code
- Replace with `logError`/`logInfo`/`logWarning` from `@/lib/log`
- Exception: Files in `src/lib/log.ts` itself

## Step 5: Error Handling

For each async function in changed files:
- [ ] try/catch wraps async operations
- [ ] `.error` is checked on Supabase queries
- [ ] Server actions return `ActionResult<T>`
- [ ] User-facing error messages are helpful (not raw stack traces)

## Step 6: Template Compliance

```
Read: .claude/templates/CATALOG.md
```

For each new component/page/dialog:
- [ ] Matches an existing template pattern
- [ ] Uses UI components from `@/ui/templates` where applicable (DataPage, DialogForm, etc.)
- [ ] Follows canonical imports from `.claude/templates/SHARED-UTILITIES.md`

## Step 7: Loading & Empty States

For each new data-fetching component:
- [ ] Loading state exists (skeleton, spinner, or Suspense boundary)
- [ ] Empty state exists ("No items found" or EmptyState component)
- [ ] Error state exists (toast or inline error message)

## Step 8: Build Health

```bash
npm run typecheck    # Must pass with zero errors
npm run lint         # Must pass (warnings acceptable for existing code only)
```

## Step 9: Report

```markdown
## Pre-Ship Report

**Feature**: [name]
**Date**: [date]
**Verdict**: READY / NEEDS FIXES / BLOCKED

### Results
| Check | Status | Details |
|-------|--------|---------|
| Type safety | PASS/FAIL | [X any types found] |
| Auth coverage | PASS/FAIL | [X routes without auth] |
| Logging | PASS/FAIL | [X console.log instances] |
| Error handling | PASS/FAIL | [details] |
| Template compliance | PASS/FAIL | [details] |
| Loading/empty states | PASS/FAIL | [details] |
| TypeScript build | PASS/FAIL | [error count] |
| ESLint | PASS/FAIL | [warning count] |

### Issues to Fix
1. [file:line — issue — fix]

### Ready to Ship?
[Yes / No — fix issues above first]
```
