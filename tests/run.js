#!/usr/bin/env node
/**
 * CampusNest test suite
 *
 *   npm install --save-dev puppeteer     (once)
 *   node tests/run.js                    (all checks)
 *   node tests/run.js chat privacy       (only checks whose name matches)
 *
 * The app runs from file:// against tests/fakedb.js — a stand-in for Supabase
 * with the same table shape, so no network and no project keys are needed.
 * Every check prints PASS/FAIL; the process exits 1 if anything failed.
 */
const path = require('path');
// `npm i -D puppeteer` gives you a bundled Chromium. If you only have
// puppeteer-core, point PUPPETEER_EXECUTABLE_PATH at a Chrome/Chromium binary.
let puppeteer;
try {
  puppeteer = require('puppeteer');
} catch (e) {
  puppeteer = require('puppeteer-core');
}
const { store, attach } = require('./fakedb');

const APP = 'file://' + path.join(__dirname, '..', 'index.html');
const ADMIN_PAGE = 'file://' + path.join(__dirname, '..', 'admin.html');

const only = process.argv[2];
const results = [];
const now = Date.now();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function user(id, name, role, email, hall, extra = {}) {
  return {
    id, name, role, email, hall, status: 'approved',
    dept: role === 'admin' ? 'Administration' : 'CSM',
    year: role === 'admin' ? '-' : '2nd Year',
    section: 'CSM-A', xp: 20, weeklyXp: 8,
    av: name.slice(0, 2).toUpperCase(), color: '#4a90d9',
    joined: now - 86400000 * 20, ...extra,
  };
}

function seed(extraUsers = []) {
  for (const k of Object.keys(store)) store[k] = {};
  store.cn_audit = {};
  const rows = [
    user('admin', 'Campus Admin', 'admin', 'admin@kmce.in', 'ADMIN001', { devToken: 'dev-admin' }),
    user('u1', 'Vijval Goud', 'student', 'v@kmce.in', '25P81A66A5'),
    user('u2', 'Jeevan Chowdary', 'student', 'j@kmce.in', '25P81A0501'),
    user('guest', 'Guest Viewer', 'guest', 'g@kmce.in', 'GUEST000'),
    ...extraUsers,
  ];
  rows.forEach((u) => { store.cn_users[u.id] = { id: u.id, data: u, updated_at: new Date().toISOString() }; });
  store.cn_posts['p1'] = {
    id: 'p1',
    data: { id: 'p1', uid: 'u1', type: 'notes', title: 'DS notes', body: 'units 1-5', tags: [], time: now - 3600000, likes: [], comments: [] },
    updated_at: new Date().toISOString(),
  };
}

async function open(browser, { uid, viewport = { width: 1440, height: 900 }, theme = 'dark' }) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await attach(page);
  await page.evaluateOnNewDocument((u, t) => {
    if (u) {
      localStorage.setItem('cn_uid', u);
      localStorage.setItem('cn_local_bind', 'test-bind');   // this browser signed in
    }
    localStorage.setItem('cn_theme', t);
  }, uid, theme);
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await sleep(3200);
  return { page, errors };
}

async function launch(browser, uid) {
  const { page, errors } = await open(browser, { uid });
  await page.evaluate((u) => {
    const me = (window.DB.users || []).find((x) => x.id === u);
    if (me) { window.CU = me; launchApp(); }
  }, uid);
  await sleep(2000);
  return { page, errors };
}

function check(name, fn) {
  if (only && !name.toLowerCase().includes(only.toLowerCase())) return;
  results.push({ name, fn });
}

// ── checks ────────────────────────────────────────────────────────────────

check('app boots with no page errors', async (browser) => {
  seed();
  const { page, errors } = await launch(browser, 'u1');
  const state = await page.evaluate(() => ({
    app: document.getElementById('appPage').style.display !== 'none',
    user: window.CU && CU.id,
  }));
  await page.close();
  if (!state.app || state.user !== 'u1') throw new Error('app did not open for u1');
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
});

check('a bare cn_uid does not sign anyone in', async (browser) => {
  seed();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  await attach(page);
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('cn_uid', 'admin');    // no sign-in ever happened here
    localStorage.setItem('cn_theme', 'dark');
  });
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await sleep(3200);
  const state = await page.evaluate(() => (window.CU ? window.CU.id : null));
  await page.close();
  if (state) throw new Error('a bare cn_uid signed in as ' + state);
});

check('registration submitted three times creates one account', async (browser) => {
  seed();
  const { page } = await open(browser, { uid: null });
  const out = await page.evaluate(async () => {
    showLogin(); showTab('reg');
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    set('r-name', 'New Person'); set('r-hall', '26P81A0499'); set('r-email', 'new@kmce.in');
    set('r-pass', 'Campus@2026'); set('r-pass-cnf', 'Campus@2026');
    set('r-dob', '2007-01-01');
    const dept = document.getElementById('r-dept'); dept.value = 'ECE'; dept.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 250));
    set('r-year', '1st Year');
    const sec = document.getElementById('r-section'); sec.value = sec.options[0].value;
    await Promise.all([doRegister(true), doRegister(true), doRegister(true)]);
    await new Promise((r) => setTimeout(r, 600));
    return (window.DB.users || []).filter((u) => u.hall === '26P81A0499').length;
  });
  await page.close();
  if (out !== 1) throw new Error('created ' + out + ' accounts, expected 1');
});

check('student cannot call an admin action', async (browser) => {
  seed();
  const { page } = await launch(browser, 'u1');
  const out = await page.evaluate(() => {
    window.CU = { id: 'u1', role: 'student', name: 'Vijval' };
    const before = (S.get('users') || []).find((u) => u.id === 'u2').status;
    try { approveUser('u2'); } catch (e) { /* expected to be blocked */ }
    const after = (S.get('users') || []).find((u) => u.id === 'u2').status;
    return { before, after };
  });
  await page.close();
  if (out.before !== out.after) throw new Error('student changed a user status');
});

check('student count excludes admin and guest', async (browser) => {
  seed();
  const { page } = await launch(browser, 'admin');
  const val = await page.evaluate(() => document.querySelector('#feed-stats .sc:nth-child(4) .sc-val').textContent.trim());
  await page.close();
  if (val !== '2') throw new Error('counted ' + val + ' students, expected 2');
});

check('admin cannot read other people\'s chats', async (browser) => {
  seed();
  store.cn_chats['c9'] = {
    id: 'c9',
    data: { id: 'c9', between: ['u1', 'u2'], messages: [{ from: 'u1', text: 'private', time: now }] },
    updated_at: new Date().toISOString(),
  };
  const { page } = await launch(browser, 'admin');
  await page.evaluate(() => goView('chat', document.getElementById('ni-chat')));
  await sleep(800);
  const text = await page.evaluate(() => document.getElementById('chat-list').innerText);
  await page.close();
  if (/private/.test(text)) throw new Error('admin saw a conversation they are not part of');
});

check('notifications queue at three', async (browser) => {
  seed();
  const { page } = await launch(browser, 'u1');
  const n = await page.evaluate(async () => {
    const w = document.getElementById('toasts');
    w.innerHTML = ''; window._toastQueue && (window._toastQueue.length = 0);
    ['a', 'b', 'c', 'd', 'e'].forEach((m) => toast(m));
    await new Promise((r) => setTimeout(r, 200));
    return w.querySelectorAll('.toast').length;
  });
  await page.close();
  if (n !== 3) throw new Error('showed ' + n + ' toasts, expected 3');
});

check('every view renders without overflow', async (browser) => {
  seed();
  const views = ['feed', 'notes', 'notereqs', 'timetable', 'market', 'doubts', 'chat', 'notifs', 'profile', 'leaderboard', 'admin'];
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const { page, errors } = await launch(browser, 'admin');
    await page.setViewport(size);
    for (const v of views) {
      await page.evaluate((view) => goView(view, document.querySelector(`[data-view="${view}"]`)), v);
      await sleep(450);
      const bad = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      if (bad) { await page.close(); throw new Error(`${v} overflows at ${size.width}px`); }
    }
    if (errors.length) { await page.close(); throw new Error('page errors: ' + errors[0]); }
    await page.close();
  }
});

check('review is saved once and can be deleted by an admin', async (browser) => {
  seed();
  const { page } = await launch(browser, 'u1');

  await page.evaluate(() => { rcSetRating(5); const b = document.querySelector('#rc-feedback-widget textarea'); if (b) b.value = 'great app'; });
  await page.evaluate(() => rcSubmitFeedback());
  await sleep(600);

  const created = await page.evaluate(() =>
    (window.DB.notifs || []).filter((n) => n && n.type === 'review' && n.uid === 'u1').length);

  const reviewId = await page.evaluate(() => {
    const row = (window.DB.notifs || []).find((n) => n && n.type === 'review' && n.uid === 'u1');
    window.CU = (window.DB.users || []).find((u) => u.id === 'admin');
    return row ? row.id : null;
  });

  if (created !== 1) { await page.close(); throw new Error('review rows: ' + created + ', expected 1'); }
  if (!reviewId) { await page.close(); throw new Error('no review row to delete'); }

  // the delete asks for confirmation — answer it instead of waiting for a click
  await page.evaluate(() => { window.cnConfirm = () => Promise.resolve(true); });
  await page.evaluate((id) => adminDeleteReview(id), reviewId);
  await sleep(600);

  const remaining = await page.evaluate(() =>
    (window.DB.notifs || []).filter((n) => n && n.uid === 'u1' && n.type === 'review').length);
  await page.close();
  if (remaining !== 0) throw new Error('review was not removed');
});

check('login works with email and with hall ticket', async (browser) => {
  seed();
  const { page } = await open(browser, { uid: null });
  const out = await page.evaluate(async () => {
    showLogin(); showTab('reg');
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    set('r-name', 'Meghana Rao'); set('r-hall', '26P81A6612'); set('r-email', 'Meghana.Rao@KMCE.in');
    set('r-pass', 'Campus@2026'); set('r-pass-cnf', 'Campus@2026'); set('r-dob', '2007-01-01');
    const d = document.getElementById('r-dept'); d.value = 'CSM'; d.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 250));
    set('r-year', '2nd Year');
    const sec = document.getElementById('r-section'); sec.value = sec.options[0].value;
    await doRegister(true);
    await new Promise((r) => setTimeout(r, 900));
    const results = {};
    for (const ident of ['meghana.rao@kmce.in', 'Meghana.Rao@KMCE.in', '26P81A6612', '26p81a6612']) {
      localStorage.clear(); sessionStorage.clear();
      showLogin(); showTab('login');
      document.getElementById('li-email').value = ident;
      document.getElementById('li-pass').value = 'Campus@2026';
      await doLogin();
      await new Promise((r) => setTimeout(r, 600));
      results[ident] = window.CU ? CU.id : null;
    }
    return results;
  });
  await page.close();
  const failed = Object.entries(out).filter(([, id]) => !id).map(([k]) => k);
  if (failed.length) throw new Error('could not sign in with: ' + failed.join(', '));
});

check('category and subject chips filter the lists', async (browser) => {
  seed();
  const mk = (id, cat, lt) => ({
    id: 'p' + id,
    data: { id: 'p' + id, uid: 'u1', type: 'market', title: 'Item ' + id, body: 'x', tags: [cat], cat, itemName: 'Item ' + id, status: 'available', listingType: lt, time: now - id * 1000, likes: [], comments: [] },
    updated_at: new Date().toISOString(),
  });
  store.cn_posts.p1 = mk(1, 'Books', 'lend');
  store.cn_posts.p2 = mk(2, 'Electronics', 'sell');
  store.cn_posts.d1 = { id: 'd1', data: { id: 'd1', uid: 'u1', type: 'doubts', title: 'Q1', body: 'x', tags: ['DSA'], subject: 'DSA', time: now, likes: [], comments: [], answers: [], solved: false }, updated_at: new Date().toISOString() };
  store.cn_posts.d2 = { id: 'd2', data: { id: 'd2', uid: 'u1', type: 'doubts', title: 'Q2', body: 'x', tags: ['Maths'], subject: 'Maths', time: now, likes: [], comments: [], answers: [], solved: false }, updated_at: new Date().toISOString() };

  const { page } = await launch(browser, 'u1');
  const clickAndCount = (group, value, grid, sel) => page.evaluate(async (g, v, gd, sl) => {
    const chip = document.querySelector(`[data-tab-group="${g}"][data-tab-value="${v}"]`);
    if (!chip) return -1;
    chip.click();
    await new Promise((r) => setTimeout(r, 260));
    return document.querySelectorAll(gd + ' ' + sl).length;
  }, group, value, grid, sel);

  await page.evaluate(() => goView('market', document.querySelector('[data-view="market"]')));
  await sleep(500);
  const books = await clickAndCount('mkt-filter', 'Books', '#mkt-grid', '.ic');
  const elec = await clickAndCount('mkt-filter', 'Electronics', '#mkt-grid', '.ic');

  await page.evaluate(() => goView('doubts', document.querySelector('[data-view="doubts"]')));
  await sleep(500);
  const dsa = await clickAndCount('doubt-subj', 'DSA', '#doubts-list', '.card');
  const maths = await clickAndCount('doubt-subj', 'Maths', '#doubts-list', '.card');
  await page.close();

  if (books !== 1) throw new Error('Books chip showed ' + books + ' items, expected 1');
  if (elec !== 1) throw new Error('Electronics chip showed ' + elec + ' items, expected 1');
  if (dsa !== 1) throw new Error('DSA chip showed ' + dsa + ' doubts, expected 1');
  if (maths !== 1) throw new Error('Maths chip showed ' + maths + ' doubts, expected 1');
});

check('a student can delete their own account, and nobody else\'s', async (browser) => {
  seed();
  const { page } = await launch(browser, 'u1');

  // deleting someone else must do nothing
  const otherSurvives = await page.evaluate(async () => {
    window.cnConfirm = () => Promise.resolve(true);
    await wipeUser('u2');
    await new Promise((r) => setTimeout(r, 300));
    return (window.DB.users || []).some((u) => u.id === 'u2');
  });
  if (!otherSurvives) { await page.close(); throw new Error('a student deleted another account'); }

  // deleting yourself must actually remove the row
  const selfGone = await page.evaluate(async () => {
    window.CU = (window.DB.users || []).find((u) => u.id === 'u1');
    await wipeUser('u1', true);
    await new Promise((r) => setTimeout(r, 400));
    return !(window.DB.users || []).some((u) => u.id === 'u1');
  });
  await page.close();
  if (!selfGone) throw new Error('self-deletion left the account in the database');
});

check('deleting an account also deletes their review', async (browser) => {
  seed();
  store.cn_notifs.rv1 = {
    id: 'rv1',
    data: { id: 'rv1', type: 'review', uid: 'u1', name: 'Prakash', dept: 'CSM', year: '2nd Year', rating: 5, text: 'Very Good !', time: now },
    updated_at: new Date().toISOString(),
  };
  const { page } = await launch(browser, 'admin');
  const out = await page.evaluate(async () => {
    window.cnConfirm = () => Promise.resolve(true);
    await wipeUser('u1');
    await new Promise((r) => setTimeout(r, 900));
    return {
      reviewRows: (window.DB.notifs || []).filter((n) => n && n.type === 'review').length,
      cached: (() => { try { return JSON.parse(localStorage.getItem('cn_public_reviews_v2') || '[]').length; } catch (e) { return 'err'; } })(),
    };
  });
  await page.close();
  if (out.reviewRows !== 0) throw new Error('review rows left behind: ' + out.reviewRows);
  if (out.cached !== 0) throw new Error('public review cache still has ' + out.cached + ' entries');
});

check('privacy and terms open from the footer', async (browser) => {
  seed();
  const { page } = await launch(browser, 'u1');
  const out = await page.evaluate(() => {
    const read = (kind) => {
      openLegal(kind);
      const m = document.getElementById('modal-legal');
      return { shown: m.style.display === 'block', title: document.getElementById('legal-title').textContent, len: document.getElementById('legal-body').innerText.length };
    };
    const privacy = read('privacy');
    closeModal();
    const terms = read('terms');
    closeModal();
    return { privacy, terms };
  });
  await page.close();
  for (const [k, v] of Object.entries(out)) {
    if (!v.shown) throw new Error(k + ' modal did not open');
    if (v.len < 300) throw new Error(k + ' text is too short (' + v.len + ' chars)');
  }
});

check('admin sign-in page loads clean', async (browser) => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await attach(page);
  await page.goto(ADMIN_PAGE, { waitUntil: 'domcontentloaded' });
  await sleep(600);
  const hasForm = await page.evaluate(() => !!document.getElementById('form'));
  await page.close();
  if (!hasForm) throw new Error('no sign-in form');
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
});

// ── runner ────────────────────────────────────────────────────────────────

(async () => {
  // a fresh browser per check — keeps one crash from taking the suite with it
  const launchOptions = {
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--allow-file-access-from-files'],
  };

  let failed = 0;
  for (const { name, fn } of results) {
    const browser = await puppeteer.launch(launchOptions);
    try {
      await fn(browser);
      console.log('  PASS  ' + name);
    } catch (e) {
      failed++;
      console.log('  FAIL  ' + name + '\n        ' + e.message);
    } finally {
      try { await browser.close(); } catch (e) { /* already gone */ }
    }
  }

  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})();
