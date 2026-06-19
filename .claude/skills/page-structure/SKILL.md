---
name: page-structure
description: Enforces consistent page component structure including PageFrame wrapper, DataPageShell usage, loading/error/empty states, and data refresh patterns. Use when writing any page.tsx, PageFrame component, DataPageShell, or data-fetching page component. Ensures consistent UX and prevents missing states.
user-invocable: false
---

# Page Structure — Consistent Page Components

**Every page wraps in `<PageFrame>`, implements loading/error/empty states, and uses the correct data refresh pattern after mutations.**

## Data Management Page (The Pattern)

```typescript
"use client";

import { PageFrame } from "@/components/layout/PageFrame";
import { DataPageShell } from "@/ui/templates/DataPageShell";
import { DataToolbar } from "@/ui/templates/DataToolbar";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/lib/toast";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch data
  useEffect(() => {
    fetchOrders()
      .then(setOrders)
      .catch((e) => setError(toMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageFrame moduleKey="orders">
      <DataPageShell
        title="Orders"
        description="Manage customer orders"
        toolbar={<DataToolbar onSearch={...} onFilter={...} />}
      >
        {/* Loading state */}
        {loading && <OrdersSkeleton />}

        {/* Error state */}
        {error && <ErrorAlert message={error} onRetry={refresh} />}

        {/* Empty state */}
        {!loading && !error && orders.length === 0 && (
          <EmptyState
            title="No orders yet"
            description="Create your first order to get started."
            action={<Button onClick={() => setDialogOpen(true)}>New order</Button>}
          />
        )}

        {/* Data state */}
        {!loading && !error && orders.length > 0 && (
          <OrdersTable data={orders} />
        )}
      </DataPageShell>
    </PageFrame>
  );
}
```

## Three Required States

Every data-fetching page MUST implement:

| State | Component | When |
|-------|-----------|------|
| **Loading** | `<Skeleton>` or spinner | Data is being fetched |
| **Error** | Error alert with retry option | Fetch or render failed |
| **Empty** | EmptyState with CTA | Data loaded but array is empty |

## Data Refresh After Mutations

```typescript
// After a successful server action mutation:
import { invalidateReferenceData } from "@/hooks/useReferenceData";
import { useRouter } from "next/navigation";

// Option 1: Invalidate reference data cache (for shared data)
invalidateReferenceData();

// Option 2: Router refresh (for page-specific data)
const router = useRouter();
router.refresh();

// Option 3: Manual refetch (for SWR or custom hooks)
mutate("/api/orders");

// Always show feedback
toast.success("Order updated");
```

## PageFrame Module Keys

Always use the correct `moduleKey` for the page:

```typescript
<PageFrame moduleKey="orders">      // Sales/Orders
<PageFrame moduleKey="production">   // Production
<PageFrame moduleKey="dispatch">     // Dispatch
<PageFrame moduleKey="locations">    // Locations
<PageFrame moduleKey="varieties">    // Varieties
<PageFrame moduleKey="plant-health"> // Plant Health/IPM
<PageFrame moduleKey="materials">    // Materials
<PageFrame moduleKey="settings">     // Settings
```

## NEVER

- Render a page without `<PageFrame moduleKey="...">` wrapper
- Show data without a loading state (no flash of empty content)
- Skip the empty state — users need to know "no data" is intentional, not a bug
- Inline large data normalization functions in the page — extract to a typed utility in a separate file
- Use bare `fetch()` without error handling — always catch and show error state
- Forget `toast` feedback after mutations — users need confirmation
