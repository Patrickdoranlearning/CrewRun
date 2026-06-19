# Template: Action Picker Wizard

**Category**: wizard | **Complexity**: L | **When to use**: Categorized card-selection step that routes to action-specific forms (select → form → confirm)

## How It Differs from Standard Wizard

The standard `wizard.md` template is for sequential steps collecting data toward one outcome. This pattern is for **"pick an action, then fill in that action's form"** — a hub-and-spoke flow where step 2's content is entirely different depending on the step 1 selection.

Use this when:
- Multiple distinct action types, grouped by category
- Each action has its own form with different fields and server actions
- Metadata-driven card grid (icon + label + description)
- Select → Form → Confirm flow with auto-close on success

## Canonical Example Files
- `src/components/batches/LogActionWizard/index.tsx` — Container with progress bar + step routing
- `src/components/batches/LogActionWizard/ActionTypeStep.tsx` — Categorized card selection grid
- `src/components/batches/LogActionWizard/forms/WeedingForm.tsx` — Minimal sub-form (simplest)
- `src/components/batches/LogActionWizard/forms/SpacingForm.tsx` — Sub-form with conditional fields
- `src/types/batch-actions.ts` — Action metadata + categories + Zod schemas

## Architecture

```
{{Entity}}Wizard/
├── index.tsx              # Dialog + progress + step routing + switch(selectedAction)
├── ActionTypeStep.tsx     # Card grid grouped by category
└── forms/
    ├── SimpleForm.tsx     # Minimal form (notes only)
    ├── MediumForm.tsx     # Form with select + textarea
    └── ComplexForm.tsx    # Form with conditional fields + cross-field validation
```

## Key Imports

```typescript
// Container (index.tsx)
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Check, ChevronLeft } from "lucide-react";
import { toast } from "@/lib/toast";

// ActionTypeStep
import { cn } from "@/lib/utils";
import { type LucideIcon } from "lucide-react";

// Sub-forms
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";
```

## Pattern: Action Metadata (types file)

```typescript
// src/types/{{domain}}-actions.ts

export type {{Entity}}ActionCategory = 'category_a' | 'category_b' | 'category_c';

export type CategoryAType = 'action1' | 'action2';
export type CategoryBType = 'action3' | 'action4';
export type {{Entity}}ActionType = CategoryAType | CategoryBType;

export const ACTION_META: Record<{{Entity}}ActionType, {
  label: string;
  icon: string;           // Lucide icon name as string
  category: {{Entity}}ActionCategory;
  description: string;
}> = {
  action1: { label: 'Action One', icon: 'Scissors', category: 'category_a', description: 'Do the first thing' },
  action2: { label: 'Action Two', icon: 'Leaf', category: 'category_a', description: 'Do the second thing' },
  action3: { label: 'Action Three', icon: 'MapPin', category: 'category_b', description: 'Do the third thing' },
  action4: { label: 'Action Four', icon: 'Trash2', category: 'category_b', description: 'Do the fourth thing' },
};
```

## Pattern: Container (index.tsx)

```typescript
'use client';

import * as React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { Check, ChevronLeft } from 'lucide-react';
import { toast } from '@/lib/toast';
import { type {{Entity}}ActionType, ACTION_META } from '@/types/{{domain}}-actions';
import { ActionTypeStep } from './ActionTypeStep';
// Import each form component...

// ============================================================================
// Types
// ============================================================================

export type {{Entity}}Info = {
  id: string;
  name: string;
  // ... context fields needed by forms
};

type {{Entity}}WizardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity: {{Entity}}Info;
  onSuccess?: () => void;
};

type WizardStep = 'select' | 'form' | 'confirm';

const STEPS: { id: WizardStep; label: string }[] = [
  { id: 'select', label: 'Select Action' },
  { id: 'form', label: 'Details' },
  { id: 'confirm', label: 'Done' },
];

// ============================================================================
// Component
// ============================================================================

export function {{Entity}}Wizard({ open, onOpenChange, entity, onSuccess }: {{Entity}}WizardProps) {
  const [currentStep, setCurrentStep] = React.useState<WizardStep>('select');
  const [selectedAction, setSelectedAction] = React.useState<{{Entity}}ActionType | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep);
  const progressPercent = ((currentStepIndex + 1) / STEPS.length) * 100;

  // Reset on close (with animation delay)
  React.useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => {
        setCurrentStep('select');
        setSelectedAction(null);
        setIsSubmitting(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const handleActionSelect = React.useCallback((action: {{Entity}}ActionType) => {
    setSelectedAction(action);
    setCurrentStep('form');
  }, []);

  const handleFormComplete = React.useCallback(async () => {
    setCurrentStep('confirm');
    setTimeout(() => {
      toast.success('Action logged', {
        description: `${selectedAction ? ACTION_META[selectedAction].label : 'Action'} recorded for ${entity.name}`,
      });
      onSuccess?.();
      onOpenChange(false);
    }, 1000);
  }, [entity.name, onOpenChange, onSuccess, selectedAction]);

  const handleBack = React.useCallback(() => {
    if (currentStep === 'form') {
      setCurrentStep('select');
      setSelectedAction(null);
    }
  }, [currentStep]);

  // Route to action-specific form
  const renderForm = () => {
    if (!selectedAction) return null;
    const commonProps = { entityId: entity.id, onComplete: handleFormComplete, onCancel: handleBack, setIsSubmitting };

    switch (selectedAction) {
      case 'action1': return <Action1Form {...commonProps} />;
      case 'action2': return <Action2Form {...commonProps} />;
      // ... one case per action type
      default: return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg max-h-[90vh] overflow-y-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {currentStep === 'select' && 'Choose Action'}
            {currentStep === 'form' && selectedAction && ACTION_META[selectedAction].label}
            {currentStep === 'confirm' && 'Done'}
          </DialogTitle>
          <DialogDescription>
            {currentStep === 'select' && `Select an action for ${entity.name}`}
            {currentStep === 'form' && entity.name}
            {currentStep === 'confirm' && 'Action recorded successfully'}
          </DialogDescription>
        </DialogHeader>

        {/* Progress Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            {STEPS.map((step, index) => (
              <div key={step.id} className={cn(
                'flex items-center gap-1',
                step.id === currentStep && 'text-primary font-medium',
                index < currentStepIndex && 'text-primary',
              )}>
                {index < currentStepIndex && <Check className="h-3 w-3" />}
                <span>{step.label}</span>
              </div>
            ))}
          </div>
          <Progress value={progressPercent} className="h-1" />
        </div>

        {/* Step Content */}
        <div className="min-h-[200px] py-4">
          {currentStep === 'select' && <ActionTypeStep onSelect={handleActionSelect} />}

          {currentStep === 'form' && (
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={handleBack} disabled={isSubmitting} className="mb-2">
                <ChevronLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              {renderForm()}
            </div>
          )}

          {currentStep === 'confirm' && (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <p className="text-center text-muted-foreground">
                {selectedAction && ACTION_META[selectedAction].label} recorded
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

## Pattern: ActionTypeStep (Card Selection Grid)

```typescript
'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Scissors, Leaf, MapPin, Trash2, type LucideIcon } from 'lucide-react';
import { type {{Entity}}ActionType, ACTION_META } from '@/types/{{domain}}-actions';

// Map icon name strings from metadata to actual components
const ICON_MAP: Record<string, LucideIcon> = { Scissors, Leaf, MapPin, Trash2 };

type ActionTypeStepProps = {
  onSelect: (action: {{Entity}}ActionType) => void;
};

export function ActionTypeStep({ onSelect }: ActionTypeStepProps) {
  // Group by category (driven by ACTION_META)
  const categoryA = (Object.keys(ACTION_META) as {{Entity}}ActionType[]).filter(
    (key) => ACTION_META[key].category === 'category_a'
  );
  const categoryB = (Object.keys(ACTION_META) as {{Entity}}ActionType[]).filter(
    (key) => ACTION_META[key].category === 'category_b'
  );

  const renderCard = (action: {{Entity}}ActionType) => {
    const meta = ACTION_META[action];
    const Icon = ICON_MAP[meta.icon] || Leaf;

    return (
      <button
        key={action}
        type="button"
        onClick={() => onSelect(action)}
        className={cn(
          'flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all',
          'hover:border-primary hover:bg-primary/5',
          'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
          'active:scale-95'
        )}
      >
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="text-sm font-medium text-center">{meta.label}</span>
        <span className="text-[11px] text-muted-foreground text-center line-clamp-1">
          {meta.description}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Category A</h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{categoryA.map(renderCard)}</div>
      </div>
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Category B</h4>
        <div className="grid grid-cols-2 gap-2">{categoryB.map(renderCard)}</div>
      </div>
    </div>
  );
}
```

## Pattern: Sub-Form (each action's form)

```typescript
'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { {{ActionSchema}}, type {{ActionInput}} } from '@/types/{{domain}}-actions';

type {{Action}}FormProps = {
  entityId: string;
  onComplete: () => void;
  onCancel: () => void;
  setIsSubmitting: (value: boolean) => void;
};

export function {{Action}}Form({ entityId, onComplete, onCancel, setIsSubmitting }: {{Action}}FormProps) {
  const [loading, setLoading] = React.useState(false);

  const form = useForm<{{ActionInput}}>({
    resolver: zodResolver({{ActionSchema}}),
    defaultValues: { notes: '' },
  });

  const onSubmit = async (values: {{ActionInput}}) => {
    setLoading(true);
    setIsSubmitting(true);
    try {
      const result = await serverAction({ entityId, ...values });
      if (result.success) {
        onComplete();
      } else {
        toast.error('Failed', { description: result.error });
      }
    } catch (error) {
      toast.error('Error', { description: String(error) });
    } finally {
      setLoading(false);
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Action-specific fields here */}
        <FormField name="notes" control={form.control} render={({ field }) => (
          <FormItem>
            <FormLabel>Notes</FormLabel>
            <FormControl><Textarea rows={3} placeholder="..." {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>Cancel</Button>
          <Button type="submit" disabled={loading}>
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : 'Submit'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

## Required Checklist
- [ ] `ACTION_META` dictionary with `label`, `icon`, `category`, `description` for each action
- [ ] Union type for action types, grouped by category
- [ ] Zod schema per action form in types file
- [ ] `ActionTypeStep` groups actions by category, renders as card grid
- [ ] `ICON_MAP` maps string icon names from metadata to Lucide components
- [ ] Container uses `switch(selectedAction)` to render the right form
- [ ] Common props pattern: `{ entityId, onComplete, onCancel, setIsSubmitting }`
- [ ] `onPointerDownOutside` + `onInteractOutside` prevented on dialog (modal)
- [ ] State resets on dialog close with 200ms animation delay
- [ ] Progress bar with checkmarks for completed steps
- [ ] Back button in form step returns to selection
- [ ] Confirm step auto-closes after 1s with success toast

## Anti-Patterns
- Do NOT put all forms in one file — one form component per action type
- Do NOT use `useState` for form fields — use `react-hook-form` with Zod resolver
- Do NOT hardcode categories in the card grid — derive from `ACTION_META`
- Do NOT call APIs directly from forms — use server actions
- Do NOT skip the confirm step — users need visual feedback before auto-close
- Do NOT let `isSubmitting` leak — always reset in `finally` block

## When NOT to Use This
- If you have only 2-3 actions with no categories → use a simple select/radio in a standard form
- If all actions share the same form fields → use a standard wizard with a dropdown
- If there's no selection step → use the standard `wizard.md` pattern
