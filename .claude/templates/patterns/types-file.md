# Template: Types File

**Category**: types | **Complexity**: S | **When to use**: Define Zod schemas + TypeScript types for any feature

## Canonical Example Files
- `src/app/sales/customers/types.ts` — Full feature types with schemas + summary types
- `src/app/sales/products/types.ts` — Product types with nested schemas

## Pattern

```typescript
import { z } from "zod";

// =============================================================================
// CONSTANTS
// =============================================================================

export const {{ENTITY}}_STATUS_OPTIONS = ['active', 'inactive', 'archived'] as const;

// =============================================================================
// READ TYPES (returned from server to client)
// =============================================================================

/** Summary type for list views */
export type {{Entity}}Summary = {
  id: string;
  name: string;
  status: string;
  createdAt: string | null;
  // ... only fields needed for list display
};

/** Full detail type for detail views */
export type {{Entity}}Detail = {{Entity}}Summary & {
  description: string | null;
  // ... additional fields for detail view
  // Related data
  items: {{RelatedItem}}[];
};

// =============================================================================
// WRITE SCHEMAS (Zod — used for form validation AND server action validation)
// =============================================================================

export const {{entity}}FormSchema = z.object({
  id: z.string().uuid().optional(),  // present for updates, absent for creates
  name: z.string().min(1, "Name is required"),
  description: z.string().max(1000).optional().nullable(),
  status: z.enum(['active', 'inactive']).default('active'),
  // Optional string fields: .optional().nullable()
  // Email fields: .email("Invalid email").optional().nullable().or(z.literal(""))
  // Number fields: .number().int().nonnegative().optional()
  // Boolean fields: .boolean().default(false)
  // UUID references: .string().uuid().optional().nullable()
});

/** Inferred form data type */
export type {{Entity}}FormData = z.infer<typeof {{entity}}FormSchema>;

// =============================================================================
// PAGE PAYLOAD TYPES (what the server page passes to client component)
// =============================================================================

export type {{Entity}}PagePayload = {
  entities: {{Entity}}Summary[];
  // Reference data for dropdowns, etc.
  categories: Array<{ id: string; name: string }>;
};
```

## Required Checklist
- [ ] Zod schemas defined in this file (not in components)
- [ ] Types inferred from schemas where possible (`z.infer<typeof schema>`)
- [ ] Summary types (list view) separate from Detail types (detail view)
- [ ] Optional string fields use `.optional().nullable()`
- [ ] Email fields use `.email().optional().nullable().or(z.literal(""))`
- [ ] UUIDs use `.string().uuid()`
- [ ] Page payload type defined for server→client data passing

## Anti-Patterns
- Do NOT define schemas inline in components — centralize here
- Do NOT duplicate types between client and server — single source of truth
- Do NOT use `any` — define proper types for all shapes
- Do NOT forget `.nullable()` for DB columns that allow NULL

## Conventions
- File name: `types.ts` in the feature's directory
- Schema naming: `{{entity}}FormSchema` (camelCase)
- Type naming: `{{Entity}}Summary`, `{{Entity}}Detail`, `{{Entity}}FormData` (PascalCase)
- Constants: `UPPER_SNAKE_CASE`
- DB columns are snake_case; TypeScript types use camelCase
