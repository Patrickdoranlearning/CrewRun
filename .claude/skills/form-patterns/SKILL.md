---
name: form-patterns
description: Enforces consistent react-hook-form + Zod + shadcn/ui form patterns. Use when writing any form component, useForm hook, zodResolver, FormField, FormItem, or dialog form. Ensures consistent structure, validation, reset-on-edit, and submit button behavior.
user-invocable: false
---

# Form Patterns — react-hook-form + Zod + shadcn/ui

**Every form follows the same structure: Zod schema -> defaultValues constant -> useForm -> handlers -> JSX.**

## Standard Form Component (The Pattern)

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

// 1. Schema definition — always export for reuse
const OrderSchema = z.object({
  customer_id: z.string().uuid("Select a customer"),
  delivery_date: z.string().min(1, "Delivery date is required"),
  notes: z.string().optional(),
});
type OrderFormValues = z.infer<typeof OrderSchema>;

// 2. Default values — named constant outside component
const defaultValues: OrderFormValues = {
  customer_id: "",
  delivery_date: "",
  notes: "",
};

interface OrderFormProps {
  entity?: Order | null;      // null = create mode, object = edit mode
  saving: boolean;            // disables submit button
  onSubmit: (values: OrderFormValues) => void;
}

export function OrderForm({ entity, saving, onSubmit }: OrderFormProps) {
  // 3. useForm with zodResolver
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(OrderSchema),
    defaultValues: entity
      ? { customer_id: entity.customer_id, delivery_date: entity.delivery_date, notes: entity.notes ?? "" }
      : defaultValues,
  });

  // 4. Reset on entity change (edit mode)
  useEffect(() => {
    if (entity) {
      form.reset({
        customer_id: entity.customer_id,
        delivery_date: entity.delivery_date,
        notes: entity.notes ?? "",
      });
    } else {
      form.reset(defaultValues);
    }
  }, [entity, form]);

  // 5. JSX with shadcn/ui Form components
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2">
        <FormField
          control={form.control}
          name="customer_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Customer</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Select customer" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {/* ... more fields ... */}

        <div className="md:col-span-2 flex justify-end gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : entity ? "Save changes" : "Create order"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

## Dialog Form Pattern

```typescript
<Dialog open={open} onOpenChange={onOpenChange}>
  <DialogContent className="sm:max-w-[500px]">
    <DialogHeader>
      <DialogTitle>{entity ? "Edit order" : "New order"}</DialogTitle>
      <DialogDescription>Fill in the order details below.</DialogDescription>
    </DialogHeader>
    <ScrollArea className="max-h-[60vh]">
      <div className="px-1">
        <OrderForm entity={entity} saving={saving} onSubmit={handleSubmit} />
      </div>
    </ScrollArea>
  </DialogContent>
</Dialog>
```

## Key Conventions

| Convention | Pattern |
|-----------|---------|
| Schema location | Define at top of component file, export for reuse |
| Type inference | `type FormValues = z.infer<typeof Schema>` — never manual interface |
| Default values | Named constant outside component, never inline in useForm |
| Grid layout | `grid gap-4 md:grid-cols-2` for responsive forms |
| Full-width fields | `className="md:col-span-2"` on `FormItem` |
| Submit text | `saving ? "Saving..." : entity ? "Save changes" : "Create [entity]"` |
| Consistent casing | "Save changes" (sentence case), "Create order" (sentence case) |
| Dialog overflow | Wrap form in `<ScrollArea className="max-h-[60vh]">` |
| Reset on edit | `useEffect([entity, form])` calling `form.reset()` |

## NEVER

- Define form types manually — always derive from Zod schema with `z.infer<>`
- Put defaultValues inline in the useForm call — extract to a named constant
- Skip `<FormMessage />` on any field — it shows validation errors
- Use uncontrolled inputs without `<FormControl>` wrapper
- Forget the `saving` prop pattern — always disable the submit button during async operations
- Use `onChange` handlers manually — let react-hook-form manage field state via `field` spread
