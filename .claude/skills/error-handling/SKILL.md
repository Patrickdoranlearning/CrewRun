---
name: error-handling
description: Enforces consistent error handling, structured logging, and error message extraction patterns. Use when writing try/catch blocks, error logging, catch clauses, throw statements, or any error handling code in server actions, API routes, or client components. Prevents silent error swallowing and inconsistent logging.
user-invocable: false
---

# Error Handling — Consistent Patterns Everywhere

**Every catch block must log the error with structured context and never silently swallow failures.**

## Server Action Catch Block (The Pattern)

```typescript
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";

// GOOD — structured logging with toMessage
catch (e) {
  logError("[module:functionName]", { error: toMessage(e), entityId, orgId });
  return { success: false, error: toMessage(e) };
}

// BAD — manual instanceof check (legacy pattern, avoid in new code)
catch (error) {
  const msg = error instanceof Error ? error.message : String(error);
  console.error("Something failed", msg);
  return { success: false, error: msg };
}
```

> NOTE: Legacy code may use `error instanceof Error ? error.message : String(error)`. New code should always use `toMessage(e)` from `@/lib/errors`.

## API Route Catch Block

```typescript
import { logger } from "@/server/utils/logger";
import { toMessage } from "@/lib/errors";

// GOOD — use logger.module for API routes
catch (e) {
  logger.api.error("Failed to process request", e, { endpoint: "/api/orders", orgId });
  const status = toMessage(e) === "Unauthenticated" ? 401 : 500;
  return NextResponse.json({ ok: false, error: { code: "ERROR", message: toMessage(e) } }, { status });
}
```

## Client-Side Error Handling

```typescript
import { toast } from "@/lib/toast";

// GOOD — toast.error handles all error types automatically
try {
  const result = await createOrder(formData);
  if (!result.success) {
    toast.error(result.error);
    return;
  }
  toast.success("Order created");
} catch (e) {
  toast.error(e);  // toast.error accepts Error, string, or unknown
}
```

## Bulk Operations — Never Silently Swallow

```typescript
// GOOD — log partial failures
const results = await Promise.allSettled(items.map(processItem));
const failures = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
if (failures.length > 0) {
  logError("[module:bulkOp]", {
    error: `${failures.length}/${items.length} failed`,
    firstError: toMessage(failures[0].reason),
  });
}

// BAD — silently ignoring insert errors
const { error: insertError } = await supabase.from("events").insert(data);
if (!insertError) {
  // do something
}
// insertError is never logged!
```

## Logging Reference

| Context | Logger | Import |
|---------|--------|--------|
| Server actions | `logError`/`logInfo`/`logWarning` | `@/lib/log` |
| API routes | `logger.module.error/info/warn` | `@/server/utils/logger` |
| Client components | `toast.error()` | `@/lib/toast` |

Available logger modules: `dispatch`, `picking`, `trolley`, `auth`, `api`, `db`, `worker`, `security`, `production`, `sales`, `materials`, `ai`, `cache`, `refdata`, `labels`, `email`, `planning`, `protocols`, `media`, `documents`, `b2b`, `suppliers`, `org`, `tasks`

## NEVER

- Use bare `console.log`, `console.error`, or `console.warn` — use structured logging
- Silently swallow errors in catch blocks (empty catch or catch without logging)
- Ignore `.error` on Supabase queries — always check and log
- Return raw internal error messages to the client (filter through `toMessage()`)
- Use `String(error)` directly — use `toMessage(e)` which handles all edge cases
- Skip logging in bulk operations — at minimum log the count of failures
