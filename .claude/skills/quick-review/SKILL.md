---
name: quick-review
description: Fast review of staged and unstaged git changes. Reads each changed file and checks against skill rules (type safety, auth, RLS, error handling, form patterns). Use before committing to catch issues early.
disable-model-invocation: true
user-invocable: true
---

# Quick Review — Review Uncommitted Changes

Fast review of your current changes against HortiTrack's skill rules. Run before committing.

## Step 1: Identify Changed Files

```
Bash: git diff --name-only          # Unstaged changes
Bash: git diff --cached --name-only # Staged changes
```

Collect all `.ts` and `.tsx` files from both lists.

## Step 2: Read Each Changed File

For each changed file, read the full contents and check against these rules:

### Type Safety
- [ ] No `: any` types
- [ ] No `as any` casts (use `as unknown as Type` if absolutely needed)
- [ ] Catch blocks use `toMessage(e)` or typed error handling

### Auth (for route.ts and server actions)
- [ ] `getUserAndOrg()` called before any data operation
- [ ] No trust of client-provided `user_id` or `org_id`

### RLS / org_id
- [ ] Every `.from()` query includes `.eq("org_id", orgId)`
- [ ] Every INSERT includes `org_id: orgId` in payload

### Error Handling
- [ ] Every async function has try/catch
- [ ] Every Supabase query checks `.error`
- [ ] No `console.log/error/warn` — use structured logging
- [ ] No silently swallowed errors in catch blocks

### Form Components (if applicable)
- [ ] Uses react-hook-form + zodResolver
- [ ] Uses shadcn/ui Form components
- [ ] Has `saving` prop / disabled state on submit button
- [ ] Has defaultValues as named constant

### Page Components (if applicable)
- [ ] Wrapped in `<PageFrame moduleKey="...">`
- [ ] Has loading, error, and empty states
- [ ] Refreshes data after mutations

### API Routes (if applicable)
- [ ] Uses `ok()`/`fail()` from `@/server/utils/envelope`
- [ ] Uses `logger.module.*` for logging
- [ ] Validates request body with Zod

## Step 3: Report

```markdown
## Quick Review Report

**Date**: [date]
**Files reviewed**: [N]
**Verdict**: CLEAN / HAS ISSUES

### Findings
| # | File | Line | Issue | Severity |
|---|------|------|-------|----------|
| 1 | [file] | [line] | [issue] | [CRITICAL/WARNING/INFO] |

### Summary
- [X] critical issues
- [Y] warnings
- [Z] info items

### Recommended Fixes
1. [file:line — what to fix]
```
