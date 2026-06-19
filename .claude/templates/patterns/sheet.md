# Template: Sheet (Slide-In Panel)

**Category**: sheet | **Complexity**: M | **When to use**: Detail/edit panel that slides in from the right

## Canonical Example Files
- `src/app/sales/customers/CustomerSheet.tsx` — Full CRUD sheet with Tabs
- `src/components/picking/BatchSelectionSheet.tsx` — Selection sheet

## Key Imports
```typescript
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
```

## Pattern

```typescript
"use client";

import { useState } from "react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

type {{Entity}}SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity: {{EntityType}} | null;
  onSaved?: () => void;
};

export function {{Entity}}Sheet({ open, onOpenChange, entity, onSaved }: {{Entity}}SheetProps) {
  const [activeTab, setActiveTab] = useState("general");

  if (!entity) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{entity.name}</SheetTitle>
          <SheetDescription>View and edit details</SheetDescription>
        </SheetHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-4 mt-4">
            {/* General tab content */}
          </TabsContent>

          <TabsContent value="details" className="space-y-4 mt-4">
            {/* Details tab content */}
          </TabsContent>

          <TabsContent value="history" className="space-y-4 mt-4">
            {/* History tab content */}
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
```

## Required Checklist
- [ ] `open` + `onOpenChange` controlled props
- [ ] `SheetContent` with responsive width: `w-full sm:max-w-2xl`
- [ ] `overflow-y-auto` on SheetContent for long content
- [ ] `SheetHeader` with `SheetTitle` + `SheetDescription`
- [ ] Null guard: `if (!entity) return null`
- [ ] Tabs for multi-section content

## Anti-Patterns
- Do NOT use Dialog when Sheet is more appropriate (detail views, edit panels)
- Do NOT skip `overflow-y-auto` — content will overflow on small screens
- Do NOT load data inside sheet — pass it as props from parent

## Variations
- **Simple sheet** (no tabs): Just `SheetContent` with sections
- **Edit sheet**: Include form from `patterns/form.md` inside a tab
- **Selection sheet**: List of items with checkboxes for picking
