# Template: Data Table

**Category**: table | **Complexity**: M | **When to use**: Table listing with optional bulk selection

## UI Templates Available
- `DataPage` from `@/ui/templates` — Page wrapper for CRUD tables
- `EmptyState` from `@/ui/templates` — When table has no rows
- `SearchInput` from `@/ui/templates` — Search/filter bar

## Canonical Example Files
- `src/app/sales/products/ProductManagementClient.tsx` — Full table with actions
- `src/app/sales/customers/CustomerSheet.tsx` — Table inside a sheet tab

## Key Imports
```typescript
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/ui/templates";
```

## Pattern

```typescript
"use client";

import { useState, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/ui/templates";
import { useDebounce } from "@/hooks/useDebounce";

type {{Entity}}TableProps = {
  items: {{EntitySummary}}[];
  onSelect?: (item: {{EntitySummary}}) => void;
};

export function {{Entity}}Table({ items, onSelect }: {{Entity}}TableProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const sel = useBulkSelection<{{EntitySummary}}>();

  // Filter
  const filtered = useMemo(() => {
    if (!debouncedSearch) return items;
    const q = debouncedSearch.toLowerCase();
    return items.filter((item) =>
      item.name.toLowerCase().includes(q)
    );
  }, [items, debouncedSearch]);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={/* LucideIcon */}
        title="No {{entities}} yet"
        description="Create your first {{entity}} to get started."
        action={<Button>Create {{Entity}}</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Search + Bulk Actions Bar */}
      <div className="flex items-center justify-between gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
          className="..."
        />
        {sel.isActive && (
          <Button variant="outline" onClick={() => handleBulkAction(sel.selectedItems(filtered))}>
            Bulk Action ({sel.selectedCount})
          </Button>
        )}
      </div>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={sel.selectedCount === filtered.length && filtered.length > 0}
                onCheckedChange={() =>
                  sel.selectedCount === filtered.length
                    ? sel.clearAll()
                    : sel.selectAll(filtered.map((i) => i.id))
                }
              />
            </TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Quantity</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((item) => (
            <TableRow
              key={item.id}
              onClick={() => onSelect?.(item)}
              className="cursor-pointer hover:bg-muted/50"
            >
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={sel.isSelected(item.id)}
                  onCheckedChange={() => sel.toggle(item.id)}
                />
              </TableCell>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell>
                <Badge variant="secondary">{item.status}</Badge>
              </TableCell>
              <TableCell className="text-right">{item.quantity}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

## Required Checklist
- [ ] `useBulkSelection` for multi-select (if bulk actions needed)
- [ ] `useDebounce` on search input (300ms)
- [ ] `useMemo` for filtered results
- [ ] `EmptyState` component when no data
- [ ] `stopPropagation` on checkbox clicks (prevent row click)
- [ ] `cursor-pointer hover:bg-muted/50` on clickable rows
- [ ] Right-align numeric columns (`text-right`)

## Anti-Patterns
- Do NOT use a third-party data table library — use shadcn Table primitives
- Do NOT filter on every keystroke — use `useDebounce`
- Do NOT forget `key={item.id}` on TableRows
- Do NOT put complex logic in render — extract to `useMemo`

## Variations
- **Without bulk selection**: Remove `useBulkSelection` and checkbox column
- **With sorting**: Add sort state + click handlers on `TableHead`
- **Card view**: Use `useViewToggle` hook to switch between table and card layout
