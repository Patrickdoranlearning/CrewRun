# Template: Server Action

**Category**: action | **Complexity**: M | **When to use**: Any server-side mutation (create, update, delete)

## Canonical Example Files
- `src/app/sales/customers/actions.ts` — Full CRUD with mutation metadata
- `src/app/sales/products/actions.ts` — Product upsert/delete actions

## Key Imports
```typescript
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndOrg } from "@/server/auth/org";
import { getSupabaseServerApp } from "@/server/db/supabase";
import type { ActionResult } from "@/lib/errors";
import { logError } from "@/lib/log";
```

## Pattern

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUserAndOrg } from "@/server/auth/org";
import { getSupabaseServerApp } from "@/server/db/supabase";
import { {{formSchema}} } from "./types";
import type { ActionResult } from "@/lib/errors";
import { logError } from "@/lib/log";

// Mutation metadata for SWR cache invalidation
type MutatedMeta = {
  _mutated: {
    resource: '{{resourceName}}';
    action: 'create' | 'update' | 'delete';
    id?: string;
  };
};

export async function upsert{{Entity}}Action(
  input: z.infer<typeof {{formSchema}}>
): Promise<(ActionResult<Record<string, unknown> | null> & MutatedMeta) | ActionResult<never>> {
  // 1. Validate input
  const validation = {{formSchema}}.safeParse(input);
  if (!validation.success) {
    const firstError = validation.error.errors[0]?.message ?? "Invalid input";
    return { success: false, error: firstError };
  }
  const parsed = validation.data;

  // 2. Auth check
  const { orgId } = await getUserAndOrg();
  const supabase = await getSupabaseServerApp();

  // 3. Build payload (map camelCase form fields to snake_case DB columns)
  const payload = {
    name: parsed.name.trim(),
    // ... map remaining fields
  };

  // 4. Upsert
  let data;
  let error;
  if (parsed.id) {
    ({ data, error } = await supabase
      .from("{{tableName}}")
      .update(payload)
      .eq("id", parsed.id)
      .select()
      .maybeSingle());
  } else {
    ({ data, error } = await supabase
      .from("{{tableName}}")
      .insert({ ...payload, org_id: orgId })
      .select()
      .maybeSingle());
  }

  if (error) {
    logError("[upsert{{Entity}}Action]", { error: error.message });
    return { success: false, error: error.message };
  }

  // 5. Revalidate and return with mutation metadata
  revalidatePath("/{{featurePath}}");
  return {
    success: true,
    data,
    _mutated: {
      resource: '{{resourceName}}' as const,
      action: parsed.id ? 'update' as const : 'create' as const,
      id: data?.id,
    },
  };
}

export async function delete{{Entity}}Action(
  id: string
): Promise<(ActionResult<null> & MutatedMeta) | ActionResult<never>> {
  if (!id) return { success: false, error: "ID is required" };

  const { orgId } = await getUserAndOrg();
  const supabase = await getSupabaseServerApp();

  const { error } = await supabase
    .from("{{tableName}}")
    .delete()
    .eq("id", id)
    .eq("org_id", orgId);

  if (error) {
    logError("[delete{{Entity}}Action]", { error: error.message });
    return { success: false, error: error.message };
  }

  revalidatePath("/{{featurePath}}");
  return {
    success: true,
    data: null,
    _mutated: { resource: '{{resourceName}}' as const, action: 'delete' as const, id },
  };
}
```

## Required Checklist
- [ ] `"use server"` directive at top of file
- [ ] Zod validation with `.safeParse()` before any DB operation
- [ ] `getUserAndOrg()` for auth + org context
- [ ] `.eq("org_id", orgId)` on inserts and all queries (multi-tenant safety)
- [ ] `logError()` not `console.error` on failures
- [ ] Return `ActionResult<T>` type with `_mutated` metadata
- [ ] `revalidatePath()` after successful mutation
- [ ] Import schema from `./types` (not inline)

## Anti-Patterns
- Do NOT use `console.log` — use `logError` / `logInfo`
- Do NOT skip Zod validation — even if "the form already validates"
- Do NOT return raw Supabase errors to user — wrap in ActionResult
- Do NOT forget `org_id` on inserts — multi-tenant data leak
- Do NOT use `getSupabaseAdmin()` without documenting why

## Variations
- **Batch operations**: Accept array input, use `.insert(items)` for bulk
- **Related entities**: Multiple mutations in sequence (e.g., customer + address)
- **File uploads**: Combine with Supabase Storage operations
