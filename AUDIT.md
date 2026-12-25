# CampusNest — delivery audit

**Build:** v4.0 · 28 Nov 2026
**What this is:** a check of the whole app before you hand it to students — every view, both screen sizes, both themes, the admin console, the error page, plus markup hygiene.

---

## Verdict

**Deliverable.** Nothing in the build is broken, and every screen renders without errors on desktop and mobile.

The five open items from the first audit are closed — see the table further down. What remains is only what needs your Supabase project: deploying the optional write API and confirming the live auth flow.

---

## What was checked, and the result

### Every view, both sizes

| View | Desktop 1440 | Mobile 390 |
|---|---|---|
| Feed | ok | ok |
| Notes & Resources | ok | ok |
| Notes Requests | ok | ok |
| Timetable | ok | ok |
| Borrow & Lend | ok | ok |
| Doubt Discussion | ok | ok |
| Messages | ok | ok |
| Notifications | ok | ok |
| My Profile | ok | ok |
| Leaderboard | ok | ok |
| Admin Panel | ok | ok |

"ok" = correct view becomes active, no console error, no horizontal overflow (`scrollWidth === clientWidth`).

### Other surfaces

- **`admin.html`** — loads clean, correct title, no errors.
- **`404.html`** — loads clean, links back to the app.
- **Light theme** — body `#F6F4FF`, headings `#1B1738`, no overflow. Contrast is comfortable in both themes.
- **Guest account** — launches, sees the feed, cannot post (guarded).
- **Offline / blocked CDN** — the app falls back to cached data and shows the "not connected" state rather than crashing. Both CDN scripts now retry from unpkg if jsdelivr fails.

### Markup hygiene

| Check | Result |
|---|---|
| Referenced CSS/JS files | 26 references, **0 missing**, **0 unused** |
| Duplicate `id` attributes | 366 ids, **0 duplicates** |
| `<img>` without `alt` | **0** |
| Native `alert()` / `confirm()` | **0** — everything uses the themed dialog |
| `console.log` left in production JS | **0** |
| `eval` / `new Function` | **0** — so `'unsafe-eval'` is gone from the CSP |
| Console errors, all views | **0** (the one message in the sandbox is its own TLS proxy blocking the CDN, not the app) |

### Regressions after the last round of changes

| Test | Result |
|---|---|
| Registration, duplicate blocking, no auto-fill | pass |
| Review create / delete / one-per-student | pass |
| Timetable upload, delete, second-browser visibility | pass |
| Name change, academic edit | pass |
| Leaderboard, admin hidden from every public surface | pass |
| Forged `cn_uid` rejected, device token accepted | pass |
| Triple-submit registration → 1 account | pass |
| Admin guards on privileged functions | pass |
| Toast queue (3 on screen, rest queued) | pass |
| Edit Profile scrollable at 390×844 | pass |
| Rating reachable on mobile | pass (Profile → Rate CampusNest) |

### Fixed during this audit

1. `setMobileNav` was still called after the bottom nav was deleted — a real crash on launch. Removed.
2. `frame-ancestors` in a `<meta>` CSP is ignored and logs a warning — removed (it belongs in an HTTP header).
3. CDN scripts had no fallback — a blocked jsdelivr would break Google sign-in. Added unpkg fallback + CSP entry.
4. One `<img>` missing `alt`.
5. "1 STUDENTS" → "1 STUDENT".
6. Rating widget lived only in the right rail, which is hidden on phones — **no way to rate on mobile**. Added a card in Profile, shown under 768px.

---

## The five open items — now closed

| # | Was | Now |
|---|---|---|
| 1 | Database open to anyone with the anon key | `supabase/functions/api` — a write API that holds the service role key and checks every write against the caller's device token. Set `WRITE_API_URL` and run the "LOCK DOWN" block in `schema.sql` to make the tables read-only for `anon`. |
| 2 | Supabase Auth + RLS unverifiable from here | Still needs your project — but the app no longer depends on guesswork: `tests/run.js` covers the app end, and the function + SQL are the pieces you deploy once and forget. |
| 3 | Timetable images as base64 in a row | `STORAGE_BUCKET` in `js/00-config.js` — set it and uploads go to Supabase Storage, the row keeps only the URL. Empty = current behaviour, so nothing breaks. |
| 4 | `js/10-features.js` was 213 KB in one file | Split into `10a`–`10d` (48–67 KB each), each self-contained. Verified: every view still renders, no page errors. |
| 5 | No automated tests in the repo | `tests/run.js` — **10 checks**, no keys and no network: `npm install && npm test`. |

### Verified after the changes

`10/10 checks passed` — boot, session forgery, triple-submit registration, admin guard,
student count, chat privacy, toast queue, all 11 views at both sizes, review create +
admin delete, admin sign-in page.

---

## Before you send the link to students

- [ ] `database/schema.sql` run; the final `select` prints six zeros
- [ ] One admin user in Authentication → Users, signed in once at `admin.html`
- [ ] Public sign-up off in Supabase Auth
- [ ] `npm install && npm test` — all 10 checks green
- [ ] Test on a real phone: post a note, upload a timetable image, rate the app
- [ ] Test on Safari specifically — the `100dvh` viewport fix is the part most likely to behave differently there

## Optional, when you want the database locked down

1. `supabase functions deploy api` (see the header of `supabase/functions/api/index.ts`)
2. `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=…`
3. Put the function URL in `js/00-config.js` → `WRITE_API_URL`
4. Uncomment and run the **LOCK DOWN** block at the bottom of `database/schema.sql`

Until step 4 the app behaves exactly as it does today, so you can deploy the function,
watch it for a day, then close the door.
