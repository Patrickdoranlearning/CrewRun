---
name: mobile-optimization
description: Enforces mobile-first UX patterns including responsive breakpoints, overflow handling, touch targets, stack-over-truncate layouts, tab strip scroll, dialog sizing, and mobile testing. Use when writing or modifying ANY UI component — dialogs, forms, pages, tables, tab strips, cards, lists — or when screenshots show clipping, truncation, cramped layouts, or 2-row tab wraps. HortiTrack is used on phones in polytunnels by staff with muddy gloves — mobile is not an afterthought.
user-invocable: false
---

# Mobile Optimization — Mobile-First UX Patterns

**HortiTrack is used on mobile phones, often one-handed, in polytunnels, by staff wearing gloves. Desktop is the secondary platform. Every UI change must render cleanly at 375px width with no clipping, no ellipsised data, and tap targets ≥ 44px.**

If the component renders "fine" on desktop but clips / truncates / cramps on a 375px viewport, it is **broken**, not "less polished".

---

## Breakpoints (Tailwind defaults — DO NOT invent new ones)

| Prefix | Min width | Target |
|---|---|---|
| (none) | 0 | **Mobile-first base** — phones, 320–639px |
| `sm:` | 640px | Large phones / small tablets portrait |
| `md:` | 768px | Tablets / small laptops |
| `lg:` | 1024px | Desktop |
| `xl:` | 1280px | Large desktop |

**Mobile-first means base classes target mobile, breakpoint prefixes add desktop behaviour.**

```tsx
// ✅ Mobile-first: stack by default, side-by-side from sm up
<div className="flex flex-col sm:flex-row sm:justify-between">

// ❌ Desktop-first: assumes side-by-side, overrides on mobile
<div className="flex flex-row flex-col sm:flex-row">  // redundant/wrong
```

Viewport height: use `dvh` (dynamic) not `vh` for anything fullscreen — mobile browser chrome changes `vh` mid-scroll.

```tsx
// ✅ accounts for mobile browser UI
<DialogContent className="max-h-[90dvh]">

// ❌ breaks on iOS Safari when address bar collapses
<DialogContent className="max-h-[90vh]">
```

---

## Overflow & Right-Edge Clipping (The #1 Regression)

### Anti-pattern: `pr-X -mr-X` without a breakpoint guard

This trick reserves space for a vertical scrollbar by negating margin. Harmless on desktop, but on mobile the negative margin pulls content *into* the parent Dialog's padding, clipping the right edge.

```tsx
// ❌ clips on mobile — the -mr-2 eats into DialogContent's p-4
<div className="grid md:grid-cols-3 gap-6 overflow-y-auto pr-2 -mr-2">

// ✅ only apply the hack where the grid actually needs it
<div className="grid md:grid-cols-3 gap-6 overflow-y-auto md:pr-2 md:-mr-2">
```

### Anti-pattern: missing `min-w-0` on flex children

Flex items default to `min-width: auto`, which refuses to shrink below their content size. The result: content overflows the parent, forces horizontal scroll, or clips.

```tsx
// ❌ long text will overflow the flex container
<div className="flex">
  <span className="flex-1">{veryLongText}</span>
</div>

// ✅ min-w-0 lets the child shrink
<div className="flex">
  <span className="flex-1 min-w-0 break-words">{veryLongText}</span>
</div>
```

**Rule**: any time you use `truncate`, `break-words`, or expect long content inside a flex row, add `min-w-0` to that child.

### Anti-pattern: fixed `mr-8` reserving space for Radix close button

shadcn `DialogContent` places the close `X` at `right-4 top-4` absolutely. `mr-8` on the header is how you prevent title overlap on desktop — but on mobile the header is narrower and `mr-8` pushes adjacent icons off the screen.

```tsx
// ❌ on mobile, icons get clipped or pushed behind the X
<div className="flex gap-2 mr-8">

// ✅ only reserve the space from sm up
<div className="flex gap-2 sm:mr-8">
```

---

## Stack Over Truncate (The Golden Rule)

On mobile, **users need to read the data, not admire the layout**. Truncating a customer name to "Laxjon Plar..." is a bug.

```tsx
// ❌ inline label:value with truncate — hides data on mobile
<div className="flex justify-between gap-3">
  <dt>Grown For</dt>
  <dd className="truncate text-right">{customerName}</dd>
</div>

// ✅ stack on mobile, inline from sm up
<div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-3 py-1.5">
  <dt className="text-muted-foreground text-xs sm:text-sm">Grown For</dt>
  <dd className="font-medium sm:text-right min-w-0 break-words">{customerName}</dd>
</div>
```

When a label/value row pattern repeats 3+ times in the same file, extract a file-local `DetailRow` helper. Don't promote it to a shared component until a second consumer shows up.

### When truncate *is* acceptable
- Single-line list rows where the full value is accessible on tap (click → detail page)
- Sidebar/nav items with icons where the label is secondary
- **Never** for primary data the user came to this screen to read

---

## Tab Strips

shadcn `TabsList` can wrap to 2 rows on narrow viewports, which looks cramped. Horizontal scroll is the correct pattern.

```tsx
// ✅ forces single-row scroll on mobile, normal row on desktop
<TabsList className="flex-nowrap whitespace-nowrap overflow-x-auto no-scrollbar gap-1 h-auto">
  <TabsTrigger value="summary" className="whitespace-nowrap px-2 sm:px-3">
    Summary
  </TabsTrigger>
  {/* ... */}
</TabsList>
```

Key classes:
- `flex-nowrap` on the list — prevents wrapping
- `whitespace-nowrap` on both list and triggers — prevents label word-break
- `overflow-x-auto no-scrollbar` — native scroll without visible bar
- `px-2 sm:px-3` on triggers — tighter padding on mobile so more tabs are visible at once

**Don't** hide tabs into a "More" dropdown — discoverability is worse than scroll.
**Don't** convert labels to icon-only on mobile unless every tab already has an icon on desktop (snapshot parity).

---

## Dialog vs Sheet

| Scenario | Use |
|---|---|
| Short form (< 5 fields), confirm/simple action | `Dialog` — fine on both |
| Long form, detail view, multi-tab content | `Dialog` with `max-h-[90dvh]` + internal scroll — **keep on mobile**, don't switch to Sheet mid-stream |
| Picker / filter drawer (secondary content) | `Sheet` — slides from bottom/side |
| Fullscreen mobile task flow | `Sheet` with `side="bottom"` + `h-[95dvh]` |

**Avoid conditional Dialog-on-desktop + Sheet-on-mobile**. Doubles maintenance, usually solvable with dialog padding/sizing tweaks.

Standard mobile-friendly dialog shape:

```tsx
<DialogContent className="max-w-4xl max-h-[90dvh] grid-rows-[auto_1fr_auto] p-3 sm:p-4 md:p-6">
  {/* header: auto */}
  {/* body: 1fr with overflow-y-auto */}
  {/* footer: auto */}
</DialogContent>
```

- `w-[calc(100%-2rem)]` is inherited from shadcn default — gives 16px gutters on mobile
- `p-3 sm:p-4 md:p-6` claws back 8px horizontal on mobile for content
- `grid-rows-[auto_1fr_auto]` keeps footer stuck to bottom, body scrolls

---

## Touch Targets

**Minimum 44×44px** (iOS HIG) / **48×48px** (Material). Applies to anything tappable.

```tsx
// ❌ 32px button — too small for gloved hands
<button className="h-8 w-8">

// ✅ 44px via h-11 (44px) or size="icon" on shadcn Button
<Button size="icon" className="h-11 w-11">
```

Default shadcn `Button` sizes — check before shrinking:
- `default` — h-10 (40px) — borderline, fine for precision desktop
- `sm` — h-9 (36px) — **desktop only**
- `icon` — h-10 w-10 — bump to `h-11 w-11` for mobile-primary buttons
- `lg` — h-11 (44px) — correct default for mobile-primary actions

Spacing between tappable items: **≥ 8px** (`gap-2`) to prevent mis-taps.

---

## Tables on Mobile

Tables don't collapse. Two options:

```tsx
// Option A: horizontal scroll (preserves columns)
<div className="overflow-x-auto">
  <table className="min-w-[600px]">...</table>
</div>

// Option B: card-per-row on mobile (rewrites to stacked layout)
<div className="hidden md:block">
  <table>...</table>
</div>
<div className="md:hidden space-y-2">
  {rows.map(row => <CardRow {...row} />)}
</div>
```

**Default to Option A** (horizontal scroll) unless the table has > 4 columns or card view is clearly better UX. Don't build card view speculatively.

---

## Forms on Mobile

- Full-width inputs by default (`w-full` on every Input/Select/Textarea)
- `type="tel"`, `type="email"`, `inputMode="decimal"` — triggers correct mobile keyboard
- Stacked labels, not inline (`<FormLabel>` above `<FormControl>`, not beside)
- Submit button full-width on mobile: `<Button className="w-full sm:w-auto">`
- Avoid multi-column form grids on mobile (`grid-cols-1 sm:grid-cols-2`)
- Place primary action at the **bottom** of the visible area (thumb reach), sticky if form is long

```tsx
// ✅ sticky footer with primary action — reachable with thumb
<DialogFooter className="sticky bottom-0 bg-background border-t pt-3 -mx-3 px-3 sm:mx-0 sm:px-0">
  <Button type="submit" className="w-full sm:w-auto">Save</Button>
</DialogFooter>
```

---

## Cards & Lists

- List item content: `min-w-0` on the flex child holding text, `shrink-0` on icons/avatars
- Avoid hover-only affordances — mobile has no hover. Every action must be reachable via tap.
- Swipe-to-delete / swipe-to-archive: only build if user explicitly asks. Confusing without visual cue.

```tsx
// ✅ standard list row
<div className="flex items-center gap-3 p-3 border-b">
  <Avatar className="shrink-0" />
  <div className="flex-1 min-w-0">
    <div className="font-medium truncate">{title}</div>
    <div className="text-sm text-muted-foreground truncate">{subtitle}</div>
  </div>
  <ChevronRight className="shrink-0 text-muted-foreground" />
</div>
```

Here `truncate` IS correct — tapping the row opens a detail view with the full text.

---

## Headers & Navigation

- Mobile nav: `Sheet` triggered from a hamburger icon — not inline tabs
- Page headers: title + single primary action on mobile; secondary actions behind `⋯`
- Breadcrumbs: hide all but the last parent on `< sm` (`hidden sm:inline`)
- Sticky headers: `sticky top-0 bg-background z-10` — account for backdrop blur on iOS (`backdrop-blur supports-[backdrop-filter]:bg-background/80`)

---

## Mobile Testing Checklist (Mandatory Before Claiming Done)

When you modify any UI, verify at these viewports using browser devtools device mode:

| Viewport | Device analog | What to check |
|---|---|---|
| **320px** | iPhone SE (1st gen) | Worst case — nothing should clip, all CTAs reachable |
| **375px** | iPhone SE 2/3, iPhone 12 mini | Most common small phone — primary test target |
| **390px** | iPhone 14/15 | Modern small phone |
| **414px** | iPhone Plus / Pro Max | Large phone baseline |
| **640px** | `sm` boundary | Clean transition from mobile to tablet layout |
| **768px** | `md` boundary / iPad portrait | Tablet layout kicks in |
| **1280px** | Desktop | Full desktop layout, matches any visual snapshot |

At each mobile viewport, check:
- [ ] No content clips past the right edge
- [ ] All text values visible (no "Name..." truncation of primary data)
- [ ] All tappable elements ≥ 44px
- [ ] Forms fit without horizontal scroll
- [ ] Dialogs leave ≥ 16px gutter on each side
- [ ] Tab strips scroll horizontally, don't wrap to 2 rows
- [ ] Sticky footers (modal CTAs) visible above keyboard when input is focused
- [ ] Primary action reachable with thumb (bottom half of screen)

**If you cannot run a browser**: say so explicitly. Do NOT claim mobile is fixed without testing. Type-check pass ≠ mobile works.

---

## FIXED-REGISTRY Interaction

Mobile optimization work often touches files with **visual snapshots** in `.claude/FIXED-REGISTRY.md`. Most snapshots are desktop-only, so:

1. Check the registry BEFORE editing
2. Add all mobile changes behind breakpoint prefixes (`sm:`, `md:`) so desktop (`md:` and up) stays pixel-identical to the snapshot
3. Use `Edit` (surgical), never `Write` (full file replace)
4. After edits, re-verify desktop at ≥ `md` width — if the snapshot is pixel-identical, the registry entry survives
5. Register mobile-specific fixes as new snapshot entries only if the change is load-bearing (stabilises a regression-prone layout)

---

## Anti-patterns Round-up (NEVER do these)

- `overflow-hidden` or `truncate` on primary data the user came to read
- Desktop-first classes with mobile overrides (`flex-row sm:flex-col`)
- `vh` instead of `dvh` for modal heights
- `pr-X -mr-X` without breakpoint guard
- Flex children without `min-w-0` when content can be long
- Tab strips without `flex-nowrap whitespace-nowrap`
- Buttons < 44px on anything the user is expected to tap
- Conditional rendering of two different components for mobile vs desktop when responsive classes would do
- Hiding primary actions in icon-only buttons without `aria-label`
- Hover-only affordances (mobile has no hover)
- Fixed pixel widths (`w-[400px]`) that don't respect viewport
- Assuming keyboard presence — mobile keyboards eat half the screen
- Claiming "mobile fixed" without testing at 375px

---

## Examples From This Codebase (Copy / Don't Copy)

Real HortiTrack code grounded in concrete file references. Prefer copying the **Good** patterns before writing your own.

### ✅ Good — emulate these

**`DialogForm` — dialog height with mobile-first `dvh`**
[src/ui/templates/dialogs/DialogForm.tsx:61](src/ui/templates/dialogs/DialogForm.tsx#L61)
```tsx
<DialogContent className="flex flex-col max-h-[100dvh] md:max-h-[85vh]">
```
Full viewport on mobile (`100dvh` accounts for address bar), capped on desktop. `flex flex-col` + child `flex-1 min-h-0` gives a scrolling body with stuck header/footer.

**`ModulePageHeader` — truncate that doesn't break the layout**
[src/ui/layout/ModulePageHeader.tsx:12-26](src/ui/layout/ModulePageHeader.tsx#L12-L26)
```tsx
<div className="flex flex-wrap items-center justify-between gap-4">
  <div className="min-w-0">
    <h1 className="font-headline text-3xl sm:text-4xl truncate">{title}</h1>
  </div>
  <div className="flex w-full sm:w-auto flex-col sm:flex-row items-start sm:items-center gap-2">
    {actionsSlot}
  </div>
</div>
```
Three things done right: `min-w-0` on the title wrapper so `truncate` works, `flex-wrap` so actions drop to next line when needed, actions stack vertically full-width on mobile and go inline from `sm:` up. Also: truncating a title is fine because it's display context, not primary data the user is trying to read.

**`SubNav` — horizontal scroll tab/nav pattern**
[src/ui/layout/SubNav.tsx:33](src/ui/layout/SubNav.tsx#L33)
```tsx
<nav className="flex items-center gap-1 overflow-x-auto py-2">
  <span className="shrink-0 ...">{moduleLabel}</span>
  {items.map(...)}
</nav>
```
`overflow-x-auto` + `shrink-0` on each child = clean horizontal scroll. This is the pattern tab strips should follow.

**Trolley capacity — responsive table with progressive column hiding**
[src/app/settings/trolley-capacity/page.tsx:279-288](src/app/settings/trolley-capacity/page.tsx#L279-L288)
```tsx
<div className="overflow-x-auto">
  <Table>
    <TableHead>Configuration</TableHead>
    <TableHead className="hidden sm:table-cell">Priority</TableHead>
    <TableHead className="text-center">Shelves / Trolley</TableHead>
    <TableHead className="hidden md:table-cell">Notes</TableHead>
```
Two escape hatches: `overflow-x-auto` if the table's too wide, AND `hidden sm:table-cell` / `hidden md:table-cell` on secondary columns. Keep the essential column visible on mobile, hide the fluff. Use this when you have 4+ columns and one clearly-primary column.

**`ModuleTabs` mobile nav via Sheet**
[src/ui/layout/ModuleTabs.tsx:40](src/ui/layout/ModuleTabs.tsx#L40)
Sheet from the left with ScrollArea inside for long nav lists. The canonical mobile nav pattern — don't reinvent it.

---

### ❌ Bad — fix these, don't copy

**FeeSettings — grid-cols-2 with no mobile collapse**
[src/app/settings/fees/FeeSettingsClient.tsx:464](src/app/settings/fees/FeeSettingsClient.tsx#L464)
```tsx
// ❌ current — two inputs side-by-side at 320px
<div className="grid grid-cols-2 gap-4">
  {/* Amount input */}
  {/* Unit select */}
</div>

// ✅ fix — stack on mobile, side-by-side from sm
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
```
Any grid with 2+ columns needs `grid-cols-1 sm:grid-cols-2` (or later) unless the inputs are always tiny (e.g. `h:mm` time pickers).

**CreateButton — `h-[85vh]` instead of `dvh`**
[src/ui/layout/CreateButton.tsx:189](src/ui/layout/CreateButton.tsx#L189)
```tsx
// ❌ current — vh jumps when iOS Safari address bar collapses
<SheetContent className="h-[85vh] max-h-[85dvh] ...">

// ✅ fix — dvh throughout
<SheetContent className="h-[85dvh] max-h-[85dvh] ...">
```
The `max-h-[85dvh]` cap was added after the `h-[85vh]` base — the fix was half-applied. Use `dvh` everywhere for mobile modals.

**Fee cards — flex row with no mobile stack**
[src/app/settings/fees/FeeSettingsClient.tsx:238](src/app/settings/fees/FeeSettingsClient.tsx#L238)
```tsx
// ❌ content + actions fight for width at 375px
<div className="flex items-start justify-between gap-4">

// ✅ stack on mobile
<div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
```

**Picker specializations — sub-44px button in table cell**
[src/app/settings/picker-specializations/page.tsx:402](src/app/settings/picker-specializations/page.tsx#L402)
```tsx
// ❌ h-9 = 36px, below the 44px touch target
<Button className="h-9 w-full min-w-[60px]">

// ✅ h-11 = 44px, or use the default Button without overriding height
<Button className="h-11 w-full">   // or just <Button variant="outline">
```
In-table buttons are a common offender — agents shrink them to fit row height and end up with un-tappable controls.

**`batch-detail-dialog` — the motivating example**
[src/components/batch-detail-dialog.tsx](src/components/batch-detail-dialog.tsx) (see [.claude/plans/batch-dialog-mobile-optimization.md](.claude/plans/batch-dialog-mobile-optimization.md))
Three classic mistakes stacked: `pr-2 -mr-2` without a breakpoint guard (right-edge clipping), `truncate` on customer/variety names (data users came to read), hard-coded `mr-8` on header icons (pushes into Radix close button on mobile). The plan walks through all three fixes — read it when similar dialogs need the same treatment.

---

## When This Skill Applies

Auto-trigger this skill when:
- Writing or editing any `.tsx` file with JSX
- The conversation mentions mobile, responsive, viewport, breakpoint, overflow, clipping, truncate, Sheet, Dialog sizing, or a screenshot shows a mobile-looking issue
- A plan document includes a mobile optimization section
- The user says "it looks bad on my phone", "in the polytunnel", "on iPad", or shows a narrow-viewport screenshot
- Modifying any component in `src/ui/templates/`, `src/components/layout/`, dialogs, forms, tables, or tab strips

**If you're about to write a UI change and haven't consulted this skill, stop and consult it first.**
