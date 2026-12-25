/* state, storage, XP and text helpers */

// ═══════════════════════════════════════════════════════
// LEGACY APP.JS — Original CampusNest business logic
// This file is being migrated incrementally to ES modules.
// Do not add new code here — add it in src/js/modules/ instead.
// ═══════════════════════════════════════════════════════


// ── XP CONFIG ──
// ── Time constants ──
const MS_MIN  = 60_000;
const MS_5MIN = 300_000;
const MS_HOUR = 3_600_000;
const MS_DAY  = 86_400_000;
const MS_WEEK = 604_800_000;

// File size limits (bytes)
const MB1  = 1_048_576;
const MB2  = 2_097_152;
const MB5  = 5_242_880;
const MB10 = 10_485_760;

const XP = { POST:10, NOTE:25, ITEM:15, DOUBT:5, ANSWER:20, BEST:30, LIKE:2, DL:3 };
const LEVELS = [[0,'Newcomer 🐣'],[50,'Explorer 🌱'],[150,'Contributor 📘'],[300,'Helper ⭐'],[500,'Expert 🔥'],[750,'Scholar 💎'],[1000,'Legend 👑']];
function xpProgress(xp){
  let prev=0;
  for(const [threshold] of LEVELS){
    if(xp<threshold) return Math.round(((xp-prev)/(threshold-prev))*100);
    prev=threshold;
  }
  return 100;
}
window.xpProgress = xpProgress;

const COLORS = ['#ff5c35','#4a90d9','#3d9970','#9b59b6','#e67e22','#1abc9c','#e74c3c'];

function getLevel(xp){ let l=LEVELS[0]; for(const v of LEVELS) if(xp>=v[0]) l=v; return l[1]; }
function nextXp(xp){ for(const v of LEVELS) if(xp<v[0]) return v[0]; return null; }
function colFor(id){ let n=0; for(const c of String(id)) n+=c.charCodeAt(0); return COLORS[n%COLORS.length]; }
function initials(name){ return String(name||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase(); }
function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// safeUrl — prevents javascript: XSS in user-supplied links (Fix #1)
function safeUrl(url) {
  if (!url) return '#';
  try {
    const u = new URL(url.startsWith('http') ? url : 'https://' + url);
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '#';
  } catch { return '#'; }
}
function ago(ts){
  const d=(Date.now()-ts)/1000;
  if(d<60) return 'just now';
  if(d<3600) return Math.floor(d/60)+'m ago';
  if(d<86400) return Math.floor(d/3600)+'h ago';
  return Math.floor(d/86400)+'d ago';
}

// ══════════════════════════════════════════════════════════
// SUPABASE-ONLY STORAGE ENGINE
// ══════════════════════════════════════════════════════════
// ⚠️  SECURITY NOTE: This anon key is intentionally public (Supabase client-side pattern).
// ⚠️  CRITICAL: Row Level Security (RLS) MUST be enabled on ALL tables — without RLS,
//     anyone with this key can read/write your entire database directly via the REST API.
//     Enable RLS in: Supabase Dashboard → Table Editor → [table] → RLS → Enable
// Tables requiring RLS: cn_users, cn_posts, cn_chats, cn_notifs, cn_reports
// ── database config lives in js/00-config.js ──
const CFG = window.CAMPUSNEST_CONFIG || {};
const SB_URL = CFG.SUPABASE_URL || '';
const SB_ANON = CFG.SUPABASE_ANON_KEY || '';
const SB_CONFIGURED = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SB_URL) && SB_ANON && SB_ANON.indexOf('YOUR-') !== 0;
const SB_BUCKET = (CFG.STORAGE_BUCKET || '').trim();
const WRITE_API = (CFG.WRITE_API_URL || '').trim();
let _sbClient = null;
function getSb(){
  if(_sbClient) return _sbClient;
  if(window.supabase && typeof window.supabase.createClient === 'function'){
    _sbClient = window.supabase.createClient(SB_URL, SB_KEY, {
      realtime: { params: { eventsPerSecond: 20 } }
    });
  }
  return _sbClient;
}
const SB_KEY = SB_ANON;

// In-memory DB — single source of truth, populated from Supabase on load
const DB = { users:[], posts:[], chats:[], notifs:[], reports:[], audit:[] };
// Remove DB from global scope in production
if(typeof window !== 'undefined') Object.defineProperty(window, 'DB', { enumerable: false, configurable: false, get: ()=>DB });

// ── Admin guard ──
// Every admin-only action calls this first. The UI hides these controls from
// students, but a guard means they also do nothing if called directly.
function _requireAdmin(){
  if(!CU || CU.role !== 'admin'){ try{ toast('Admins only','err'); }catch(e){} return false; }
  return true;
}
window._requireAdmin = _requireAdmin;

// ── Audit trail ──
// Every admin action that changes data leaves a row in cn_audit, so "who did
// what" survives after the fact. Failures are silent: logging must never
// block the action itself.
async function auditLog(action, target, detail){
  if(!CU) return;
  const row = {
    id: 'au' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
    action: String(action || ''),
    target: String(target || ''),
    detail: detail ? String(detail).slice(0, 300) : '',
    by: CU.id, byName: CU.name || CU.id,
    time: Date.now()
  };
  if(!DB.audit) DB.audit = [];
  DB.audit.unshift(row);
  if(DB.audit.length > 200) DB.audit.length = 200;
  try{ await sbFetch('POST','cn_audit',[{ id: row.id, data: row, updated_at: new Date().toISOString() }]); }catch(e){}
}
window.auditLog = auditLog;

async function loadAuditLog(){
  if(!CU || CU.role !== 'admin') return;
  try{
    const rows = await sbFetch('GET','cn_audit?select=data&order=updated_at.desc&limit=60');
    DB.audit = (rows || []).map(parseRow).filter(Boolean);
    if(typeof renderAuditTrail === 'function') renderAuditTrail();
  }catch(e){ /* table may not exist yet — ignore */ }
}
window.loadAuditLog = loadAuditLog;

// ── Stat-card icons ──
// Emoji look different on every OS (and some render as boxes); these are plain
// stroke icons that inherit the card's accent colour.
function cnIcon(name){
  const paths = {
    book:  '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H10a3 3 0 0 1 3 3v14a2.5 2.5 0 0 0-2.5-2.5H4z"/><path d="M20 4.5A1.5 1.5 0 0 0 18.5 3H14a3 3 0 0 0-3 3v14a2.5 2.5 0 0 1 2.5-2.5H20z"/>',
    bag:   '<path d="M4 8h16l-1.2 11.2A2 2 0 0 1 16.8 21H7.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.4 12.2 2.4 2.4 4.8-5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.4a5.5 5.5 0 0 1 3 5.6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
    file:  '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    star:  '<path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/>',
    shield:'<path d="M12 3 5 6v5.5c0 4.2 2.9 7.6 7 9.5 4.1-1.9 7-5.3 7-9.5V6z"/><path d="m9.2 12 2 2 3.6-3.8"/>'
  };
  const d = paths[name] || '';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
}
window.cnIcon = cnIcon;

// ── Collision-safe ID generator ──
let _idSeq = 0;
function genId(prefix=''){
  return prefix + Date.now().toString(36) + (++_idSeq).toString(36) + Math.random().toString(36).slice(2,5);
}

// ── Salted password hashing (PBKDF2) ──
// ── Password hashing ───────────────────────────────────────────────────────
// PBKDF2-SHA256, per-user 16-byte salt, 210k iterations (OWASP 2023 guidance).
// Stored as:  pbkdf2$<iterations>$<salt-hex>$<hash-hex>
// Older rows are still accepted and re-hashed on the next successful login:
//   "<salt>:<hash>"  → 100k iterations      bare hex → legacy unsalted SHA-256
const PBKDF2_ITERATIONS = 210000;
const PBKDF2_LEGACY_ITERATIONS = 100000;

async function _pbkdf2(plain, saltBytes, iterations){
  const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(plain)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt:saltBytes, iterations, hash:'SHA-256' }, keyMat, 256);
  return Array.from(new Uint8Array(bits)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function hashPass(plain, saltHex){
  let saltBytes;
  if(saltHex){
    saltBytes = new Uint8Array(saltHex.match(/.{2}/g).map(b=>parseInt(b,16)));
  } else {
    saltBytes = crypto.getRandomValues(new Uint8Array(16));
  }
  const hashHex = await _pbkdf2(plain, saltBytes, PBKDF2_ITERATIONS);
  const saltOut = Array.from(saltBytes).map(b=>b.toString(16).padStart(2,'0')).join('');
  return 'pbkdf2$' + PBKDF2_ITERATIONS + '$' + saltOut + '$' + hashHex;
}

async function verifyPass(plain, stored){
  if(!stored) return false;
  const st = String(stored);

  if(st.startsWith('pbkdf2$')){
    const parts = st.split('$');                    // pbkdf2, iterations, salt, hash
    if(parts.length !== 4) return false;
    const iter = parseInt(parts[1], 10) || PBKDF2_ITERATIONS;
    const saltBytes = new Uint8Array(parts[2].match(/.{2}/g).map(b=>parseInt(b,16)));
    return (await _pbkdf2(plain, saltBytes, iter)) === parts[3];
  }
  if(st.includes(':')){                             // earlier build: salt:hash at 100k
    const [saltHex, hashHex] = st.split(':');
    const saltBytes = new Uint8Array(saltHex.match(/.{2}/g).map(b=>parseInt(b,16)));
    return (await _pbkdf2(plain, saltBytes, PBKDF2_LEGACY_ITERATIONS)) === hashHex;
  }
  // legacy unsalted SHA-256 — accepted once, then replaced
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(plain)));
  const legacy = Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
  return legacy === st;
}

// true when a stored hash uses an older format and should be replaced
function passNeedsUpgrade(stored){
  return !!stored && !String(stored).startsWith('pbkdf2$' + PBKDF2_ITERATIONS + '$');
}

// ── Supabase REST API ──
async function sbFetch(method, path, body){
  // With an API configured, every request — reads included — goes through it.
  // That is what makes per-user read rules possible (chats, redacted profiles).
  if(WRITE_API) return writeApi(method, path, body);
  const h = {
    'apikey': SB_KEY,
    'Authorization': 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json'
  };
  if(method==='POST') h['Prefer'] = 'resolution=merge-duplicates,return=minimal';
  const opts = {method, headers:h};
  if(body) opts.body = JSON.stringify(body);
  // 8s timeout using Promise.race
  const timeoutPromise = new Promise((_,reject) =>
    setTimeout(() => reject(new Error('timeout')), 8000)
  );
  try {
    const res = await Promise.race([
      fetch(SB_URL + '/rest/v1/' + path, opts),
      timeoutPromise
    ]);
    if(!res.ok){
      const t = await res.text();
      const err = new Error(res.status+': '+t);
      err.status = res.status;
      throw err;
    }
    const txt = await res.text();
    return txt ? JSON.parse(txt) : [];
  } catch(e) {
    throw e;
  }
}

// ── Parse a Supabase row ──
const parseRow = row => { try{ return typeof row.data==='string'?JSON.parse(row.data):row.data; }catch(e){ return row.data||row; } };
window.parseRow = parseRow;

// Collapse the users array by id — one row per id, newest wins. Cheap insurance
// against a row being pushed twice into the in-memory list.
function dedupeUsersById(list){
  if(!Array.isArray(list)) return [];
  const byId = new Map();
  list.forEach(u => { if(u && u.id) byId.set(u.id, u); });
  return [...byId.values()];
}
window.dedupeUsersById = dedupeUsersById;

// ── Initial load: users + posts first (needed for auth + feed), rest in background ──
async function syncFromDB(){
  // Track last sync time to filter only changed rows
  const lastSync = window._lastSyncTs ? new Date(window._lastSyncTs - 5000).toISOString() : null;
  const filter = lastSync ? `&updated_at=gt.${encodeURIComponent(lastSync)}` : '';
  window._lastSyncTs = Date.now();
  const [u, p] = await Promise.all([
    sbFetch('GET',`cn_users?select=data&order=updated_at.asc&limit=500${filter}`),
    sbFetch('GET',`cn_posts?select=data&order=updated_at.asc&limit=500${filter}`),
  ]);
  // Merge new rows into existing DB instead of replacing
  const mergeRows = (existing, fresh) => {
    const map = new Map(existing.map(x=>[x.id,x]));
    fresh.forEach(x=>{ if(x) map.set(x.id,x); });
    return [...map.values()];
  };
  const freshUsers = u.map(parseRow).filter(Boolean);
  const freshPosts = p.map(parseRow).filter(Boolean);
  DB.users = lastSync ? mergeRows(DB.users, freshUsers) : freshUsers;
  _bumpData();   // data replaced — views must redraw
  DB.posts = lastSync ? mergeRows(DB.posts, freshPosts) : freshPosts;
  _bumpData();   // data replaced — views must redraw
  /* debug log removed */
  // Load chats/notifs/reports/reviews in background — don't block UI
  Promise.all([
    sbFetch('GET','cn_chats?select=data&order=updated_at.asc&limit=500'),
    sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500'),
    sbFetch('GET','cn_reports?select=data&order=updated_at.asc&limit=500'),
  ]).then(([c,n,r])=>{
    DB.chats   = c.map(parseRow).filter(Boolean);
    _bumpData();   // data replaced — views must redraw
    DB.notifs  = n.map(parseRow).filter(Boolean);
    _bumpData();   // data replaced — views must redraw
    DB.reports = r.map(parseRow).filter(Boolean);
    _bumpData();   // data replaced — views must redraw
    // Reviews are stored inside cn_notifs with type:'review'
    DB.reviews = DB.notifs.filter(x=>x&&x.type==='review'); if(DB.reviews.length){ window._landingReviews=DB.reviews.slice().sort((a,b)=>(b.time||0)-(a.time||0)); try{localStorage.setItem('cn_public_reviews_v2',JSON.stringify(window._landingReviews.slice(0,20)));}catch(e){} }
    // Cache reviews to localStorage so landing page can show them without login
    if(typeof _cachePublicReviews === 'function') _cachePublicReviews();
    // Only refresh badges if app is actually running
    try { if(CU && document.getElementById('appPage').style.display!=='none') refreshBadges(); } catch(e){}
  }).catch(e=>console.warn('Background sync failed:',e.message));
}

// ── Re-sync a single table (called by realtime) ──
async function syncOne(table){
  try{
    const rows = await sbFetch('GET', table+'?select=data&order=updated_at.asc&limit=500');
    DB[table.replace('cn_','')] = rows.map(parseRow).filter(Boolean);
  }catch(e){ console.warn('syncOne failed:', table, e.message); }
}

// ── REALTIME: per-table debounced re-fetch (fast: 80ms debounce) ──
let realtimeChannel = null;
const syncDebounces = {};
let _pollingTimer = null;

function setSyncDot(state){
  // state: 'live' (green), 'poll' (yellow), 'off' (red)
  const dot=document.getElementById('sync-dot');
  if(!dot) return;
  const colors={live:'#10b981',poll:'#f59e0b',off:'#ef4444'};
  const titles={live:'🟢 Realtime sync active',poll:'🟡 Polling sync active (every 4s)',off:'🔴 Sync disconnected'};
  dot.style.background=colors[state]||colors.poll;
  dot.title=titles[state]||titles.poll;
  // Pulse animation on sync
  dot.style.transform='scale(1.4)';
  setTimeout(()=>{ dot.style.transform='scale(1)'; },300);
}

async function manualSync(){
  if(!CU) return;
  setSyncDot('poll');
  try{
    await Promise.all([
      syncOne('cn_users'), syncOne('cn_posts'),
      syncOne('cn_chats'), syncOne('cn_notifs')
    ]);
    const v=document.querySelector('.view.on');
    _applySync(v?v.id:'');
    setSyncDot(realtimeChannel?'live':'poll');
    toast('Synced ✓','info');
  }catch(e){ setSyncDot('off'); toast('Sync failed','err'); }
}

function startRealtime(){
  if(realtimeChannel) return;
  setSyncDot('poll'); // start as polling until realtime connects
  if(!window.supabase || typeof window.supabase.createClient !== 'function'){
    console.warn('Supabase client not loaded — falling back to polling');
    _startPollingFallback();
    return;
  }
  try{
    const sb = getSb();
    if(!sb) throw new Error('Supabase client unavailable');
    let ch = sb.channel('campusnest-changes');
    ['cn_users','cn_posts','cn_chats','cn_notifs','cn_reports'].forEach(t=>{
      ch = ch.on('postgres_changes',{event:'*',schema:'public',table:t},()=>onTableChange(t));
    });
    ch.subscribe(s=>{
      if(s==='SUBSCRIBED'){
        /* debug log removed */
        setSyncDot('live');
        // Cancel polling fallback if realtime connects successfully
        if(_pollingTimer){ clearInterval(_pollingTimer); _pollingTimer=null; }
      } else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT'){
        console.warn('⚠️ Realtime failed — switching to polling');
        setSyncDot('poll');
        _startPollingFallback();
      }
    });
    realtimeChannel = ch;
    // Also start a backup poll (every 5s) to catch any missed events
    _startPollingFallback(5000);
  }catch(e){
    console.warn('Realtime init failed:', e.message);
    setSyncDot('poll');
    _startPollingFallback();
  }
}

function _startPollingFallback(interval){
  if(_pollingTimer) return; // already running
  const ms = interval || 3000; // 3s primary poll
  _pollingTimer = setInterval(async ()=>{
    if(!CU) return;
    try{
      const v = document.querySelector('.view.on');
      const id = v ? v.id : '';
      // Always sync users + notifs for badges
      await Promise.all([syncOne('cn_users'), syncOne('cn_notifs')]);
      if(id==='view-feed'||id==='view-notes'||id==='view-market'||id==='view-doubts'){
        await syncOne('cn_posts');
      }
      if(id==='view-chat'){ await syncOne('cn_chats'); }
      if(id==='view-admin'){ await syncOne('cn_reports'); }
      setSyncDot(realtimeChannel?'live':'poll');
      _applySync(id);
    }catch(e){ setSyncDot('off'); }
  }, ms);
}

function _applySync(id){
  if(!CU) return;
  refreshSidebar(); refreshBadges();
  if(id==='view-feed'){ try{ renderFeed(false); renderFeedStats(); renderRightCol(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-notes'){ try{ renderNotes(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-market'){ try{ renderMarket(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-doubts'){ try{ renderDoubts(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-chat'){ try{ renderChat(); if(activeChat) renderChatMsgs(); refreshBadges(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-leaderboard'){ try{ renderLeaderboard(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-admin'){ try{ renderAdmin(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-notifs'){ try{ renderNotifs(); }catch(e){console.warn('[nav]',e);} }
  else if(id==='view-profile'){ try{ renderProfile(); }catch(e){console.warn('[nav]',e);} }
}

function onTableChange(table){
  // Ultra-fast: 80ms debounce for near-instant sync
  clearTimeout(syncDebounces[table]);
  syncDebounces[table] = setTimeout(async ()=>{
    await syncOne(table);
    setSyncDot('live'); // pulse green on every change
    if(!CU) return;
    const v = document.querySelector('.view.on');
    const id = v ? v.id : '';
    const key = table.replace('cn_','');
    if(key==='users'){ refreshSidebar(); refreshBadges(); if(id==='view-admin') renderAdmin(); if(id==='view-leaderboard') renderLeaderboard(); }
    else if(key==='posts'){
      if(id==='view-feed'){ renderFeed(false); renderFeedStats(); }
      else if(id==='view-notes') renderNotes();
      else if(id==='view-market') renderMarket();
      else if(id==='view-doubts') renderDoubts();
      renderRightCol();
    }
    else if(key==='chats'){ if(id==='view-chat'){ renderChat(); if(activeChat) renderChatMsgs(); } refreshBadges(); }
    else if(key==='notifs'){ refreshBadges(); if(id==='view-notifs') renderNotifs(); if(id==='view-timetable'){ try{ renderTimetable(); }catch(e){} } }
    else if(key==='reports'){ if(id==='view-admin') renderAdmin(); refreshBadges(); }
  }, 80); // was 600ms — now 80ms for near-instant feel
}

// ── Write one item to Supabase + update in-memory DB immediately ──
function sbSave(table, id, obj){
  const key = table.replace('cn_','');
  if(DB[key]){ const i=DB[key].findIndex(x=>x.id===id); if(i>=0)DB[key][i]=obj; else DB[key].push(obj); }
  sbFetch('POST', table, [{id, data:obj, updated_at:new Date().toISOString()}])
    .catch(e=>console.warn('Save failed ('+table+'):', e.message));
}

// ── Data API (optional Edge Function) ─────────────────────────────────────
// Every request — read or write — carries the session token. The function
// decides what this caller may see and change.
async function writeApi(method, path, body){
  const table = path.split('?')[0].split('/')[0];
  const qs = path.includes('?') ? path.slice(path.indexOf('?') + 1) : '';
  const token = (function(){ try{ return localStorage.getItem('cn_session') || ''; }catch(e){ return ''; } })();

  const payload = method === 'GET'
    ? { op: 'read', table, query: qs || 'select=data', token }
    : { op: 'write', table, method, path, body, token };

  const res = await fetch(WRITE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if(res.status === 401){
    try{ localStorage.removeItem('cn_session'); localStorage.removeItem('cn_uid'); }catch(e){}
    const err = new Error('401: not signed in');
    err.status = 401;
    throw err;
  }
  if(!res.ok){
    const t = await res.text();
    const err = new Error(res.status + ': ' + t);
    err.status = res.status;
    throw err;
  }
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

// exchange a verified password for a server session (used at sign-in)
async function startSession(uid, password){
  if(!WRITE_API) return true;
  try{
    const r = await fetch(WRITE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'login', uid, password })
    });
    if(!r.ok) return false;
    const j = await r.json();
    if(!j || !j.token) return false;
    localStorage.setItem('cn_session', j.token);
    return true;
  }catch(e){ return false; }
}
window.startSession = startSession;

async function startAdminSession(accessToken){
  if(!WRITE_API) return true;
  try{
    const r = await fetch(WRITE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'admin-login', accessToken })
    });
    if(!r.ok) return false;
    const j = await r.json();
    if(!j || !j.token) return false;
    localStorage.setItem('cn_session', j.token);
    return true;
  }catch(e){ return false; }
}
window.startAdminSession = startAdminSession;

// ── Supabase Storage upload ───────────────────────────────────────────────
// Returns a public URL, or null when no bucket is configured / the upload fails.
async function uploadToBucket(folder, blob, ext){
  if(!SB_BUCKET) return null;
  try{
    const path = folder + '/' + Date.now() + '_' + Math.random().toString(36).slice(2,8) + '.' + (ext || 'bin');
    const res = await fetch(SB_URL + '/storage/v1/object/' + SB_BUCKET + '/' + path, {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': blob.type || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: blob
    });
    if(!res.ok){ console.warn('Storage upload failed:', res.status); return null; }
    return SB_URL + '/storage/v1/object/public/' + SB_BUCKET + '/' + path;
  }catch(e){ console.warn('Storage upload error:', e.message); return null; }
}
window.uploadToBucket = uploadToBucket;

// ── Delete one item from Supabase + update in-memory DB immediately ──
function sbDel(table, id){
  const key = table.replace('cn_','');
  if(DB[key]) DB[key] = DB[key].filter(x=>x.id!==id);
  // goes through sbFetch, so it follows the same path as every other write
  sbFetch('DELETE', table+'?id=eq.'+encodeURIComponent(id))
    .catch(e=>console.warn('Delete failed:', e.message));
}

// ── Storage API (used by all app code) ──
// Bumped on every write so a view can tell whether it needs to re-render.
let _dataVersion = 1;
function _bumpData(){ _dataVersion++; }
window._bumpData = _bumpData;

const S = {
  get(k){ return DB[k] !== undefined ? DB[k] : null; },
  set(k, v){ DB[k] = v; _bumpData(); }, // in-memory only — callers must use save/del for persistence
  save(k, item){
    if(!DB[k]) DB[k]=[];
    const i=DB[k].findIndex(x=>x.id===item.id);
    if(i>=0) DB[k][i]=item; else DB[k].push(item);
    _bumpData();
    sbSave('cn_'+k, item.id, item);
  },
  del(k, id){
    if(DB[k]) DB[k]=DB[k].filter(x=>x.id!==id);
    _bumpData();
    sbDel('cn_'+k, id);
  },
  push(k, v){
    if(!DB[k]) DB[k]=[];
    DB[k].push(v);
    _bumpData();
    sbSave('cn_'+k, v.id, v);
    return v;
  }
};

// ── STATE ──
let CU=null, activeChat=null, pendingDoubtId=null, pendingBorrowId=null, pendingReportId=null;
let _regFollowSet = new Set(); // registration follow selections
let _regOtpExpiry = 0;         // Unix ms when OTP expires
let _regOtpTimer  = null;      // clearTimeout handle
// Expose state to window so cross-script code and tests can access it
Object.defineProperty(window,'CU',{get(){return CU;},set(v){CU=v;},configurable:true});
Object.defineProperty(window,'activeChat',{get(){return activeChat;},set(v){activeChat=v;},configurable:true});
const F = {'feed-filter':'all','feed':'all','notes-filter':'all','notes':'all','mkt-filter':'all','mkt':'all','doubt-filter':'all','doubt':'all','doubt-subj':'all','lb-filter':'weekly',lb:'weekly',admin:'pending','admin-tab':'pending'};

// ── LOADING SCREEN (1 → 100) ──
const _loadingStartTime = Date.now();
const MIN_LOADING_MS = 900;

const CNLoader = (function(){
  const MSGS = [
    'Waking up your campus…',
    'Verifying your account…',
    'Fetching notes & resources…',
    'Syncing section timetables…',
    'Almost there…'
  ];
  let el=null, creep=null, raf=null, shown=0, target=0, cb=null, t0=0, msgI=0, msgT=null, closing=false, closed=false;

  function build(){
    if(el && document.body.contains(el)) return el;
    el=document.createElement('div');
    el.id='cn-loader'; el.className='cn-loader';
    el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); el.setAttribute('aria-label','Loading CampusNest');
    el.innerHTML = `
      <div class="cnl-inner">
        <div class="cnl-brand"><span class="cnl-mark" aria-hidden="true">🎓</span><span>Campus<b>Nest</b></span></div>
        <div class="cnl-track"><div class="cnl-fill" id="cnl-fill"></div></div>
        <div class="cnl-row"><span id="cnl-msg">Waking up your campus…</span><span id="cnl-num">0%</span></div>
      </div>`;
    document.body.appendChild(el);
    return el;
  }

  function paint(){
    const v = Math.max(0, Math.min(100, Math.round(shown)));
    const fill = document.getElementById('cnl-fill');
    const num  = document.getElementById('cnl-num');
    if(fill) fill.style.width = v + '%';
    if(num)  num.textContent = v + '%';
  }

  function chase(){
    const d = target - shown;
    if(Math.abs(d) < 0.4){ shown = target; paint(); raf=null; if(closing && shown >= 100) close(); return; }
    shown += d * 0.22;
    paint();
    raf = requestAnimationFrame(chase);
  }
  function kick(){ if(!raf) raf = requestAnimationFrame(chase); }

  function start(minMs){
    // drop any stale loader left behind by an earlier start/finish pair
    const stale = document.getElementById('cn-loader');
    if(stale) stale.remove();
    el = null; closed = false;
    build();
    shown = 0; target = 14; cb = null; closing = false; closed = false;
    t0 = Date.now(); window._cnLoaderMin = minMs || 700;
    paint(); kick();
    clearInterval(creep);
    creep = setInterval(()=>{ if(target < 94) target = 94 - (94-target)*0.88; }, 80);
    clearInterval(msgT); msgI = 0;
    const m0 = document.getElementById('cnl-msg');
    if(m0) m0.textContent = MSGS[0];
    msgT = setInterval(()=>{
      msgI = (msgI+1) % MSGS.length;
      const m = document.getElementById('cnl-msg');
      if(m) m.textContent = MSGS[msgI];
    }, 1500);
  }

  function finish(callback){
    cb = callback || null; closing = true;
    clearInterval(creep); clearInterval(msgT);
    target = 100; kick();
    if(shown >= 99.5) close();
    // safety net: never leave the app hidden behind the loader
    setTimeout(()=>{ if(!closed) close(); }, 1600);
  }

  function close(){
    if(closed) return; closed = true;
    const wait = Math.max(0, (window._cnLoaderMin||0) - (Date.now()-t0));
    setTimeout(()=>{
      const node = document.getElementById('cn-loader') || el;
      const done = ()=>{
        shown = 0; target = 0;
        const c = cb; cb = null;
        if(typeof c === 'function') c();
      };
      if(!node){ done(); return; }
      node.classList.add('out');
      setTimeout(()=>{
        try{ node.remove(); }catch(e){}
        if(el === node) el = null;
        done();
      }, 420);
    }, wait);
  }

  return { start, finish, paint };
})();

function showLoading(on){
  if(on){ CNLoader.start(900); }
  else { CNLoader.finish(); }
}

// ── APP INIT ──
function showConfigScreen(){
  const old = document.getElementById('_cn_err_screen'); if(old) old.remove();
  const el = document.createElement('div');
  el.id = '_cn_err_screen';
  el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(ellipse 70% 50% at 50% -10%,rgba(var(--acc-rgb),.20),transparent 60%),var(--bg)';
  el.innerHTML = `
    <div style="max-width:440px;width:100%;background:var(--card-solid);border:1px solid var(--border);border-radius:22px;padding:28px 26px;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.55)">
      <div style="width:58px;height:58px;margin:0 auto 16px;border-radius:18px;display:grid;place-items:center;font-size:26px;background:linear-gradient(135deg,var(--acc),var(--acc2));box-shadow:0 12px 30px rgba(var(--acc-rgb),.4)">🔌</div>
      <div style="font-size:18px;font-weight:800;margin-bottom:6px">Database not connected yet</div>
      <div style="font-size:13px;color:var(--t2);line-height:1.7;margin-bottom:16px">
        Open <code style="background:var(--bg3);padding:2px 6px;border-radius:6px">js/00-config.js</code> and paste your Supabase
        <strong>Project URL</strong> and <strong>anon key</strong>, then run
        <code style="background:var(--bg3);padding:2px 6px;border-radius:6px">database/schema.sql</code> in the Supabase SQL editor.
      </div>
      <button class="btnfull" onclick="location.reload()">Reload after saving</button>
    </div>`;
  document.body.appendChild(el);
}

async function initApp(){
  if(!SB_CONFIGURED){ showLoading(false); setTimeout(showConfigScreen, 200); return; }
  showLoading(true);
  try{
    // Restore session immediately from storage before fetching DB
    const savedUid = sessionStorage.getItem('cn_uid') || localStorage.getItem('cn_uid');
    // Fetch users first — fast path for returning users
    const uRows = await sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500');
    DB.users = dedupeUsersById(uRows.map(parseRow).filter(Boolean));
    _bumpData();   // data replaced — views must redraw
    // Fast path: if session exists and user is approved, skip posts load before showing app
    if(savedUid){
      const user = (DB.users||[]).find(u=>u.id===savedUid);
      // a bare cn_uid is not proof of a sign-in: this browser must also hold the
      // binding written when someone signed in here. No secret is stored in the
      // database for this — the server-side check is the session token.
      let bound = null, sess = null;
      try{ bound = localStorage.getItem('cn_local_bind'); sess = localStorage.getItem('cn_session'); }catch(e){}
      const tokenOk = !user ? false
        : (user.role === 'admin' ? !!bound && (!WRITE_API || !!sess) : !!bound);
      if(user && user.status==='approved' && tokenOk){
        CU = user; window.CU = CU; sessionStorage.removeItem('cn_pin_unlocked'); showLoading(false); launchApp(true);
        // Load posts + rest in background after app is visible
        Promise.all([
          sbFetch('GET','cn_posts?select=data&order=updated_at.asc&limit=500'),
          sbFetch('GET','cn_chats?select=data&order=updated_at.asc&limit=500'),
          sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500'),
          sbFetch('GET','cn_reports?select=data&order=updated_at.asc&limit=500'),
        ]).then(([p,c,n,r])=>{
          DB.posts   = p.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.chats   = c.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.notifs  = n.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.reports = r.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.reviews = DB.notifs.filter(x=>x&&x.type==='review');
          // Re-render current view with full data — preserve feed pagination
          try{ renderFeed(false); renderFeedStats(); refreshBadges(); renderRightCol(); renderFeedbackWidget(); }catch(e){}
        }).catch(e=>console.warn('Background sync failed:',e.message));
        await ensureAdmin(); await ensureGuest();
        return;
      }
    }
    // Normal path: fetch posts + secondary tables too
    const pRows = await sbFetch('GET','cn_posts?select=data&order=updated_at.asc&limit=500');
    DB.posts = pRows.map(parseRow).filter(Boolean);
    _bumpData();   // data replaced — views must redraw
    await ensureAdmin();
    await ensureGuest();
    showLoading(false);
    // Handle Supabase Google OAuth callback or existing Google session
    if(typeof handleGoogleAuthSession === 'function'){
      const handled = await handleGoogleAuthSession();
      if(handled) {
        Promise.all([
          sbFetch('GET','cn_chats?select=data&order=updated_at.asc&limit=500'),
          sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500'),
          sbFetch('GET','cn_reports?select=data&order=updated_at.asc&limit=500'),
        ]).then(([c,n,r])=>{
          DB.chats = c.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.notifs = n.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.reports = r.map(parseRow).filter(Boolean);
          _bumpData();   // data replaced — views must redraw
          DB.reviews = DB.notifs.filter(x=>x&&x.type==='review');
        }).catch(()=>{});
        return;
      }
    }
    if(new URLSearchParams(location.search).get('auth')){
      showLogin();
    } else {
      // Show landing page — user hasn't tried to log in yet
      var lp = document.getElementById('landing-page');
      if(lp) lp.style.display = 'block';
      var ap = document.getElementById('authPage');
      if(ap) ap.style.display = 'none';
    }
    // Load secondary tables in background
    Promise.all([
      sbFetch('GET','cn_chats?select=data&order=updated_at.asc&limit=500'),
      sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500'),
      sbFetch('GET','cn_reports?select=data&order=updated_at.asc&limit=500'),
    ]).then(([c,n,r])=>{
      DB.chats   = c.map(parseRow).filter(Boolean);
      _bumpData();   // data replaced — views must redraw
      DB.notifs  = n.map(parseRow).filter(Boolean);
      _bumpData();   // data replaced — views must redraw
      DB.reports = r.map(parseRow).filter(Boolean);
      _bumpData();   // data replaced — views must redraw
      DB.reviews = DB.notifs.filter(x=>x&&x.type==='review');
      try { if(CU && document.getElementById('appPage').style.display!=='none') refreshBadges(); } catch(e){}
    }).catch(e=>console.warn('Background sync failed:',e.message));
  }catch(e){
    showLoading(false);
    console.error('Supabase connection failed:', e);
    if(!initApp._retries) initApp._retries = 0;
    initApp._retries++;
    // Don't retry on 404 — it means project is paused/missing, retrying won't help
    const is404err = e && (e.status === 404 || (e.message||'').startsWith('404'));
    if(is404err) initApp._retries = 6; // force straight to error screen
    if(initApp._retries <= 5){
      const waitMs = initApp._retries * 2000;
      let banner = document.getElementById('_cn_retry_banner');
      if(!banner){
        banner = document.createElement('div');
        banner.id = '_cn_retry_banner';
        banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:10001;background:rgba(var(--gold-rgb),.92);border-bottom:1px solid rgba(var(--gold-rgb),.3);padding:10px 20px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:13px;font-weight:600;color:#7a4800;backdrop-filter:blur(8px)';
        document.body.appendChild(banner);
      }
      let countdown = waitMs / 1000;
      banner.innerHTML = '⚡ Connecting… retrying in <span id="_cn_cd">'+countdown+'</span>s';
      const cdTimer = setInterval(()=>{ countdown--; const el=document.getElementById('_cn_cd'); if(el) el.textContent=countdown; if(countdown<=0) clearInterval(cdTimer); }, 1000);
      setTimeout(()=>{ const b2=document.getElementById('_cn_retry_banner'); if(b2) b2.remove(); initApp(); }, waitMs);
    } else {
      initApp._retries = 0;
      initApp._lastError = e;
      const b2=document.getElementById('_cn_retry_banner'); if(b2) b2.remove();
      const err=document.createElement('div');
      err.id='_cn_err_screen';
      err.style.cssText='position:fixed;inset:0;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;z-index:9999;padding:20px;text-align:center';
      const isTimeout = initApp._lastError && initApp._lastError.message === 'timeout';
      const is404 = initApp._lastError && (initApp._lastError.status === 404 || (initApp._lastError.message||'').startsWith('404'));
      const isAuth = initApp._lastError && (initApp._lastError.status === 401 || initApp._lastError.status === 403);
      const errIcon = isTimeout ? '😴' : is404 ? '🔌' : isAuth ? '🔑' : '📡';
      const errTitle = isTimeout ? 'Database is paused' : is404 ? 'Database not found' : isAuth ? 'Access denied' : 'Cannot connect';
      const errMsg = isTimeout
        ? 'Free tier projects pause after inactivity.<br><strong style="color:var(--gold)">Go to supabase.com/dashboard → select your project → click Restore.</strong><br>Then refresh and try again.'
        : is404
        ? 'The Supabase project returned 404. This usually means:<br><strong style="color:var(--gold)">① The project is paused (free tier)</strong><br>② The database tables haven\'t been created yet<br><br>Go to supabase.com/dashboard, restore the project, then retry.'
        : isAuth
        ? 'API key may be invalid or expired. Check the SB_KEY constant in the HTML.'
        : 'Check your internet connection and try again.<br><small style="color:var(--t3);font-size:11px">' + (initApp._lastError ? initApp._lastError.message : '') + '</small>';
      err.innerHTML='<div style="font-size:48px">'+errIcon+'</div>'
        +'<div style="font-size:17px;font-weight:800;margin-bottom:6px">'+errTitle+'</div>'
        +'<div style="font-size:13px;color:var(--t3);max-width:340px;line-height:1.7">'+errMsg+'</div>'
        +'<div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:18px;width:100%;max-width:280px">'
        +'<a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" class="btnfull" style="display:block;text-align:center;width:100%">'+(is404||isTimeout?'🔧 Open Supabase Dashboard':'🌐 Check Connection')+'</a>'
        +'<button style="width:100%;padding:10px;border-radius:var(--rs);border:1px solid var(--border);background:transparent;color:var(--t2);font-size:13px;font-weight:600;cursor:pointer" onclick="document.getElementById(\'_cn_err_screen\').remove();initApp._retries=0;initApp()">↺ Retry Connection</button>'
        +'<div style="font-size:11px;color:var(--t3);margin-top:4px">Error: '+(initApp._lastError?initApp._lastError.message.slice(0,60):'unknown')+'</div>'
        +'</div>';
      document.body.appendChild(err);
    }
  }
}

async function ensureAdmin(){
  // No default password. The admin account is created without one, so the
  // hall-ticket login cannot be used to sign in as admin — the only way in is
  // admin.html, which authenticates against Supabase Auth first.
  const adminData = {
    id:'admin', name:'Campus Admin', email:'admin@kmce.in',
    hall:'ADMIN001', dept:'Administration', year:'-', role:'admin', status:'approved',
    xp:0, weeklyXp:0, trust:100, joined:1700000000000, bio:'', av:'CA', color:'#e74c3c'
  };
  const existing = DB.users.find(u=>u.id==='admin');
  if(existing){
    // keep whatever the database already has (password set later, XP earned)
    adminData.xp = existing.xp||0;
    adminData.weeklyXp = existing.weeklyXp||0;
    adminData.joined = existing.joined||adminData.joined;
    adminData.pass = existing.pass||'';
    adminData.email = existing.email || adminData.email;
    DB.users = DB.users.map(u=>u.id==='admin'?{...u,...adminData}:u);
    _bumpData();   // data replaced — views must redraw
  } else {
    // never seed a second admin: admin.html may already have created one
    const anotherAdmin = DB.users.some(u => u && u.role === 'admin');
    if(!anotherAdmin){
      DB.users.push(adminData);
      sbFetch('POST','cn_users',[{id:'admin',data:adminData,updated_at:new Date().toISOString()}])
        .catch(e=>console.warn('Admin save error:',e.message));
    }
  }
}

async function ensureGuest(){
  const guestHash = await hashPass('CHANGE-ME-GUEST-PASSWORD');
  const guestData = {
    id:'guest', name:'Guest Viewer', email:'guest@gmail.com', pass:guestHash,
    hall:'GUEST000', dept:'Guest', year:'-', role:'guest', status:'approved',
    xp:0, weeklyXp:0, trust:0, joined:Date.now(), bio:'View-only account', av:'GV', color:'#6b7280'
  };
  const existing = DB.users.find(u=>u.id==='guest');
  if(existing){
    DB.users = DB.users.map(u=>u.id==='guest'?guestData:u);
    _bumpData();   // data replaced — views must redraw
  } else {
    DB.users.push(guestData);
  }
  // Always upsert to Supabase to keep password in sync
  sbFetch('POST','cn_users',[{id:'guest',data:guestData,updated_at:new Date().toISOString()}])
    .catch(e=>console.warn('Guest save error:',e.message));
}

// ── TOAST ──
// Allow only <strong> tags in notification text (strip everything else)
function safeNotifHtml(txt){
  // Allowlist: only permit <strong> tags, escape everything else
  const escaped = String(txt||'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/&lt;strong&gt;(.*?)&lt;\/strong&gt;/g,(m,inner)=>'<strong>'+inner.replace(/<[^>]*>/g,'')+'</strong>');
  return escaped;
}
// Validate avatar URLs — only allow data URIs and https URLs
function safeAvatarUrl(url){
  if(!url) return '';
  const s = String(url);
  if(s.startsWith('data:image/') || s.startsWith('https://')) return s;
  return ''; // reject anything else
}
// ── Toasts ────────────────────────────────────────────────────────────────
// Queued: at most three on screen, the rest wait their turn, so a burst of
// events (welcome back, streak, XP…) never covers the page at once.
const _toastQueue = [];
const TOAST_MAX = 3;
const TOAST_MS = 3800;
const _TOAST_META = {
  ok:    { ico:'✓', title:'Done' },
  err:   { ico:'!', title:'Attention' },
  info:  { ico:'i', title:'Update' },
  xp:    { ico:'★', title:'XP earned' }
};

function toast(msg, type='ok'){
  const norm = (type==='error' ? 'err' : type) || 'ok';
  const text = String(msg == null ? '' : msg);
  if(!text) return;
  // ignore an exact repeat that is already waiting or showing
  if(_toastQueue.some(t => t.text === text)) return;
  const wrap = document.getElementById('toasts');
  if(wrap && [...wrap.children].some(el => el.dataset.msg === text)) return;
  _toastQueue.push({ text, norm });
  _drainToasts();
}

function _drainToasts(){
  const wrap = document.getElementById('toasts');
  if(!wrap) return;
  // count what is actually on screen — self-healing if a card was removed
  while(wrap.querySelectorAll('.toast:not(.out)').length < TOAST_MAX && _toastQueue.length){
    const { text, norm } = _toastQueue.shift();
    const meta = _TOAST_META[norm] || _TOAST_META.ok;
    const d = document.createElement('div');
    d.className = 'toast ' + norm;
    d.dataset.msg = text;
    d.setAttribute('role', norm === 'err' ? 'alert' : 'status');
    d.setAttribute('aria-live', norm === 'err' ? 'assertive' : 'polite');
    d.innerHTML = `
      <div class="toast-ico" aria-hidden="true">${meta.ico}</div>
      <div class="toast-body">
        <div class="toast-title">${meta.title}</div>
        <div class="toast-msg">${esc(text)}</div>
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss">×</button>
      <div class="toast-bar"></div>`;
    let done = false;
    const close = () => {
      if(done) return;
      done = true;
      clearTimeout(timer);
      d.classList.add('out');
      setTimeout(() => { d.remove(); _drainToasts(); }, 200);
    };
    d.querySelector('.toast-close')?.addEventListener('click', close);
    d.addEventListener('mouseenter', () => { d.classList.add('hold'); clearTimeout(timer); });
    d.addEventListener('mouseleave', () => { if(!done) timer = setTimeout(close, 1400); });
    const timer = setTimeout(close, TOAST_MS);
    wrap.appendChild(d);
  }
}
window.toast = toast;

// ── NOTIFS ──
function pushNotif(uid, ico, bg, txt){
  S.push('notifs',{ id:genId('n'), uid, ico, bg, txt, time:Date.now(), read:false });
  if(CU && (uid===CU.id || CU.role==='admin')){
    refreshBadges();
    // Subtle vibration on mobile for new notifications
    if(uid===CU.id && navigator.vibrate) navigator.vibrate(50);
  }
}

// ── XP ──
function giveXp(amt, reason){
  if(!CU) return;
  const users=S.get('users')||[];
  const i=users.findIndex(u=>u.id===CU.id);
  if(i<0) return;
  const before=getLevel(users[i].xp||0);
  users[i].xp=(users[i].xp||0)+amt;
  users[i].weeklyXp=(users[i].weeklyXp||0)+amt;
  S.save('users',users[i]);
  CU=users[i];
  const after=getLevel(users[i].xp||0);
  if(before!==after) setTimeout(()=>checkLevelUp(users[i].xp||0),300);
  refreshSidebar();
  refreshRightCol();
  toast(`+${amt} XP — ${reason}!`,'xp');
}

// ── AVATAR ──
function avEl(u, size=34, fs=12, clickable=true){
  if(!u) return '';
  const safeAv = safeAvatarUrl(u.avatar);
  const inner = safeAv
    ? `<img src="${safeAv}" alt="${esc(u.name)}'s profile photo" class="av-img" decoding="async" loading="lazy">`
    : (u.av||initials(u.name));
  const onclick = (clickable && u.id && u.id!==CU.id && u.id!=='admin' && u.id!=='guest')
    ? `onclick="viewUserProfile('${u.id}')" title="View ${esc(u.name)}'s profile" style="width:${size}px;height:${size}px;font-size:${fs}px;background:${u.color||colFor(u.id)};overflow:hidden;cursor:pointer"`
    : `style="width:${size}px;height:${size}px;font-size:${fs}px;background:${u.color||colFor(u.id)};overflow:hidden"`;
  return `<div class="av" ${onclick}>${inner}</div>`;
}

function viewUserProfile(uid){
  if(!CU) return;
  const users=S.get('users')||[];
  const u=users.find(x=>x.id===uid); if(!u) return;
  const myPosts=(S.get('posts')||[]).filter(p=>p.uid===uid);
  const lv=getLevel(u.xp||0);
  const trust=Math.min(100,70+Math.floor((u.xp||0)/50));
  const meUser=getUser(CU.id)||CU;
  const followers=[...new Set((u.followers||[]).filter(id=>typeof id==='string'&&id.trim()))];
  const following=[...new Set((u.following||[]).filter(id=>typeof id==='string'&&id.trim()))];
  const iFollow=(meUser.following||[]).includes(uid);
  document.getElementById('modal-user-body').innerHTML=`
    <div style="background:linear-gradient(135deg,var(--acc),var(--acc2));height:100px;border-radius:var(--r) var(--r) 0 0;margin:-20px -20px 0;position:relative;overflow:hidden">
      ${u.banner?`<img src="${u.banner}" class="av-img-banner" decoding="async" loading="lazy">`:''}
    </div>
    <div style="display:flex;align-items:flex-end;gap:12px;margin-top:-36px;margin-bottom:14px;position:relative;z-index:2">
      <div class="av" style="width:72px;height:72px;font-size:24px;background:${u.color||colFor(u.id)};border:4px solid var(--card);overflow:hidden;flex-shrink:0">
        ${safeAvatarUrl(u.avatar)?`<img src="${safeAvatarUrl(u.avatar)}" alt="${esc(u.name)}'s profile photo" class="av-img" decoding="async" loading="lazy">`:(u.av||initials(u.name))}
      </div>
      <div style="flex:1;padding-bottom:4px">
        <div style="font-size:17px;font-weight:800">${esc(u.name)} <span class="vb">✓</span></div>
        <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${esc(u.dept)} · ${esc(u.year)}</div>
      </div>
    </div>
    <div style="display:flex;gap:18px;margin-bottom:13px">
      <div onclick="showFollowList('${uid}','followers')" style="cursor:pointer;text-align:center">
        <div style="font-size:17px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${followers.length}</div>
        <div style="font-size:11px;color:var(--t3)">Followers</div>
      </div>
      <div onclick="showFollowList('${uid}','following')" style="cursor:pointer;text-align:center">
        <div style="font-size:17px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${following.length}</div>
        <div style="font-size:11px;color:var(--t3)">Following</div>
      </div>
      <div style="margin-left:auto;display:flex;gap:7px;align-items:center">
        <button class="btn ${iFollow?'sec':'pri'}" id="follow-btn-${uid}" onclick="toggleFollow('${uid}')">${iFollow?'✓ Following':'+ Follow'}</button>
        <button class="btn sec" onclick="startChatWith('${uid}')">💬 Message</button>
      </div>
    </div>
    ${u.bio?`<div style="font-size:13px;color:var(--t2);margin-bottom:12px;padding:10px;background:var(--bg2);border-radius:var(--rs)">${esc(u.bio)}</div>`:''}
    ${u.joined?`<div class="join-badge" style="margin-bottom:12px">📅 ${memberSince(u.joined)}</div>`:''}
    <div style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:4px">${renderBadges(u)}</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px">
      ${[['XP',u.xp||0],['Level',lv.split(' ')[0]],['Posts',myPosts.length],['Trust',trust+'%']].map(([l,v])=>
        `<div style="text-align:center;padding:10px;background:var(--bg2);border-radius:var(--rs)"><div style="font-size:15px;font-weight:800;font-family:'Inter',system-ui,sans-serif;color:var(--t1)">${v}</div><div style="font-size:10px;color:var(--t3)">${l}</div></div>`
      ).join('')}
    </div>
    <div style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--t3)">RECENT POSTS</div>
    ${myPosts.sort((a,b)=>b.time-a.time).map(p=>`
      <div style="display:flex;gap:9px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:6px">
        <span>${{notes:'📚',market:'🛍️',doubts:'💡',post:'📢'}[p.type]||'📌'}</span>
        <div><div style="font-size:12.5px;font-weight:600">${esc(p.title)}</div><div style="font-size:10.5px;color:var(--t3)">${ago(p.time)}</div></div>
      </div>`).join('')||'<div style="font-size:12.5px;color:var(--t3);text-align:center;padding:14px">No posts yet</div>'}`;
  _openModal('modal-user');
}

// ── CHAT SEARCH — debounced, null-safe, production-ready ──
let _chatSearchTimer = null;
let _chatSearchActive = false;
let _chatSearchQuery = '';

function handleChatSearch(q) {
  // Track search state immediately (before debounce)
  _chatSearchQuery = typeof q === 'string' ? q.trim() : '';
  _chatSearchActive = _chatSearchQuery.length > 0;
  // Debounce: wait 300ms after last keystroke
  clearTimeout(_chatSearchTimer);
  _chatSearchTimer = setTimeout(function() { _doChatSearch(q); }, 300);
}

function _doChatSearch(q) {
  if (!CU) return; // guard: not logged in
  const el = document.getElementById('chat-list');
  if (!el) return; // guard: DOM not ready

  const rawQ = typeof q === 'string' ? q.trim() : '';
  _chatSearchQuery = rawQ;
  _chatSearchActive = rawQ.length > 0;

  if (!rawQ) {
    _chatSearchActive = false;
    renderChat();
    return;
  }

  const ql = rawQ.toLowerCase();

  try {
    // Always pull fresh from DB — handles async load timing
    const users = (DB.users && DB.users.length ? DB.users : S.get('users')) || [];
    const allChats = (DB.chats && DB.chats.length ? DB.chats : S.get('chats')) || [];

    // Filter chats visible to current user
    const myChats = CU.role === 'admin'
      ? allChats
      : allChats.filter(c => Array.isArray(c.between) && c.between.includes(CU.id));

    // Match existing conversations by other participant's name or dept
    const matchedChats = myChats.filter(c => {
      if (!c || !Array.isArray(c.between)) return false;
      if (c.isGroup) {
        return (c.groupName || '').toLowerCase().includes(ql);
      }
      const othId = c.between.find(id => id !== CU.id);
      if (!othId) return false;
      const oth = users.find(u => u.id === othId);
      if (!oth) return false;
      return (oth.name || '').toLowerCase().includes(ql) ||
             (oth.dept || '').toLowerCase().includes(ql) ||
             (oth.year || '').toLowerCase().includes(ql);
    });

    // Collect all user IDs already in a chat with current user
    const chattedUserIds = new Set();
    myChats.forEach(c => {
      if (Array.isArray(c.between)) {
        c.between.forEach(id => chattedUserIds.add(id));
      }
    });

    // Find users not yet in any conversation with current user
    // Filter: approved students only (exclude guest/admin), not self, not already chatted
    const newUsers = users.filter(u => {
      if (!u || !u.id) return false;
      if (u.status !== 'approved') return false;
      if (u.id === CU.id) return false;
      if (u.id === 'guest' || u.role === 'guest') return false;
      if (chattedUserIds.has(u.id)) return false;
      return (u.name || '').toLowerCase().includes(ql) ||
             (u.dept || '').toLowerCase().includes(ql) ||
             (u.year || '').toLowerCase().includes(ql);
    });

    let html = '';

    if (matchedChats.length) {
      html += `<div style="font-size:10px;font-weight:700;color:var(--t3);padding:6px 8px;text-transform:uppercase;letter-spacing:.5px">Conversations</div>`;
      html += matchedChats.map(c => {
        if (!c) return '';
        if (c.isGroup) {
          const lastMsg = (c.messages || []).slice(-1)[0];
          const lastText = lastMsg
            ? (lastMsg.imageData ? '📎 Image' : esc((lastMsg.text || '').slice(0, 38)))
            : '…';
          return `<div class="ci ${activeChat === c.id ? 'on' : ''}" data-chat="${c.id}">
            <div class="av" style="width:34px;height:34px;font-size:12px;background:var(--acc);overflow:hidden">👥</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600">${esc(c.groupName || 'Group')}</div>
              <div style="font-size:11.5px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lastText}</div>
            </div>
          </div>`;
        }
        const othId = c.between.find(id => id !== CU.id);
        const oth = users.find(u => u.id === othId);
        if (!oth) return '';
        const lastMsg = (c.messages || []).slice(-1)[0];
        const lastText = lastMsg
          ? (lastMsg.imageData ? '📎 Image' : esc((lastMsg.text || '').slice(0, 38)))
          : '…';
        return `<div class="ci ${activeChat === c.id ? 'on' : ''}" data-chat="${c.id}">
          ${avEl(oth, 34, 12, false)}
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:600">${esc(oth.name)}</div>
            <div style="font-size:11.5px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lastText}</div>
          </div>
        </div>`;
      }).join('');
    }

    if (newUsers.length) {
      html += `<div style="font-size:10px;font-weight:700;color:var(--t3);padding:6px 8px;text-transform:uppercase;letter-spacing:.5px;margin-top:${matchedChats.length ? '8px' : '0'}">Start New Chat</div>`;
      html += newUsers.slice(0, 10).map(u => `
        <div class="ci" data-user="${u.id}">
          ${avEl(u, 34, 12, false)}
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:600">${esc(u.name || '?')}</div>
            <div style="font-size:11.5px;color:var(--t3)">${esc(u.dept || '')}${u.year ? ' · ' + esc(u.year) : ''}</div>
          </div>
          <span style="font-size:11px;color:var(--acc);font-weight:700;flex-shrink:0">+ Chat</span>
        </div>`).join('');
    }

    if (!matchedChats.length && !newUsers.length) {
      html = `<div style="padding:32px 16px;text-align:center;color:var(--t3)">
        <div style="font-size:28px;margin-bottom:8px">🔍</div>
        <div style="font-size:13px;font-weight:600;margin-bottom:4px">No results for "${esc(rawQ)}"</div>
        <div style="font-size:12px">Try a different name or department</div>
      </div>`;
    }

    el.innerHTML = html;
    attachSearchClickHandlers();

  } catch (err) {
    console.warn('Chat search error:', err);
    const el2 = document.getElementById('chat-list');
    if (el2) el2.innerHTML = '<div style="padding:20px;text-align:center;color:var(--t3);font-size:12px">Search unavailable — try again</div>';
  }
}

function attachSearchClickHandlers(){
  document.querySelectorAll('#chat-list .ci[data-chat], #chat-list .ci[data-user]').forEach(el => {
    el.addEventListener('click', () => {
      const chatId = el.dataset.chat;
      const userId = el.dataset.user;
      const inp = document.getElementById('chat-search');
      if(inp){ inp.value = ''; }
      _doChatSearch('');
      if(chatId) selectChat(chatId);
      else if(userId) startChatWith(userId);
    });
  });
}

function showMyFollowList(type){
  if(!CU) return;
  // Show loading immediately
  document.getElementById('modal-user-body').innerHTML=`
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
      <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'}</div>
    </div>
    <div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">⏳ Loading…</div>`;
  _openModal('modal-user');

  sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500').then(rows=>{
    const freshUsers = rows.map(parseRow).filter(Boolean);
    freshUsers.forEach(fu=>{ const i=DB.users.findIndex(x=>x.id===fu.id); if(i>=0) DB.users[i]=fu; else DB.users.push(fu); });
    const u=freshUsers.find(x=>x.id===CU.id)||DB.users.find(x=>x.id===CU.id)||CU;
    // Update CU with fresh data
    if(u && u.id===CU.id) CU=u;
    const rawIds = (type==='followers'?(u.followers||[]):(u.following||[]));
    const ids = [...new Set(rawIds.filter(id=>typeof id==='string'&&id.trim()))];
    const list = ids.map(id=>freshUsers.find(x=>x.id===id)).filter(Boolean);
    document.getElementById('modal-user-body').innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'} (${list.length})</div>
      </div>
      ${list.length?list.map(p=>`
        <div style="display:flex;align-items:center;gap:10px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px;cursor:pointer" onclick="closeModal();viewUserProfile('${p.id}')">
          ${avEl(p,38,13,false)}
          <div style="flex:1">
            <div style="font-size:13px;font-weight:700">${esc(p.name)}</div>
            <div style="font-size:11px;color:var(--t3)">${esc(p.dept)} · ${esc(p.year)}</div>
          </div>
          <span style="font-size:12px;color:var(--acc);font-weight:700">${p.xp||0} XP</span>
        </div>`).join('')
      :'<div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">Nobody here yet</div>'}`;
  }).catch(()=>{
    const u=getUser(CU.id)||CU;
    const ids=[...new Set((type==='followers'?(u.followers||[]):(u.following||[])).filter(id=>typeof id==='string'&&id.trim()))];
    const users=S.get('users')||[];
    const list=ids.map(id=>users.find(x=>x.id===id)).filter(Boolean);
    document.getElementById('modal-user-body').innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'} (${list.length})</div>
      </div>
      ${list.length?list.map(p=>`
        <div style="display:flex;align-items:center;gap:10px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px;cursor:pointer" onclick="closeModal();viewUserProfile('${p.id}')">
          ${avEl(p,38,13,false)}
          <div style="flex:1">
            <div style="font-size:13px;font-weight:700">${esc(p.name)}</div>
            <div style="font-size:11px;color:var(--t3)">${esc(p.dept)} · ${esc(p.year)}</div>
          </div>
          <span style="font-size:12px;color:var(--acc);font-weight:700">${p.xp||0} XP</span>
        </div>`).join('')
      :'<div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">Nobody here yet</div>'}`;
  });
}


function startChatWith(uid){
  if(guestGuard()) return;
  if(!uid || !CU) return;
  closeModal();
  // Only send greeting if no existing 1-on-1 chat — non-group, order-independent
  const existing=(S.get('chats')||[]).find(c=>
    !c.isGroup &&
    Array.isArray(c.between) &&
    c.between.length===2 &&
    c.between.includes(CU.id) &&
    c.between.includes(uid)
  );
  // open an empty conversation — never send a message the user didn't type
  if(!existing){
    const chats=S.get('chats')||[];
    const fresh={ id:genId('c'), between:[CU.id, uid], messages:[] };
    chats.push(fresh);
    S.save('chats', fresh);
  }
  goView('chat',document.getElementById('ni-chat'));
  const chats=S.get('chats')||[];
  const c=chats.find(x=>
    !x.isGroup &&
    Array.isArray(x.between) &&
    x.between.length===2 &&
    x.between.includes(CU.id) &&
    x.between.includes(uid)
  );
  if(c) selectChat(c.id);
  toast(existing?'Opening chat…':'Chat started!');
}

function toggleFollow(uid){
  if(guestGuard()) return;
  if(!uid||uid===CU.id) return;
  const users=S.get('users')||[];
  const validIds=new Set(users.map(u=>u.id));
  const me=users.find(u=>u.id===CU.id);
  const them=users.find(u=>u.id===uid);
  if(!me||!them) return;
  // Clean helper: unique valid IDs, no self-reference
  const clean=(arr,self)=>[...new Set((arr||[]).filter(
    id=>typeof id==='string'&&id.trim()&&validIds.has(id)&&id!==self
  ))];
  me.following  = clean(me.following,  CU.id);
  me.followers  = clean(me.followers,  CU.id);
  them.following = clean(them.following, uid);
  them.followers = clean(them.followers, uid);
  const already=me.following.includes(uid);
  if(already){
    me.following   = me.following.filter(id=>id!==uid);
    them.followers = them.followers.filter(id=>id!==CU.id);
    toast('Unfollowed');
  } else {
    me.following.push(uid);
    them.followers.push(CU.id);
    pushNotif(uid,'\u{1F464}','#e8f0ff',`<strong>${esc(CU.name)}</strong> started following you`);
    toast('Following '+them.name+'! \u{1F389}');
  }
  S.save('users',me); S.save('users',them); CU=me;
  viewUserProfile(uid);
}

// ── BOOKMARKS ──
function toggleBookmark(pid, btn){
  if(guestGuard()) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id); if(!me) return;
  if(!me.bookmarks) me.bookmarks=[];
  const already=me.bookmarks.includes(pid);
  if(already){ me.bookmarks=me.bookmarks.filter(id=>id!==pid); toast('Bookmark removed','info'); }
  else { me.bookmarks.push(pid); toast('Bookmarked! 🔖','info'); }
  S.save('users',me); CU=me;
  if(btn){ btn.classList.toggle('on',!already); }
}

// ── MEMBER SINCE ──
function memberSince(ts){
  if(!ts) return '';
  return 'Member since '+new Date(ts).toLocaleDateString('en-IN',{month:'long',year:'numeric'});
}

// ── ADMIN: EXPORT CSV ──
function exportUsersCSV(){
  const users=(S.get('users')||[]).filter(u=>u.id!=='admin'&&u.id!=='guest');
  const header=['Name','Email','Hall Ticket','Department','Year','Status','XP','Joined'];
  const rows=users.map(u=>[
    u.name,u.email,u.hall,u.dept,u.year,u.status,u.xp||0,
    u.joined?new Date(u.joined).toLocaleDateString('en-IN'):''
  ].map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(','));
  const csv=[header.join(','),...rows].join('\n');
  const blob=new Blob([csv],{type:'text/csv'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='campusnest_users_'+new Date().toISOString().split('T')[0]+'.csv';
  a.click(); toast('CSV downloaded ✓','info');
}

function showFollowList(uid, type){
  // Show loading state immediately
  document.getElementById('modal-user-body').innerHTML=`
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
      <button class="btn sec sm" onclick="viewUserProfile('${uid}')">← Back</button>
      <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'}</div>
    </div>
    <div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">⏳ Loading…</div>`;
  _openModal('modal-user');

  // Always fetch fresh user list from Supabase so follow data is current
  sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500').then(rows=>{
    const freshUsers = rows.map(parseRow).filter(Boolean);
    // Merge into DB
    freshUsers.forEach(fu=>{ const i=DB.users.findIndex(x=>x.id===fu.id); if(i>=0) DB.users[i]=fu; else DB.users.push(fu); });
    const u=freshUsers.find(x=>x.id===uid)||DB.users.find(x=>x.id===uid);
    if(!u){ document.getElementById('modal-user-body').innerHTML='<div style="text-align:center;padding:28px;color:var(--t3)">User not found</div>'; return; }
    // Clean IDs — remove nulls, duplicates, non-strings
    const rawIds = (type==='followers'?(u.followers||[]):(u.following||[]));
    const ids = [...new Set(rawIds.filter(id=>typeof id==='string'&&id.trim()))];
    const allUsers = freshUsers;
    const list = ids.map(id=>allUsers.find(x=>x.id===id)).filter(Boolean);
    document.getElementById('modal-user-body').innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <button class="btn sec sm" onclick="viewUserProfile('${uid}')">← Back</button>
        <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'} (${list.length})</div>
      </div>
      ${list.length?list.map(p=>`
        <div style="display:flex;align-items:center;gap:10px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px;cursor:pointer" onclick="viewUserProfile('${p.id}')">
          ${avEl(p,38,13,false)}
          <div style="flex:1">
            <div style="font-size:13px;font-weight:700">${esc(p.name)}</div>
            <div style="font-size:11px;color:var(--t3)">${esc(p.dept)} · ${esc(p.year)}</div>
          </div>
          <span style="font-size:12px;color:var(--acc);font-weight:700">${p.xp||0} XP</span>
        </div>`).join('')
      :'<div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">Nobody here yet</div>'}`;
  }).catch(()=>{
    // Fallback to cached data
    const users=S.get('users')||[];
    const u=users.find(x=>x.id===uid); if(!u) return;
    const ids=[...new Set((type==='followers'?(u.followers||[]):(u.following||[])).filter(id=>typeof id==='string'&&id.trim()))];
    const list=ids.map(id=>users.find(x=>x.id===id)).filter(Boolean);
    document.getElementById('modal-user-body').innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <button class="btn sec sm" onclick="viewUserProfile('${uid}')">← Back</button>
        <div style="font-size:15px;font-weight:800">${type==='followers'?'👥 Followers':'➡️ Following'} (${list.length})</div>
      </div>
      ${list.length?list.map(p=>`
        <div style="display:flex;align-items:center;gap:10px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px;cursor:pointer" onclick="viewUserProfile('${p.id}')">
          ${avEl(p,38,13,false)}
          <div style="flex:1">
            <div style="font-size:13px;font-weight:700">${esc(p.name)}</div>
            <div style="font-size:11px;color:var(--t3)">${esc(p.dept)} · ${esc(p.year)}</div>
          </div>
          <span style="font-size:12px;color:var(--acc);font-weight:700">${p.xp||0} XP</span>
        </div>`).join('')
      :'<div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">Nobody here yet</div>'}`;
  });
}

// ── LOGIN LOADING OVERLAY ──
function showLoginLoading(callback){
  const first = (window.CU && CU.name) ? String(CU.name).split(' ')[0] : '';
  CNLoader.start(950);
  setTimeout(()=>{
    CNLoader.finish(()=>{ if(typeof callback === 'function') callback(); });
  }, 900);
}

// ── AUTH & GOOGLE OAUTH ARCHITECTURE ──
function setAuthView(view){
  // view: 'login' | 'reg' | 'google-setup' | 'forgot'
  const tabs = document.getElementById('auth-tabs');
  const sub  = document.getElementById('auth-subtitle');
  const panels = {
    'login': document.getElementById('form-login'),
    'reg': document.getElementById('form-reg'),
    'google-setup': document.getElementById('form-google-setup'),
    'forgot': document.getElementById('form-forgot')
  };
  Object.keys(panels).forEach(k=>{ if(panels[k]) panels[k].style.display = (k===view ? 'block' : 'none'); });
  if(tabs) tabs.style.display = (view==='login' || view==='reg') ? 'flex' : 'none';
  if(sub){
    sub.textContent = view==='google-setup' ? 'COMPLETE YOUR CAMPUS PROFILE'
      : view==='forgot' ? 'ACCOUNT RECOVERY'
      : 'YOUR VERIFIED CAMPUS COMMUNITY';
  }
  const tl=document.getElementById('tab-login'), tr=document.getElementById('tab-reg');
  if(tl){ tl.classList.toggle('on', view==='login'); tl.setAttribute('aria-selected', view==='login'?'true':'false'); }
  if(tr){ tr.classList.toggle('on', view==='reg');   tr.setAttribute('aria-selected', view==='reg'?'true':'false'); }
  ['li-err','r-err-1','r-err-2','r-err','gs-err','ifp-err','ifp-err2'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.style.display='none';
  });
}

function showTab(t){
  const norm = (t==='register' ? 'reg' : t);
  setAuthView(norm==='reg' ? 'reg' : 'login');
  if(norm==='reg'){
    _regFollowSet=new Set();
    [1,2,3].forEach(i=>{const el=document.getElementById('reg-step-'+i);if(el)el.style.display=i===1?'block':'none';});
    regUpdateDots(1);
  }
}

function showLogin(){
  var lp=document.getElementById('landing-page'); if(lp) lp.style.display='none';
  var ap=document.getElementById('authPage'); if(ap) ap.style.display='flex';
  var as=document.getElementById('authShell'); if(as) as.style.display='grid';
  document.getElementById('pendingScreen').style.display='none';
  document.getElementById('authCard').style.display='block';
  document.body.classList.add('auth-visible');
  // Update live count chip if users loaded
  const lc=document.getElementById('auth-live-count');
  const cnt=(DB.users||[]).filter(u=>u.status==='approved'&&u.role==='student').length;
  if(lc && cnt>0) lc.textContent=`✨ ${cnt}+ Verified Students`;
  const _refParam = new URLSearchParams(location.search).get('ref');
  if(_refParam){
    showTab('reg');
    setTimeout(function(){
      const refInput = document.getElementById('r-referral');
      if(refInput && !refInput.value) refInput.value = _refParam.trim().toUpperCase();
      regGoStep(1);
    }, 80);
    try{ history.replaceState(null,'',location.pathname); }catch(e){}
  } else {
    showTab('login');
  }
}

// ── GOOGLE OAUTH FLOW ──
window._pendingGoogleUser = null;

async function signInWithGoogle(){
  if(location.protocol === 'file:'){
    toast('Google Sign-In requires http://localhost or HTTPS (not file://).','err');
    return;
  }
  const sb = getSb();
  if(!sb || !sb.auth){
    toast('Auth service is still loading. Please try again.','err');
    return;
  }
  const btnL = document.getElementById('btn-google-login');
  const btnR = document.getElementById('btn-google-reg');
  [btnL, btnR].forEach(b=>{ if(b){ b.disabled=true; b.dataset.orig=b.innerHTML; b.innerHTML='⏳ Connecting to Google…'; } });
  try{
    const redirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' }
      }
    });
    if(error) throw error;
  }catch(e){
    toast('Google Sign-In failed: ' + (e.message||'Check Supabase Google provider settings.'), 'err');
    [btnL, btnR].forEach(b=>{ if(b){ b.disabled=false; if(b.dataset.orig) b.innerHTML=b.dataset.orig; } });
  }
}

async function handleGoogleAuthSession(){
  const sb = getSb();
  if(!sb || !sb.auth) return false;
  try{
    const { data, error } = await sb.auth.getSession();
    if(error || !data || !data.session || !data.session.user) return false;
    const gUser = data.session.user;
    const gEmail = (gUser.email || '').toLowerCase();
    if(!gEmail) return false;

    // Clean OAuth hash/code from URL bar
    if(location.hash.includes('access_token') || location.search.includes('code=')){
      try{ history.replaceState(null, '', location.pathname); }catch(e){}
    }

    const existing = (DB.users||[]).find(u =>
      (u.authUid && u.authUid === gUser.id) ||
      (u.email && u.email.toLowerCase() === gEmail)
    );

    if(existing){
      if(existing.status === 'pending'){
        showLogin();
        document.getElementById('authShell').style.display='none';
        document.getElementById('pendingScreen').style.display='block';
        return true;
      }
      if(existing.status === 'rejected' || existing.status === 'suspended'){
        await sb.auth.signOut().catch(()=>{});
        showLogin();
        const err = document.getElementById('li-err');
        if(err){
          err.textContent = existing.status==='rejected' ? 'Registration rejected. Contact admin.' : 'Account suspended. Contact admin.';
          err.style.display='block';
        }
        return true;
      }
      // Link Google UID/avatar if not yet saved
      let dirty = false;
      if(!existing.authUid){ existing.authUid = gUser.id; existing.authProvider = existing.authProvider || 'google'; dirty = true; }
      const gPic = gUser.user_metadata?.avatar_url || gUser.user_metadata?.picture || '';
      if(gPic && !existing.avatarUrl){ existing.avatarUrl = gPic; dirty = true; }
      if(dirty) sbSave('cn_users', existing.id, existing);

      CU = existing; window.CU = CU;
      recordLoginActivity(existing.id);
      sessionStorage.removeItem('cn_pin_unlocked');
      showLoginLoading(() => launchApp());
      return true;
    }

    // First-time Google user -> open 1-step campus setup
    window._pendingGoogleUser = gUser;
    showLogin();
    setAuthView('google-setup');
    const gName = gUser.user_metadata?.full_name || gUser.user_metadata?.name || gEmail.split('@')[0];
    const gPic  = gUser.user_metadata?.avatar_url || gUser.user_metadata?.picture || '';
    document.getElementById('gs-name').textContent = gName;
    document.getElementById('gs-email').textContent = gEmail;
    const avEl = document.getElementById('gs-avatar');
    if(avEl) avEl.innerHTML = gPic ? `<img src="${esc(gPic)}" alt="">` : esc(initials(gName));
    return true;
  }catch(e){
    return false;
  }
}

function gsAutoDetect(){
  const hall = (document.getElementById('gs-hall')?.value || '').trim().toUpperCase();
  const deptEl = document.getElementById('gs-dept');
  const yearEl = document.getElementById('gs-year');
  const secEl  = document.getElementById('gs-section');
  const hint   = document.getElementById('gs-hall-hint');

  const yr = detectYear(hall);
  if(yearEl) yearEl.innerHTML = yr ? `<option value="${yr}">${yr}</option>` : `<option value="">Auto…</option>`;

  let autoDept = '';
  if(hall.includes('A05')) autoDept = 'CSE';
  else if(hall.includes('A66')) autoDept = 'CSM';
  else if(hall.includes('A04')) autoDept = 'ECE';
  if(deptEl && autoDept) deptEl.value = autoDept;

  const dept = deptEl ? deptEl.value : autoDept;
  if(secEl && dept){
    const sections = { CSE:['CSE-A','CSE-B','CSE-C'], CSM:['CSM-A','CSM-B','CSM-C','CSM-D'], ECE:['ECE'] };
    const list = sections[dept] || [];
    secEl.innerHTML = list.map(s=>`<option value="${s}">${s}</option>`).join('');
    const det = detectSection(hall, dept, yr);
    if(det && list.includes(det)) secEl.value = det;
  } else if(secEl){
    secEl.innerHTML = '<option value="">Auto…</option>';
  }
  if(hint){
    if(hall.length>=8 && isValidHallPrefix(hall)){
      hint.textContent = `✓ Verified ${yr} · ${dept} ${secEl?.value||''}`;
      hint.style.color = 'var(--grn)';
    } else if(hall.length>=8){
      hint.textContent = '⚠️ Format: YYP8 + branch (1A CSM · 05 CSE · 04 ECE · 5A lateral) + 4 characters';
      hint.style.color = 'var(--acc3,#ff5fa0)';
    } else {
      hint.textContent = 'Required once to verify your campus batch & section';
      hint.style.color = 'var(--t3)';
    }
  }
}

let _gSetupBusy = false;

async function completeGoogleSetup(){
  if(_gSetupBusy) return;
  _gSetupBusy = true;
  const _done = () => { _gSetupBusy = false; };
  const gUser = window._pendingGoogleUser;
  const errEl = document.getElementById('gs-err');
  errEl.style.display='none';
  if(!gUser){ _done(); setAuthView('login'); return; }

  const hall = (document.getElementById('gs-hall')?.value||'').trim().toUpperCase();
  const dept = document.getElementById('gs-dept')?.value||'';
  const year = document.getElementById('gs-year')?.value||detectYear(hall);
  const sec  = document.getElementById('gs-section')?.value||detectSection(hall, dept, year);
  const ref  = (document.getElementById('gs-referral')?.value||'').trim().toUpperCase();

  const showGsErr = m => { errEl.textContent=m; errEl.style.display='block'; };
  if(!hall || !/^[A-Za-z0-9]{8,14}$/.test(hall)) return (_done(), showGsErr('Enter a valid 8–14 character Hall Ticket No. (e.g. 25P81A6601).'));
  if(!isValidHallPrefix(hall)) return (_done(), showGsErr(hallErrorMsg(hall)));
  if(!dept || !year || !sec) return (_done(), showGsErr('Please ensure Department, Year, and Section are selected.'));

  const users = S.get('users') || [];
  if(users.find(u => u.hall && u.hall.toUpperCase() === hall)) return (_done(), showGsErr('This Hall Ticket No. is already registered to another account.'));

  const gEmail = (gUser.email||'').toLowerCase();
  const gName  = gUser.user_metadata?.full_name || gUser.user_metadata?.name || gEmail.split('@')[0];
  const gPic   = gUser.user_metadata?.avatar_url || gUser.user_metadata?.picture || '';

  let bonusXp = 0;
  if(ref){
    const referrer = users.find(u => u.refCode && u.refCode.toUpperCase() === ref);
    if(referrer){
      bonusXp = 20;
      referrer.xp = (referrer.xp||0) + 20;
      referrer.weeklyXp = (referrer.weeklyXp||0) + 20;
      sbSave('cn_users', referrer.id, referrer);
    }
  }

  // same guard as the password form: a double click must not create two accounts
  const _gIdHash = Array.from(new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cn:' + hall))
    )).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);

  const nu = {
    id: 'u' + _gIdHash, name: gName, email: gEmail, pass: '',
    authProvider: 'google', authUid: gUser.id, avatarUrl: gPic,
    hall, dept, year, section: sec,
    role: 'student', status: 'approved',
    xp: bonusXp, weeklyXp: bonusXp, trust: 70,
    joined: Date.now(), bio: '', dob: '',
    av: initials(gName), color: COLORS[Math.floor(Math.random()*COLORS.length)],
    following: [], followers: []
  };
  const _gIdx = (DB.users||[]).findIndex(u=>u.id===nu.id);
  if(_gIdx >= 0) DB.users[_gIdx] = nu; else DB.users.push(nu);
  sbSave('cn_users', nu.id, nu);
  window._pendingGoogleUser = null;
  _done();
  CU = nu; window.CU = CU;
  recordLoginActivity(nu.id);
  showLoginLoading(() => { launchApp(); toast('Welcome '+gName.split(' ')[0]+'! Google account verified 🎉','xp'); });
}

async function cancelGoogleSetup(){
  window._pendingGoogleUser = null;
  try{ const sb=getSb(); if(sb&&sb.auth) await sb.auth.signOut(); }catch(e){}
  setAuthView('login');
}

// User lookup cache for O(1) access
let _userCache = null, _userCacheTs = 0;
function _getUserMap(){
  const now = Date.now();
  if(!_userCache || now - _userCacheTs > 3000){
    _userCache = new Map((S.get('users')||[]).map(u=>[u.id,u]));
    _userCacheTs = now;
  }
  return _userCache;
}
function getUser(id){ return _getUserMap().get(id) || null; }
const _origSUsers = S.save;
S.save = function(k, item){
  if(k==='users') _userCache = null;
  return _origSUsers.call(this, k, item);
};

