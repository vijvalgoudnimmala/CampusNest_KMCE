
# CampusNest

<p>
  <a href="https://campusnestv1.netlify.app/"><img src="https://img.shields.io/badge/Live%20Site-campusnestv1.netlify.app-6A4DFF?style=for-the-badge&logo=netlify&logoColor=white" alt="Live Site"></a>
  <a href="https://github.com/vijvalgoudnimmala/CampusNest_KMCE/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge" alt="MIT License"></a>
  <a href="https://github.com/vijvalgoudnimmala/CampusNest_KMCE/stargazers"><img src="https://img.shields.io/github/stars/vijvalgoudnimmala/CampusNest_KMCE?style=for-the-badge&color=F59E0B" alt="GitHub Stars"></a>
</p>

<p>
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=black" alt="Supabase">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
</p>

A verified campus community for KMCE students — feed, notes, doubts, marketplace, chat,
leaderboard, XP wheel and admin-managed section timetables.

Originally one 900 KB `index.html`; now split into a normal project structure.

---

## Structure

```
campusnest/
├── index.html          the app shell — markup only (landing, auth, app, modals)
├── admin.html          admin console sign-in (Supabase Auth, landing-page theme)
├── SECURITY.md         security review + deployment checklist
├── AUDIT.md            pre-delivery audit: every view, both sizes, both themes
├── package.json        npm scripts (test, serve)
├── supabase/
│   └── functions/api/index.ts   optional write API — closes the open database
├── tests/
│   ├── run.js          10 automated browser checks (node tests/run.js)
│   └── fakedb.js       stand-in Supabase so tests need no keys or network
├── 404.html            standalone "page not found" page, bounces back to index.html
├── database/
│   ├── schema.sql      complete schema — safe to re-run, never drops a table
│   └── reset.sql       DESTRUCTIVE — wipes every table, then re-run schema.sql
├── css/
│   ├── 01-tokens.css           colour, spacing, radius and motion variables
│   ├── 02-base.css             reset, typography, scrollbars
│   ├── 03-animations.css       all @keyframes
│   ├── 04-components.css       buttons, cards, tags, forms, modals, toasts
│   ├── 05-layout.css           sidebar, topbar, content, right rail, timetable grid
│   ├── 06-accessibility.css    focus rings, motion preferences, print styles
│   ├── 07-app-restyle.css      in-app dashboard surfaces
│   ├── 08-landing.css          landing page (hero, features, testimonials, footer)
│   ├── 09-utilities.css        .visually-hidden and friends
│   ├── 10-theme-v2.css         v2 theme layer (loader, wheel, rail, post objects)
│   ├── 11-theme-v3.css         v3 unified theme (landing palette, dialogs, badges)
│   ├── 12-brand.css            in-app styling matched to the landing page
│   └── 13-mobile.css           phone layout, sidebar scrim, Safari viewport
└── js/
    ├── 00-config.js            ★ your Supabase URL + anon key live here
    ├── 00-theme-bootstrap.js   applies the saved theme before first paint
    ├── 01-router-fallback.js   restores a deep link saved by 404.html
    ├── 02-landing-router.js    landing → auth → app screen switching
    ├── 03-app-core.js          state, storage helpers, XP + text utilities
    ├── 04-app-auth.js          login, registration, hall-ticket rules, recovery
    ├── 05-app-feed.js          feed, posts, notes, market, doubts
    ├── 06-app-profile.js       notifications, profile, reports
    ├── 07-app-chat.js          chat polling, rating widget
    ├── 08-app-onboarding.js    welcome stepper, guided tour
    ├── 09-app-extras.js        borrow/wishlist, reactions, global search
    ├── 10a-features-ui.js      effects, particles, timetable board
    ├── 10b-features-tt.js      notifications, QR referral, lucky wheel
    ├── 10c-features-app.js     settings, milestones, badges, profile extras
    ├── 10d-features-more.js    comments, swipe, offline banner, misc
```

### Why one HTML file and not many?

CampusNest is a single-page app: the feed, notes, doubts, chat and admin panel are
sections of one document, switched by `goView()` without a page load. Splitting those
into separate `.html` files would reload the app on every navigation, drop the in-memory
state and re-fetch everything from Supabase each time. So the markup stays in
`index.html` while **every concern lives in its own CSS/JS file**.

`404.html` is a real second page — hosting providers (GitHub Pages, Netlify, Vercel)
serve it for unknown URLs, and it saves the requested path in `sessionStorage` so
`js/01-router-fallback.js` can restore it once the app loads.

---

## Connecting a database (do this first)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste all of `database/schema.sql`, run it.
   If it reports an error, nothing was applied — fix the line and re-run the whole
   file (it drops and recreates everything, so it is safe to repeat).
3. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **anon public** key → `SUPABASE_ANON_KEY`
4. Paste both into `js/00-config.js`. Nothing else needs editing.
5. Open the app. The admin account (`id: admin`) seeds itself on first load.

If those two values are still placeholders the app shows a
"Database not connected yet" screen instead of failing silently.

`database/schema.sql` also documents what each table stores (`cn_users`,
`cn_posts`, `cn_chats`, `cn_notifs`, `cn_reports`) — reviews and timetable
boards live in `cn_notifs` as rows with `type: "review"` / `"timetable"`.

---

## Admin console — `admin.html`

A separate sign-in page for staff, using **Supabase Auth** instead of the hall-ticket
login. Students never see it; it is `noindex` and unlinked from the app.

**Setup**

1. Supabase dashboard → **Authentication → Users → Add user** — give it an email and
   password (turn off "public sign-up" in Authentication → Providers if you want it
   locked down; only users in this list can sign in).
2. Open `admin.html` and sign in with those credentials.
3. First sign-in creates the matching row in `cn_users` with `role: "admin"`, or links to
   an existing row whose `email` matches.
4. You land straight on the **Admin Panel** inside the app.

Rules the page enforces:

| Situation | Result |
|---|---|
| Email/password correct, no `cn_users` row | creates an admin row (`id: adm_…`) and signs in |
| Row exists with `role: "admin"` | signs in as that account |
| Row exists but is a student | refused — "this is a student account" |
| Wrong password / unconfirmed email | clear error, nothing written |

The Supabase session is signed out again before the hand-off, so the app keeps using its
own session (`localStorage.cn_uid`). The old hall-ticket admin login (`ADMIN001`) still
works as a fallback.

---

## Running it

**Open directly** — double-click `index.html`. Everything is local except the Supabase
and Google Fonts CDNs.

**Or serve it** (recommended, avoids `file://` quirks with OAuth):

```bash
cd campusnest
python -m http.server 5500
# then open http://localhost:5500
```

Google sign-in needs `http://localhost` or HTTPS — it does not work from `file://`.

---

## Database

Supabase, five tables, all with the same shape (`id text primary key, data jsonb, updated_at timestamptz`):

```sql
drop table if exists cn_users cascade;
drop table if exists cn_posts cascade;
drop table if exists cn_chats cascade;
drop table if exists cn_notifs cascade;
drop table if exists cn_reports cascade;

create table cn_users  (id text primary key, data jsonb, updated_at timestamptz default now());
create table cn_posts  (id text primary key, data jsonb, updated_at timestamptz default now());
create table cn_chats  (id text primary key, data jsonb, updated_at timestamptz default now());
create table cn_notifs (id text primary key, data jsonb, updated_at timestamptz default now());
create table cn_reports(id text primary key, data jsonb, updated_at timestamptz default now());

alter table cn_users   disable row level security;
alter table cn_posts   disable row level security;
alter table cn_chats   disable row level security;
alter table cn_notifs  disable row level security;
alter table cn_reports disable row level security;
```

`cn_audit` records every admin action (who approved, suspended, deleted, uploaded) and is
shown in the admin panel under **Recent admin activity**.

`cn_notifs` also stores two special row types:

| `type`       | id             | what it holds                                    |
|--------------|----------------|--------------------------------------------------|
| `review`     | `rv<timestamp>`| a student's star rating + comment                |
| `timetable`  | `tt_<section>` | one section's timetable images (`images[]`)      |

Timetable rows use `uid: "__system__"`, so they never appear in anyone's notification list.

---

## Notes

- The old `10-features.js` bundle is now four files (10a–10d) that each run on their own.
- Resource uploads: a file up to 2 MB is stored inside the row; anything bigger is shared as a
  Google Drive / OneDrive link (the post stores `fileUrl` and the button opens it).
- Timetable images are compressed to max 1100 px / JPEG 0.72. With `STORAGE_BUCKET` set in
  `js/00-config.js` they upload to Supabase Storage and the row keeps only the URL;
  with it empty they stay as data URLs inside the `tt_<section>` row.
- Writes go straight to Postgres unless `WRITE_API_URL` is set — see `supabase/functions/api`
  and the "LOCK DOWN" block in `database/schema.sql`.
- Tests: `npm install` then `npm test` (10 checks, no keys or network needed).
- Build stamp: `CampusNest v1.0 · build for KMCE Students` (right-rail footer, also `BUILD` in `js/00-config.js`).

developed by Vijval Goud
