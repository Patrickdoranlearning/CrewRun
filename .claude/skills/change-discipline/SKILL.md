---
name: change-discipline
description: Enforces surgical editing, scope control, and regression prevention. Use when modifying any existing file — editing components, fixing bugs, updating actions, or refactoring code. Prevents accidental changes to unrelated code and protects confirmed fixes from being overwritten.
user-invocable: false
---

# Change Discipline — Surgical Edits, Zero Collateral Damage

**The rule: Only change what you were asked to change. Nothing else.**

## Tool Selection (CRITICAL)

```
MODIFYING an existing file → Use `Edit` tool (find-and-replace)
CREATING a new file        → Use `Write` tool (this is the only valid use)

NEVER use `Write` to update an existing file.
`Write` replaces the ENTIRE file. It silently destroys any code not in your new version.
```

## Before Editing Any File

```
1. Read `.claude/FIXED-REGISTRY.md`
2. Check if the file you're about to modify has any protected fixes
3. If yes → note the protected lines/patterns
4. Define your change scope: which specific lines/functions will you touch?
5. Proceed with Edit tool only
```

## Edit Rules

```typescript
// GOOD — Surgical edit targeting exactly the broken code
Edit({
  file_path: "src/actions/orders.ts",
  old_string: "const total = items.reduce((sum, i) => sum + i.price, 0)",
  new_string: "const total = items.reduce((sum, i) => sum + (i.price * i.quantity), 0)"
})

// BAD — Replacing the entire file to "fix" one line
Write({
  file_path: "src/actions/orders.ts",
  content: "... entire 200-line file rewritten from memory ..."
  // This destroys other fixes, changes formatting, removes imports
})
```

## Scope Lock Anti-Patterns

```
NEVER do these:
- Reformat/reindent code outside your change scope
- Reorder imports when you only needed to add one
- "Clean up" nearby code while fixing a bug
- Remove code that "looks unused" without explicit instruction
- Add comments/docstrings to functions you didn't change
- Change function signatures when you only need to fix the body
- Rename variables outside your change scope
```

## Post-Edit Verification (MANDATORY)

After EVERY edit, immediately:

```
1. Re-read the modified file
2. Confirm your intended change is present
3. Confirm no other lines changed
4. If the file has FIXED-REGISTRY entries → verify those patterns still exist
5. If anything else changed → you made an error. Fix it.
```

## Registering a Confirmed Fix

After a bug fix is confirmed working, add to `.claude/FIXED-REGISTRY.md`:

```markdown
### [Short description of the fix]
- **File**: `path/to/file.ts`
- **Lines**: ~42-55 (approximate range)
- **What was fixed**: What the bug was
- **What the fix looks like**: The key code that must be preserved
- **Date**: YYYY-MM-DD
- **Protected until**: permanent
```

## Decision Tree

```
Am I MODIFYING an existing file?
  YES → Use Edit tool
     → Did I check FIXED-REGISTRY.md?
        NO → Check it now
        YES → Proceed
     → Is my change in scope?
        NO → STOP. Don't make that change.
        YES → Make the edit
     → After edit: re-read file, verify no collateral damage
  NO → Am I CREATING a new file?
     YES → Use Write tool (this is fine)
     NO → Something is wrong
```
