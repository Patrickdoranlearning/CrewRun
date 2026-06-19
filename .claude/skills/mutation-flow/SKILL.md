---
name: mutation-flow
description: Enforces the full mutation lifecycle from form submit through server action to UI refresh. Use when writing form submission handlers, onSubmit functions, handleSubmit callbacks, server action calls from client code, revalidatePath usage, or any create/update/delete flow. Prevents missing cache invalidation, missing toast feedback, and broken mutation chains.
user-invocable: false
---

# Mutation Flow — The Full Lifecycle

**Every mutation follows the same lifecycle: submit -> loading state -> call action -> handle result -> toast -> refresh.**

## Client-Side Mutation Handler (The Pattern)

```typescript
const [saving, setSaving] = useState(false);

async function handleSubmit(values: FormValues) {
  setSaving(true);                                    // 1. Show loading
  try {
    const result = await createOrder(values);         // 2. Call server action
    if (!result.success) {                            // 3. Handle error
      toast.error(result.error);
      return;
    }
    toast.success("Order created");                   // 4. Success feedback
    invalidateReferenceData();                        // 5. Refresh data
    onClose?.();                                      // 6. Close dialog/navigate
  } catch (e) {
    toast.error(e);                                   // Unexpected error
  } finally {
    setSaving(false);                                 // 7. Clear loading
  }
}
```

## Server Action Side (completes the chain)

```typescript
"use server";

import { getUserAndOrg } from "@/server/auth/org";
import type { ActionResult } from "@/lib/errors";
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";
import { revalidatePath } from "next/cache";

export async function createOrder(input: OrderInput): Promise<ActionResult<Order>> {
  try {
    const { orgId, supabase } = await getUserAndOrg();            // Auth
    const validation = OrderSchema.safeParse(input);              // Validate
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0].message };
    }

    const { data, error } = await supabase                       // DB operation
      .from("orders")
      .insert({ ...validation.data, org_id: orgId })
      .select()
      .single();

    if (error) {
      logError("[orders:create]", { error: error.message, orgId });
      return { success: false, error: error.message };
    }

    revalidatePath("/orders");                                    // Cache bust
    return { success: true, data };
  } catch (e) {
    logError("[orders:create]", { error: toMessage(e) });
    return { success: false, error: toMessage(e) };
  }
}
```

## Data Refresh Options

| Approach | When to Use | Import |
|----------|-------------|--------|
| `revalidatePath("/path")` | Server action — bust Next.js cache | `next/cache` |
| `invalidateReferenceData()` | Client — refresh shared reference data | `@/hooks/useReferenceData` |
| `router.refresh()` | Client — full page data refresh | `next/navigation` |
| `mutate(key)` | Client — refresh specific SWR cache | `swr` |

## Mutation Lifecycle Checklist

1. **Loading state**: `setSaving(true)` before calling the action
2. **Call action**: `const result = await serverAction(data)`
3. **Check success**: `if (!result.success)` — show error toast, return early
4. **Success toast**: `toast.success("Created successfully")`
5. **Refresh data**: `invalidateReferenceData()` or `router.refresh()`
6. **Clear loading**: `setSaving(false)` in `finally` block
7. **Close dialog**: `onClose?.()` or `setOpen(false)` after success

## NEVER

- Call a server action without wrapping in try/catch on the client
- Forget `revalidatePath` in the server action after a successful mutation
- Skip the loading state — users need visual feedback during async operations
- Forget to toast on success AND error — silent mutations confuse users
- Call `invalidateReferenceData()` before confirming the mutation succeeded
- Leave the submit button enabled during the mutation (pass `saving` prop / `disabled={saving}`)
