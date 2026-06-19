---
name: supabase-patterns
description: Supabase query patterns including error handling, .single() usage, proper typing, and structured logging. Use when writing any Supabase database query, insert, update, or delete operation.
user-invocable: false
---

# Supabase Patterns — Query Safety

## Always Handle `.error`

```typescript
// GOOD — check error before using data
const { data, error } = await supabase
  .from("orders")
  .select("*")
  .eq("org_id", orgId);

if (error) {
  logError("[orders:list]", { error: error.message });
  return { success: false, error: error.message };
}
// data is guaranteed non-null here

// BAD — ignoring error
const { data } = await supabase.from("orders").select("*");
// data could be null if there was an error!
```

## Use `.single()` for ID Lookups

```typescript
// Fetching by ID — use .single()
const { data, error } = await supabase
  .from("orders")
  .select("*")
  .eq("id", orderId)
  .eq("org_id", orgId)
  .single();               // Returns error if 0 or 2+ rows — this is what you want

// Use .maybeSingle() when 0 rows is acceptable
const { data, error } = await supabase
  .from("settings")
  .select("*")
  .eq("org_id", orgId)
  .eq("key", settingKey)
  .maybeSingle();          // Returns null (not error) if 0 rows
```

## INSERT Always Needs org_id + .select()

```typescript
const { data, error } = await supabase
  .from("orders")
  .insert({ ...payload, org_id: orgId })
  .select()                // Always .select() to get the created row back
  .single();               // Single row returned

if (error) {
  logError("[orders:create]", { error: error.message });
  return { success: false, error: error.message };
}
```

## UPDATE Scoped to org_id

```typescript
const { data, error } = await supabase
  .from("orders")
  .update({ status: "confirmed" })
  .eq("id", orderId)
  .eq("org_id", orgId)    // ALWAYS scope updates
  .select()
  .single();
```

## DELETE Scoped to org_id

```typescript
const { error } = await supabase
  .from("order_items")
  .delete()
  .eq("id", itemId)
  .eq("org_id", orgId);   // ALWAYS scope deletes
```

## Structured Logging — Not console.log

```typescript
// BAD
console.log("Order created:", data);
console.error("Failed:", error);

// GOOD
import { logError, logInfo, logWarning } from "@/lib/log";

logInfo("[orders:create]", { orderId: data.id, orgId });
logError("[orders:create]", { error: error.message, orderId });
logWarning("[orders:create]", { message: "Duplicate detected", orderId });
```

## ActionResult Return Pattern

Server actions must return `ActionResult<T>`:

```typescript
import type { ActionResult } from "@/lib/errors";
import { toMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";

export async function updateOrder(id: string, input: OrderInput): Promise<ActionResult<Order>> {
  try {
    const { orgId, supabase } = await getUserAndOrg();

    const { data, error } = await supabase
      .from("orders")
      .update(input)
      .eq("id", id)
      .eq("org_id", orgId)
      .select()
      .single();

    if (error) {
      logError("[orders:update]", { error: error.message });
      return { success: false, error: error.message };
    }

    revalidatePath("/orders");
    return { success: true, data };
  } catch (e) {
    logError("[orders:update]", { error: toMessage(e) });
    return { success: false, error: toMessage(e) };
  }
}
```

## Batch Operations

For multiple inserts, use array + `.select()`:

```typescript
const rows = items.map((item) => ({
  ...item,
  order_id: orderId,
  org_id: orgId,
}));

const { data, error } = await supabase
  .from("order_items")
  .insert(rows)
  .select();

if (error) {
  logError("[order-items:bulk-insert]", { error: error.message, count: rows.length });
  return { success: false, error: error.message };
}
```

## Key Rules

1. **Every `.from()` call** must have its `.error` checked
2. **Every business table query** must include `.eq("org_id", orgId)`
3. **Every INSERT** must include `org_id: orgId` in the payload
4. **Use `.single()`** when expecting exactly one row (ID lookups)
5. **Use `.maybeSingle()`** when 0 rows is valid (upsert checks, optional settings)
6. **Always `.select()`** after INSERT/UPDATE to get the result back (exception: bulk event-logging inserts where you don't need the result)
7. **Never `console.log`** — use `logError`/`logInfo`/`logWarning` from `@/lib/log`
8. **Return `ActionResult<T>`** from server actions
9. **Use Supabase generated types** for insert/update data — never `Record<string, unknown>`. Import from `Database['public']['Tables']['table_name']['Insert']` or `['Update']`

---

## Required GRANTs on New Tables

If you're writing a migration that creates a table, RLS + policies are **not enough**. Every new table also needs table-level GRANTs, or Postgres will reject the query with `permission denied for table <name>` **before RLS is ever evaluated** — your policies never run, your `.error` handler fires, and the bug looks like a mysterious auth failure.

```sql
-- After CREATE TABLE, indexes, ENABLE RLS, and policies, always add:
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<table> TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<table> TO service_role;
```

**Cautionary tale**: `supabase/migrations/20260424100000_feed_logging.sql` created 5 tables with RLS + policies but omitted GRANTs. `createFeedTank` returned `permission denied for table feed_tanks` for every authenticated user. Fix migration: `20260424101000_feed_logging_grants.sql`.

**Positive example**: `supabase/migrations/20251211100000_attribute_options_grants.sql` — canonical GRANT block pattern.

See `.claude/agents/data-engineer.md` → "Required Order for Every New-Table Migration" for the full 6-step template (CREATE → indexes → RLS → policies → **GRANTs** → comments/views).
