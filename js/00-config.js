/* ══════════════════════════════════════════════════════════════
   CampusNest — database configuration
   ──────────────────────────────────────────────────────────────
   Put your Supabase project values here. Nothing else in the app
   needs to change when you move to a new project.

   Supabase dashboard → Project Settings → API:
     • Project URL          → SUPABASE_URL
     • Project API key: anon → SUPABASE_ANON_KEY

   The anon key is meant to be public (it ships to the browser).
   Security comes from Row Level Security — see database/schema.sql.
   ══════════════════════════════════════════════════════════════ */
window.CAMPUSNEST_CONFIG = Object.assign(
  {
    SUPABASE_URL:      'YOUR-SUPABASE-PROJECT-URL',
    SUPABASE_ANON_KEY: 'YOUR-SUPABASE-ANON-KEY',

  /* ── optional ──────────────────────────────────────────────────────────
     Supabase Storage bucket for timetable images. Leave '' to keep images
     inside the cn_notifs row (works out of the box, but a 400 KB image per
     section bloats the table). Set it to e.g. 'timetables' after creating a
     PUBLIC bucket with that name — uploads then go to Storage and the row
     only keeps the URL.
     ──────────────────────────────────────────────────────────────────── */
  STORAGE_BUCKET: '',

  /* ── optional ──────────────────────────────────────────────────────────
     URL of the write API (supabase/functions/api). Leave '' to write
     straight to Postgres with the anon key — simple, but anyone holding
     that key can write too. Deploy the function, then put its URL here and
     run the "LOCK DOWN" block in database/schema.sql.
     ──────────────────────────────────────────────────────────────────── */
  WRITE_API_URL: '',

    // shown in the right-rail footer — bump it whenever you deploy
    BUILD: 'v1.0 · build for KMCE Students'
  },
  // anything set before this file loads wins (handy for local testing)
  window.CAMPUSNEST_CONFIG || {}
);
