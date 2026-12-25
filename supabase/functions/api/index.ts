// CampusNest — data API (Supabase Edge Function)
//
// One door for every read and write. It holds the service role key, verifies the
// caller's session, redacts secrets, and applies per-row and per-field rules.
// Once deployed and the tables are locked down, the anon key can no longer touch
// the database at all — this function is the only way in.
//
// Deploy
//   1. supabase functions deploy api --no-verify-jwt
//   2. supabase secrets set SUPABASE_SERVICE_ROLE_KEY=…   (SUPABASE_URL is provided)
//   3. put the function URL in js/00-config.js → WRITE_API_URL
//   4. run the LOCK DOWN block in database/schema.sql
//
// Request
//   { op, token?, … }   op = login | admin-login | logout | read | write
//   login       { uid, password }
//   admin-login { accessToken }            (Supabase Auth JWT from admin.html)
//   read        { table, query }           query = "id=eq.x&select=data&limit=20"
//   write       { table, method, path, body }
//
// Sessions live in cn_sessions (token hash → user). cn_sessions has no anon
// grants, so a token can never be read out of the database.

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SESSION_DAYS = 60;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Role = 'admin' | 'student' | 'guest';
type Caller = { id: string; role: Role };

const json = (status: number, payload: unknown) =>
  new Response(JSON.stringify(payload), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const svc = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

const dataOf = (row: any) => (row && (typeof row.data === 'string' ? JSON.parse(row.data) : row.data)) || {};

// ── sessions ────────────────────────────────────────────────────────────────

async function issueSession(caller: Caller, ua: string) {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  const id = await sha256(raw);                        // only the hash is stored
  const expires = Date.now() + SESSION_DAYS * 86400000;
  const row = { id, data: { uid: caller.id, role: caller.role, ua: ua.slice(0, 120), created: Date.now(), expires }, updated_at: new Date().toISOString() };
  const res = await svc('cn_sessions', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([row]) });
  if (!res.ok) throw new Error('could not create a session');
  return raw;
}

async function whoIs(rawToken: string): Promise<Caller | null> {
  if (!rawToken) return null;
  const id = await sha256(rawToken);
  const res = await svc(`cn_sessions?id=eq.${id}&select=data`);
  if (!res.ok) return null;
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return null;
  const s = dataOf(rows[0]);
  if (!s.expires || Date.now() > s.expires) return null;
  return { id: s.uid, role: s.role === 'admin' ? 'admin' : s.role === 'guest' ? 'guest' : 'student' };
}

// ── password check (same PBKDF2 format the app writes) ──────────────────────

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  const st = String(stored);
  if (st.startsWith('pbkdf2$')) {
    const [, iterStr, saltHex, hashHex] = st.split('$');
    const iter = parseInt(iterStr, 10) || 210000;
    const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, key, 256);
    return hex(bits) === hashHex;
  }
  if (st.includes(':')) {                              // earlier build: salt:hash @100k
    const [saltHex, hashHex] = st.split(':');
    const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
    return hex(bits) === hashHex;
  }
  const legacy = await sha256(password);
  return legacy === st;
}

// ── reads: what each caller is allowed to see ───────────────────────────────

const SECRET_USER_FIELDS = ['pass', 'dob', 'devToken'];

function redactUser(u: any, caller: Caller) {
  if (!u) return u;
  const out = { ...u };
  SECRET_USER_FIELDS.forEach((f) => delete out[f]);
  if (caller.role !== 'admin' && caller.id !== u.id) delete out.email;
  return out;
}

async function read(table: string, query: string, caller: Caller) {
  const res = await svc(`${table}?${query}`);
  if (!res.ok) return json(res.status, { error: (await res.text()).slice(0, 300) });
  const rows = await res.json();
  const shaped = (Array.isArray(rows) ? rows : []).map((r) => {
    const d = dataOf(r);
    if (table === 'cn_users') return { ...r, data: redactUser(d, caller) };
    return r;
  });

  let visible = shaped;
  if (table === 'cn_chats') {
    visible = shaped.filter((r) => Array.isArray(dataOf(r).between) && dataOf(r).between.includes(caller.id));
  } else if (table === 'cn_notifs' && caller.role !== 'admin') {
    visible = shaped.filter((r) => {
      const d = dataOf(r);
      return d.uid === caller.id || d.uid === '__system__';
    });
  } else if (table === 'cn_reports' && caller.role !== 'admin') {
    visible = shaped.filter((r) => dataOf(r).reporterId === caller.id);
  } else if (table === 'cn_audit' && caller.role !== 'admin') {
    visible = [];
  } else if (table === 'cn_sessions') {
    visible = [];
  }
  return json(200, visible);
}

// ── writes: per-row and per-field rules ─────────────────────────────────────

const SELF_EDITABLE = new Set(['name', 'bio', 'av', 'color', 'avatarUrl', 'following', 'followers',
  'wishlist', 'refCode', 'socials', 'dob', 'emailPrefs', 'settings', 'xp', 'weeklyXp', 'lastActive',
  'lastLogin', 'streak', 'streakBest', 'savedPosts', 'seenTour', 'haptic']);

const ADMIN_ONLY_FIELDS = new Set(['role', 'status', 'trust', 'pass', 'dept', 'year', 'section',
  'hall', 'batch', 'joined', 'authUid', 'authProvider', 'devToken', 'refBonus']);

function fieldProblem(before: any, after: any): string | null {
  for (const k of Object.keys(after || {})) {
    if (ADMIN_ONLY_FIELDS.has(k)) {
      if (JSON.stringify(before?.[k]) !== JSON.stringify(after[k])) return `you cannot change "${k}"`;
      continue;
    }
    if (!SELF_EDITABLE.has(k) && JSON.stringify(before?.[k]) !== JSON.stringify(after[k])) {
      return `you cannot change "${k}"`;
    }
  }
  // XP may only go up, and not by more than a plausible amount in one write
  const dxp = (Number(after?.xp) || 0) - (Number(before?.xp) || 0);
  if (dxp < 0) return 'XP cannot be reduced';
  if (dxp > 200) return 'XP jump is too large';
  return null;
}

async function fetchRow(table: string, id: string) {
  const res = await svc(`${table}?id=eq.${encodeURIComponent(id)}&select=data`);
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? dataOf(rows[0]) : null;
}

const idFromPath = (path: string) => /[?&]id=eq\.([^&]+)/.exec(path)?.[1] ?? '';
const rowsOf = (body: unknown): any[] => (Array.isArray(body) ? body : body && typeof body === 'object' ? [body] : []);

async function checkWrite(table: string, method: string, path: string, body: unknown, caller: Caller): Promise<string | null> {
  const isAdmin = caller.role === 'admin';
  const rows = rowsOf(body);
  const targetId = decodeURIComponent(idFromPath(path)) || rows[0]?.id || '';

  if (caller.role === 'guest') return 'guest accounts are read-only';
  if (table === 'cn_sessions') return 'sessions are managed by the server';

  switch (table) {
    case 'cn_users': {
      if (isAdmin) return null;
      if (method === 'DELETE') return 'only an admin can delete an account';
      if (targetId !== caller.id) return 'you can only change your own account';
      const before = await fetchRow('cn_users', caller.id);
      if (!before) return 'account not found';
      if (method === 'POST') return fieldProblem(before, dataOf(rows[0]));
      if (method === 'PATCH') {
        const patch = dataOf(rows[0]);
        return fieldProblem(before, { ...before, ...patch });
      }
      return 'unsupported';
    }

    case 'cn_posts': {
      if (isAdmin) return null;
      if (method === 'POST') return dataOf(rows[0]).uid === caller.id ? null : 'you can only post as yourself';
      const before = await fetchRow('cn_posts', targetId);
      if (!before) return 'post not found';
      return before.uid === caller.id ? null : 'that post is not yours';
    }

    case 'cn_chats': {
      if (isAdmin) return null;
      if (method === 'POST') {
        const between = dataOf(rows[0]).between;
        return Array.isArray(between) && between.includes(caller.id) ? null : 'you are not part of this conversation';
      }
      // always judge against the stored row, never the payload
      const before = await fetchRow('cn_chats', targetId);
      if (!before) return 'conversation not found';
      return Array.isArray(before.between) && before.between.includes(caller.id) ? null : 'you are not part of this conversation';
    }

    case 'cn_notifs': {
      if (isAdmin) return null;
      if (method === 'POST') {
        const d = dataOf(rows[0]);
        if (d.uid === '__system__') return 'system rows are admin-only';
        return d.uid === caller.id ? null : 'you can only write your own notifications';
      }
      const before = await fetchRow('cn_notifs', targetId);
      if (!before) return 'notification not found';
      if (before.uid === '__system__') return 'system rows are admin-only';
      return before.uid === caller.id ? null : 'that notification is not yours';
    }

    case 'cn_reports': {
      if (isAdmin) return null;
      if (method === 'POST' && dataOf(rows[0]).reporterId === caller.id) return null;
      return 'only an admin can change reports';
    }

    case 'cn_audit':
      return isAdmin && method === 'POST' ? null : 'the audit log is admin-only and append-only';

    default:
      return 'unknown table';
  }
}

// ── handler ─────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });

  let payload: any;
  try { payload = await req.json(); } catch { return json(400, { error: 'invalid json' }); }

  const op = payload?.op || 'write';
  const ua = req.headers.get('user-agent') || '';

  // ── login with hall-ticket/email password ──
  if (op === 'login') {
    const uid = String(payload.uid || '');
    const password = String(payload.password || '');
    if (!uid || !password) return json(400, { error: 'uid and password are required' });
    const row = await fetchRow('cn_users', uid);
    if (!row) return json(401, { error: 'no such account' });
    if (row.status !== 'approved') return json(403, { error: 'account is not active' });
    const ok = await verifyPassword(password, row.pass);
    if (!ok) return json(401, { error: 'wrong password' });
    const token = await issueSession({ id: row.id, role: row.role || 'student' }, ua);
    return json(200, { token, role: row.role || 'student' });
  }

  // ── login as admin via Supabase Auth (used by admin.html) ──
  if (op === 'admin-login') {
    const accessToken = String(payload.accessToken || '');
    if (!accessToken) return json(400, { error: 'accessToken required' });
    const who = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${accessToken}` } });
    if (!who.ok) return json(401, { error: 'invalid Supabase session' });
    const authUser = await who.json();
    const email = String(authUser?.email || '').toLowerCase();
    if (!email) return json(401, { error: 'no email on that session' });
    const res = await svc(`cn_users?select=data&data->>role=eq.admin&limit=50`);
    const admins = (await res.json()).map(dataOf).filter((a: any) => a && String(a.email || '').toLowerCase() === email);
    if (!admins.length) return json(403, { error: 'no admin account for ' + email });
    const token = await issueSession({ id: admins[0].id, role: 'admin' }, ua);
    return json(200, { token, role: 'admin' });
  }

  if (op === 'logout') {
    const id = await sha256(String(payload.token || ''));
    await svc(`cn_sessions?id=eq.${id}`, { method: 'DELETE' });
    return json(200, { ok: true });
  }

  // ── everything else needs a session ──
  const caller = await whoIs(String(payload.token || ''));
  if (!caller) return json(401, { error: 'not signed in' });

  if (op === 'read') {
    const table = String(payload.table || '');
    const query = String(payload.query || 'select=data');
    if (!/^cn_[a-z]+$/.test(table)) return json(400, { error: 'bad table' });
    return read(table, query, caller);
  }

  if (op === 'write') {
    const { table, method, path, body } = payload;
    if (!table || !method || !path) return json(400, { error: 'table, method and path are required' });
    if (!/^cn_[a-z]+$/.test(table)) return json(400, { error: 'bad table' });
    if (!['POST', 'PATCH', 'DELETE'].includes(method)) return json(400, { error: 'bad method' });

    const problem = await checkWrite(table, method, path, body, caller);
    if (problem) return json(403, { error: problem });

    const upstream = await svc(path, {
      method,
      headers: { Prefer: method === 'POST' ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!upstream.ok) return json(upstream.status, { error: (await upstream.text()).slice(0, 300) });
    const text = await upstream.text();
    return new Response(text || '', { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  return json(400, { error: 'unknown op' });
});
