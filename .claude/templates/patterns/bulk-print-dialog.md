# Template: Bulk Print Dialog

**Category**: dialog | **Complexity**: M-L | **When to use**: Multi-item label printing with item selection list, preview, printer/template selection, and copies

## Canonical Example File
- `src/components/bulk/BatchBulkPrintWizard.tsx` — Bulk batch label print (THE reference implementation)

## Also See
- `src/components/bulk/BulkPrintDialog.tsx` — Simpler confirmation-only variant (no item list, just printer/template/copies)
- `patterns/label-print-dialog.md` — Single-label print dialog (for single item printing)

## Key Imports
```typescript
import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Printer, Search, AlertCircle, Edit3, ExternalLink } from "lucide-react";
import { toast } from "@/lib/toast";
import Link from "next/link";
```

## Layout (Desktop — 2 Column)

```
┌──────────────────────────────────────────────────────────┐
│  🖨 Bulk Print {{LabelType}}                             │  ← DialogHeader
│  Select items, choose template, preview, and print.      │  ← DialogDescription
├────────────────────────────────┬─────────────────────────┤
│  🔍 Search items...  [Select] │  ┌───────────────────┐  │
│                                │  │   LABEL PREVIEW   │  │
│  3 selected  Clear             │  │  (first selected) │  │
│ ┌────────────────────────────┐ │  └───────────────────┘  │
│ │ ☑ 3-2608-013 Winterfreude │ │                          │
│ │   1.5 Litre            240 │ │  Label Template  ✏ Edit │
│ │──────────────────────────  │ │  [75x50mm Batch ▼]      │
│ │ ☑ 3-2608-012 Springpink   │ │                          │
│ │   1.5 Litre · Prod.   220 │ │  Printer                 │
│ │──────────────────────────  │ │  [ZDesigner GT800 ▼]     │
│ │ ☑ 3-2608-011 Rosalie      │ │  zebra · USB via Agent   │
│ │   1.5 Litre · Prod.   200 │ │                          │
│ │──────────────────────────  │ │  Copies per label        │
│ │ ☐ 3-2608-010 Pink spang.  │ │  [ 1 ]                   │
│ │   1.5 Litre · Prod.   180 │ │                          │
│ └────────────────────────────┘ │                          │
├────────────────────────────────┴─────────────────────────┤
│  3 labels           Cancel    🖨 Print 3 Labels          │  ← DialogFooter
└──────────────────────────────────────────────────────────┘
```

## Props Interface

```typescript
interface {{Entity}}Item {
  id: string;
  // Domain-specific fields for display + API payload
  name?: string;
  subtitle?: string;
  quantity?: number;
}

interface {{Entity}}BulkPrintProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: {{Entity}}Item[];             // All available items
  initialSelectedIds?: Set<string>;    // Pre-selected from parent (e.g., toolbar checkboxes)
}
```

## Pattern (Full Dialog)

```typescript
"use client";

export function {{Entity}}BulkPrintDialog({
  open, onOpenChange, items, initialSelectedIds,
}: {{Entity}}BulkPrintProps) {

  // === Selection State ===
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [copies, setCopies] = useState(1);
  const [isPrinting, setIsPrinting] = useState(false);

  // === Printer + Template State ===
  const [printers, setPrinters] = useState<PrinterConfig[]>([]);
  const [selectedPrinterId, setSelectedPrinterId] = useState("");
  const [templates, setTemplates] = useState<LabelTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  // === Sync initial selection on open ===
  useEffect(() => {
    if (open && initialSelectedIds?.size) {
      setSelectedIds(new Set(initialSelectedIds));
    } else if (!open) {
      setSelectedIds(new Set());
    }
  }, [open, initialSelectedIds]);

  // === Fetch printers + templates on open ===
  useEffect(() => {
    if (!open) return;
    // Parallel fetch: /api/printers + /api/label-templates?type={{type}}
    // Auto-select default, fallback to first
  }, [open]);

  // === Filtered list (search) ===
  const filtered = useMemo(() => { /* filter by search */ }, [items, search]);

  // === Selection helpers ===
  const toggle = useCallback((id: string) => { /* toggle single */ }, []);
  const selectAllFiltered = useCallback(() => { /* add all visible */ }, [filtered]);
  const clearAll = useCallback(() => { setSelectedIds(new Set()); }, []);

  // === Derived values ===
  const selectedCount = selectedIds.size;
  const totalLabels = selectedCount * copies;
  const previewItem = items.find(i => selectedIds.has(i.id)) ?? items[0];

  // === Print handler ===
  // POST to API with { itemIds: [...], printerId, templateId, copies }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-4 sm:p-6">
        <DialogHeader>...</DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-[1fr_280px] gap-3 sm:gap-4">
          {/* LEFT COLUMN: Item Selection */}
          {/* RIGHT COLUMN: Preview + Settings */}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 pt-3 border-t shrink-0">
          {/* Left: label count summary */}
          {/* Right: Cancel + Print N Labels */}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

## Key Sections (Copy from Canonical File)

### 1. Left Column — Item Selection List

```typescript
<div className="space-y-3 min-h-0 flex flex-col">
  {/* Search + Select All */}
  <div className="flex items-center gap-2">
    <div className="relative flex-1">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input type="search" placeholder="Search batches..." className="pl-8 h-9"
             value={search} onChange={(e) => setSearch(e.target.value)} />
    </div>
    <Button variant="outline" size="sm" onClick={allSelected ? clearAll : selectAllFiltered}
            className="shrink-0 text-xs">
      {allSelected ? "Clear all" : `Select all (${filtered.length})`}
    </Button>
  </div>

  {/* Selection badge */}
  {selectedCount > 0 && (
    <div className="flex items-center gap-2">
      <Badge variant="default" className="text-xs">{selectedCount} selected</Badge>
      <Button variant="ghost" size="sm" onClick={clearAll} className="text-xs h-6 px-2">Clear</Button>
    </div>
  )}

  {/* Scrollable item list */}
  <ScrollArea className="flex-1 min-h-[120px] max-h-[35vh] sm:max-h-[340px] border rounded-md">
    <div className="divide-y">
      {filtered.map((item) => (
        <label key={item.id} className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer">
          <Checkbox checked={selectedIds.has(item.id)} onCheckedChange={() => toggle(item.id)} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{item.code}</span>
              <span className="font-medium text-sm truncate">{item.name}</span>
            </div>
            <div className="text-xs text-muted-foreground">{item.subtitle}</div>
          </div>
          <div className="text-right text-xs text-muted-foreground shrink-0">
            {item.quantity?.toLocaleString() ?? "—"}
          </div>
        </label>
      ))}
      {filtered.length === 0 && (
        <div className="p-6 text-center text-sm text-muted-foreground">No items match your search.</div>
      )}
    </div>
  </ScrollArea>
</div>
```

### 2. Right Column — Preview + Settings (Compact)

The right column uses **compact spacing** (`space-y-1.5`, `text-xs`, `h-9` inputs) since it shares
horizontal space with the item list. This is different from the single-label dialog which uses full-size controls.

```typescript
<div className="space-y-2 sm:space-y-3 flex flex-col">
  {/* Preview — hidden on mobile, shown desktop */}
  <div className="hidden sm:flex justify-center items-center bg-muted/30 rounded-lg p-3 min-h-[160px]">
    {/* TemplatePreviewRenderer or domain fallback, scaled to fit 240px width */}
  </div>

  {/* Template Select — compact */}
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <Label className="text-xs font-medium">Label Template</Label>
      <Link href="..." className="text-xs text-primary hover:underline flex items-center gap-0.5" target="_blank">
        <Edit3 className="h-3 w-3" /> Edit <ExternalLink className="h-2.5 w-2.5" />
      </Link>
    </div>
    <Select ...><SelectTrigger className="h-9 text-xs">...</SelectTrigger></Select>
  </div>

  {/* Printer Select — compact */}
  <div className="space-y-1.5">
    <Label className="text-xs font-medium">Printer</Label>
    <Select ...><SelectTrigger className="h-9 text-xs">...</SelectTrigger></Select>
    {/* Connection info + agent offline warning */}
  </div>

  {/* Copies — plain input (no +/- spinner in bulk) */}
  <div className="space-y-1.5">
    <Label className="text-xs font-medium">Copies per label</Label>
    <Input type="number" min={1} max={100} value={copies}
           onChange={...} className="h-9 text-xs w-20" />
  </div>
</div>
```

### 3. Footer — Label Count + Actions

```typescript
<DialogFooter className="flex-row items-center justify-between gap-2 pt-3 border-t shrink-0">
  {/* Left: summary */}
  <div className="text-sm text-muted-foreground">
    {selectedCount > 0 ? (
      <>
        <span className="font-medium">{totalLabels} label{totalLabels !== 1 ? "s" : ""}</span>
        {copies > 1 && <span> ({selectedCount} x {copies})</span>}
      </>
    ) : "Select items to print"}
  </div>

  {/* Right: actions */}
  <div className="flex gap-2">
    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPrinting}>Cancel</Button>
    <Button onClick={handlePrint} disabled={isPrinting || selectedCount === 0 || !canPrint} className="gap-2">
      {isPrinting
        ? <><Loader2 className="h-4 w-4 animate-spin" /> Printing...</>
        : <><Printer className="h-4 w-4" /> Print {selectedCount > 0 ? totalLabels : ""} Labels</>}
    </Button>
  </div>
</DialogFooter>
```

## Key Differences vs Single-Label Print Dialog

| Aspect | Single Label (`label-print-dialog.md`) | Bulk Print (this template) |
|--------|---------------------------------------|---------------------------|
| **Layout** | Single column, 580px | 2-column grid, max-w-3xl |
| **Item selection** | None (item passed as prop) | Checkbox list with search + select all |
| **Preview** | Large, centered | Compact, right column, hidden on mobile |
| **Controls** | Full-size inputs | Compact (`text-xs`, `h-9`) |
| **Copies** | Spinner with +/- buttons | Plain number input |
| **Footer left** | Empty | Label count summary (`3 labels`) |
| **Print button** | "Print (N)" | "Print N Labels" |
| **Settings tab** | Yes (printer CRUD) | No — just selector inline |
| **DialogDescription** | Hidden | Visible (instruction text) |

## Required Checklist
- [ ] `open` + `onOpenChange` controlled props
- [ ] `initialSelectedIds` synced in useEffect when dialog opens
- [ ] Clear selection when dialog closes (`!open → new Set()`)
- [ ] Search filters the item list with `useMemo`
- [ ] `toggle`, `selectAllFiltered`, `clearAll` wrapped in `useCallback`
- [ ] Preview uses first selected item, fallback to first item in list
- [ ] Fetch printers + templates in parallel on open
- [ ] Auto-select default printer/template
- [ ] Label count in footer: `{totalLabels} label(s)` with multiply note when copies > 1
- [ ] Print button shows total label count: `Print {totalLabels} Labels`
- [ ] Print button disabled when: printing OR no items selected OR no valid printer
- [ ] Agent offline warning when USB printer's agent is offline
- [ ] `sm:max-w-3xl max-h-[90vh] flex flex-col` on DialogContent
- [ ] Responsive: single column on mobile, 2-column grid on sm+
- [ ] Preview hidden on mobile (`hidden sm:flex`)

## Anti-Patterns
- Do NOT use the single-label dialog pattern for multi-item jobs — the 2-column layout is essential
- Do NOT use Tabs for settings in bulk dialogs — keep it flat, users want to print fast
- Do NOT use full-size controls in the right column — compact (`text-xs`, `h-9`) to fit
- Do NOT use +/- spinner for copies in bulk — plain input is sufficient
- Do NOT forget to clear `selectedIds` when dialog closes
- Do NOT mutate the Set directly — always create `new Set(prev)` in state updates
- Do NOT show preview on mobile — it takes too much space, hide with `hidden sm:flex`

## Variations

### Simple Bulk (no item list)
Use `BulkPrintDialog.tsx` — when items are already selected (e.g., from toolbar), just need
printer/template/copies confirmation. Receives `itemCount` instead of full item list.
Good for "Print selected (3)" button flows.

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/printers` | GET | List all printers |
| `/api/label-templates?type={{type}}` | GET | List templates by type |
| `/api/print-agents` | GET | List print agents (for USB status check) |
| `/api/labels/print` | POST | Submit bulk print job (`{ batchIds, printerId, templateId, copies }`) |
