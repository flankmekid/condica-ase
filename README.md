<div align="center">

<img src="public/icons/icon.svg" alt="apocrypha / ase mark" width="76" height="76" />

# apocrypha / ase

**The timetable is a group project. The attendance panic is yours.**

Shared timetable, private attendance ledger, and *sesiune* grade simulator for ASE Bucharest student groups — built under the `apocrypha` design system for [`ase.apocrypha.ro`](https://ase.apocrypha.ro).

<p>
  <img src="https://img.shields.io/badge/Next.js-15-14141b?style=flat-square&logo=next.js&logoColor=e2e3ea&labelColor=050507" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-14141b?style=flat-square&logo=react&logoColor=e2e3ea&labelColor=050507" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-14141b?style=flat-square&logo=typescript&logoColor=7f6ea6&labelColor=050507" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Supabase-Auth%20%C2%B7%20RLS%20%C2%B7%20Storage-14141b?style=flat-square&logo=supabase&logoColor=7fa890&labelColor=050507" alt="Supabase" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-3.4-14141b?style=flat-square&logo=tailwindcss&logoColor=7f9ab8&labelColor=050507" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PWA-Offline%20Ready-7f6ea6?style=flat-square&labelColor=050507" alt="PWA" />
  <img src="https://img.shields.io/badge/Docker-Standalone-14141b?style=flat-square&logo=docker&logoColor=e2e3ea&labelColor=050507" alt="Docker" />
</p>

<p>
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#roles--permissions">Roles</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#self-hosting">Self-Hosting</a> ·
  <a href="#reminder-api">Reminder API</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/today-light.png" />
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/today-dark.png" />
  <img src="docs/screenshots/today-dark.png" alt="apocrypha / ase — 01 today view with quick-log chips, Day Full Combo, room change override, and next exam countdown" width="100%" />
</picture>

<sub><em>Adaptive preview: switches automatically with your GitHub color scheme (<code>today-dark.png</code> / <code>today-light.png</code>).</em></sub>

</div>

---

## Features

### Shared Timetable, Personal Reality
- **Odd / even week engine** anchored to Monday-aligned whole weeks from `semester.start_date`, computed strictly in `Europe/Bucharest`.
- **Break-aware resolution**: semester breaks pause recurring classes while explicit make-ups (*recuperări*) and moved sessions still land on the grid.
- **One-off overrides**: cancel a single sitting (rendered dimmed with a 45° violet hatched rail), change a room, move a class across days, or add a standalone make-up — either **group-wide** or **just for you**. Personal exceptions always win on conflict.
- **Personal trackables**: track electives or *Educație Fizică* (e.g., 10/14 mandatory sessions) right alongside the group schedule without cluttering anyone else's timetable.

### Multi-Group ASE Platform & Series Broadcasts
- **Open to every `@stud.ase.ro` student**: sign in with Google OAuth (`hd: stud.ase.ro`) or magic link, gated at the database layer by the `hook_restrict_ase_domain` auth hook.
- **Three ways into a group**: join with a configurable invite code (expiry, max uses, one-click revoke), browse the group directory and submit a join request, or create a new `Faculty / Series / Group` workspace.
- **Series-wide broadcasts**: a *Șef de serie* (or Platform Admin) can push shared lectures and exams across every active group in the same faculty and series in one click, kept synchronized via `series_sync_key`.
- **Wiki audit trail with safe revert**: Postgres triggers log shared inserts, edits, soft deletes, and restores to `change_log`. Any editor can review field-level diffs on `/history` and roll back a previous snapshot safely.

### Attendance Arcade & Break-Aware Panic Meter
- **One-tap daily logging**: inline `Signed`, `Missed`, and `No sheet` chips directly on `01 today`, plus a deep-linkable `/log` view for notes, guest-group codes, and photo proofs.
- **Break-aware skip budget**: counts every remaining non-cancelled session after the current Bucharest time through `semester.end_date`, computing exact slack (`Required met`, `N skips left`, `1 skip left`, or `Short by N — recovery needed`) plus bonus thresholds.
- **Smart make-up offsetting**: logging a make-up session automatically forgives the earliest prior absence under that subject so your streak and rank reflect reality.
- **Arcade ranks & streaks**: `FULL COMBO` (100% across 3+ counted sessions), `S` (≥90%), `A` (≥75%), `B` (≥60%), `C` (<60%), per-component streaks, daily combos, Day FC badges, and Overdrive progress bars.
- **Private WebP photo proofs**: camera photos are resized client-side via `<canvas>` (≤1280 px, WebP quality `0.78`), uploaded to the private `attendance-proofs` bucket, and viewed strictly through 60-second signed URLs.

### *Sesiune* Calendar & Credit-Weighted Grade / *Bursă* Simulator
- **Shared dates, private grades**: exam dates, rooms, weights (`1–100%`), minimum grade floors, and types (`Parțial`, `Sesiune`, `Verificare`, `Activitate`) are shared by the group, while your obtained grades (`user_exam_grades`) and *bursă* targets (`user_subject_prefs`) stay strictly private under RLS.
- **Live pass math**: every subject computes banked points and tells you whether you are `passed (safe)`, bound by a minimum floor (`need 5.00 (min. req)`), averaging across remaining exams, or in `restanță`.
- **Interactive Grade Calculator**: slide-over drawer with ECTS-weighted projected average, per-subject *bursă* target toggles (`secured`, `need X.XX`, `impossible`), and live sliders for every ungraded exam.

### Editorial Craft, Bilingual UI & Offline PWA
- **Flat `apocrypha` design system**: 1 px hairline borders, zero drop shadows, dark (`void` / `slate`) and light themes, `Plus Jakarta Sans` UI copy, `Poppins` brand lockups, `JetBrains Mono` tabular counters, and GSAP + Flip motion that honors `prefers-reduced-motion`.
- **Three language modes**: `Hybrid` (English UI with Romanian ASE terms like *Sesiune*, *Parțial*, *Bursă*, *Restanță*), full `English`, and full `Română`.
- **Installable offline-aware PWA**: precaches the app shell and keeps the last viewed `/` and `/week` pages available offline while locking mutations until connectivity returns.
- **OpenClaw reminder endpoint**: pull-based `GET /api/reminders/due` secured by SHA-256 hashed Bearer tokens for Discord or cron-driven post-class check-in reminders.

---

## Screenshots

### Weekly Grid (`02 week`)
Odd/even week indicator, 7-day desktop grid (day switcher on mobile), Day FC dots, inline exam cards, room changes, moved slots, make-ups, and diagonal-hatched cancellations.

<img src="docs/screenshots/week-dark.png" alt="02 week — Mon-Sun timetable grid with room change, moved slot, cancelled diagonal hatching, makeup, and inline partial exam" width="100%" />

### Attendance Ledger & Panic Meter (`03 attendance`)
Global arcade HUD (`Overall Rank`, `FC Subjects`, `Best Streak`), Overdrive progress bars, break-aware skip budgets, fast `+1 / -1` catch-up, guest-group logging, and private photo proof viewer.

<img src="docs/screenshots/attendance-dark.png" alt="03 attendance — Arcade rank header, Full Combo Overdrive cards, skip budgets, and expanded guest-group log history with proof" width="100%" />

### *Sesiune* & Interactive Grade Calculator (`04 exams`)
Live day countdowns, pass & *bursă* projections, private per-user grade entries, and the credit-weighted Grade Calculator drawer with real-time sliders.

<img src="docs/screenshots/exams-calculator-dark.png" alt="04 exams — Sesiune countdown cards behind the open Credit-Weighted Grade Calculator drawer" width="100%" />

### Mobile PWA, Light Mode & Sign-in

<table>
  <tr>
    <td width="34%" align="center" valign="top">
      <img src="docs/screenshots/mobile-today-dark.png" alt="Mobile PWA view of 01 today with sticky header and 5-tab bottom navigation" width="290" /><br />
      <sub><strong>Mobile PWA</strong> — Sticky header, group switcher pill, quick-log chips, and 5-tab bottom bar</sub>
    </td>
    <td width="66%" valign="top">
      <img src="docs/screenshots/today-light.png" alt="Light theme preview of 01 today" width="100%" /><br />
      <sub><strong>Light Editorial Theme</strong> — Crisp <code>[data-theme="light"]</code> parity persisted in <code>localStorage</code></sub>
      <br /><br />
      <img src="docs/screenshots/login-dark.png" alt="Split-screen sign-in page with Google OAuth and magic link fallback" width="100%" /><br />
      <sub><strong>Sign-in (<code>/login</code>)</strong> — Google OAuth (<code>@stud.ase.ro</code> hint) + passwordless magic link fallback</sub>
    </td>
  </tr>
</table>

---

## Roles & Permissions

Every permission boundary is enforced in Postgres via Row Level Security (`supabase/migrations/0004_multi_group.sql`) — never only in the UI.

| Capability | `student` | `editor` | `sef_de_grupa` | `sef_de_serie` | `is_admin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| View group timetable, rooms, exams, & change log | ✓ | ✓ | ✓ | ✓ | ✓ |
| Log private attendance, proofs, exam grades, & *bursă* targets | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create personal subjects & personal schedule overrides | ✓ | ✓ | ✓ | ✓ | ✓ |
| Add / edit shared subject resource links (wiki-style) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Edit group semesters, breaks, subjects, slots, overrides, rooms, & exams | — | ✓ | ✓ | ✓ | ✓ |
| Revert shared changes in `07 history` | — | ✓ | ✓ | ✓ | ✓ |
| Create / revoke invite codes & approve join requests | — | — | ✓ | ✓ | ✓ |
| Promote / demote `student` ↔ `editor` & remove members | — | — | ✓ | ✓ | ✓ |
| Broadcast shared lectures & exams across the entire series | — | — | — | ✓ | ✓ |
| Assign *Șef de grupă* / *Șef de serie* roles & access any group | — | — | — | — | ✓ |

---

## Architecture

```mermaid
flowchart LR
  User["Browser / Installed PWA\n(Next.js 15 App Router · React 19)"]
  SW["Service Worker\n(public/sw.js · / & /week cache)"]
  MW["Next.js Middleware\n(Session Refresh & Auth Gate)"]
  API["GET /api/reminders/due\n(SHA-256 Bearer Auth)"]
  Bot["OpenClaw / Cron Worker\n(Discord Check-in Pings)"]

  subgraph Supabase["Supabase Platform"]
    Auth["Auth + Before User Created Hook\n(@stud.ase.ro domain gate)"]
    DB["PostgreSQL + RLS + RPCs\n(Multi-group · Audit Triggers · Series Sync)"]
    Storage["Storage Buckets\n(attendance-proofs private · avatars public)"]
  end

  User <--> SW
  User <--> MW
  MW <--> Auth
  User <--> DB
  User <--> Storage
  Bot -->|"Bearer token"| API
  API -->|"service_role"| DB
```

### Core Domain Modules

| Module | Source | Responsibility |
| --- | --- | --- |
| **Schedule engine** | [`src/lib/schedule.ts`](src/lib/schedule.ts) | Monday-aligned week parity (`weekParityForDate`), break filtering, same-day & cross-day moved slots, standalone make-ups, and personal-over-shared exception precedence (`resolveOccurrences`). |
| **Attendance & Arcade** | [`src/lib/attendance.ts`](src/lib/attendance.ts) | Break-aware remaining session counts, panic meter (`safe`, `on_track`, `critical`, `deficit`, `optional`), make-up absence offsetting (`offsetMissedLogIds`), ranks (`FC`–`C`), streaks, Overdrive, and Day FC (`computeDayCombo`). |
| **Exams & *Bursă* math** | [`src/lib/exams.ts`](src/lib/exams.ts) | Weighted banked points, minimum-grade floors, pass status (`summarizeSubjectGrades`), *bursă* feasibility (`summarizeBursaTarget`), and ECTS-weighted grade simulation (`projectedSubjectGrade`). |
| **Photo proofs & avatars** | [`src/lib/proofs.ts`](src/lib/proofs.ts), [`src/lib/avatars.ts`](src/lib/avatars.ts) | Client-side `<canvas>` WebP compression (proofs ≤1280 px @ 0.78 into private bucket; avatars 256×256 center-cropped @ 0.84 into public bucket). |
| **Bucharest clock** | [`src/lib/time.ts`](src/lib/time.ts) | Timezone-locked `Europe/Bucharest` date/time formatting and calendar math via `Intl.DateTimeFormat`. |
| **Safe audit revert** | [`src/lib/revert.ts`](src/lib/revert.ts) | Restores `before_json` snapshots from `change_log` while stripping immutable columns (`id`, `created_at`). |

### Routes

| Route | Section | Purpose |
| --- | --- | --- |
| `/` | `01 today` | Daily agenda, inline quick logging, Day Combo / Day FC, next exam countdown, first-semester setup |
| `/week` | `02 week` | Odd/even Mon–Sun grid, recurring slot editor, one-off overrides (group or personal), make-ups |
| `/attendance` | `03 attendance` | Global arcade HUD, subject-grouped panic meters, `+1 / -1` catch-up, guest/make-up modal, proof lightbox |
| `/exams` | `04 exams` | *Sesiune* countdowns, private grades, pass & *bursă* status, series broadcast, Grade Calculator drawer |
| `/rooms` | `05 rooms` | Searchable per-group room directory (`code`, `building`, `floor`, `address`, `notes`) |
| `/subjects` | `06 subjects` | Shared & personal subjects, ECTS credits, components, wiki resource links, series lecture broadcast |
| `/history` | `07 history` | Reverse-chronological shared `change_log` diff feed with one-click safe revert |
| `/settings` | `08 settings` | Profile & avatar, theme & language (`Hybrid` / `EN` / `RO`), group members/invites/requests, semesters & breaks, reminder token, PWA install guide |
| `/log` | — | Deep-linkable tactile quick-log page (`?component=UUID&date=YYYY-MM-DD`) used by reminder links |
| `/login` | — | Google OAuth (`stud.ase.ro` hint) and magic-link sign-in |
| `/auth/callback` | — | Supabase OAuth / OTP code exchange and origin-aware redirect |
| `/api/reminders/due` | — | Bearer-token pull endpoint returning unlogged classes that just ended |

---

## Tech Stack & Project Structure

| Layer | Technologies |
| --- | --- |
| **Framework** | Next.js 15 (`App Router`, `output: "standalone"`), React 19, TypeScript 5.9 (`strict: true`) |
| **Styling & Motion** | Tailwind CSS 3.4, CSS custom properties (`apocrypha` tokens), GSAP 3.15 + `@gsap/react` (`Flip`, `SplitText`), `lucide-react` |
| **Backend & Validation** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`), PostgreSQL with RLS & `SECURITY DEFINER` RPCs, `zod` |
| **Typography** | `Plus Jakarta Sans` (UI), `Poppins` (wordmark), `JetBrains Mono` (indices, times, room codes, `tabular-nums`) |
| **Runtime & Packaging** | Node 24 Alpine multi-stage Docker image, standalone launcher (`scripts/start-standalone.mjs`), Service Worker PWA |

```text
condica-ase/
├── docs/screenshots/             # Retina UI screenshots referenced in this README
├── public/
│   ├── icons/                    # BrandMark SVG & PNG PWA icon set (180, 192, 512, maskable)
│   ├── robots.txt
│   └── sw.js                     # Offline shell & Today/Week network-first service worker
├── scripts/
│   └── start-standalone.mjs      # Copies public/ & .next/static/ into standalone bundle and runs server.js
├── supabase/migrations/
│   ├── 0001_init.sql             # Core schema, RLS, audit triggers, attendance-proofs bucket
│   ├── 0002_grant_api_roles.sql  # PostgREST authenticated & service_role table privileges
│   ├── 0003_v2_semester_exams_arcade.sql  # Exam session window, ECTS/bursă, exams table
│   ├── 0004_multi_group.sql      # Multi-group tenancy, role hierarchy, invites, join requests, series broadcasts
│   └── 0005_profile_avatars.sql  # Profile avatar_path & public avatars storage bucket
├── src/
│   ├── app/
│   │   ├── (app)/                # Authenticated routes wrapped in AppShell & GroupProvider
│   │   ├── api/reminders/due/    # OpenClaw Bearer pull reminder endpoint
│   │   ├── auth/callback/        # OAuth & OTP session exchange
│   │   └── login/                # Public split-screen sign-in page
│   ├── components/               # AppShell, BrandMark, Drawer, Modal, attendance/, exams/, schedule/, settings/, subjects/
│   ├── lib/                      # schedule, attendance, exams, groups, i18n, motion, proofs, avatars, queries, revert, supabase/
│   ├── types/db.ts               # Strict Supabase Database & row types
│   └── middleware.ts             # Session refresh & route protection
├── Dockerfile                    # Multi-stage Node 24 standalone production image
└── SPEC.md                       # Original specification & design token reference
```

---

## Self-Hosting

### Prerequisites
- **Node.js 22+** (Node 24 is used in the production Docker image)
- A **Supabase** project (free tier is plenty for an entire faculty)
- A **Google Cloud OAuth client** (optional if you only want magic-link sign-in)

### 1. Clone & install

```bash
git clone https://github.com/flankmekid/condica-ase.git
cd condica-ase
cp .env.example .env.local
npm install
```

### 2. Configure environment variables

| Variable | Scope | Default | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Build + Runtime | — | Supabase project URL for browser & server clients |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Build + Runtime | — | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server runtime only** | — | Admin key used solely by `GET /api/reminders/due`; **never expose to the browser** |
| `NEXT_PUBLIC_APP_URL` | Build + Runtime | `https://ase.apocrypha.ro` | Public origin used for deep-link `log_url` values in reminder payloads |
| `NEXT_PUBLIC_GROUP_LABEL` | Build + Runtime | `CSIE / Seria F / 1025` | Fallback group caption on `/login` and before a group is selected |

> [!IMPORTANT]
> `NEXT_PUBLIC_*` values are inlined into the client bundle at build time. After changing any of them, run `npm run build` again before `npm run start`. In Docker, pass them as `--build-arg` values and keep `SUPABASE_SERVICE_ROLE_KEY` runtime-only (`-e`).

### 3. Set up Supabase

1. **Apply all five migrations in order** via the Supabase CLI or SQL Editor:
   ```text
   supabase/migrations/0001_init.sql
   supabase/migrations/0002_grant_api_roles.sql
   supabase/migrations/0003_v2_semester_exams_arcade.sql
   supabase/migrations/0004_multi_group.sql
   supabase/migrations/0005_profile_avatars.sql
   ```
   > [!NOTE]
   > - `0002_grant_api_roles.sql` is mandatory — without it, PostgREST returns `permission denied` even with valid RLS policies.
   > - Before running `0004_multi_group.sql` on your own deployment, update `v_admin_email` (and the bootstrap check in `handle_new_user`) to your own `@stud.ase.ro` email if you want Platform Admin privileges out of the box.
   > - `0004_multi_group.sql` opens sign-in to all `@stud.ase.ro` addresses via `hook_restrict_ase_domain` and moves group access control to invites and join requests.

2. **Configure Auth URLs** under **Authentication → URL Configuration**:
   - **Site URL**: `https://ase.apocrypha.ro` (or your production domain)
   - **Redirect URLs**:
     ```text
     https://ase.apocrypha.ro/auth/callback
     http://localhost:3000/auth/callback
     ```
     The app stores the post-login path and origin in short-lived cookies, so no wildcard redirect URL is needed.

3. **Enable Google OAuth** under **Authentication → Providers → Google**:
   - In Google Cloud Console, add `https://<project-ref>.supabase.co/auth/v1/callback` as an Authorized Redirect URI.
   - The login button passes `hd=stud.ase.ro` as a hosted-domain hint.
   - Configure custom SMTP if you plan to use the passwordless magic-link fallback in production.

4. **Register the domain-restriction hook** under **Authentication → Hooks**:
   - Point **Before User Created** to `public.hook_restrict_ase_domain`. This rejects non-`@stud.ase.ro` signups with HTTP `403`.

5. **Verify Storage buckets**:
   - `attendance-proofs`: **private**, 1 MB limit, image MIME filter, per-user folder policies.
   - `avatars`: **public**, 512 KB limit, per-user folder write policies (`webp`, `jpeg`, `png`).

### 4. Run locally

```bash
npm run dev
```

Open [`http://localhost:3000`](http://localhost:3000). The `/login` screen renders even before Supabase keys are filled, keeping sign-in buttons disabled until both `NEXT_PUBLIC_SUPABASE_*` variables are configured.

### 5. Production build & Docker

```bash
# Local standalone production run
npm run typecheck
npm run lint
npm run build
npm run start
```

```bash
# Multi-stage Docker build (Node 24 Alpine)
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
  --build-arg NEXT_PUBLIC_APP_URL=https://ase.apocrypha.ro \
  --build-arg "NEXT_PUBLIC_GROUP_LABEL=CSIE / Seria A / 1000" \
  -t condica-ase .

docker run --rm -p 3000:3000 \
  -e SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
  condica-ase
```

Place a TLS reverse proxy (Caddy, Nginx, Cloudflare Tunnel, etc.) in front of port `3000`. Because `/auth/callback` returns to the browser origin captured at login, reverse proxies whose internal container bind is `0.0.0.0:3000` work cleanly out of the box.

---

## Reminder API

Generate a 32-byte hex reminder token in **Settings → OpenClaw reminders**. The raw token is displayed **once**; only its SHA-256 hex digest is stored in `reminder_tokens`.

```bash
curl -s \
  -H "Authorization: Bearer $CONDICA_TOKEN" \
  "https://ase.apocrypha.ro/api/reminders/due?window_minutes=20"
```

| Query Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `window_minutes` | integer (`5`–`120`) | `20` | Matches non-cancelled classes whose `end_time` fell within `[now - window_minutes, now]` in `Europe/Bucharest`. |
| `dry_run` | `true` \| `false` | `false` | Previews due items without inserting deduplication rows into `reminder_dispatches`. |

<details>
<summary><strong>Example JSON response (<code>200 OK</code>)</strong></summary>

```json
{
  "checked_at": "2026-11-12T12:05:00+02:00",
  "due": [
    {
      "component_id": "7f3c8e2a-4c1b-4c6e-9c0c-9a8d2c1b4e2f",
      "subject_name": "Microeconomie",
      "component_kind": "seminar",
      "session_date": "2026-11-12",
      "end_time": "11:50",
      "room": "2204",
      "attended": 5,
      "required": 9,
      "panic_status": "critical",
      "log_url": "https://ase.apocrypha.ro/log?component=7f3c8e2a-4c1b-4c6e-9c0c-9a8d2c1b4e2f&date=2026-11-12"
    }
  ]
}
```

</details>

- Returns `401 Unauthorized` for missing, malformed, or unknown tokens, sets `Cache-Control: no-store`, and never returns proof URLs or raw token values.
- Deduplicates per `(user_id, component_id, session_date)` via `reminder_dispatches` and skips classes the user has already logged.

---

## PWA & Caching Boundaries

- **Shell cache (`condica-shell-v3`)**: precaches the manifest and vector/PNG icons; serves `/_next/static/*` stale-while-revalidate.
- **Page cache (`condica-pages-v3`)**: uses network-first with offline fallback for `/` and `/week` so you can check rooms and times in basement lecture halls with zero signal.
- **Strict privacy exclusions**: `public/sw.js` never caches `/api/*`, `/auth/*`, `/storage/*`, `/supabase/*`, or cross-origin signed URLs.
- **Clean sign-out**: clicking **Sign out** deletes `condica-pages-v3` so the next person on a shared device never sees cached Today or Week views.

---

## Troubleshooting

<details>
<summary><strong><code>Supabase is missing from this build</code></strong></summary>
<br />
The <code>NEXT_PUBLIC_SUPABASE_URL</code> or <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> values were added after the last production build. Stop the server (required on Windows so Next can replace <code>.next</code>), run <code>npm run build</code>, and restart.
</details>

<details>
<summary><strong><code>Unsupported provider: provider is not enabled</code></strong></summary>
<br />
Google OAuth is disabled in Supabase. Enable it under <strong>Authentication → Providers → Google</strong>, or use the magic-link form on <code>/login</code>.
</details>

<details>
<summary><strong><code>permission denied for table ...</code></strong></summary>
<br />
Apply <code>supabase/migrations/0002_grant_api_roles.sql</code> so the PostgREST <code>authenticated</code> and <code>service_role</code> roles hold table privileges alongside RLS.
</details>

<details>
<summary><strong>Google sign-in returns to the wrong domain or <code>http://0.0.0.0:3000</code></strong></summary>
<br />
Confirm that both <code>https://&lt;your-domain&gt;/auth/callback</code> and <code>http://localhost:3000/auth/callback</code> are listed in Supabase <strong>Redirect URLs</strong>, that Google Cloud points at <code>https://&lt;project-ref&gt;.supabase.co/auth/v1/callback</code>, and that you open the local app via <code>http://localhost:3000</code> (never <code>0.0.0.0:3000</code>).
</details>

---

## Verification

```bash
npm run typecheck && npm run build
```

`npm run build` runs ESLint (`next/core-web-vitals` + `next/typescript`) and produces the standalone server in `.next/standalone`.
