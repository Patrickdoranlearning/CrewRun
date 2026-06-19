---
name: auth-patterns
description: Canonical authentication patterns for API routes and server actions. Use when writing any API route handler, server action, or server-side function that accesses user data. Shows the required getUserAndOrg() pattern.
user-invocable: false
---

# Auth Patterns — Every Route Needs Auth

Every API route and server action MUST call `getUserAndOrg()` before any data operation. No exceptions.

## Server Action Pattern

```typescript
"use server";

import { getUserAndOrg } from "@/server/auth/org";
import type { ActionResult } from "@/lib/errors";
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";
export async function createOrder(input: OrderInput): Promise<ActionResult<Order>> {
  try {
    const { user, orgId, supabase } = await getUserAndOrg();
    // getUserAndOrg() throws "Unauthenticated" if no user session
    // supabase client is RLS-enforced — scoped to user's permissions

    const validation = OrderSchema.safeParse(input);
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0].message };
    }

    const { data, error } = await supabase
      .from("orders")
      .insert({ ...validation.data, org_id: orgId })
      .select()
      .single();

    if (error) {
      logError("[orders:create]", { error: error.message, orgId });
      return { success: false, error: error.message };
    }

    revalidatePath("/orders");
    return { success: true, data };
  } catch (e) {
    logError("[orders:create]", { error: toMessage(e) });
    return { success: false, error: toMessage(e) };
  }
}
// NOTE: Legacy code may use `error instanceof Error ? error.message : String(error)`
// instead of `toMessage(e)`. New code should always use `toMessage(e)` from `@/lib/errors`.
```

## API Route Pattern

```typescript
import { NextResponse } from "next/server";
import { getUserAndOrg } from "@/server/auth/org";
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";

export async function GET(req: Request) {
  try {
    const { user, orgId, supabase } = await getUserAndOrg();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("org_id", orgId);

    if (error) throw error;

    return NextResponse.json({ ok: true, data });
  } catch (e) {
    logError("[api:orders:GET]", { error: toMessage(e) });
    const status = toMessage(e) === "Unauthenticated" ? 401 : 500;
    return NextResponse.json({ ok: false, error: toMessage(e) }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const { user, orgId, supabase } = await getUserAndOrg();

    const body = await req.json();
    const validation = OrderSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { ok: false, error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("orders")
      .insert({ ...validation.data, org_id: orgId })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ ok: true, data });
  } catch (e) {
    logError("[api:orders:POST]", { error: toMessage(e) });
    const status = toMessage(e) === "Unauthenticated" ? 401 : 500;
    return NextResponse.json({ ok: false, error: toMessage(e) }, { status });
  }
}
```

## Auth Functions Reference

All in `src/server/auth/org.ts`:

| Function | Returns | When to Use |
|----------|---------|-------------|
| `getUserAndOrg()` | `{ user, orgId, supabase }` | **99% of cases** — standard RLS-enforced client |
| `getUserAndOrgAdmin()` | `{ user, orgId, supabase }` | Bypasses RLS — document why, security review required |
| `getActiveOrgId()` | `orgId` | When you already have a supabase client |

## NEVER

- Skip auth on any route handler or server action
- Trust client-provided `user_id` or `org_id`
- Use `getSupabaseAdmin()` without `getUserAndOrg()` first
- Return raw error messages that might leak auth internals
- Use `console.log` or `console.error` — use `logError`/`logInfo` from `@/lib/log`
