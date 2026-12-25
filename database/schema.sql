-- ═══════════════════════════════════════════════════════════════════════════
--  CampusNest — complete database schema
--  Run this once, top to bottom, in:  Supabase → SQL Editor → New query
--
--  Every table has the same shape:  id (text, primary key), data (jsonb),
--  updated_at (timestamptz). The app keeps the whole document in `data`,
--  so adding a field later never needs a migration.
--
--  After running this:
--    1. Project Settings → API → copy "Project URL" and the "anon public" key
--    2. paste them into  js/00-config.js
--    3. open the app — the admin account seeds itself on first load
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 0. safe to re-run ──────────────────────────────────────────────────────
-- This script only creates what is missing — it never drops a table, so it is
-- safe on a live database. To wipe everything and start over, run
-- database/reset.sql first, then this file.


-- ── 1. tables ───────────────────────────────────────────────────────────────
create table if not exists public.cn_users (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cn_posts (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cn_chats (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cn_notifs (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cn_reports (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- every admin action (approve, suspend, delete, upload…) is appended here
create table if not exists public.cn_audit (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);


-- ── 2. indexes (the app polls by updated_at and filters inside data) ────────
-- expressions on jsonb need double parentheses: ((data->>'type'))
create index if not exists cn_users_updated_idx    on public.cn_users   (updated_at);
create index if not exists cn_posts_updated_idx    on public.cn_posts   (updated_at);
create index if not exists cn_chats_updated_idx    on public.cn_chats   (updated_at);
create index if not exists cn_notifs_updated_idx   on public.cn_notifs  (updated_at);
create index if not exists cn_reports_updated_idx  on public.cn_reports (updated_at);
create index if not exists cn_audit_updated_idx    on public.cn_audit   (updated_at);

-- server-side sessions. Only the data API (service role) touches this table:
-- no anon grants, no policies, so a session token can never be read out.
create table if not exists public.cn_sessions (
  id         text primary key,          -- sha256 of the token, never the token itself
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists cn_sessions_updated_idx on public.cn_sessions (updated_at);
create index if not exists cn_audit_action_idx     on public.cn_audit   ((data->>'action'));

-- registration duplicate checks
create index if not exists cn_users_hall_idx  on public.cn_users  (upper(data->>'hall'));
create index if not exists cn_users_email_idx on public.cn_users  (lower(data->>'email'));

-- feed / notes / market / doubts filtering
create index if not exists cn_posts_type_idx  on public.cn_posts  ((data->>'type'));
create index if not exists cn_posts_uid_idx   on public.cn_posts  ((data->>'uid'));

-- notifications (uid), reviews + timetable rows (type), timetable lookups (id)
create index if not exists cn_notifs_uid_idx  on public.cn_notifs ((data->>'uid'));
create index if not exists cn_notifs_type_idx on public.cn_notifs ((data->>'type'));

-- chat lookups
create index if not exists cn_chats_between_idx on public.cn_chats ((data->'between'));


-- ── 3. access ───────────────────────────────────────────────────────────────
-- CampusNest authenticates inside the app and talks to Postgres with the anon
-- key, so the policies below are permissive: anyone holding that key can still
-- read and write. RLS is switched ON anyway so that tightening one table later
-- (for example making cn_audit append-only) is a one-line change instead of a
-- rewrite. Real enforcement needs writes to go through a server that holds the
-- service role key — see SECURITY.md.
alter table public.cn_users   enable row level security;
alter table public.cn_posts   enable row level security;
alter table public.cn_chats   enable row level security;
alter table public.cn_notifs  enable row level security;
alter table public.cn_reports enable row level security;
alter table public.cn_audit   enable row level security;

alter table public.cn_sessions enable row level security;
revoke all on public.cn_sessions from anon, authenticated;
-- (no policies on purpose: with RLS on and no policy, nobody but the service role gets in)

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.cn_users, public.cn_posts, public.cn_chats, public.cn_notifs, public.cn_reports, public.cn_audit
  to anon, authenticated;

drop policy if exists "app read"  on public.cn_users;
drop policy if exists "app write" on public.cn_users;
drop policy if exists "app read"  on public.cn_posts;
drop policy if exists "app write" on public.cn_posts;
drop policy if exists "app read"  on public.cn_chats;
drop policy if exists "app write" on public.cn_chats;
drop policy if exists "app read"  on public.cn_notifs;
drop policy if exists "app write" on public.cn_notifs;
drop policy if exists "app read"  on public.cn_reports;
drop policy if exists "app write" on public.cn_reports;
drop policy if exists "app read"  on public.cn_audit;
drop policy if exists "app write" on public.cn_audit;

create policy "app read"  on public.cn_users   for select to anon, authenticated using (true);
create policy "app write" on public.cn_users   for all    to anon, authenticated using (true) with check (true);
create policy "app read"  on public.cn_posts   for select to anon, authenticated using (true);
create policy "app write" on public.cn_posts   for all    to anon, authenticated using (true) with check (true);
create policy "app read"  on public.cn_chats   for select to anon, authenticated using (true);
create policy "app write" on public.cn_chats   for all    to anon, authenticated using (true) with check (true);
create policy "app read"  on public.cn_notifs  for select to anon, authenticated using (true);
create policy "app write" on public.cn_notifs  for all    to anon, authenticated using (true) with check (true);
create policy "app read"  on public.cn_reports for select to anon, authenticated using (true);
create policy "app write" on public.cn_reports for all    to anon, authenticated using (true) with check (true);
create policy "app read"  on public.cn_audit   for select to anon, authenticated using (true);
create policy "app write" on public.cn_audit   for all    to anon, authenticated using (true) with check (true);


-- ── 3b. LOCK DOWN (recommended) ─────────────────────────────────────────────
-- Run this ONLY after supabase/functions/api is deployed and its URL is in
-- js/00-config.js → WRITE_API_URL. It removes the anon key's access to every
-- table — reads included — so the function becomes the only way in. That is
-- what makes per-user rules (private chats, hidden profile fields) enforceable.
--
-- Rollback: re-run the "app read" / "app write" policy block above.
--
-- drop policy if exists "app read"  on public.cn_users;
-- drop policy if exists "app write" on public.cn_users;
-- drop policy if exists "app read"  on public.cn_posts;
-- drop policy if exists "app write" on public.cn_posts;
-- drop policy if exists "app read"  on public.cn_chats;
-- drop policy if exists "app write" on public.cn_chats;
-- drop policy if exists "app read"  on public.cn_notifs;
-- drop policy if exists "app write" on public.cn_notifs;
-- drop policy if exists "app read"  on public.cn_reports;
-- drop policy if exists "app write" on public.cn_reports;
-- drop policy if exists "app read"  on public.cn_audit;
-- drop policy if exists "app write" on public.cn_audit;
--
-- revoke select, insert, update, delete on
--   public.cn_users, public.cn_posts, public.cn_chats, public.cn_notifs,
--   public.cn_reports, public.cn_audit
--   from anon, authenticated;

-- ── 4. realtime (live feed, chat, notifications, timetable updates) ─────────
-- If a table is already in the publication you will get a harmless
-- "already member of publication" notice — ignore it.
-- wrapped so re-running this file never stops on "already member of publication"
do $$
begin
  begin alter publication supabase_realtime add table public.cn_users;   exception when duplicate_object or undefined_object then null; end;
  begin alter publication supabase_realtime add table public.cn_posts;   exception when duplicate_object or undefined_object then null; end;
  begin alter publication supabase_realtime add table public.cn_chats;   exception when duplicate_object or undefined_object then null; end;
  begin alter publication supabase_realtime add table public.cn_notifs;  exception when duplicate_object or undefined_object then null; end;
  begin alter publication supabase_realtime add table public.cn_reports; exception when duplicate_object or undefined_object then null; end;
  begin alter publication supabase_realtime add table public.cn_audit;   exception when duplicate_object or undefined_object then null; end;
end $$;


-- ── 5. check it worked ─────────────────────────────────────────────────────
select 'cn_users'   as table_name, count(*) from public.cn_users
union all select 'cn_posts',   count(*) from public.cn_posts
union all select 'cn_chats',   count(*) from public.cn_chats
union all select 'cn_notifs',  count(*) from public.cn_notifs
union all select 'cn_reports', count(*) from public.cn_reports
union all select 'cn_audit',   count(*) from public.cn_audit
union all select 'cn_sessions',count(*) from public.cn_sessions;


-- ═══════════════════════════════════════════════════════════════════════════
--  WHAT LIVES IN EACH TABLE
--
--  cn_users    one row per account
--              { id, name, email, hall, dept, year, section, role, status,
--                pass (salted hash), dob, bio, av, color, xp, weeklyXp,
--                trust, joined, followers[], following[], bookmarks[] }
--              role: 'student' | 'admin' | 'guest'
--              the admin row (id = 'admin') is seeded by the app on first load
--
--  cn_posts    feed items — notes, market items, doubts and plain posts
--              { id, uid, type: 'notes'|'market'|'doubts'|'post', title, body,
--                tags[], time, likes[], comments[], viewers[],
--                fileData, fileName,            (notes)
--                cond, retIn, status,           (market)
--                answers[], solved, bestAns }   (doubts)
--
--  cn_chats    one row per conversation
--              { id, between: [uidA, uidB], messages: [{ from, text, time }] }
--
--  cn_notifs   three kinds of row, told apart by `type`:
--              • notifications  { id, uid, ico, bg, txt, time, read }
--              • reviews        { id:'rv…', type:'review', uid, name, dept,
--                                 year, rating, text, time }
--              • timetables     { id:'tt_<SECTION>', type:'timetable',
--                                 uid:'__system__', section:{id,name,dept},
--                                 images:[{id,name,data,time,by}], order, time }
--              timetable and review rows never show up in a student's
--              notification list — the app filters on uid / type.
--
--  cn_reports  moderation reports
--              { id, postId, reporterId, reason, detail, status, time }
-- ═══════════════════════════════════════════════════════════════════════════


-- ═══════════════════════════════════════════════════════════════════════════
--  OPTIONAL — reset everything but keep the schema
--  (the admin account re-seeds itself the next time the app loads)
-- ═══════════════════════════════════════════════════════════════════════════
-- truncate public.cn_posts, public.cn_chats, public.cn_notifs,
--          public.cn_reports, public.cn_audit, public.cn_users;


-- ═══════════════════════════════════════════════════════════════════════════
--  OPTIONAL — hardened access with RLS enabled
--  Use this instead of section 3 if you want RLS switched on. It is not more
--  secure by itself (anon still gets everything), but it lets you tighten
--  individual tables later, e.g. make cn_users read-only for anon.
-- ═══════════════════════════════════════════════════════════════════════════
-- alter table public.cn_users   enable row level security;
-- alter table public.cn_posts   enable row level security;
-- alter table public.cn_chats   enable row level security;
-- alter table public.cn_notifs  enable row level security;
-- alter table public.cn_reports enable row level security;
--
-- create policy "anon full access" on public.cn_users   for all to anon using (true) with check (true);
-- create policy "anon full access" on public.cn_posts   for all to anon using (true) with check (true);
-- create policy "anon full access" on public.cn_chats   for all to anon using (true) with check (true);
-- create policy "anon full access" on public.cn_notifs  for all to anon using (true) with check (true);
-- create policy "anon full access" on public.cn_reports for all to anon using (true) with check (true);
