# Apocrypha / ASE — UI/UX Overhaul Roadmap

Comprehensive evolution of Apocrypha's editorial, academic, arcade, and collaborative interface across desktop and mobile.

## Implemented

### Phase 1 — Visual Foundations & Navigation
- [x] Refined dark and light semantic design tokens in `src/app/globals.css` (`#09090B` void, `#141419` surface, `#1D1D25` elevated hover, `#2B2B35` borders, high-contrast secondary/muted inks targeting WCAG AA in both themes).
- [x] Switched interactive attendance `.chip` controls from 11px monospace to 13px sans-serif (`Plus Jakarta Sans`), reserving `JetBrains Mono` for times, room codes, ranks, indices, and tabular counts.
- [x] Removed persistent neon/sheen glow from `.progress-overdrive` and `.day-fc-mark`, reserving burst effects for active check-in moments.
- [x] Added route-specific desktop content max-widths in `src/components/AppShell.tsx` (`Today`/`Subjects` 1320px, `Week` 1680px, `Attendance`/`Exams`/`Rooms` 1440px, `History` 1120px, `Settings` 980px, `Log` 960px).
- [x] Grouped desktop sidebar navigation into **Workspace**, **Knowledge base**, and **Preferences** while preserving numbered `01`–`08` navigation identity, and added a persisted collapsible desktop sidebar (`232px` ↔ `74px`).
- [x] Added reusable `.segmented` controls, `ScopeBanner` primitive (`src/components/ui.tsx`), and interactive toast action/undo support (`src/components/ToastProvider.tsx`).
- [x] Removed repetitive staggered entrance animations on every page navigation; kept crisp 140ms route transitions.

### Phase 2 — Everyday Usability (Today, Week, Attendance, Exams)
- [x] **Today** (`src/app/(app)/page.tsx`):
  - Highlights ongoing (`In progress · Ends in …`) and next (`Up next · Starts in …`) events using Bucharest time; promotes next scheduled semester class after the day ends.
  - Collapses finished, logged classes into keyboard-accessible disclosure rows with focus restoration after save.
  - Added immediate **Undo** action on attendance quick-log toasts (restoring prior status or deleting a newly created log).
  - Added collapsible **Unlogged past classes** catch-up section (past 7 days inside the active semester) for one-tap logging without hunting through `/log`.
  - Added contextual **Sesiune mode** dashboard card when regular classes are paused during the exam session, surfacing upcoming exams and a direct link to the Grade Calculator.
  - Clickable room codes open room directory details; replaced permanent shorthand card with a compact disclosure.
- [x] **Week** (`src/app/(app)/week/page.tsx`, `src/components/schedule/WeekTimetableGrid.tsx`):
  - Added a proper time-based **Timetable** view alongside the **Agenda** view (persisted in `localStorage`, mobile keeps the day-switcher).
  - Dynamic vertical time axis, real class durations & visible gaps, current-time indicator line on today, side-by-side lane packing for overlapping sessions, and smart narrow weekend columns when Sat/Sun are empty.
  - Exams display in a pinned day strip + exact start-time pin marker without inventing exam durations.
  - Added non-destructive overlap and potential duplicate indicators (`AlertTriangle` / `Copy` markers).
  - Consolidated toolbar creation controls into a single permission-aware **`+ Add`** menu.
- [x] **Attendance** (`src/app/(app)/attendance/page.tsx`, `src/components/attendance/AttendanceCard.tsx`, `src/components/attendance/AttendanceHeatmap.tsx`):
  - Added **By risk** (Needs attention / On track / Requirement met / No minimum required) vs **By subject** view switcher and quick status filter pills (`All`, `Needs attention`, `Safe`, `No minimum`).
  - Plain-language actionable guidance derived directly from `computeAttendance` (no-skips warnings, attend-at-least counts, optional-remaining notices).
  - Replaced `X / 0` counters with `X attended` + `no minimum set`, omitting the requirement bar when no minimum is configured.
  - Demoted arcade rank/streak/Overdrive below academic eligibility status.
  - Added an interactive, accessible **Semester Activity Heatmap** spanning the active semester with day-level click/keyboard inspection and non-color legend.
- [x] **Exams & Grade Simulator** (`src/app/(app)/exams/page.tsx`, `src/components/exams/GradeCalculatorDrawer.tsx`):
  - Added a persistent **Academic Standing** strip on `/exams` (private ECTS-weighted recorded average, subjects finalized, bursă targets secured, subjects at risk, and direct simulator button).
  - Replaced uniform red exam cards with urgency-sensitive styling (≤2 days urgent rose, 3–7 days amber left accent, >7 days subject-colored border) and clickable room detail modals.
  - Made **Recorded** vs **Simulated** grades unmistakable inside the Grade Calculator (solid recorded rows, dashed simulated rows, segmented banked-vs-simulated points bar, and **Reset simulation** control).

### Phase 3 — Community Wiki Experience & Scope Clarity
- [x] Added `ScopeBanner` notices at the top of `SlotModal`, `ExceptionModal`, `ExamModal`, and `SubjectModal` clearly stating whether edits affect the shared group, the entire series, or only the user's personal timetable.
- [x] Added **Recent group changes** feed in the Today sidebar (last 4 shared `change_log` edits with contributor attribution and link to `/history`).
- [x] Added Lock (`Personal`) and Users (`Shared`) scope indicators plus contextual `/history?q=...` links on `Subjects` cards and the `Week` occurrence drawer.
- [x] Upgraded `History` (`src/app/(app)/history/page.tsx`) with entity-type filter pills, live search, URL `?q=`/`?entity=` pre-filtering, and a shared-scope banner.
- [x] Implemented **Suggest correction** workflow (`supabase/migrations/0006_correction_suggestions.sql`, `src/components/SuggestCorrectionModal.tsx`, and the **Suggestions** review tab in `/history`): non-editor group members can propose fixes with optional source links from Week, Exams, or History; editors can resolve or dismiss; RLS prevents non-editors from directly mutating shared academic tables.

### Phase 4 — Product Personality & Power-User Navigation
- [x] Implemented global **Command Palette** (`Ctrl+K` / `Cmd+K`, `src/components/CommandPalette.tsx`) accessible from both desktop sidebar and mobile header: jump to any route, search subjects and rooms (with inline room detail preview), switch ASE group, toggle dark/light theme, and cycle language (`Hybrid` / `EN` / `RO`).
- [x] Implemented private **End-of-Semester Recap** modal (`src/components/attendance/SemesterRecapModal.tsx`, accessible from `/attendance`): summarizes overall rank, classes attended, Full Combos, longest streak, recovered absences, attendance requirements met, recorded ECTS average, finalized credits, bursă targets met, and standout subjects, with an explicit private banner and opt-in copy-to-clipboard summary.
- [x] Aligned Week Timetable (`src/components/schedule/WeekTimetableGrid.tsx`) to ASE's 1h30 + 10 min break slot cadence (`07:30–21:00`) with generous card vertical height (`108px` per 90-min slot) to eliminate text clipping on long Romanian subject names + professor names.
- [x] Localized all new UI strings across `Hybrid`, `English`, and `Romanian` (`src/lib/i18n.ts`).

## Design Decisions & Rationale
- **Preserved Apocrypha identity**: Kept the near-black flat surfaces, muted lavender accents, numbered `01`–`08` navigation, tabular monospace metadata, and osu!-inspired Full Combo / Overdrive / rank mechanics while ensuring academic urgency always outranks decorative achievements.
- **Zero new dependencies**: Command palette, timetable grid, heatmap, segmented controls, and undo toast actions were built directly on existing React, Tailwind, Lucide, and GSAP primitives.
- **Preserved calculation & security boundaries**: Did not modify attendance (`src/lib/attendance.ts`), grading (`src/lib/exams.ts`), schedule resolution (`src/lib/schedule.ts`), or RLS/authorization boundaries; private attendance and grades remain isolated from shared `change_log` feeds.

## Verification Results
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`next lint`): **Passed** (0 warnings, 0 errors).
- `npm run build` (`next build`): **Passed** (all 16 routes compiled and prerendered cleanly).
- **Note on live authenticated inspection**: Automated checks verified TypeScript, ESLint, and production Next.js bundling. Live authenticated browser testing against a populated Supabase session (RLS writes, live undo persistence, mobile touch feel on real devices) should be verified in your local/staging session.

## Remaining / Optional Follow-Up Work
- [ ] Apply `supabase/migrations/0006_correction_suggestions.sql` to your Supabase database to activate live persistence for the Suggest Correction workflow.
- [ ] Evaluate whether editors need a distinct "unconfigured" vs "explicit zero" attendance minimum (current schema uses `0` as default).
- [ ] Capture updated desktop and mobile screenshots in `docs/screenshots/` after authenticating with live seed data.
