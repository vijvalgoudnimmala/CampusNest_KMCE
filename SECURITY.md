# CampusNest — security review

**Build:** v1.0 · build for KMCE Students
**Scope:** `index.html`, `admin.html`, `404.html`, `js/`, `css/`, `database/`, `supabase/functions/api`

---

## Where this stands

The app has **two modes**, and the difference is one config line.

| | Default (no API) | Locked down (API deployed) |
|---|---|---|
| Reads | direct to Postgres with the anon key | through the function, filtered per caller |
| Writes | direct to Postgres with the anon key | through the function, checked per row and field |
| Who holds the anon key can… | read and write everything | read nothing, write nothing |
| Private chats | visible to anyone with the key | visible only to participants |
| Passwords, DOB, emails | readable in `cn_users.data` | redacted before they leave the server |

Everything below is built and tested. Flipping to the second column is **deploy the function → set `WRITE_API_URL` → run the LOCK DOWN block**. Until you do, the app works exactly as before, and the database is as open as it always was.

---

## The five issues raised, and what changed

### 1 · Device tokens were readable — **fixed**

`devToken` is gone from `cn_users` entirely. Nothing secret is written to a student row any more.

Sessions now live in a new `cn_sessions` table: the row id is the **SHA-256 of the token**, never the token itself, and the table has **RLS on with no policies and no grants** — so the anon key cannot read it at all, only the service role can.

The browser keeps its token in `localStorage.cn_session`. The restore path no longer trusts a `cn_uid` on its own: this browser must also hold the binding written when someone actually signed in.

### 2 · Chat reads were open — **fixed (when the API is deployed)**

The function now serves reads too, and `cn_chats` is filtered to rows where the caller is a participant:

```ts
if (table === 'cn_chats') {
  visible = shaped.filter(r => dataOf(r).between.includes(caller.id));
}
```

`cn_notifs` is filtered the same way (own rows + public `__system__` timetable rows), `cn_reports` to your own reports, `cn_audit` to admins.

With the LOCK DOWN block applied, the anon key has **no** SELECT on any table, so these filters cannot be bypassed by going around the app.

### 3 · Authorization was role-level only — **fixed**

`cn_users` writes now go through a field allowlist:

- **Self-editable:** name, bio, avatar, colour, links, following/followers, wishlist, streak, settings, XP.
- **Admin-only:** role, status, trust, password, department, year, section, hall ticket, batch, auth provider.
- **XP** may only go **up**, and not by more than 200 in a single write.
- Changing a field that is not on the allowlist is rejected with `you cannot change "x"`.

Chat writes now always check the **stored row**, never the participant list in the request:

```ts
const before = await fetchRow('cn_chats', targetId);
return before.between.includes(caller.id) ? null : 'you are not part of this conversation';
```

The same stored-row check applies to posts and notifications.

### 4 · `sbDel` bypassed the API — **fixed**

`sbDel` now calls `sbFetch('DELETE', …)`, so deletes take the same path as every other write. Reads are routed too. There is no remaining `fetch()` to PostgREST outside `sbFetch`.

### 5 · The schema was destructive — **fixed**

`database/schema.sql` no longer drops anything: it uses `create table if not exists` and `create index if not exists`, so it is safe to run on a live database.

The destructive statements moved to **`database/reset.sql`**, which you run only when you deliberately want to start over.

---

## Deploying the locked-down mode

1. `supabase functions deploy api --no-verify-jwt`
2. `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=…`
3. Run `database/schema.sql` (adds `cn_sessions`)
4. Put the function URL in `js/00-config.js` → `WRITE_API_URL`
5. Sign in once (student via the app, admin via `admin.html`) to confirm sessions are issued
6. Uncomment the **LOCK DOWN** block at the bottom of `schema.sql` and run it

Step 6 is the switch. If anything looks wrong after it, re-run the policy block above it to roll back.

---

## Still true

- **Passwords are verified twice** in locked-down mode: once in the browser (for instant feedback) and once by the function, which is the one that counts. PBKDF2-SHA256, 210k iterations, per-user salt.
- **Rate limiting is still client-side.** Supabase Auth rate-limits `admin.html`; the student login relies on the browser. A server-side counter belongs in the function if you want it enforced.
- **The anon key stays public.** That is normal for Supabase — it just has nothing to open once the lockdown is applied.
- **`admin.html` still uses Supabase Auth**; it now trades that session for an app session token through `admin-login`, so the console works in locked-down mode too.

## Tested

`npm test` — 12 checks against a stand-in database: boot, bare `cn_uid` refused, email + hall-ticket sign-in, triple-submit registration, admin guard, student count, chat privacy, notification queue, all 11 views at both sizes, review create + admin delete, privacy/terms modals, admin sign-in page.

Not tested from here: the function itself against a live Supabase project (no network to `*.supabase.co` in the build environment). Deploy it on a staging project first.
