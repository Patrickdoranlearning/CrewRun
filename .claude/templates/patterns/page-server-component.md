# Template: Page (Server Component)

**Category**: page | **Complexity**: M | **When to use**: New page with server-side data loading

## UI Templates Available
- `PageFrame` from `@/ui/templates` — Base page wrapper with AppHeader
- `DataPage` from `@/ui/templates` — CRUD page with toolbar and back button
- `ModulePageHeader` from `@/ui/templates` — Page title + description + actions

## Canonical Example Files
- `src/app/sales/customers/[customerId]/page.tsx` — Detail page with parallel data fetching
- `src/app/sales/customers/[customerId]/customer-detail-data.ts` — Data fetching functions

## Key Imports
```typescript
// page.tsx
import { PageFrame } from "@/ui/templates";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/server/auth/org";
import { notFound } from "next/navigation";

// data file
import { createClient } from "@/lib/supabase/server";
```

## Pattern

### 1. Data File (`{{feature}}-data.ts`)

```typescript
import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function fetch{{Entity}}List(
  supabase: SupabaseClient,
  orgId: string
): Promise<{{EntitySummary}}[]> {
  const { data, error } = await supabase
    .from("{{tableName}}")
    .select("id, name, created_at")
    .eq("org_id", orgId)
    .order("name");

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  }));
}

export async function fetch{{Entity}}Detail(
  supabase: SupabaseClient,
  id: string
): Promise<{{EntityDetail}} | null> {
  const { data, error } = await supabase
    .from("{{tableName}}")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    // ... map snake_case to camelCase
  };
}
```

### 2. Page (`page.tsx`)

```typescript
import { notFound } from "next/navigation";
import { PageFrame } from "@/ui/templates";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/server/auth/org";
import { fetch{{Entity}}Detail, fetchRelatedData } from "./{{feature}}-data";
import {{Entity}}Client from "./{{Entity}}Client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface {{Entity}}PageProps {
  params: Promise<{ {{entityId}}: string }>;
}

export default async function {{Entity}}Page({ params }: {{Entity}}PageProps) {
  const { {{entityId}} } = await params;
  const supabase = await createClient();
  const orgId = await getActiveOrgId(supabase);

  // Fetch all data in parallel
  const [entity, relatedData] = await Promise.all([
    fetch{{Entity}}Detail(supabase, {{entityId}}),
    fetchRelatedData(supabase, orgId),
  ]);

  if (!entity) {
    notFound();
  }

  return (
    <PageFrame moduleKey="{{moduleKey}}">
      <{{Entity}}Client
        entity={entity}
        relatedData={relatedData}
      />
    </PageFrame>
  );
}
```

### 3. Client Component (`{{Entity}}Client.tsx`)

```typescript
"use client";

import { useState } from "react";
// ... client-side imports

type {{Entity}}ClientProps = {
  entity: {{EntityDetail}};
  relatedData: {{RelatedType}}[];
};

export default function {{Entity}}Client({ entity, relatedData }: {{Entity}}ClientProps) {
  // Client-side state and interactions
  return (
    <div className="space-y-6">
      {/* Page content */}
    </div>
  );
}
```

## Required Checklist
- [ ] `export const runtime = "nodejs"` at page level
- [ ] `export const dynamic = "force-dynamic"` (no stale data)
- [ ] `createClient()` + `getActiveOrgId()` for auth
- [ ] `Promise.all()` for parallel data fetching
- [ ] `notFound()` for missing entities
- [ ] `PageFrame` wrapper with `moduleKey`
- [ ] Data file: separate pure functions accepting `supabase` client
- [ ] Types: snake_case DB → camelCase TypeScript mapping in data file

## Anti-Patterns
- Do NOT fetch data inside client components — fetch in server page, pass as props
- Do NOT use `getUserAndOrg()` in pages — use `createClient()` + `getActiveOrgId()` pattern
- Do NOT make sequential queries — use `Promise.all()` for parallel fetching
- Do NOT put data-fetching logic in `page.tsx` — extract to `*-data.ts` file

## Variations
- **List page**: Use `DataPage` + `DataToolbar` from `@/ui/templates`
- **Detail page**: Use `PageFrame` directly, with tabs for sections
- **Settings page**: Use `DataPage` with `backHref="/settings"`
