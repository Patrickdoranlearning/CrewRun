---
name: rls-guard
description: Enforces Row Level Security patterns and org_id filtering for multi-tenant Supabase queries. Use whenever writing Supabase queries, server actions, API routes, or database operations. Prevents cross-org data leaks.
user-invocable: false
---

# RLS Guard — Multi-Tenancy Enforcement

Every query on a business table MUST include `org_id` filtering. Every INSERT MUST include `org_id` from the auth context. This is non-negotiable.

## The Pattern

```typescript
import { getUserAndOrg } from "@/server/auth/org";

// getUserAndOrg() returns:
// - user: authenticated Supabase User
// - orgId: the user's active organization ID
// - supabase: an RLS-enforced Supabase client
const { user, orgId, supabase } = await getUserAndOrg();
// Throws "Unauthenticated" if no user — no need for manual null checks
```

## Query Patterns

### SELECT — Always filter by org_id
```typescript
const { data, error } = await supabase
  .from("orders")
  .select("*, order_items(*)")
  .eq("org_id", orgId);

if (error) {
  logError("[orders:list]", { error: error.message });
  return { success: false, error: error.message };
}
```

### SELECT by ID — Use .single() + org_id
```typescript
const { data, error } = await supabase
  .from("orders")
  .select("*")
  .eq("id", orderId)
  .eq("org_id", orgId)    // NEVER skip this
  .single();              // Returns error if 0 or 2+ rows
```

### INSERT — Always include org_id
```typescript
const { data, error } = await supabase
  .from("orders")
  .insert({ ...payload, org_id: orgId })
  .select()               // Get the created row back
  .single();
```

### UPDATE/DELETE — Always scope to org_id
```typescript
const { data, error } = await supabase
  .from("orders")
  .update(payload)
  .eq("id", orderId)
  .eq("org_id", orgId);   // Prevents cross-org modification
```

## NEVER

- Trust client-provided `org_id` — always use `orgId` from `getUserAndOrg()`
- Skip `.eq("org_id", orgId)` even though RLS "should" catch it — defense in depth
- Use `getSupabaseAdmin()` without calling `getUserAndOrg()` first — must verify identity
- Return raw Supabase error messages to the client — may leak schema details

## When getUserAndOrgAdmin() Is Needed

Only for operations that genuinely need to bypass RLS (cross-org admin reports, user management). Must:
1. Call `getUserAndOrg()` first to verify identity
2. Document WHY admin access is needed in a comment
3. Be reviewed by security-auditor

## Verification

After writing a query, scan your code for `.from("` calls. Every one should have a corresponding `.eq("org_id"` — except for:
- Public lookup tables (sizes, colors, etc.) that have no org_id column
- Admin-only operations documented with justification
