# Template: Custom Hook

**Category**: hook | **Complexity**: S-M | **When to use**: Reusable client-side logic (data fetching, state management, subscriptions)

## Canonical Example Files
- `src/hooks/useMutation.ts` — Server action execution + SWR invalidation
- `src/hooks/use-collection.ts` — Cached Supabase collection fetching
- `src/hooks/useBulkSelection.ts` — Multi-select state management
- `src/hooks/useBatchFilters.ts` — URL-synced filter state
- `src/hooks/useDebounce.ts` — Value debouncing

## Pattern

```typescript
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";

// =============================================================================
// Types
// =============================================================================

export type Use{{Hook}}Options = {
  enabled?: boolean;
  // ... configuration options
};

export type Use{{Hook}}Return = {
  data: {{DataType}} | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

// =============================================================================
// Hook
// =============================================================================

/**
 * {{Description of what the hook does}}
 *
 * @example
 * const { data, loading, error } = use{{Hook}}({ enabled: true });
 */
export function use{{Hook}}(options?: Use{{Hook}}Options): Use{{Hook}}Return {
  const { enabled = true } = options ?? {};
  const [data, setData] = useState<{{DataType}} | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      // ... fetch or compute data
      const result = await fetchData();
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  // Auto-fetch on mount (and when dependencies change)
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Cleanup subscriptions if needed
  useEffect(() => {
    return () => {
      // cleanup (cancel subscriptions, abort controllers, etc.)
    };
  }, []);

  return { data, loading, error, refresh };
}
```

## Required Checklist
- [ ] `"use client"` directive
- [ ] Explicit return type exported as a named type
- [ ] Options type with sensible defaults
- [ ] JSDoc with `@example` showing usage
- [ ] `useCallback` for functions exposed in return value
- [ ] `useEffect` cleanup for subscriptions/timers
- [ ] Loading + error state management
- [ ] No memory leaks (cleanup AbortControllers, unsubscribe)

## Anti-Patterns
- Do NOT use `any` for state types — define explicit types
- Do NOT forget cleanup in `useEffect` return — causes memory leaks
- Do NOT create new objects/arrays in render — use `useMemo`
- Do NOT call hooks conditionally — always call in same order

## Variations
- **State-only hook** (no side effects): Just `useState` + helper functions (like `useBulkSelection`)
- **URL-synced hook**: Use `useSearchParams` + `router.replace` (like `useBatchFilters`)
- **Debounced hook**: Wrap value with `useDebounce` delay (like `useDebounce`)
- **Subscription hook**: `useEffect` with Supabase `.on()` realtime listener + cleanup
