# Template: Form

**Category**: form | **Complexity**: M | **When to use**: Any form — standalone, in dialog, in sheet, or in wizard step

## UI Templates Available
- `DialogForm` from `@/ui/templates` — For small trigger-based form dialogs (1-5 fields)
- `HortiDialog` from `@/components/horti/HortiDialog.tsx` — Grid-layout form dialog (Cmd+Enter submit)

## Canonical Example Files
- `src/ui/templates/dialogs/DialogForm.tsx` — Generic form dialog with Zod validation
- `src/components/customer-form.tsx` — Full entity form
- `src/components/variety-form.tsx` — Form with complex field types

## Key Imports
```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { useMutation } from "@/hooks/useMutation";
```

## Pattern

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { useMutation } from "@/hooks/useMutation";
import { {{formSchema}} } from "./types";
import { upsert{{Entity}}Action } from "./actions";

type FormData = z.infer<typeof {{formSchema}}>;

type {{Entity}}FormProps = {
  initialData?: Partial<FormData>;
  onSuccess?: () => void;
};

export function {{Entity}}Form({ initialData, onSuccess }: {{Entity}}FormProps) {
  const form = useForm<FormData>({
    resolver: zodResolver({{formSchema}}),
    defaultValues: {
      name: "",
      ...initialData,
    },
  });

  const { mutate, isLoading } = useMutation(upsert{{Entity}}Action, {
    onSuccess: () => {
      toast.success(initialData?.id ? "Updated" : "Created");
      form.reset();
      onSuccess?.();
    },
    onError: (err) => toast.error(err),
  });

  async function onSubmit(data: FormData) {
    await mutate(data);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Enter name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Add more FormField blocks for each field */}

        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : "Save"}
        </Button>
      </form>
    </Form>
  );
}
```

## Required Checklist
- [ ] Schema imported from `./types` (not inline)
- [ ] `zodResolver` wired to `useForm`
- [ ] `useMutation` for server action submission (not raw fetch)
- [ ] `toast.success` / `toast.error` for feedback
- [ ] Loading state disables submit button
- [ ] `form.reset()` after successful submit (if in dialog)
- [ ] All fields use `FormField` wrapper (for error display)

## Anti-Patterns
- Do NOT use `useState` for form state — use `react-hook-form`
- Do NOT validate manually in `onSubmit` — Zod handles it via resolver
- Do NOT call server actions directly — wrap with `useMutation` for SWR invalidation
- Do NOT forget `FormMessage` on fields — users need to see validation errors

## Variations
- **DialogForm shortcut**: For simple 1-5 field forms, use `DialogForm` from `@/ui/templates`:
  ```tsx
  <DialogForm
    title="Add Item"
    trigger={<Button>Add</Button>}
    schema={mySchema}
    defaultValues={{ name: "" }}
    onSubmit={async (values) => { await myAction(values); }}
  >
    {({ form }) => (
      <FormField control={form.control} name="name" render={...} />
    )}
  </DialogForm>
  ```
- **Grid layout**: Use `HortiDialog` for 12-column grid form layouts
- **Multi-step**: Split form into wizard steps (see `patterns/wizard.md`)
