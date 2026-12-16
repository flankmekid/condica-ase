# condica-ase — Master Specification

## 1. Identity & Scope
- **Name:** `condica-ase` (lockup: `condica / ase`, parent brand: `apocrypha / ase`).
- **Domain:** `[https://ase.apocrypha.ro](https://ase.apocrypha.ro)`.
- **Scope:** Single ASE Bucharest student group (*grupa*). Access is gated to `@stud.ase.ro` emails present in `allowed_emails` via the Supabase `Before User Created` hook (`hook_restrict_ase_domain`).
- **Core features:**
  - Wiki-style shared timetable with odd/even week parity, one-off room changes, moved classes, cancellations, and make-ups (*recuperări*).
  - Personal subjects/trackables (e.g., Sports with 10/14 mandatory attendance, electives) and personal one-off schedule overrides merged with the shared timetable.
  - Subject-component attendance tracking (e.g., 4+ lectures for *sesiune*), fast `+1/-1` manual catch-up, `present` / `absent` / `no_sheet` logging, optional `guest_group_code` for attending another group's seminar, private WebP photo proofs, and a break-aware panic meter.
  - Shared external resource links per subject (`Moodle`, `Drive`, `WhatsApp`, `Discord`, `Slides`, `Other`).
  - Shared room directory (`building`, `floor`, `address`, `notes`).
  - *Sesiune* exam calendar & countdown.
  - Wiki `change_log` with one-click revert.
  - Pull-based reminder endpoint (`GET /api/reminders/due`) for external OpenClaw -> Discord reminders.

## 2. Tech Stack & Environment
- Next.js 15+ (App Router), React, TypeScript (`strict: true`), `output: "standalone"`.
- Tailwind CSS, `zod`, `lucide-react`, `@supabase/ssr`, `@supabase/supabase-js`.
- Fonts via `next/font/google`: `Plus Jakarta Sans` (UI), `Poppins` (brand lockup wordmarks), and `JetBrains Mono` (indices, metadata, times, room codes, counters with `tabular-nums`).
- `.env.example`:
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=https://ase.apocrypha.ro
NEXT_PUBLIC_GROUP_LABEL=CSIE · Seria A · Grupa 1000
```

## 3. Design System (`apocrypha`)
- Flat editorial aesthetic: `1px solid var(--border)` rules, zero drop shadows, zero blur-heavy glassmorphism, crisp `6px`–`8px` border radius (tiny status tags may use pills).
- Default dark mode (`void` / `slate`) with a `[data-theme="light"]` toggle persisted in `localStorage`.
- Numbered lowercase monospace section headers: `01 today`, `02 week`, `03 attendance`, `04 exams`, `05 rooms`, `06 subjects`, `07 history`, `08 settings`.
- 45-degree motif: thin `violet` `/` separator between paired metadata (`10:30 / 2201 / lecture`); cancelled classes rendered dimmed with a subtle diagonal hatching pattern on the left accent edge.
- Inline SVG `BrandMark` component: asymmetric tapered crescent in `silver` (`#e2e3ea`) oriented subtly like a lowercase `c`, sliced diagonally bottom-left to top-right by a minimal split-slit fountain-pen nib in `violet` (`#7f6ea6`) with crisp background-color negative-space knockouts (and a monochrome variant).
- Header lockups: `[mark] apocrypha / ase` in desktop sidebar (with `NEXT_PUBLIC_GROUP_LABEL` muted caption), `[mark] condica / ase` in mobile top bar.

```css
:root {
  --void: #050507;
  --slate: #14141b;
  --slate-raised: #1c1d26;
  --hairline: #2a2b36;
  --violet: #7f6ea6;
  --violet-soft: rgba(127, 110, 166, 0.14);
  --silver: #e2e3ea;
  --muted: #8a8c99;
  --chalk: #f7f7fa;

  --bg: var(--void);
  --surface: var(--slate);
  --surface-hover: var(--slate-raised);
  --border: var(--hairline);
  --text: var(--chalk);
  --text-secondary: var(--silver);
  --text-muted: var(--muted);
  --accent: var(--violet);
  --accent-soft: var(--violet-soft);

  --status-safe: #7fa890;
  --status-track: #7f9ab8;
  --status-warn: #c9a86a;
  --status-danger: #b86b7a;
}

[data-theme="light"] {
  --bg: #f7f7fa;
  --surface: #ffffff;
  --surface-hover: #ececf2;
  --border: #d8d9e2;
  --text: #050507;
  --text-secondary: #2a2b36;
  --text-muted: #5c5e6b;
  --accent: #66558c;
  --accent-soft: rgba(102, 85, 140, 0.12);
}
```

## 4. Authentication & Middleware
- `/login`: Google OAuth via `signInWithOAuth({ provider: 'google', options: { queryParams: { hd: 'stud.ase.ro' }, redirectTo } })` plus Email OTP / Magic Link fallback. Display clear hint: "Sign in with your `@stud.ase.ro` Google account password (not your IDM password)." Display auth error messages cleanly (including 403 domain/allowlist rejections).
- `/auth/callback`: Exchanges code for session and redirects to `/`.
- `src/middleware.ts`: Refreshes Supabase session on every request; redirects unauthenticated users to `/login` except `/login`, `/auth/callback`, `/api/reminders/due`, `/manifest.webmanifest`, `/sw.js`, `/icons/*`, and `/_next/*`.

## 5. Core Domain Algorithms

### 5.1 Week Parity (`src/lib/schedule.ts`)
Given `semester.start_date`, `semester.first_week_parity`, and `targetDate`:
- Compute Monday of the week for both dates.
- `weeksElapsed = Math.floor((targetMondayMs - startMondayMs) / 604800000)`.
- If `weeksElapsed % 2 === 0`, return `first_week_parity`; else flip (`odd` <-> `even`).

### 5.2 Effective Schedule Resolution (`src/lib/schedule.ts`)
`resolveOccurrences({ startDate, endDate, semester, breaks, slots, exceptions, userId })`:
1. Filter out `slots` and `exceptions` where `deleted_at !== null`.
2. For each date `d` from `startDate` to `endDate`:
   - If `d` is inside any `semester_breaks` range `[start_date, end_date]`, skip regular `slots` (explicit `makeup` and `moved` exceptions landing on `d` still render).
   - Compute `isoDow` (1 = Mon .. 7 = Sun) and `parity`.
   - Select `slots` where `day_of_week === isoDow`, `parity === 'all' || slot.parity === parity`, and `valid_from <= d <= valid_until` when set.
   - Match exceptions where `slot_id === slot.id && target_date === d`. If both personal (`owner_id === userId`) and shared (`owner_id === null`) exist, **personal wins**.
     - `cancelled`: return with `isCancelled: true` so UI can hide or render dimmed.
     - `room_change`: replace room with `new_room_id` / `new_room_label_fallback` and attach exception metadata.
     - `moved`: omit on `d` unless `new_date === d` or `new_date === null`, in which case update times/room on `d`.
3. Add cross-day `moved` exceptions where `new_date` is within `[startDate, endDate]` and `new_date !== target_date` (personal wins over shared for same `slot_id` + `target_date`).
4. Add standalone `makeup` exceptions where `target_date` is within `[startDate, endDate]`.
5. Sort chronologically by `date`, then `start_time`.

### 5.3 Attendance & Panic Meter (`src/lib/attendance.ts`)
For a `subject_component` and `userId`:
- `attended = Math.max(0, sum(log.delta for log where log.status in ['present', 'manual']))`.
- `remaining`: count non-cancelled effective occurrences strictly after the current `Europe/Bucharest` moment (today if `end_time > nowTime`, plus all dates through `semester.end_date`), excluding dates where the user already has a log with `status` in `['present', 'absent', 'no_sheet']`.
- `needed = Math.max(0, required_count - attended)`.
- `slack = remaining - needed`.
- Status:
  - `required_count === 0` -> `optional`
  - `attended >= required_count` -> `safe` (if `bonus_threshold` set and `attended < bonus_threshold`, show `${bonus_threshold - attended} left for bonus`)
  - `slack >= 2` -> `on_track` (`${slack} skips left`)
  - `slack === 0 || slack === 1` -> `critical` (`${slack} skip(s) left`)
  - `slack < 0` -> `deficit` (`Short by ${Math.abs(slack)} — recovery needed`)

### 5.4 Photo Proofs (`src/lib/proofs.ts`)
- Accept `image/*` (`capture="environment"` on mobile).
- Resize client-side via `<canvas>` so longest edge is at most `1280px`.
- Encode as `image/webp` quality `0.78`.
- Upload to private bucket `attendance-proofs` at `${userId}/${logId}.webp` with `upsert: true`.
- Store path in `attendance_logs.proof_path`.
- Preview via `createSignedUrl(path, 60)` only.

## 6. Routes & UI
Persistent `AppShell`: mobile bottom tab bar (`Today`, `Week`, `Attendance`, `Exams`, `More` drawer) + slim desktop left sidebar. Show subtle offline banner when `navigator.onLine === false` and disable wiki mutation buttons while offline.
If no active semester exists, show a clean inline empty-state card on `/` to create one.

- `/login`: Google OAuth + Magic Link fallback + IDM hint.
- `/auth/callback`: Session exchange handler.
- `/` (`01 today`): Date, odd/even week pill, vertical list of effective occurrences with room badge, exception badge, and inline quick-log chips (`Signed`, `Missed`, `No sheet`). Next Exam mini-card if within 30 days.
- `/week` (`02 week`): Mon–Sun grid (day switcher on mobile), prev/next week arrows, show/hide cancelled toggle, add recurring slot / standalone makeup buttons. Clicking a slot opens a detail drawer: `Edit base slot`, `Change room (this day only)`, `Move (this day only)`, `Cancel (this day only)`, with `Group-wide` vs `Just for me` toggle.
- `/attendance` (`03 attendance`): Subject-grouped component list (`Personal` badge for Sports/electives). Progress bar, `attended / required_count`, panic meter pill, bonus indicator, fast `-1` / `+1` buttons (`status: 'manual'`, `delta: -1 | 1`, `source_type: 'manual_adjust'`), `+ Log guest / makeup` modal (with optional `guest_group_code`, note, photo proof), and expandable log history with proof lightbox preview and delete button.
- `/exams` (`04 exams`): Chronological *sesiune* exam list with live day countdown, room note preview, and inline add/edit exam modal.
- `/rooms` (`05 rooms`): Searchable shared room directory with create/edit modal (`code`, `building`, `floor`, `address`, `notes`).

- `/subjects` (`06 subjects`): Create/edit/soft-delete shared or personal subjects, nested `subject_components`, and `resource_links` with tag badges and external link icons.
- `/history` (`07 history`): Reverse-chronological `change_log` feed showing actor `display_name`, `entity_type`, `action`, concise diff summary, timestamp, and `Revert` button restoring `before_json` safely (stripping `id` and `created_at`).
- `/settings` (`08 settings`):
  - Profile `display_name` update.
  - Theme toggle (Dark / Light).
  - Active semester & `semester_breaks` manager.
  - `allowed_emails` manager (list, add single/comma-separated `@stud.ase.ro` emails with optional label, remove).
  - OpenClaw reminder token manager (generate 32-byte random hex token shown **once**, store only SHA-256 hex digest in `reminder_tokens.token_hash`, revoke/regenerate, plus copyable `curl` snippet).
  - Concise "Install on phone" PWA instructions.
- `/log`: Deep-link quick-log page (`?component=UUID&date=YYYY-MM-DD`) with large tactile `[Signed]`, `[Missed]`, `[No sheet]` buttons, note input, photo upload, and `guest_group` / `makeup` selector.

## 7. OpenClaw Reminder API (`GET /api/reminders/due`)
- Auth: `Authorization: Bearer <raw_token>`. Compute SHA-256 hex digest and match `reminder_tokens.token_hash` via server-only admin client (`SUPABASE_SERVICE_ROLE_KEY`). Return `401` if missing/invalid. Update `last_used_at`.
- Query params: `window_minutes` (int `5`–`120`, default `20`), `dry_run` (`true` | `false`, default `false`).
- Resolve today's effective occurrences for the token owner in `Europe/Bucharest`.
- Keep occurrences whose `end_time` falls within `[now - window_minutes, now]` with no `attendance_logs` row and no `reminder_dispatches` row for `(user_id, component_id, session_date)`.
- If `dry_run` is false, insert matched items into `reminder_dispatches` (ignoring conflicts).
- Return:
```json
{
  "checked_at": "2026-12-16T12:10:00+02:00",
  "due": [
    {
      "component_id": "uuid",
      "subject_name": "Microeconomics",
      "component_kind": "lecture",
      "session_date": "2026-12-16",
      "end_time": "12:00",
      "room": "2201",
      "attended": 2,
      "required": 4,
      "panic_status": "on_track",
      "log_url": "https://ase.apocrypha.ro/log?component=uuid&date=2026-12-16"
    }
  ]
}
```

## 8. PWA & Docker
- `src/app/manifest.ts`: `name: "condica-ase"`, `short_name: "condica"`, `display: "standalone"`, `theme_color: "#050507"`, `background_color: "#050507"`, `start_url: "/"`, SVG icon references under `public/icons/`.
- `public/icons/icon.svg` and `public/icons/icon-mono.svg`: Clean vector SVG exports matching `BrandMark`.
- `public/sw.js` + client registration helper: cache static assets and last viewed `/` and `/week` (network-first / stale-while-revalidate). Never cache `/api/reminders/due`, Supabase auth endpoints, or Storage signed URLs.
- Multi-stage `Dockerfile` (using Next.js `output: "standalone"`) and `.dockerignore`.
