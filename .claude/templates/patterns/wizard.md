# Template: Wizard

**Category**: wizard | **Complexity**: L | **When to use**: Multi-step flow in a dialog (3+ steps)

## Canonical Example Files
- `src/components/ui/wizard.tsx` — THE wizard compound component system (source of truth)
- `src/components/sales/CreditNoteWizard.tsx` — Clean wizard implementation
- `src/components/batches/BulkTransplantWizard.tsx` — Wizard with complex step logic
- `src/components/plant-health/ipm/ProgramWizard.tsx` — IPM program wizard

## Key Imports
```typescript
import { useWizardState, type WizardStep } from "@/components/ui/wizard";
import { Wizard } from "@/components/ui/wizard";
import { toast } from "@/lib/toast";
import { useMutation } from "@/hooks/useMutation";
// Step icons from lucide-react
import { Info, Settings, CheckCircle, type LucideIcon } from "lucide-react";
```

## Pattern

```typescript
"use client";

import { useState } from "react";
import { useWizardState, type WizardStep } from "@/components/ui/wizard";
import { Wizard } from "@/components/ui/wizard";
import { toast } from "@/lib/toast";
import { useMutation } from "@/hooks/useMutation";
import { {{submitAction}} } from "./actions";
import { Info, Settings, CheckCircle } from "lucide-react";

// 1. Define steps as const array (enables type-safe step IDs)
const STEPS = [
  { id: "info", label: "Information", icon: Info, description: "Enter basic details" },
  { id: "config", label: "Configuration", icon: Settings },
  { id: "confirm", label: "Confirm", icon: CheckCircle },
] as const satisfies WizardStep[];

type StepId = (typeof STEPS)[number]["id"];

// 2. Define wizard-wide state
type WizardState = {
  name: string;
  // ... fields collected across steps
};

// 3. Props
type {{Entity}}WizardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
};

export function {{Entity}}Wizard({ open, onOpenChange, onSuccess }: {{Entity}}WizardProps) {
  const wizard = useWizardState<StepId>(STEPS);
  const [state, setState] = useState<WizardState>({ name: "" });

  const { mutate, isLoading } = useMutation({{submitAction}}, {
    onSuccess: () => {
      toast.success("Created successfully");
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (err) => toast.error(err),
  });

  async function handleSubmit() {
    await mutate(state);
  }

  return (
    <Wizard.Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create {{Entity}}"
      description="Follow the steps to create a new {{entity}}."
      maxWidth="2xl"
    >
      <Wizard.Root steps={[...STEPS]} value={wizard}>
        <Wizard.StepIndicator steps={[...STEPS]} showProgress />

        <Wizard.StepContent stepId="info">
          <InfoStep state={state} onChange={setState} />
        </Wizard.StepContent>

        <Wizard.StepContent stepId="config">
          <ConfigStep state={state} onChange={setState} />
        </Wizard.StepContent>

        <Wizard.StepContent stepId="confirm">
          <ConfirmStep state={state} />
        </Wizard.StepContent>

        <Wizard.Navigation
          onSubmit={handleSubmit}
          isSubmitting={isLoading}
          submitLabel="Create"
          canGoNext={/* validate current step */true}
        />
      </Wizard.Root>
    </Wizard.Dialog>
  );
}

// 4. Step components (can be in same file or separate files for large wizards)
function InfoStep({ state, onChange }: { state: WizardState; onChange: (s: WizardState) => void }) {
  return (
    <div className="space-y-4">
      {/* Step-specific fields */}
    </div>
  );
}
```

## Wizard Compound Components

| Component | Purpose | Key Props |
|-----------|---------|-----------|
| `Wizard.Dialog` | Dialog shell | `open`, `onOpenChange`, `title`, `description?`, `maxWidth?` |
| `Wizard.Root` | Context provider | `steps`, `value` (from `useWizardState`) |
| `Wizard.StepIndicator` | Clickable step tabs + progress | `steps`, `showProgress?` |
| `Wizard.StepContent` | Conditionally renders for one step | `stepId` |
| `Wizard.Navigation` | Back/Next/Submit buttons | `onSubmit?`, `isSubmitting?`, `canGoNext?`, `submitLabel?` |
| `Wizard.Loading` | Spinner overlay | `message?` |
| `Wizard.Error` | Error display | `message?`, `onRetry?` |

## Required Checklist
- [ ] Steps defined as `const STEPS = [...] as const satisfies WizardStep[]`
- [ ] Step IDs derived as `type StepId = (typeof STEPS)[number]["id"]`
- [ ] `useWizardState<StepId>(STEPS)` for wizard state management
- [ ] Each step icon imported from `lucide-react`
- [ ] Wizard state managed via `useState` (shared across steps)
- [ ] `Wizard.Navigation` handles back/next/submit automatically
- [ ] `canGoNext` validates current step before allowing progression
- [ ] `useMutation` for final submission

## Anti-Patterns
- Do NOT build manual step navigation — use `useWizardState` + `Wizard.Navigation`
- Do NOT skip `Wizard.StepIndicator` — users need visual progress
- Do NOT put all logic in one giant component — extract step components
- Do NOT manage step state with index numbers — use named step IDs
- Do NOT use `Wizard.Root steps={STEPS}` directly (readonly) — use `[...STEPS]` spread

## Variations
- **Without dialog**: Use `Wizard.Root` directly (no `Wizard.Dialog` wrapper) for inline wizards
- **Dynamic steps**: Filter `STEPS` array based on conditions before passing to wizard
- **Per-step validation**: Use `canGoNext` callback + `markStepComplete` for strict progression
