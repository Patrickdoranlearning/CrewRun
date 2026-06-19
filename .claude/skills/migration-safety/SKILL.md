---
name: migration-safety
description: Pre-apply migration validation checklist. Run before applying database migrations to verify safety, RLS policies, rollback plan, and org_id coverage.
disable-model-invocation: true
user-invocable: true
---

# Migration Safety — Pre-Apply Validation

Run this checklist before applying any Supabase migration. It validates RLS coverage, destructive operation safety, and multi-tenancy compliance.

## Step 1: Find the Migration

```
Glob: "supabase/migrations/*.sql" → Find the latest (or specified) migration file
Read the full migration SQL
```

## Step 2: Validate Each Item

### RLS on New Tables (CRITICAL)
For every `CREATE TABLE` in the migration:
- [ ] `ALTER TABLE [name] ENABLE ROW LEVEL SECURITY;` is present
- [ ] SELECT policy exists: `CREATE POLICY "..." ON [name] FOR SELECT USING (...)`
- [ ] INSERT policy exists: `CREATE POLICY "..." ON [name] FOR INSERT WITH CHECK (...)`
- [ ] UPDATE policy exists (if table is updatable)
- [ ] DELETE policy exists (if table supports deletes)
- [ ] All policies reference `public.get_user_org_id()` or equivalent org check

### org_id Column (CRITICAL for business tables)
- [ ] New business tables have `org_id UUID NOT NULL REFERENCES organizations(id)`
- [ ] `org_id` has an index: `CREATE INDEX idx_[table]_org_id ON [table](org_id)`
- [ ] Foreign key columns have indexes

### Destructive Operations (BLOCK if unsafe)
- [ ] No `DROP TABLE` without documented justification
- [ ] No `DELETE FROM` without WHERE clause
- [ ] No `TRUNCATE` on production tables
- [ ] No `ALTER TABLE ... DROP COLUMN` without confirming no dependent code
- [ ] No `ALTER TYPE` that could lose data (e.g., narrowing varchar)

Flag any destructive operation for human approval before proceeding.

### Data Integrity
- [ ] `updated_at` trigger exists for new tables: `CREATE TRIGGER set_updated_at ...`
- [ ] `created_at TIMESTAMPTZ DEFAULT now()` on new tables
- [ ] Foreign key constraints are appropriate (CASCADE vs RESTRICT)
- [ ] No hardcoded UUIDs or IDs in data migrations (use subqueries)
- [ ] Default values are sensible

### Function/RPC Safety
- [ ] New functions use `SECURITY DEFINER` only when necessary (prefer `SECURITY INVOKER`)
- [ ] `SECURITY DEFINER` functions set `search_path = public` to prevent injection
- [ ] Functions that bypass RLS document why

### Type Changes
- [ ] Enum additions are additive (new values only, no removes)
- [ ] Column type changes preserve existing data
- [ ] NOT NULL additions have DEFAULT values or a data migration step

## Step 3: Report

```markdown
## Migration Safety Report

**File**: [migration filename]
**Date**: [date]
**Verdict**: SAFE / NEEDS REVIEW / BLOCKED

### Checklist Results
- RLS: [PASS/FAIL — details]
- org_id: [PASS/FAIL — details]
- Destructive ops: [NONE/FLAGGED — details]
- Data integrity: [PASS/FAIL — details]
- Functions: [PASS/FAIL — details]

### Issues Found
1. [Issue with specific line reference]

### Recommendation
[Apply / Apply with caution / Block until fixed]
```
