# Template Catalog

> Canonical code patterns for HortiTrack. Agents: read the relevant template
> BEFORE writing code. Users: run `jimmy template list` to see all templates.

## UI Component Templates (src/ui/templates/)

These are **reusable React components** — import and use them directly.

| Component | Import | Use When |
|-----------|--------|----------|
| `DataPage` | `@/ui/templates` | CRUD management page with toolbar |
| `DialogForm` | `@/ui/templates` | Trigger-based form dialog (small forms, 1-5 fields) |
| `ConfirmDialog` | `@/ui/templates` | Destructive action confirmation |
| `EmptyState` | `@/ui/templates` | Empty list/no results placeholder |
| `SearchInput` | `@/ui/templates` | Search bar with optional barcode scanner |
| `PageFrame` | `@/ui/templates` | Base page wrapper with AppHeader |
| `ModulePageHeader` | `@/ui/templates` | Page title + description + actions |
| `DataToolbar` | `@/ui/templates` | CSV import/export toolbar |

Full docs: `src/ui/templates/README.md`

## Code Pattern Templates (.claude/templates/patterns/)

These are **agent reference docs** — read the template, then COPY FROM the canonical file.

| Pattern | Template File | Copy From (Canonical File) | Use When |
|---------|--------------|---------------------------|----------|
| Server Action | `patterns/server-action.md` | `src/app/sales/customers/actions.ts` | Server-side mutation (create/update/delete) |
| Form | `patterns/form.md` | `src/ui/templates/dialogs/DialogForm.tsx` | Any form (standalone, in dialog, in page) |
| Page | `patterns/page-server-component.md` | `src/app/sales/customers/[customerId]/page.tsx` | New page with data loading |
| Types File | `patterns/types-file.md` | `src/app/sales/customers/types.ts` | Zod schemas + TypeScript types for a feature |
| Dialog | `patterns/dialog.md` | `src/components/ui/dialog.tsx` | Modal for a single action (confirm, edit, view) |
| Wizard | `patterns/wizard.md` | `src/components/sales/CreditNoteWizard.tsx` | Multi-step flow in a dialog (3+ steps) |
| Action Picker Wizard | `patterns/action-picker-wizard.md` | `src/components/batches/LogActionWizard/index.tsx` | Card-selection → action-specific form → confirm (hub-and-spoke) |
| API Route | `patterns/api-route.md` | `src/app/api/batches/[batchId]/route.ts` | REST endpoint (GET/POST/PATCH/DELETE) |
| Sheet | `patterns/sheet.md` | `src/app/sales/customers/CustomerSheet.tsx` | Slide-in detail/edit panel |
| Data Table | `patterns/data-table.md` | `src/app/sales/products/ProductManagementClient.tsx` | Table with sorting and bulk selection |
| Custom Hook | `patterns/custom-hook.md` | `src/hooks/useMutation.ts` | Client-side reusable hook |
| Label Print Dialog | `patterns/label-print-dialog.md` | `src/components/BatchLabelPreview.tsx` | Single-label print dialog (printer + template + copies) |
| Bulk Print Dialog | `patterns/bulk-print-dialog.md` | `src/components/bulk/BatchBulkPrintWizard.tsx` | Multi-item print with selection list + preview (2-col layout) |

**Workflow**: Read template → Open canonical file → Copy structure → Replace domain logic with yours.

## Decision Tree

```
Need a new page?
  └─> patterns/page-server-component.md + patterns/types-file.md
      Use: PageFrame, DataPage (from @/ui/templates)

Need a form?
  ├─> Small form in a dialog? → Use DialogForm from @/ui/templates
  ├─> Complex form in a dialog? → patterns/dialog.md + patterns/form.md
  ├─> Form in a sheet? → patterns/sheet.md + patterns/form.md
  └─> Standalone page form? → patterns/form.md

Need a multi-step flow?
  ├─> Sequential steps toward one outcome? → patterns/wizard.md (uses wizard compound components)
  └─> Pick-an-action then fill its form? → patterns/action-picker-wizard.md (card grid → form → confirm)

Need a server mutation?
  └─> patterns/server-action.md

Need an API endpoint?
  └─> patterns/api-route.md

Need a data listing?
  └─> patterns/data-table.md + DataPage from @/ui/templates

Need a detail/edit panel?
  └─> patterns/sheet.md

Need to confirm a destructive action?
  └─> Use ConfirmDialog from @/ui/templates

Need an empty state?
  └─> Use EmptyState from @/ui/templates

Need a label print dialog?
  ├─> Single item? → patterns/label-print-dialog.md (copy from BatchLabelPreview.tsx)
  │   Simple variant: PassportPrintDialog.tsx (no Settings tab)
  └─> Multi-item bulk? → patterns/bulk-print-dialog.md (copy from BatchBulkPrintWizard.tsx)
      Simple variant: BulkPrintDialog.tsx (confirmation only, no item list)
```

## Sibling Components

Some components share schemas, constants, or backend actions and **MUST be updated together**.
See `SIBLINGS.md` for the full registry of sibling groups.

**Rule**: Before modifying any component, check `SIBLINGS.md`. If it's in a group, read all siblings first.

## Shared Utilities

See `SHARED-UTILITIES.md` for all canonical imports agents must use.
