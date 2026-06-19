---
name: api-route-scaffold
description: Enforces canonical API route handler patterns including response envelope format, status code mapping, structured logging, and Zod validation. Use when writing any Next.js API route handler (route.ts), GET/POST/PATCH/DELETE handlers, or NextResponse code. Prevents inconsistent response formats and missing error handling.
user-invocable: false
---

# API Route Scaffold — Consistent Response Envelopes

**Every API route must use `ok()`/`fail()` from `@/server/utils/envelope` for response format, `getUserAndOrg()` for auth, and `logger.module.*` for structured logging.**

## GET Route (The Pattern)

```typescript
import { NextResponse } from "next/server";
import { getUserAndOrg } from "@/server/auth/org";
import { ok, fail } from "@/server/utils/envelope";
import { logger } from "@/server/utils/logger";
import { toMessage } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const { orgId, supabase } = await getUserAndOrg();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("org_id", orgId);

    if (error) throw error;

    return ok(data);
  } catch (e) {
    logger.api.error("GET /api/orders failed", e, { orgId });
    if (toMessage(e) === "Unauthenticated") return fail(401, "UNAUTHENTICATED", "Not authenticated");
    return fail(500, "INTERNAL", toMessage(e));
  }
}
```

## POST/PATCH Route with Zod Validation

```typescript
import { z } from "zod";
import { getUserAndOrg } from "@/server/auth/org";
import { ok, fail } from "@/server/utils/envelope";
import { logger } from "@/server/utils/logger";
import { toMessage } from "@/lib/errors";

const CreateOrderSchema = z.object({
  customer_id: z.string().uuid(),
  delivery_date: z.string().datetime(),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const { orgId, supabase } = await getUserAndOrg();

    const body = await req.json();
    const validation = CreateOrderSchema.safeParse(body);
    if (!validation.success) {
      return fail(400, "VALIDATION", validation.error.issues[0].message, validation.error.flatten());
    }

    const { data, error } = await supabase
      .from("orders")
      .insert({ ...validation.data, org_id: orgId })
      .select()
      .single();

    if (error) throw error;

    return ok(data, 201);
  } catch (e) {
    logger.api.error("POST /api/orders failed", e);
    if (toMessage(e) === "Unauthenticated") return fail(401, "UNAUTHENTICATED", "Not authenticated");
    return fail(500, "INTERNAL", toMessage(e));
  }
}
```

## Response Envelope Reference

```typescript
// Success: { ok: true, data: T }
ok(data)           // 200
ok(data, 201)      // 201 Created

// Error: { ok: false, error: { code: string, message: string, fields?: unknown } }
fail(400, "VALIDATION", "Invalid input")
fail(401, "UNAUTHENTICATED", "Not authenticated")
fail(403, "FORBIDDEN", "Access denied")
fail(404, "NOT_FOUND", "Order not found")
fail(500, "INTERNAL", "Something went wrong")
```

## Status Code Mapping

| Scenario | Status | Code |
|----------|--------|------|
| Auth failure (`Unauthenticated`) | 401 | `UNAUTHENTICATED` |
| Missing permission | 403 | `FORBIDDEN` |
| Zod validation failure | 400 | `VALIDATION` |
| Entity not found | 404 | `NOT_FOUND` |
| Supabase/internal error | 500 | `INTERNAL` |
| Conflict (duplicate, version mismatch) | 409 | `CONFLICT` |

## NEVER

- Use bare `NextResponse.json({ error: "..." })` — use `ok()`/`fail()` from `@/server/utils/envelope`
- Skip `getUserAndOrg()` auth check on any route handler
- Use `logError` from `@/lib/log` in API routes — use `logger.module.*` from `@/server/utils/logger`
- Return raw Supabase error messages or stack traces to the client
- Accept request body without Zod validation on POST/PATCH/DELETE routes
- Use `console.log`/`console.error` — use the structured logger
