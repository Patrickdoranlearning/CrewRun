# Template: Dialog

**Category**: dialog | **Complexity**: S-M | **When to use**: Modal for a single action, edit form, or detail view

## UI Templates Available
- `DialogForm` from `@/ui/templates` — Trigger-based form dialog (PREFERRED for small forms)
- `ConfirmDialog` from `@/ui/templates` — Destructive action confirmation
- `HortiDialog` from `@/components/horti/HortiDialog.tsx` — Grid-layout form dialog (Cmd+Enter)

## Canonical Example Files
- `src/ui/templates/dialogs/DialogForm.tsx` — Generic form dialog
- `src/ui/templates/dialogs/ConfirmDialog.tsx` — Confirmation dialog
- `src/components/batch-detail-dialog.tsx` — Detail view dialog
- `src/components/horti/HortiDialog.tsx` — Grid-layout form dialog

## Key Imports
```typescript
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescriptionHidden,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
```

## Pattern (Standard Dialog)

```typescript
"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescriptionHidden,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

type {{Entity}}DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity?: {{EntityType}};         // for edit mode
  onSuccess?: () => void;
};

export function {{Entity}}Dialog({ open, onOpenChange, entity, onSuccess }: {{Entity}}DialogProps) {
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    setSaving(true);
    try {
      // ... server action call
      toast.success(entity ? "Updated" : "Created");
      onSuccess?.();
      onOpenChange(false);
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{entity ? "Edit" : "Add"} {{Entity}}</DialogTitle>
          <DialogDescriptionHidden />
        </DialogHeader>

        {/* Dialog body — form fields, content, etc. */}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

## DialogContent Sizes
- `size="sm"` — max-w-md (confirmations, simple actions)
- `size="md"` — max-w-lg (standard forms)
- `size="lg"` — max-w-2xl (complex forms, detail views)
- `size="xl"` — max-w-4xl (wide content, tables)

## Required Checklist
- [ ] `open` + `onOpenChange` controlled props (no internal state for visibility)
- [ ] `DialogDescriptionHidden` when no description (a11y requirement)
- [ ] Loading state on submit button
- [ ] `toast.success` / `toast.error` for user feedback
- [ ] Close dialog on success: `onOpenChange(false)`
- [ ] Appropriate `size` variant on `DialogContent`

## Anti-Patterns
- Do NOT manage open state internally — parent controls it via `open` / `onOpenChange`
- Do NOT forget `DialogDescriptionHidden` — causes a11y warnings
- Do NOT put complex forms in Dialog — use `DialogForm` template or Wizard instead

## Variations
- **Small form**: Use `DialogForm` from `@/ui/templates` (no need for manual dialog)
- **Confirm action**: Use `ConfirmDialog` from `@/ui/templates`
- **Grid form**: Use `HortiDialog` for 12-column grid layout
- **With form**: Combine with `patterns/form.md` for react-hook-form integration
