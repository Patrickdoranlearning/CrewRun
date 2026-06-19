---
name: type-safety
description: Enforces strict TypeScript type safety with zero any types. Use whenever writing TypeScript code, defining interfaces, handling API responses, or working with unknown data. Provides patterns to replace any with proper types.
user-invocable: false
---

# Type Safety — Zero `any` Types

The mandate: **zero `any` types in new code**. Every `any` you write will be flagged in review. Here are the replacement patterns.

## Common Replacements

### Catch blocks
```typescript
// BAD
catch (e: any) { console.error(e.message); }

// GOOD — use the project utility
import { toMessage } from "@/lib/errors";
import { logError } from "@/lib/log";

catch (e) {
  logError("[context]", { error: toMessage(e) });
}

// GOOD — manual narrowing
catch (e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
}
```

### Event handlers
```typescript
// BAD
const handleChange = (e: any) => { ... }

// GOOD
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => { ... }
const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => { ... }
const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => { ... }
```

### JSON parsing / request bodies
```typescript
// BAD
const body = await req.json() as any;

// GOOD — Zod validates AND types
import { z } from "zod";
const BodySchema = z.object({ name: z.string(), quantity: z.number() });
const body = BodySchema.parse(await req.json());
// body is now fully typed
```

### Dynamic objects
```typescript
// BAD
const config: any = { ... }

// GOOD — if structure is known
interface Config { key: string; value: number; }
const config: Config = { ... }

// GOOD — if structure is truly dynamic
const config: Record<string, unknown> = { ... }
```

### Callback props
```typescript
// BAD
onComplete: (result: any) => void

// GOOD — define the result type
onComplete: (result: OrderResult) => void

// GOOD — if generic
onComplete: <T>(result: T) => void
```

### Supabase responses
```typescript
// BAD — overriding Supabase's generated types
const { data } = await supabase.from("orders").select("*") as any;

// GOOD — Supabase types are auto-generated, use them directly
const { data, error } = await supabase.from("orders").select("*");
// data is already typed from src/types/supabase.ts
```

### Array methods with unknown items
```typescript
// BAD
items.map((item: any) => item.name)

// GOOD — type the array
const items: OrderItem[] = data ?? [];
items.map((item) => item.name)
```

## When `unknown` Is Correct

Use `unknown` for values crossing a trust boundary:
- `catch` block error values
- `JSON.parse()` results
- External API responses
- User input before validation

Always narrow `unknown` before using:
```typescript
function processValue(val: unknown): string {
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  if (val && typeof val === "object" && "message" in val) {
    return (val as { message: string }).message;
  }
  return "Unknown value";
}
```

## The `as` Escape Hatch

`as Type` assertions are acceptable ONLY when:
1. You verified the shape at runtime (after Zod parse, after type guard)
2. You add a comment explaining why: `// Safe: validated by schema above`

**Never**: `as any`. This is always wrong. Use `as unknown as TargetType` if you truly must force a cast (and add a comment explaining why).

## Project Types Reference

- Generated Supabase types: `src/types/supabase.ts`
- Use `Database["public"]["Tables"]["table_name"]["Row"]` for row types
- Or define domain interfaces that map from generated types
- Form schemas: define with Zod, infer type with `z.infer<typeof schema>`
