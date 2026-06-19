# Sibling Components Registry

> Components listed here share logic, schemas, or constants.
> When modifying ANY file in a group, **check ALL siblings**.
> Agents: context-scout reads this at Step 3.75. feature-builder checks this at Phase 1.5.

---

## How to Use This File

1. **Before modifying a file**: Check if it appears in any group below
2. **If it does**: Read ALL files in that group before making changes
3. **After modifying**: Verify the change is consistent across all siblings
4. **Adding new groups**: When you discover overlapping components, add a new group here

---

## Scouting Forms

**Shared backend**: `createScoutLog` server action, `scheduleTreatment` server action
**Shared constants**: severity levels, issue types, EC/pH thresholds, treatment types, mechanical actions, application methods

| File | Role |
|------|------|
| `src/app/(worker)/worker/scout/batch/[id]/page.tsx` | Worker simple scout (single batch, quick entry) |
| `src/components/plant-health/scout/ScoutWizard.tsx` | Manager scout wizard (multi-step, desktop) |
| `src/components/worker/scout/ScoutWizardFlow.tsx` | Worker scout wizard (multi-step, mobile) |
| `src/components/worker/scout/ScoutLogForm.tsx` | Shared log form (issue + reading) |
| `src/components/worker/scout/ScoutIssueSelector.tsx` | Issue type constants + selector UI |
| `src/components/worker/scout/SeveritySlider.tsx` | Severity level constants + slider UI |
| `src/components/worker/scout/TreatmentForm.tsx` | Treatment type constants + form |
| `src/app/api/worker/scout/route.ts` | Worker scout API (validation schema) |
| `src/app/actions/plant-health.ts` | Plant health server action (validation schema) |

**When changing**: severity options, issue types, validation rules, EC/pH thresholds, treatment types, mechanical actions, or the scout log schema → **update ALL files in this group**.

**Known inconsistencies to watch**:
- Worker API uses hardcoded issue type enum; Plant Health uses database-driven dropdown
- Severity terminology: ensure "low/medium/critical" is consistent (not "high")

---

## Adding New Groups

When you discover components that overlap, add them here using this template:

```markdown
## [Group Name]

**Shared backend**: [server actions, API routes]
**Shared constants**: [what they duplicate]

| File | Role |
|------|------|
| `path/to/file.tsx` | [what it does] |

**When changing**: [list of things that trigger cross-file updates]
```
