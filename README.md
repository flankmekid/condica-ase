# condica-ase

Shared timetable, attendance ledger, and exam calendar for one ASE Bucharest student group. The app is built for `https://ase.apocrypha.ro` under the `apocrypha` parent brand.

`SPEC.md` is the source of truth for scope, routes, design tokens, and algorithms. `supabase/migrations/0001_init.sql` creates the database, RLS, audit, and storage schema. `supabase/migrations/0002_grant_api_roles.sql` gives the PostgREST `authenticated` and `service_role` roles the table privileges they need.

## Stack

- Next.js 15 App Router with `output: "standalone"`
- React 19 and TypeScript in strict mode
- Tailwind CSS, zod, lucide-react
- Supabase Auth, Postgres, Row Level Security, and private Storage
- Installable PWA with a service worker for the shell and the last viewed Today and Week pages

## Local setup

Node 22 or newer is recommended. Node 24 is used by the production image.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. The login screen is available before the Supabase values are filled, but sign-in stays disabled until both public Supabase variables are present.

## Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL used by browser and server clients |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key used by browser and server clients |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for the reminder endpoint; never expose it to the browser |
| `NEXT_PUBLIC_APP_URL` | Public origin used in reminder log links; defaults to `https://ase.apocrypha.ro` |
| `NEXT_PUBLIC_GROUP_LABEL` | Muted caption under the desktop lockup; defaults to `CSIE · Seria A · Grupa 1000` |

`NEXT_PUBLIC_*` values are baked into client bundles at build time. In Docker, pass them as build arguments for the browser bundle and keep them in the runtime environment as well. Provide `SUPABASE_SERVICE_ROLE_KEY` only at runtime.

## Supabase setup

1. Create the project.
2. Apply every file in `supabase/migrations/` in order with the Supabase CLI or the SQL editor:

```text
supabase/migrations/0001_init.sql
supabase/migrations/0002_grant_api_roles.sql
supabase/migrations/0003_v2_semester_exams_arcade.sql
```

`0002_grant_api_roles.sql` is required. Without it the browser and the reminder endpoint receive `permission denied` errors from PostgREST even though the tables and RLS policies exist. If `0001_init.sql` was already applied, run `0002_grant_api_roles.sql` on its own.

`0003_v2_semester_exams_arcade.sql` adds the exam session window, ECTS/bursă fields, and the `exams` table, then moves legacy subject exam dates into it. It is safe to rerun.

3. Seed the first allowlist entries from the SQL editor before anyone tries to sign in:

```sql
insert into public.allowed_emails (email, label)
values ('prenume.nume@stud.ase.ro', 'Grupa 1000');
```

The allowlist table is RLS-protected for signed-in users, so the very first entries must be inserted with the project owner role. After one student can sign in, the allowlist can be managed from Settings.

4. In Authentication, set the Site URL to `https://ase.apocrypha.ro` and add these redirect URLs:

```text
https://ase.apocrypha.ro/auth/callback
http://localhost:3000/auth/callback
```

The app always uses `/auth/callback` as the redirect target and keeps the post-login path and browser origin in short-lived cookies, so no wildcard is required. Localhost works for Google OAuth once that callback URL is on the allow list. Without the localhost entry, Supabase falls back to the Site URL and the local session cannot finish.

5. Enable the Google provider. In Google Cloud, add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI; adding `http://localhost:3000` and `https://ase.apocrypha.ro` as authorized JavaScript origins is optional but useful. The login button requests the `stud.ase.ro` hosted-domain hint.
6. Configure custom SMTP if the magic-link fallback will be used in production.
7. Register the Before User Created hook under Authentication > Hooks and point it at `public.hook_restrict_ase_domain`. This enforces both the `@stud.ase.ro` domain and membership in `allowed_emails`.
8. Keep the `attendance-proofs` bucket private. The migration creates it with a 1 MB limit, image MIME restrictions, and per-user folder policies.

## Troubleshooting

- **`Supabase is missing from this build`** — the `NEXT_PUBLIC_*` values were added after the last build. Run `npm run build` and restart.
- **`Unsupported provider: provider is not enabled`** — Google is disabled in Supabase Auth. Enable it under Authentication → Providers → Google. The login page checks this and shows a setup notice instead of sending the browser to the raw Supabase error.
- **`permission denied for table ...`** — apply `supabase/migrations/0002_grant_api_roles.sql`.
- **Google sign-in returns to the wrong page** — confirm the Supabase Site URL and both `/auth/callback` redirect URLs above, and that the Google Cloud redirect URI points at the Supabase project, not at the app domain.
- **Post-login redirect to `http://0.0.0.0:3000`** — `0.0.0.0` is a bind address, not a site URL. Open the local app at `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the Supabase Redirect URLs. The callback now returns to the browser origin captured at login, so it also works behind a reverse proxy whose internal origin is `0.0.0.0:3000`. For local tests, make sure the localhost callback is allow-listed.

## Routes

| Route | Purpose |
| --- | --- |
| `/login` | Google OAuth and magic-link sign-in |
| `/auth/callback` | Session exchange |
| `/` | Today, quick logging, next exam, and first-semester creation |
| `/week` | Odd/even weekly grid, base slots, one-off overrides, and make-ups |
| `/attendance` | Panic meter, catch-up adjustments, guest/make-up logging, proofs |
| `/exams` | Sesiune calendar and countdowns |
| `/rooms` | Shared room directory |
| `/subjects` | Subjects, components, personal trackables, and resource links |
| `/history` | Shared change log with safe revert |
| `/settings` | Profile, theme, semester/breaks, allowlist, reminder token, install help |
| `/log` | Deep-link quick logging for one component and date |
| `/api/reminders/due` | Bearer-token pull endpoint for OpenClaw reminders |

## Reminder endpoint

Generate a token in Settings > OpenClaw reminders. The raw token is displayed once; only its SHA-256 hex digest is stored.

```bash
curl -s \
  -H "Authorization: Bearer $CONDICA_TOKEN" \
  "https://ase.apocrypha.ro/api/reminders/due?window_minutes=20"
```

Use `dry_run=true` to preview without writing dispatch rows. The endpoint returns 401 for missing or invalid tokens and never returns proof URLs or token values.

## Scripts

```bash
npm run dev
npm run typecheck
npm run lint
npm run build
npm run start
```

`typecheck` runs `tsc --noEmit`. `build` produces the standalone Next.js server in `.next/standalone`.
`npm run start` loads the `.env` files, copies `public/` and `.next/static/` into the standalone folder, and runs
`node server.js`. The Docker image runs the standalone server directly.

Changing a `NEXT_PUBLIC_*` value requires a new `npm run build` before `npm run start`. The values are inlined into
the browser bundle during the build, so adding the value to `.env` after a build is not enough for the running bundle.
Stop a running server before rebuilding on Windows so Next can replace the `.next` directory.

## Docker

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
  --build-arg NEXT_PUBLIC_APP_URL=https://ase.apocrypha.ro \
  --build-arg "NEXT_PUBLIC_GROUP_LABEL=CSIE · Seria A · Grupa 1000" \
  -t condica-ase .

docker run --rm -p 3000:3000 \
  -e SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
  condica-ase
```

Put a TLS reverse proxy in front of the container and forward `ase.apocrypha.ro` to port 3000.

## PWA notes

- The manifest and icons are served from `public/icons/`.
- `public/sw.js` precaches the shell, serves static assets stale-while-revalidate, and uses network-first with an offline fallback for `/` and `/week`.
- It never caches `/api/*`, auth routes, Supabase hosts, or Storage signed URLs.
- Signing out clears the page cache so the next person on the device does not inherit cached Today or Week data.
- Attendance-proof images use 60-second signed URLs in a private bucket. They are never public and no public URL is stored.
- The brand mark and icon tiles follow the supplied apocrypha design sheet. Lockup wordmarks use Poppins with a muted JetBrains Mono suffix; UI copy stays on Plus Jakarta Sans.

## Design and data notes

- Soft deletes apply to `subjects`, `subject_components`, `schedule_slots`, `schedule_exceptions`, and `resource_links`.
- Every soft delete writes `deleted_at` and `updated_by`; the history screen can restore the previous snapshot.
- All date and time reasoning uses `Europe/Bucharest` through `Intl.DateTimeFormat`. Calendar dates are `YYYY-MM-DD`; class times are `HH:mm`.
- The database is scoped to one group. There is no group, invite, membership, onboarding, or browse model.
- The week parity rule uses Monday-based whole weeks from `semester.start_date`; breaks pause regular slots but not explicit make-ups or moved sessions.

## Verification

```bash
npm run typecheck && npm run build
```

The build includes ESLint. The lint configuration extends `next/core-web-vitals` and `next/typescript`.
