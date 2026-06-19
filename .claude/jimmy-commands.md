# Jimmy Quick Commands (Opus 4.7 — 10 Opus / 2 Sonnet)

## Quick Start
```
# === CORE (your 5 most-used) ===
jimmy fix [X]          # Fix a bug (--urgent for hotfix)
jimmy plan [X]         # Plan a feature (--dual for competing plans)
jimmy dual-plan [X]    # Two competing plans (shorthand for plan --dual)
jimmy template list    # Browse all templates before building
jimmy execute PLAN.md  # Run the plan (--mode standard|thorough|paranoid)

# === ALSO AVAILABLE ===
jimmy build [X]        # Build a feature (auto-detects scope)
jimmy review           # Code review (auto-scales depth, --wide for 1M context)
jimmy ship             # Full ship pipeline (--wide for holistic review)
jimmy audit            # Full codebase audit (4 Opus agents parallel)
jimmy status           # Where am I?
jimmy continue         # Resume from STATUS.md
jimmy wrap up          # End session properly

# === GIT & DOCS ===
jimmy commit-msg       # Draft a conventional commit message from diff
jimmy doc-sync         # Check/update docs to match code changes
jimmy roadmap show     # View product roadmap with status
```

**Rule**: Complex feature? Use `dual-plan`. Simple task? Use `build` or `fix`. Check `template list` before writing new code. Run `doc-sync` before shipping.

---

## Plan-First Development

**Every non-trivial task should have a plan.** Plans live in `.claude/plans/`.

### Plan Location
```
.claude/plans/              # Active plans
.claude/plans/completed/    # Completed plans (archived)
```

### When to Use What

| Complexity | Command | Creates |
|------------|---------|---------|
| Complex feature | `jimmy plan [X] --dual` | Full plan with alternatives |
| Standard feature | `jimmy plan [X]` | Full plan |
| Simple feature | `jimmy build [X]` | Mini plan |
| Complex bug | `jimmy fix [X]` | Mini plan |
| Simple bug | `jimmy fix [X]` | No plan |

### Dual-Plan (RECOMMENDED for Complex Features)

```bash
jimmy dual-plan [feature]
jimmy dual-plan [feature] --perspectives "MVP speed" "proper architecture"
```

**What it does:**
1. Runs TWO planners (Opus) in parallel with different perspectives
2. Each creates a complete plan
3. Jimmy evaluates and synthesizes the best approach
4. Results in a superior plan that considers alternatives

---

## Core Commands

### `jimmy build [X]` — Build a Feature
**Replaces**: `new`, `add`, `change`, `feature`
**Auto-detects scope** from description — no need to pick the right command.

```
context-scout → [plan if complex] → [data-engineer if DB] → feature-builder → verifier → tester → validator
```

**Agents**: 4-8 depending on scope
**Example**: `jimmy build customer-portal`

### `jimmy fix [X]` — Fix a Bug
**Replaces**: `fix`, `hotfix`, `bugfix`
**Auto-detects severity.** Add `--urgent` for production hotfixes.

```
context-scout → [Jimmy debug if complex] → feature-builder → verifier → tester → validator
```

**Agents**: 3-5
**Example**: `jimmy fix batch-quantity-not-updating`
**Example**: `jimmy fix auth-session-expiring --urgent`

### `jimmy review` — Code Review
**Replaces**: `check`, `audit` (for code), `turbo review`, `quality`
**Auto-scales** from quick (2 agents) to thorough (3 agents) based on scope.
**Use `--wide`** for holistic 1M-context review → Opus sharpening (large changesets, plan validation).

```
Standard: (reviewer + security-auditor) parallel [+ module-reviewer for thorough]
Wide:     context-scout (aggressive) → reviewer (Sonnet 1M) → Jimmy (Opus sharpens)
```

**Agents**: 2-3 (standard), 2 + Opus pass (wide)
**Example**: `jimmy review`
**Example**: `jimmy review --wide` (10+ files changed, or validating a plan)

### `jimmy plan [X]` — Plan a Feature
**Replaces**: `plan`, `turbo plan`, `journey`
**Use `--dual`** for competing plans (RECOMMENDED for complex features).

```
context-scout → planner → PLAN.md
```

**Agents**: 2-3
**Example**: `jimmy plan customer-analytics`
**Example**: `jimmy plan reports --dual --perspectives "charts" "tables"`

### `jimmy ship` — Ship Pipeline
**Replaces**: `ready`, `ship`, `release`
**Full validation before merge.** Use `--wide` to add holistic review for large releases.

```
Standard: verifier → (reviewer + security-auditor) parallel → validator
Wide:     verifier → Wide Review Pipeline → (security-auditor) → validator
```

**Agents**: 4 (standard), 4 + Opus pass (wide)
**Example**: `jimmy ship`
**Example**: `jimmy ship --wide` (large release with many changes)

### `jimmy audit` — Full Codebase Audit
**Maximum parallel review coverage + codebase health.**

```
(reviewer + security-auditor + validator + drift-detector) ALL parallel
```

**Agents**: 4 (all parallel!)
**Example**: `jimmy audit`

---

## Managing Commands

| Command | Action |
|---------|--------|
| `jimmy status` | Session summary |
| `jimmy pending` | Uncommitted changes, failing tests, TODOs |
| `jimmy wrap up` | 5 pillars: **Verify** (validator) → **Fix Registry** (protect working fixes) → **Template** (capture reusable patterns) → **Commit** (hook-gated) → **Handover** (doc-sync + RESUME POINT + PROGRESS.md append + STATUS.md archive) |
| `jimmy continue` | Resume: read RESUME POINT at top of STATUS.md → latest PROGRESS.md entry → then decide next action |

---

## Special Commands

| Command | Action |
|---------|--------|
| `jimmy auto [task]` | Auto-detect workflow from description |
| `jimmy schema [X]` | DB changes: paranoid mode mandatory |
| `jimmy paranoid [X]` | Maximum caution: approval gates on every step |
| `jimmy test [X]` | tester validates against FEATURES.md |
| `jimmy drift` | Run drift-detector for codebase health |
| `jimmy debug [X]` | Jimmy does deep investigation directly (Opus) |
| `jimmy snapshot [description]` | Screenshot a working UI element → register in FIXED-REGISTRY |
| `jimmy execute PLAN.md` | Execute a plan (`--mode standard|thorough|paranoid`) |

---

## Git & Docs Commands

### `jimmy commit-msg` — Draft Conventional Commit Message

Reads the git diff and generates a well-formatted conventional commit message. **Read-only** — does not stage or commit anything.

```
git diff --staged → analyze changes → generate message → print to terminal
```

**Behavior**:
- Reads `git diff --staged` to see what's being committed
- If nothing staged, reads `git diff` and notes files need staging first
- Reads recent `git log --oneline -10` to match the repo's commit style
- Generates conventional commit format: `type(scope): description`
  - Types: `feat`, `fix`, `refactor`, `chore`, `docs`, `style`, `test`, `perf`, `build`
  - Scope auto-detected from file paths (e.g., `src/server/sales/` → `sales`)
  - Multi-line body with bullet points for multi-file changes
- Prints the message — user copies and runs `git commit -m "..."` themselves

**Example output**:
```
feat(dispatch): add processing group filter bar

- Add ProcessingGroupFilterBar component for manager view
- Add merge-processing-groups utility for group consolidation
- Update ProcessingManagementClient with new filter/stats components
```

**Pre-commit hook**: when the user runs `git commit`, `.claude/scripts/hooks/pre-commit-check.sh` fires automatically — runs `npm run lint` + `npm run typecheck` vs `.claude/typecheck-baseline`. First commit of a session takes 30–90s. If blocked, fix the errors first (don't suggest `--no-verify` unless the user explicitly asks).

### `jimmy doc-sync` — Keep Docs in Sync with Code

Checks if code changes affect documented workflows and proposes doc updates.

```
git diff → identify changed domains → check FEATURES.md → check STATUS.md → propose updates → apply
```

**Behavior**:
- Scans the diff for which domains changed (production, sales, dispatch, auth, IPM, etc.)
- Maps file paths to FEATURES.md sections
- Checks if acceptance criteria or user stories need updating
- Updates STATUS.md "Files Recently Modified" and "Recent Decisions" sections
- Presents proposed changes to user for approval before applying
- Flags:
  - `--auto`: Apply without asking (for use inside `jimmy ship`)
  - `--check-only`: Report what's stale without modifying anything

**Example**: `jimmy doc-sync` after building a new dispatch feature

**Integration**:
- `jimmy ship` runs `doc-sync --auto` before final validation
- `jimmy wrap up` runs `doc-sync` as Pillar 5 (Handover)
- `jimmy build`/`jimmy fix` can trigger `--check-only` to warn about stale docs

---

### `jimmy wrap up` — Session Close (5 Pillars)

**Wrap-up is NOT just "commit and go".** It is a five-pillar closing ritual that preserves institutional memory. Skip any pillar and you lose information that can't be cheaply recovered next session.

Jimmy runs wrap-up automatically when any code was changed in the session. It is skipped only for pure planning/chat sessions.

#### Pillar 1 — Verify (Ensure all changes were done correctly)
Run `validator` to cross-check the session:
- All intended edits actually landed (no silent rollbacks)
- No scope creep outside the declared change scope
- No FIXED-REGISTRY regressions — protected patterns still intact
- Touched files pass lint/types/tests

If validator finds drift, fix it before moving to Pillar 2.

#### Pillar 2 — Fix Registry (Protect what's working)
If Pillar 1 confirms things work, run the **Fix Registration Gate**:
- Collect session fixes from handoffs + scan diff for behavioral changes
- Ask the user (via `AskUserQuestion`) which fixes to promote
- Write each confirmed fix into `.claude/FIXED-REGISTRY.md` with file, lines, what was fixed, and the key code pattern to preserve
- **This is the core of wrap-up.** It is how regressions get stopped across sessions. Never skip when code changed.

#### Pillar 3 — Template (Build the template library)
Scan the session for reusable patterns:
- New dialogs, wizards, forms, pages, actions, layouts worth harvesting?
- Cross-reference `.claude/templates/CATALOG.md` for gaps this session could fill
- Ask the user which to capture, then run `jimmy template capture [file]` (or `jimmy template add` for UI components)
- If nothing is worth capturing, say so explicitly ("no new templates this session") — make it a conscious choice

#### Pillar 4 — Commit (Push to GitHub)
Close the git loop:
1. Run `commit-msg` — generate a conventional commit message from diff + recent log
2. Present the message and **ask the user to approve** before committing
3. On approval, stage files by name (never `git add -A`) and commit
4. **Pre-commit hook fires automatically** — `.claude/scripts/hooks/pre-commit-check.sh` runs `npm run lint` + `npm run typecheck` vs `.claude/typecheck-baseline`. If it blocks, fix the errors (don't `--no-verify` unless user explicitly asks). If typecheck improved, lower the baseline: `echo <n> > .claude/typecheck-baseline`.
5. Ask the user whether to `git push` — do NOT push without explicit approval
6. Remind about `gh pr create` if a PR is expected

If the user declines to commit, print the message for later and note this in Pillar 5.

#### Pillar 5 — Handover (Document status)
Preserve context for the next session:
1. Run `doc-sync` — update FEATURES.md/other docs to match this session's changes
2. **Refresh RESUME POINT** at top of `STATUS.md` (5 bullets: current state · what's next · blockers · standing rules · latest commit SHA)
3. **Append a new entry to `PROGRESS.md`** — `## YYYY-MM-DD — Title` with bullet summary + commit SHAs + plan links (newest on top)
4. Archive the detailed session handoff below the RESUME POINT in `STATUS.md` with:
   - Completed / in-progress / next session priorities
   - Files modified
   - **Fixed Registry Updates** — entries added in Pillar 2
   - **Templates Captured** — entries from Pillar 3 (or "none")
   - **Commit Status** — committed/pushed/pending
   - Decisions, blockers, context

**Never short-circuit to just Pillar 4.** Committing without verification, fix registration, template harvest, and handover is how regressions, lost patterns, and stale docs pile up.

---

## Roadmap Commands

Manages `ROADMAP.md` — a local product roadmap that ties plans to issues to releases.

| Command | Action |
|---------|--------|
| `jimmy roadmap show` | Display current roadmap with status |
| `jimmy roadmap add [item]` | Add item with milestone + priority |
| `jimmy roadmap plan [item]` | Break into tasks → `.claude/plans/` entry → invokes `jimmy plan` |
| `jimmy roadmap sync` | Push items to GitHub Issues via `gh issue create` |
| `jimmy roadmap release [version]` | Generate release notes from completed items since last tag |
| `jimmy roadmap status` | Summary: done / in-progress / planned / blocked |

### `jimmy roadmap show`
Reads `ROADMAP.md` and displays it with color-coded status indicators.

### `jimmy roadmap add [item]`
Adds a new item to the roadmap. Jimmy asks for milestone and priority.

### `jimmy roadmap plan [item]`
Takes a roadmap item, invokes `jimmy plan [item]`, and links the resulting plan file back to the roadmap row.

### `jimmy roadmap sync`
Pushes roadmap items to GitHub Issues via `gh issue create`. Each item gets:
- Title from the roadmap item name
- Labels matching priority (P0 → `priority:critical`, P1 → `priority:high`, etc.)
- Body linking back to the plan file if one exists
- Issue number recorded back in ROADMAP.md

### `jimmy roadmap release [version]`
Generates release notes by:
1. Reading git tags to find the previous release
2. Reading merged PRs / commits since that tag
3. Mapping changes to roadmap items
4. Writing `RELEASE-[version].md` with grouped changes

### `jimmy roadmap status`
Quick summary: how many items done / in-progress / planned / blocked per milestone.

---

## Template Commands

Templates help agents write code that follows established patterns. Two layers:
- **UI Component Templates** (`src/ui/templates/`) — Reusable React components (import directly)
- **Code Pattern Templates** (`.claude/templates/patterns/`) — Agent reference docs

| Command | Action |
|---------|--------|
| `jimmy template list` | Display template catalog (CATALOG.md) |
| `jimmy template show [name]` | Show a specific pattern template |
| `jimmy template capture [description]` | Find the component by description, extract into template |
| `jimmy template add [name]` | Add a reusable component to `src/ui/templates/` |

### Template Names (for `show`)
```
wizard              # Multi-step wizard (3+ steps)
dialog              # Standard dialog/modal
sheet               # Slide-in detail panel
form                # react-hook-form + zod
server-action       # "use server" mutations
api-route           # REST endpoint handlers
page-server-component  # Server page + data file
types-file          # Zod schemas + TypeScript types
data-table          # Table with bulk selection
custom-hook         # Client-side reusable hook
```

### `jimmy template capture` Workflow

You just describe the component — Jimmy finds the file and does the rest.

1. **Jimmy searches** for the source file using Grep/Glob on keywords from your description
2. **Confirms** the file with you: "Found `src/components/BatchLabelPreview.tsx` — is this the one?"
3. **Reads** the source file and extracts the structural pattern
4. **Strips** domain-specific logic, replaces with `{{PLACEHOLDER}}` markers
5. **Asks you**: template name, when-to-use description, code-level or pattern-level?
6. **Code-level**: Creates component in `src/ui/templates/`, updates index.ts + README
7. **Pattern-level**: Writes to `.claude/templates/patterns/[name].md`, updates CATALOG.md

You can also provide the file path directly if you know it:
```
jimmy template capture src/components/BatchLabelPreview.tsx label-print-dialog
```

### Examples
```bash
# Just describe it — Jimmy finds the file
jimmy template capture the batch label print dialog
jimmy template capture the credit note wizard
jimmy template capture customer detail sheet

# Or provide the file path directly
jimmy template capture src/components/BatchLabelPreview.tsx label-print-dialog

# Browse available templates
jimmy template list

# See the wizard pattern before building
jimmy template show wizard

# Add a new reusable UI component
jimmy template add ConfirmSheet
```

---

## Snapshot Command — Visual Fix Protection

Lock in the visual appearance of a working UI element so agents don't regress it.

### Usage
```bash
jimmy snapshot [description]
jimmy snapshot "order table displays correct totals"
jimmy snapshot "batch card layout with status badges"
```

### How It Works

1. **You provide**: A screenshot path + description of what's working correctly
2. **Jimmy reads** the screenshot to understand the visual state
3. **Jimmy asks** which component/file this protects
4. **Jimmy stores** the screenshot in `.claude/reports/snapshots/[name]-[YYYY-MM-DD].png`
5. **Jimmy registers** a visual snapshot entry in `.claude/FIXED-REGISTRY.md`

### What Gets Registered
```markdown
### [Description] (Visual Snapshot)
- **Component**: `src/components/SomeComponent.tsx`
- **Screenshot**: `.claude/reports/snapshots/[name]-[date].png`
- **What it shows**: Description of the correct visual state
- **Key visual details**: Layout, alignment, colors, data displayed correctly
- **Date**: YYYY-MM-DD
- **Protected until**: permanent
```

### How Agents Use Snapshots

When an agent is about to modify a component that has a visual snapshot:
1. They **view the screenshot** (Claude can read images) to understand correct appearance
2. They make their changes
3. If the change would **alter the visual appearance**, they **flag it to the user** before proceeding

### Example Flow
```
> jimmy snapshot "dispatch processor queue looks correct"

Jimmy: I need the screenshot path. Where is the screenshot file?
User: /tmp/screenshot-2026-03-08.png

Jimmy: [reads screenshot]
Jimmy: I can see a dispatch queue with order cards, status badges, and action buttons.
       Which component file does this protect?
User: src/components/dispatch/processor/ProcessorQueue.tsx

Jimmy: Registered visual snapshot in FIXED-REGISTRY.md ✓
       Future agents will view this screenshot before modifying ProcessorQueue.
```

---

## Schema Changes — Always Paranoid

```bash
jimmy schema add-customer-notes
```

```
data-engineer → APPROVAL GATE → security-auditor → APPROVAL GATE → verifier → types
```

**Example**: `jimmy schema add-delivery-tracking`

---

## Execution Modes

| Mode | Applied By | Adds |
|------|------------|------|
| `lightweight` | typo fixes | Minimal validation |
| `standard` | `build`, `fix`, `ship` | Full pipeline |
| `thorough` | `build` (complex), `fix` (no tests) | + validator + module-reviewer |
| `paranoid` | `schema`, `paranoid [X]` | + approval gates + all reviewers |

### Auto-Applied Mode Triggers

| Code Area | Auto Mode |
|-----------|-----------|
| `auth`, `rls`, `policies` | `thorough` minimum |
| `schema`, `migrations` | `paranoid` always |
| `payments`, `invoices` | `thorough` minimum |
| New feature | `standard` |
| Bug fix | `standard` |
| Typo/copy | `lightweight` |

---

## Agent Roster (12 Agents — 10 Opus / 2 Sonnet)

| Agent | Model | Purpose |
|-------|-------|---------|
| **jimmy** | Opus | Orchestration, deep debugging, session sync |
| **planner** | Opus | Architecture & planning |
| **context-scout** | Opus | Deep context gathering with relationship understanding |
| **data-engineer** | Opus | Schema, migrations, RLS |
| **feature-builder** | Opus | Full-stack implementation |
| **verifier** | Sonnet | Run tests until green (mechanical loop) |
| **reviewer** | Opus | Code review + quality pragmatism |
| **module-reviewer** | Sonnet | Systematic module review (checklist-based) |
| **security-auditor** | Opus | Security & RLS audit |
| **tester** | Opus | Feature & UI testing |
| **validator** | Opus | Reality check + completion validation |
| **drift-detector** | Opus | Codebase health & consistency |

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────┐
│                JIMMY QUICK REFERENCE                  │
├─────────────────────────────────────────────────────┤
│ CORE                                                 │
│   jimmy build [X]        Build a feature             │
│   jimmy fix [X]          Fix a bug (--urgent)        │
│   jimmy plan [X]         Plan (--dual for two plans) │
│   jimmy review           Code review (--wide)        │
│   jimmy ship             Ship pipeline (--wide)      │
│   jimmy audit            Full codebase audit         │
├─────────────────────────────────────────────────────┤
│ MANAGING                                             │
│   jimmy status           Where are we?               │
│   jimmy pending          What's left?                │
│   jimmy wrap up          End session                 │
│   jimmy continue         Resume work                 │
├─────────────────────────────────────────────────────┤
│ SPECIAL                                              │
│   jimmy auto [task]      Auto-detect workflow        │
│   jimmy schema [X]       DB changes (paranoid)       │
│   jimmy paranoid [X]     Maximum caution             │
│   jimmy test [X]         Test against FEATURES.md    │
│   jimmy drift            Codebase health check       │
│   jimmy debug [X]        Deep investigation (Opus)   │
│   jimmy snapshot [X]     Visual fix protection       │
│   jimmy execute PLAN.md  Run a plan                  │
├─────────────────────────────────────────────────────┤
│ GIT & DOCS                                           │
│   jimmy commit-msg         Draft commit message      │
│   jimmy doc-sync           Sync docs with code       │
│   jimmy doc-sync --check   Report staleness only     │
├─────────────────────────────────────────────────────┤
│ ROADMAP                                              │
│   jimmy roadmap show       View roadmap              │
│   jimmy roadmap add [X]    Add item                  │
│   jimmy roadmap plan [X]   Break into plan + tasks   │
│   jimmy roadmap sync       Push to GitHub Issues     │
│   jimmy roadmap release    Generate release notes    │
│   jimmy roadmap status     Done/in-progress/planned  │
├─────────────────────────────────────────────────────┤
│ TEMPLATES                                            │
│   jimmy template list       Browse all templates     │
│   jimmy template show [X]   View a specific template │
│   jimmy template capture    Extract pattern → file   │
│   jimmy template add [X]    Add UI component         │
└─────────────────────────────────────────────────────┘
```

---

## Examples

```bash
# === BUILDING ===
jimmy build customer-portal         # Full feature lifecycle
jimmy build batch-export-button     # Quick addition (auto-detected)
jimmy build reporting-dashboard     # Complex (auto-plans first)

# === FIXING ===
jimmy fix batch-quantity-bug        # Standard fix
jimmy fix auth-expired --urgent     # Urgent production fix
jimmy debug intermittent-failures   # Deep investigation (Opus)

# === REVIEWING ===
jimmy review                        # Quick parallel review
jimmy review --wide                 # Holistic 1M context → Opus sharpening
jimmy audit                         # Full audit + health check

# === SHIPPING ===
jimmy ship                          # Full ship pipeline
jimmy ship --wide                   # Ship with holistic review

# === PLANNING ===
jimmy plan customer-analytics       # Standard planning
jimmy plan reports --dual           # Two competing plans
jimmy dual-plan reports --perspectives "charts" "tables"

# === MANAGING ===
jimmy status                        # Where are we?
jimmy pending                       # What's left?
jimmy wrap up                       # End session
jimmy continue                      # Resume work

# === SPECIAL ===
jimmy auto: users can't see order history
jimmy schema add-delivery-tracking
jimmy paranoid auth-refactor
jimmy drift                         # Codebase health
jimmy snapshot "order table totals"  # Visual fix protection

# === GIT & DOCS ===
jimmy commit-msg                    # Draft commit message from diff
jimmy doc-sync                      # Check/update docs after code changes
jimmy doc-sync --check-only         # Just report what's stale
jimmy doc-sync --auto               # Auto-apply (used inside jimmy ship)

# === ROADMAP ===
jimmy roadmap show                  # View product roadmap
jimmy roadmap add "B2B portal"      # Add item to roadmap
jimmy roadmap plan "B2B portal"     # Break into plan + tasks
jimmy roadmap sync                  # Push to GitHub Issues
jimmy roadmap release v1.1          # Generate release notes
jimmy roadmap status                # Quick status summary

# === TEMPLATES ===
jimmy template list                 # Browse all templates
jimmy template show wizard          # View wizard pattern
jimmy template show server-action   # View server action pattern
jimmy template capture src/components/MyDialog.tsx my-dialog  # Capture pattern
```

---

## Stop Conditions

Jimmy will **HALT** and alert if:
- RLS would expose data across orgs
- Migration deletes production data
- Auth bypass vulnerability detected
- Breaking API change without versioning
- Critical security issue found

---

## Pre-Flight Git Check (Automatic)

Before `jimmy build`, `jimmy fix`, `jimmy ship`, or `jimmy schema` — Jimmy checks git state:

- **Clean tree** → proceed silently
- **WIP in scope** → proceed (assume intentional)
- **WIP outside scope** → flag: "You have uncommitted changes in [files]. Commit or stash first?"
- **Dirty `.env*` / credentials** → **STOP** until resolved
- **Behind origin** → inform, don't block

**Why**: Jimmy commits by file name in Pillar 4. Unrelated WIP can land in a commit whose message describes something else.

---

## Background Agent Discipline

When Jimmy launches an agent with `run_in_background: true`, he owns polling until done. Never goes silent.

- Announces the launch
- Polls via `Read` / `Monitor` — does NOT sleep
- Gives progress updates when multiple agents run
- Synthesises all findings into one response before handing back

**Default to foreground unless parallelism is the point.** Background is for audit pipelines (4 agents parallel), not single-agent runs.

---

## Skills (Slash Commands + Auto-Loaded)

Skills inject enforcement context at write-time. They complement agents (which enforce at review-time).

### Project Skills — User-Invoked (`.claude/skills/`)
| Command | Action |
|---------|--------|
| `/migration-safety` | Pre-apply migration validation checklist (RLS, org_id, destructive ops) |
| `/pre-ship` | Comprehensive pre-ship feature check (types, auth, logging, templates) |
| `/code-health` | Quick codebase health scorecard |
| `/quick-review` | Fast review of staged/unstaged changes |

### Project Skills — Auto-Loaded (Claude invokes when relevant)
| Skill | Triggers When | Enforces |
|-------|--------------|----------|
| `change-discipline` | ANY file modification | Surgical Edit only, scope lock, FIXED-REGISTRY check |
| `rls-guard` | Writing Supabase queries | org_id filtering, RLS patterns |
| `type-safety` | Writing TypeScript | Zero `any` types, proper typing |
| `auth-patterns` | Writing routes/actions | `getUserAndOrg()` auth check |
| `supabase-patterns` | Writing Supabase ops | `.error` handling, `.single()`, logging |
| `mobile-optimization` | Any UI component change | Mobile-first, stack-over-truncate, 44px touch targets |

### User-Level Skills (`~/.claude/skills/` — every project)
Jimmy suggests these at natural handoff points (see jimmy.md → Skill Suggestion Protocol).

| After Pipeline | Suggest | Why |
|---|---|---|
| `jimmy build` (UI) | `/polish` or `/critique` | Final pass before shipping |
| `jimmy build` (form/page) | `/harden` | Empty states, errors, edge cases |
| `jimmy plan` (UX-heavy) | `/shape` BEFORE planner | Discovery → design brief |
| `jimmy fix` (layout bug) | `/layout` or `/typeset` | Systematic fix |
| `jimmy fix` (copy bug) | `/clarify` | UX writing review |
| `jimmy ship` | `/audit` + `/polish` | Pre-flight checks |
| "Feels boring" | `/bolder`, `/colorize`, `/delight` | Amplify |
| "Too busy / noisy" | `/quieter`, `/distill` | Reduce |

**Rules**: one suggestion max per pipeline, skip if pipeline was already heavy (thorough/paranoid), never auto-invoke — user decides.

Project skills: `.claude/skills/[name]/SKILL.md` | User-level: `~/.claude/skills/[name]/SKILL.md`

---

## See Also

- `.claude/agents/jimmy.md` — Full Jimmy documentation
- `.claude/agents/` — All agent definitions
- `.claude/skills/` — Claude Code Skills
- `.claude/scripts/hooks/` — Pre-commit hooks (auto-fix on save, lint + typecheck-vs-baseline on commit)
- `.claude/typecheck-baseline` — Accepted typecheck error count (hook blocks commits exceeding it)
- `PLAN.md` — Current implementation plan
- `STATUS.md` — Session context (RESUME POINT block at top)
- `PROGRESS.md` — Sequential ledger of shipped work
