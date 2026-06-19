# Template: API Route

**Category**: route | **Complexity**: M | **When to use**: REST endpoint (GET/POST/PATCH/DELETE)

## Canonical Example Files
- `src/app/api/batches/[batchId]/route.ts` — GET + PATCH with Zod validation
- `src/app/api/labels/print-sale/route.ts` — POST for label printing

## Key Imports
```typescript
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserAndOrg } from "@/server/auth/org";
import { toMessage } from "@/lib/errors";
```

## Pattern

```typescript
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserAndOrg } from "@/server/auth/org";
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";

type Params = { params: Promise<{ {{entityId}}: string }> };

// =============================================================================
// GET — Fetch single entity
// =============================================================================

export async function GET(_req: Request, { params }: Params) {
  try {
    const { {{entityId}} } = await params;
    const { user, orgId, supabase } = await getUserAndOrg();

    const { data, error } = await supabase
      .from("{{tableName}}")
      .select("*")
      .eq("id", {{entityId}})
      .eq("org_id", orgId)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Not found" } },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, data }, { status: 200 });
  } catch (e) {
    logError("[GET {{routePath}}]", { error: toMessage(e) });
    return NextResponse.json(
      { ok: false, error: { code: "SERVER_ERROR", message: toMessage(e) } },
      { status: 500 }
    );
  }
}

// =============================================================================
// PATCH — Update entity
// =============================================================================

const PatchBody = z.object({
  name: z.string().min(1).optional(),
  // ... only updatable fields
}).strict();

export async function PATCH(req: Request, { params }: Params) {
  try {
    const { {{entityId}} } = await params;
    const body = PatchBody.parse(await req.json());
    const { user, orgId, supabase } = await getUserAndOrg();

    const { data, error } = await supabase
      .from("{{tableName}}")
      .update(body)
      .eq("id", {{entityId}})
      .eq("org_id", orgId)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ ok: true, data });
  } catch (e: unknown) {
    if (e && typeof e === "object" && "name" in e && e.name === "ZodError") {
      return NextResponse.json({ ok: false, error: toMessage(e) }, { status: 400 });
    }
    logError("[PATCH {{routePath}}]", { error: toMessage(e) });
    return NextResponse.json(
      { ok: false, error: { code: "SERVER_ERROR", message: toMessage(e) } },
      { status: 500 }
    );
  }
}

// =============================================================================
// DELETE — Remove entity
// =============================================================================

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { {{entityId}} } = await params;
    const { user, orgId, supabase } = await getUserAndOrg();

    const { error } = await supabase
      .from("{{tableName}}")
      .delete()
      .eq("id", {{entityId}})
      .eq("org_id", orgId);

    if (error) throw error;

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (e) {
    logError("[DELETE {{routePath}}]", { error: toMessage(e) });
    return NextResponse.json(
      { ok: false, error: { code: "SERVER_ERROR", message: toMessage(e) } },
      { status: 500 }
    );
  }
}
```

## Response Format

Always return consistent JSON:
```typescript
// Success
{ ok: true, data: { ... } }

// Error
{ ok: false, error: { code: "NOT_FOUND" | "VALIDATION_ERROR" | "SERVER_ERROR", message: "..." } }
```

## Required Checklist
- [ ] `export const runtime = "nodejs"` at top
- [ ] `getUserAndOrg()` for auth on every handler
- [ ] `.eq("org_id", orgId)` on all queries (multi-tenant safety)
- [ ] Zod validation on request bodies (`.parse()` or `.safeParse()`)
- [ ] `.strict()` on Zod schemas to reject unknown fields
- [ ] Try/catch wrapper on every handler
- [ ] Appropriate HTTP status codes (200, 400, 404, 500)
- [ ] `logError()` in catch blocks
- [ ] `await params` (Next.js 15 async params)

## Anti-Patterns
- Do NOT skip auth — every handler must call `getUserAndOrg()`
- Do NOT trust request body without Zod validation
- Do NOT return raw Supabase errors — wrap with `toMessage()`
- Do NOT forget `.eq("org_id", orgId)` — data leak across tenants
- Do NOT use `console.log` — use `logError`

## Variations
- **List endpoint** (no params): Use `GET` with query params for filtering
- **POST for actions**: For non-CRUD operations (e.g., printing, exporting)
- **Streaming**: Use `ReadableStream` for large responses
