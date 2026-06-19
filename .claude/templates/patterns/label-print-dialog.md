# Template: Label Print Dialog

**Category**: dialog | **Complexity**: M | **When to use**: Single-label printing dialog with printer/template selection, preview, and copies

## Canonical Example File
- `src/components/BatchLabelPreview.tsx` — Batch label print dialog (THE reference implementation)

## Also See
- `src/components/batches/PassportPrintDialog.tsx` — Simpler variant (no Settings tab)
- `src/components/sales/SaleLabelPrintWizard.tsx` — Extended variant with inline settings

## Key Imports
```typescript
import { useEffect, useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescriptionHidden,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/lib/toast";
import {
  Printer, Settings2, Loader2, AlertCircle, Plus, Minus,
  Edit3, ExternalLink,
} from "lucide-react";
import Link from "next/link";
```

## Pattern Structure

```
┌─────────────────────────────────────┐
│  🖨 Print {{LabelType}} • {{id}}   │  ← DialogHeader with icon + context
├──────────────┬──────────────────────┤
│  🖨 Print    │  ⚙ Settings         │  ← TabsList (2 cols)
├──────────────┴──────────────────────┤
│                                     │
│   ┌───────────────────────────┐     │
│   │     LABEL PREVIEW         │     │  ← bg-muted/30 rounded-lg min-h-[180px]
│   │   (domain-specific)       │     │
│   └───────────────────────────┘     │
│                                     │
│   Printer                           │  ← Select with Default badge
│   [ZDesigner GT800 ▼]              │
│   zebra • USB via Agent             │  ← connection info subtitle
│                                     │
│   Label Template    ✏ Edit Layout ↗ │  ← Select + external link
│   [75x50mm Batch  (75×50mm) ▼]     │
│                                     │
│   Number of Copies                  │
│   [−]  [ 1 ]  [+]  label           │  ← spinner 1-100
│                                     │
├─────────────────────────────────────┤
│              Cancel    🖨 Print     │  ← DialogFooter
└─────────────────────────────────────┘
```

## Shared Types

```typescript
type PrinterItem = {
  id: string;
  name: string;
  type: string;             // "zebra" | "dymo" | "brother" | "generic"
  connection_type: string;  // "network" | "agent"
  host?: string;
  port?: number;
  is_default: boolean;
  dpi: number;
};

type LabelTemplate = {
  id: string;
  name: string;
  description?: string;
  label_type: string;       // "batch" | "passport" | "sale" | "trolley"
  width_mm: number;
  height_mm: number;
  margin_mm: number;
  dpi: number;
  is_default: boolean;
  layout?: { fields: TemplateField[] };
};
```

## Pattern (Full Dialog)

```typescript
"use client";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  // Domain-specific data props
  {{entity}}: {
    id: string;
    // ... domain fields for preview + API payload
  };
};

export default function {{Entity}}PrintDialog({ open, onOpenChange, {{entity}} }: Props) {
  // === State ===
  const [printers, setPrinters] = useState<PrinterItem[]>([]);
  const [templates, setTemplates] = useState<LabelTemplate[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [copies, setCopies] = useState<number>(1);
  const [isPrinting, setIsPrinting] = useState(false);
  const [activeTab, setActiveTab] = useState("print");

  // === Fetch on open ===
  useEffect(() => {
    if (open) {
      fetchPrinters();
      fetchTemplates();
    }
  }, [open]);

  // fetchPrinters → GET /api/printers → auto-select default
  // fetchTemplates → GET /api/label-templates?type={{labelType}} → auto-select default

  // === Print handler ===
  // POST /api/labels/print-{{type}} → { ...domainData, copies, printerId, templateId }
  // Success: toast + onOpenChange(false)
  // Error: toast.error(message)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[580px] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Print {{LabelType}} • {{identifier}}
          </DialogTitle>
          <DialogDescriptionHidden>...</DialogDescriptionHidden>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}
              className="w-full flex-1 min-h-0 flex flex-col">
          <TabsList className="grid w-full grid-cols-2 flex-shrink-0">
            <TabsTrigger value="print">🖨 Print</TabsTrigger>
            <TabsTrigger value="settings">⚙ Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="print" className="space-y-4 mt-4 flex-1 overflow-y-auto pr-1">
            {/* 1. PREVIEW — domain-specific component */}
            {/* 2. PRINTER SELECT — with Default badge + connection subtitle */}
            {/* 3. TEMPLATE SELECT — with dimensions + Edit Layout link */}
            {/* 4. COPIES SPINNER — +/- buttons, range 1-100, "label"/"labels" */}
          </TabsContent>

          <TabsContent value="settings" className="space-y-4 mt-4 flex-1 overflow-y-auto pr-1">
            {/* PrinterSettings sub-component — CRUD printers inline */}
          </TabsContent>
        </Tabs>

        <Separator className="my-2 flex-shrink-0" />

        <DialogFooter className="gap-2 sm:gap-0 flex-shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handlePrint}
                  disabled={isPrinting || (printers.length > 0 && !selectedPrinter)}
                  className="min-w-[100px]">
            {isPrinting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Printing...</>
                        : <><Printer className="mr-2 h-4 w-4" /> Print {copies > 1 ? `(${copies})` : ""}</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

## Key Sections (Copy from Canonical File)

### 1. Label Preview
```typescript
<div className="flex justify-center items-center py-4 bg-muted/30 rounded-lg min-h-[180px]">
  {selectedTemplateData?.layout?.fields ? (
    <TemplatePreviewRenderer
      fields={selectedTemplateData.layout.fields}
      data={{...domainData} as LabelData}
      widthMm={selectedTemplateData.width_mm}
      heightMm={selectedTemplateData.height_mm}
      marginMm={selectedTemplateData.margin_mm}
      scale={Math.min(4, 280 / selectedTemplateData.width_mm)}
    />
  ) : (
    <DomainFallbackPreview {...props} />
  )}
</div>
```

### 2. Printer Select (with connection info)
```typescript
<div className="space-y-2">
  <Label className="text-sm font-medium">Printer</Label>
  {printers.length > 0 ? (
    <Select value={selectedPrinter} onValueChange={setSelectedPrinter}>
      <SelectTrigger><SelectValue placeholder="Select a printer" /></SelectTrigger>
      <SelectContent>
        {printers.map((printer) => (
          <SelectItem key={printer.id} value={printer.id}>
            <div className="flex items-center gap-2">
              <span>{printer.name}</span>
              {printer.is_default && <Badge variant="secondary" className="text-xs">Default</Badge>}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  ) : (
    <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
      <AlertCircle className="h-4 w-4 flex-shrink-0" />
      <span className="text-sm">No printers configured. Go to Settings tab to add a printer.</span>
    </div>
  )}
  {selectedPrinterData && (
    <p className="text-xs text-muted-foreground">
      {selectedPrinterData.type} • {selectedPrinterData.connection_type === "agent"
        ? "USB via Agent" : `${selectedPrinterData.host}:${selectedPrinterData.port}`}
    </p>
  )}
</div>
```

### 3. Template Select (with Edit Layout link)
```typescript
<div className="space-y-2">
  <div className="flex items-center justify-between">
    <Label className="text-sm font-medium">Label Template</Label>
    <Link
      href={selectedTemplate ? `/settings/labels/editor?id=${selectedTemplate}` : "/settings/labels/editor"}
      className="text-xs text-primary hover:underline flex items-center gap-1"
      target="_blank"
    >
      <Edit3 className="h-3 w-3" /> Edit Layout <ExternalLink className="h-3 w-3" />
    </Link>
  </div>
  {templates.length > 0 ? (
    <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
      {/* SelectItems show: name + (width×height mm) + Default badge */}
    </Select>
  ) : (
    <p className="text-sm text-muted-foreground">Using default template</p>
  )}
</div>
```

### 4. Copies Spinner
```typescript
<div className="space-y-2">
  <Label className="text-sm font-medium">Number of Copies</Label>
  <div className="flex items-center gap-2">
    <Button variant="outline" size="icon"
            onClick={() => setCopies(Math.max(1, copies - 1))} disabled={copies <= 1}>
      <Minus className="h-4 w-4" />
    </Button>
    <Input type="number" min={1} max={100} value={copies}
           onChange={(e) => setCopies(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))}
           className="w-20 text-center" />
    <Button variant="outline" size="icon"
            onClick={() => setCopies(Math.min(100, copies + 1))} disabled={copies >= 100}>
      <Plus className="h-4 w-4" />
    </Button>
    <span className="text-sm text-muted-foreground ml-2">
      {copies === 1 ? "label" : "labels"}
    </span>
  </div>
</div>
```

### 5. PrinterSettings Sub-component
The canonical file includes a full `PrinterSettings` component embedded in the Settings tab.
Copy the entire `PrinterSettings` function from `BatchLabelPreview.tsx` — it handles:
- **List printers** — card per printer with Test / Set Default / Delete
- **Add printer dialog** — nested Dialog with network/USB-agent connection types
- **Test printer** — POST `/api/printers/{id}/test`
- **Set default** — PUT `/api/printers/{id}` with `{ is_default: true }`
- **Delete printer** — DELETE `/api/printers/{id}` with confirm()

## Required Checklist
- [ ] `open` + `onOpenChange` controlled props
- [ ] `DialogDescriptionHidden` for a11y
- [ ] Fetch printers + templates on `open` (in useEffect)
- [ ] Auto-select default printer/template, fallback to first item
- [ ] Print button disabled while printing OR if printers exist but none selected
- [ ] Loading spinner on Print button during print
- [ ] `toast.success` with plural-aware message ("label" vs "labels")
- [ ] Close dialog on successful print: `onOpenChange(false)`
- [ ] Separator before footer
- [ ] `sm:max-w-[580px] max-h-[90vh] overflow-hidden flex flex-col` on DialogContent
- [ ] `flex-shrink-0` on Header + Footer, `flex-1 overflow-y-auto` on body

## Anti-Patterns
- Do NOT manage open state internally — parent controls via `open` / `onOpenChange`
- Do NOT forget the Settings tab — users need printer management inline
- Do NOT use Skeleton loaders for printers — silent fail with empty state is fine
- Do NOT hardcode printer connection display — check `connection_type === "agent"` vs network
- Do NOT mix up `copies` (print count) with `quantity` (domain quantity on the label)

## Variations

### Simple (no Settings tab)
Use `PassportPrintDialog.tsx` — drops the Tabs wrapper entirely, just has
preview + printer + template + copies in a flat layout. Good for secondary/rarely-used
print dialogs where users shouldn't manage printers.

### Extended (with embedded settings)
Use `SaleLabelPrintWizard.tsx` — Settings tab includes both template management
and printer management. Good when the dialog is the primary entry point for a label type.

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/printers` | GET | List all printers |
| `/api/printers` | POST | Add new printer |
| `/api/printers/{id}` | PUT | Update printer (e.g., set default) |
| `/api/printers/{id}` | DELETE | Remove printer |
| `/api/printers/{id}/test` | POST | Send test label |
| `/api/label-templates?type={{type}}` | GET | List templates by type |
| `/api/labels/print-{{type}}` | POST | Submit print job |
