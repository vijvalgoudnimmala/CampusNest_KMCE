# CampusNest — Architecture Overview

CampusNest is a zero-build, single-page web application (SPA) built with vanilla HTML, CSS, and JavaScript, backed by **Supabase** (Postgres, Realtime, Auth, optional Storage, and an optional Edge Function API).

---

## High-Level System Diagram

```mermaid
flowchart TB
    subgraph Client["Browser Client (Static Hosting / Netlify)"]
        IDX["index.html (Student SPA)"]
        ADM["admin.html (Staff Console)"]
        ERR["404.html (Deep-Link Fallback)"]
        CFG["js/00-config.js (Config & Mode)"]
        CSS["css/01..13 (Design Tokens & Themes)"]
        JS["js/00..99 (App, Auth, Feed, Chat, TT)"]
    end

    subgraph Supabase["Supabase Backend"]
        API["Edge Function: supabase/functions/api"]
        AUTH["Supabase Auth (Admin Sign-In)"]
        DB["Postgres Tables (JSONB Schema)"]
        STG["Storage Bucket (Optional Timetables)"]
        RT["Realtime Channel"]
    end

    IDX --> CFG
    ADM --> AUTH
    ERR -. "sessionStorage redirect" .-> IDX
    IDX -- "Default mode: direct REST" --> DB
    IDX -- "Locked-down mode: WRITE_API_URL" --> API
    ADM -- "admin-login (JWT exchange)" --> API
    API -- "Service Role Key + Allowlists" --> DB
    IDX --> RT
    IDX -. "If STORAGE_BUCKET set" .-> STG
```

---

## Frontend Architecture

- **Single-Page Shell (`index.html`)**: Keeps landing, authentication, feed, notes, doubts, marketplace, chat, timetable, leaderboard, profile, and admin views in one DOM switched by `goView()` with zero page reloads.
- **Deep-Link Fallback (`404.html` + `js/01-router-fallback.js`)**: Captures unknown routes in `sessionStorage` so static hosts (Netlify, GitHub Pages, Vercel) bounce back cleanly without server rewrite rules.
- **Modular CSS (`css/01` – `css/13`)**: Split into tokens, base styles, keyframes, components, layout, accessibility, landing page, v2/v3 theme layers, brand overrides, and mobile layout (`100dvh`, scrims).
- **Modular JS (`js/00` – `js/99`)**:
  - `00-config.js` / `00-config.example.js`: Supabase URL, anon key, optional `STORAGE_BUCKET`, optional `WRITE_API_URL`, and `BUILD` stamp.
  - `00-theme-bootstrap.js`: Applies saved light/dark theme before first paint.
  - `02-landing-router.js`: Landing → Auth → App screen transitions and public review loading.
  - `03-app-core.js`: In-memory state (`DB`), Supabase client & fetch wrapper (`sbFetch`), XP/text utilities, admin guards.
  - `04-app-auth.js`: Registration, hall-ticket validation, PBKDF2-SHA256 hashing, password recovery, legal modals.
  - `05-app-feed.js` – `10d-features-more.js`: Feed/notes/doubts/marketplace, profiles/reports, chat polling & rating, onboarding, global search, timetable board, QR referral, Lucky Wheel, badges, comments, offline banner.
  - `99-event-delegation.js`: Event delegation layer.

---

## Two Security Modes

Controlled by a single setting (`WRITE_API_URL`) in `js/00-config.js`:

| Capability | Default Mode (`WRITE_API_URL: ''`) | Locked-Down Mode (`WRITE_API_URL` set) |
|---|---|---|
| Reads & Writes | Direct browser → PostgREST with anon key | Routed through `supabase/functions/api/index.ts` |
| Access Control | Relies on client checks + DB policies | Enforced server-side per caller, row, and field |
| Private Chats | Accessible to anyone with anon key | Filtered to conversation participants only |
| Sensitive Fields | Readable in `cn_users.data` | Redacted server-side before returning |
| Sessions | Browser-side state | Hashed SHA-256 tokens in `cn_sessions` (no anon grants) |

The Edge Function supports five operations (`POST`): `login`, `admin-login`, `logout`, `read`, and `write`. See [SECURITY.md](../SECURITY.md) for the lockdown checklist.

---

## Database Schema (`database/schema.sql`)

Uses a uniform JSONB document pattern (`id text primary key, data jsonb, updated_at timestamptz default now()`):

| Table | Purpose |
|---|---|
| `cn_users` | Student & admin profiles, XP, Trust Score, role, status |
| `cn_posts` | Feed posts, semester notes (with file/Drive link), doubts, marketplace items |
| `cn_chats` | Direct messages and conversation participant lists |
| `cn_notifs` | User notifications, plus `type: "review"` and `type: "timetable"` (`uid: "__system__"`) |
| `cn_reports` | User-submitted moderation reports |
| `cn_audit` | Admin action log (approvals, suspensions, deletions, timetable uploads) |
| `cn_sessions` | SHA-256 hashed session tokens mapped to user IDs (RLS enabled, no anon access) |

- **Storage (`STORAGE_BUCKET`)**: Timetable images are compressed client-side (max 1100 px / JPEG 0.72). Leave blank to store inline in `cn_notifs`, or set a public bucket name to upload to Supabase Storage.
- **Safety**: `database/schema.sql` uses `create table if not exists` (safe to re-run). Destructive resets live separately in `database/reset.sql`.

---

## Authentication Flow

- **Students**: 1-click Google Sign-In or manual Hall Ticket + college email + password (`PBKDF2-SHA256`, 210k iterations, per-user salt). Hall ticket parsing auto-populates Department, Year, and Section.
- **Admins (`admin.html`)**: Unlinked, `noindex` console authenticating via **Supabase Auth**. In locked-down mode, the Supabase Auth JWT is exchanged through `admin-login` for an app session token.

---

## Automated Testing

- **`tests/run.js` + `tests/fakedb.js`**: Puppeteer browser suite against an in-memory mock database — runs offline with no Supabase keys required (`npm install && npm test`).
- Covers boot, session-forgery rejection, authentication, duplicate registration blocking, admin guards, chat privacy, notification queueing, all 11 views on desktop & mobile, reviews, legal modals, and `admin.html`.
