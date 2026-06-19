# Shared Utilities Reference

> Canonical imports for HortiTrack. Use these — do NOT reinvent them.

## Auth (Server-Side)

```typescript
// Standard — returns RLS-enforced Supabase client + org context
import { getUserAndOrg } from "@/server/auth/org";
const { user, orgId, supabase } = await getUserAndOrg();

// When you already have a Supabase client (e.g. in data files)
import { getActiveOrgId } from "@/server/auth/org";
const orgId = await getActiveOrgId(supabase);

// Create server-side Supabase client (SSR with cookie auth)
import { createClient } from "@/lib/supabase/server";
const supabase = await createClient();

// Admin client — bypasses RLS. ALWAYS document why.
import { getSupabaseAdmin } from "@/server/db/supabase";
```

## Error Handling

```typescript
// Action return type — use for ALL server actions
import type { ActionResult } from "@/lib/errors";
// { success: true, data: T } | { success: false, error: string, code?, details?, field? }

// Safe error-to-string conversion
import { toMessage } from "@/lib/errors";

// Structured logging — NEVER use console.log in production
import { logError, logInfo, logWarning } from "@/lib/log";
```

## UI Utilities

```typescript
// Tailwind class merging (clsx + tailwind-merge)
import { cn } from "@/lib/utils";

// Toast notifications — ALWAYS import from here, not sonner
import { toast } from "@/lib/toast";
// toast.success("Saved"), toast.error(error), toast.info("Info"), toast.warning("Warn")

// Currency formatting
import { formatCurrency } from "@/lib/format-currency";
// formatCurrency(12.5, 'EUR') → "€12.50"
```

## Hooks

```typescript
// Server action execution with auto SWR cache invalidation
import { useMutation } from "@/hooks/useMutation";
// const { mutate, isLoading, error } = useMutation(myAction, { onSuccess, onError });

// Cached Supabase collection fetching
import { useCollection } from "@/hooks/use-collection";
// const { data, loading, error, forceRefresh } = useCollection<T>('table_name');

// Multi-select state for tables
import { useBulkSelection } from "@/hooks/useBulkSelection";
// const { selectedIds, toggle, selectAll, clearAll, isSelected, selectedCount } = useBulkSelection<T>();

// URL-synced filter state
import { useBatchFilters } from "@/hooks/useBatchFilters";

// Value debouncing
import { useDebounce } from "@/hooks/useDebounce";
```

## Mutation Events (SWR Cache Invalidation)

```typescript
// Emit from client after server action succeeds (useMutation does this automatically)
import { emitMutation } from "@/lib/events/mutation-events";

// Server actions should return _mutated metadata:
return {
  success: true,
  data,
  _mutated: { resource: 'customers', action: 'create', id: data.id }
};

// Valid resources: 'customers' | 'orders' | 'invoices' | 'products' | 'batches' |
//   'locations' | 'varieties' | 'sizes' | 'suppliers' | 'materials' |
//   'guide-plans' | 'batch-plans' | 'trolleys' | 'reference-data'
```

## UI Templates (Reusable Components)

```typescript
// Import all from the unified barrel
import {
  DataPage,           // CRUD page wrapper with toolbar
  DialogForm,         // Trigger-based form dialog with Zod validation
  ConfirmDialog,      // Destructive action confirmation
  EmptyState,         // Empty list placeholder
  SearchInput,        // Search bar with optional barcode scanner
  PageFrame,          // Base page wrapper with AppHeader
  ModulePageHeader,   // Page title + description + actions
  DataToolbar,        // CSV import/export toolbar
} from "@/ui/templates";
```

## Form Libraries

```typescript
// React Hook Form
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// Form UI components (shadcn wrappers for react-hook-form)
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
```

## Common UI Components

```typescript
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescriptionHidden } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
```

## Wizard System

```typescript
// Compound component wizard system
import { useWizardState, useWizard, type WizardStep } from "@/components/ui/wizard";
import { Wizard } from "@/components/ui/wizard";
// Wizard.Root, Wizard.Dialog, Wizard.StepIndicator, Wizard.StepContent, Wizard.Navigation
```
