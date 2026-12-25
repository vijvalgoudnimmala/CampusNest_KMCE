-- CampusNest — DESTRUCTIVE reset
--
-- Deletes every table and every row, then you re-run database/schema.sql.
-- Use it on a fresh project, or when you deliberately want to start over.
-- Do NOT run this against a live database with real users.
--
--   psql "$DATABASE_URL" -f database/reset.sql
--   psql "$DATABASE_URL" -f database/schema.sql

drop table if exists public.cn_sessions cascade;
drop table if exists public.cn_audit    cascade;
drop table if exists public.cn_reports  cascade;
drop table if exists public.cn_notifs   cascade;
drop table if exists public.cn_chats    cascade;
drop table if exists public.cn_posts    cascade;
drop table if exists public.cn_users    cascade;
