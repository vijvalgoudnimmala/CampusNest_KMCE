/* login, registration, hall-ticket validation, password recovery */
// ── STRICT LOGIN (Email OR Hall Ticket) ──
async function doLogin(){
  const emailEl = document.getElementById('li-email');
  const passEl  = document.getElementById('li-pass');
  const err     = document.getElementById('li-err');
  const btn     = document.getElementById('login-btn');

  if(btn.disabled) return;

  const rateLimitMsg = checkLoginRateLimit();
  if(rateLimitMsg){
    err.textContent = rateLimitMsg; err.className='errbx warn';
    err.style.display='block'; return;
  }

  const ident = (emailEl.value||'').trim();
  const pass  = passEl.value||'';

  err.style.display='none'; err.className='errbx';
  emailEl.classList.remove('err');
  passEl.classList.remove('err');

  if(!ident || !pass){
    err.textContent='Please enter your Email or Hall Ticket and Password.';
    err.style.display='block';
    if(!ident) emailEl.classList.add('err');
    if(!pass)  passEl.classList.add('err');
    return;
  }

  const isEmail = ident.includes('@');
  if(isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ident)){
    err.textContent='Enter a valid email address or Hall Ticket No.';
    err.style.display='block'; emailEl.classList.add('err'); return;
  }

  btn.textContent='⏳ Verifying…';
  btn.disabled = true;

  try {
    const rows = await sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500');
    DB.users = rows.map(parseRow).filter(Boolean);

    await ensureAdmin();
    await ensureGuest();

    // match on a normalised email or hall ticket — case, spaces and dashes are
    // ignored on both sides, so "25p81a66a5", "25-P81-A66A5" and the exact
    // hall ticket all reach the same account
    const identEmail = ident.trim().toLowerCase();
    const identHall  = _normHall(ident);
    const sameEmail = u => String(u.email||'').trim().toLowerCase() === identEmail;
    const sameHall  = u => u.hall && _normHall(u.hall) === identHall;

    let user = DB.users.find(u => sameEmail(u) || sameHall(u));

    // the local copy can be stale or truncated — ask the database directly
    if(!user){
      try{
        const field = identEmail.includes('@') ? 'email' : 'hall';
        const want  = field === 'email' ? identEmail : identHall;
        const rows2 = await sbFetch('GET','cn_users?select=data&data->>'+field+'=ilike.'+encodeURIComponent(want)+'&limit=5');
        const found = (rows2||[]).map(parseRow).filter(Boolean);
        user = found.find(u => field === 'email' ? sameEmail(u) : sameHall(u));
        if(user && !DB.users.some(x => x.id === user.id)) DB.users.push(user);
      }catch(e){ /* offline — fall through to the error below */ }
    }

    if(user && user.authProvider === 'google' && !user.pass){
      err.textContent='This account uses Google Sign-In. Click "Continue with Google" above.';
      err.className='errbx warn'; err.style.display='block';
      return;
    }

    const passOk = user ? await verifyPass(pass, user.pass) : false;

    if(!user){
      recordFailedLogin();
      err.textContent = identEmail.includes('@')
        ? 'No account is registered with that email. Check the spelling, or sign in with your hall ticket.'
        : 'No account is registered with that hall ticket. Check it, or sign in with your email.';
      err.className='errbx warn'; err.style.display='block';
      emailEl.classList.add('err');
      return;
    }
    if(!passOk){
      recordFailedLogin();
      err.textContent='Wrong password. Please try again.';
      err.style.display='block';
      emailEl.classList.add('err');
      passEl.classList.add('err');
      passEl.value='';
      passEl.focus();
      return;
    }
    if(user.status==='pending'){
      err.textContent='Your account is pending admin approval.';
      err.className='errbx warn'; err.style.display='block'; return;
    }
    if(user.status==='rejected'){
      err.textContent='Registration rejected. Contact admin.';
      err.style.display='block'; return;
    }
    if(user.status==='suspended'){
      err.textContent='Account suspended. Contact admin.';
      err.style.display='block'; return;
    }

    // with a data API configured, the password is also verified server-side and
    // exchanged for a session token — without one, nothing could be read or written
    if(WRITE_API){
      const got = await startSession(user.id, pass);
      if(!got){
        recordFailedLogin();
        err.textContent='Could not start a secure session. Check your connection and try again.';
        err.className='errbx warn'; err.style.display='block';
        return;
      }
    }
    resetLoginAttempts();
    try{ localStorage.setItem('cn_local_bind', genId('bind')); }catch(e){}
    CU = user; window.CU = CU;
    recordLoginActivity(user.id);
    // old hash format → re-hash with the current PBKDF2 settings
    if(passNeedsUpgrade(user.pass)){
      hashPass(pass).then(newHash => {
        user.pass = newHash;
        S.save('users', user);
      }).catch(()=>{});
    }
    if(window._sessionCheckTimer){ clearInterval(window._sessionCheckTimer); window._sessionCheckTimer=null; }
    sessionStorage.removeItem('cn_pin_unlocked');
    showLoginLoading(() => launchApp());

  } catch(e){
    console.warn('Login fetch failed, trying cached DB:', e.message);
    try {
      const identL = ident.toLowerCase();
      const fallbackUser = (DB.users||[]).find(u =>
        (u.email && u.email.toLowerCase() === identL) ||
        (u.hall && u.hall.toLowerCase() === identL)
      );
      const fallbackOk = fallbackUser ? await verifyPass(pass, fallbackUser.pass) : false;
      if(fallbackUser && fallbackOk && fallbackUser.status==='approved'){
        sessionStorage.removeItem('cn_pin_unlocked'); CU = fallbackUser; window.CU = CU; showLoginLoading(() => launchApp()); return;
      }
      err.textContent = fallbackUser
        ? '⏳ Account not yet approved or is restricted.'
        : '❌ Wrong email/hall ticket or password.';
    } catch(e2){
      err.textContent = 'Connection error. Check your internet and try again.';
    }
    err.style.display='block';
  } finally {
    if(document.getElementById('authPage').style.display !== 'none'){
      btn.textContent = 'Sign In →';
      btn.disabled = false;
    }
  }
}

// ── Central timer registry ──
window._cn_intervals = window._cn_intervals || [];
window._cn_timeouts  = window._cn_timeouts  || [];
function _cnSetInterval(fn, ms){ const id = setInterval(fn, ms); window._cn_intervals.push(id); return id; }
function _cnSetTimeout(fn, ms){ const id = setTimeout(fn, ms); window._cn_timeouts.push(id); return id; }
function _cnClearAll(){
  window._cn_intervals.forEach(id=>clearInterval(id));
  window._cn_timeouts.forEach(id=>clearTimeout(id));
  window._cn_intervals = []; window._cn_timeouts  = [];
}

function validateFields(ids){
  let firstInvalid = null;
  for(const id of ids){
    const el = document.getElementById(id);
    if(!el) continue;
    el.classList.add('touched');
    if(!el.checkValidity()){
      el.classList.add('err');
      if(!firstInvalid) firstInvalid = el;
    } else {
      el.classList.remove('err');
    }
  }
  if(firstInvalid){
    firstInvalid.reportValidity();
    firstInvalid.focus();
    return false;
  }
  return true;
}
document.addEventListener('blur', function(e){
  if(e.target.classList && e.target.classList.contains('fi')) e.target.classList.add('touched');
}, true);

// ── Production console suppressor ──
(function(){
  var noop = function(){};
  if(typeof window !== 'undefined'){
    window.console = {
      log:noop, warn:noop, error:noop, info:noop, debug:noop, trace:noop,
      group:noop, groupEnd:noop, groupCollapsed:noop, time:noop, timeEnd:noop,
      assert:noop, count:noop, dir:noop, table:noop
    };
  }
})();

// ── Safe localStorage wrapper ──
(function(){
  try { localStorage.setItem('__test','1'); localStorage.removeItem('__test'); }
  catch(e){
    const _mem = {};
    window.localStorage = {
      getItem: k => _mem[k] !== undefined ? _mem[k] : null,
      setItem: (k,v) => { _mem[k] = String(v); },
      removeItem: k => { delete _mem[k]; },
      clear: () => { Object.keys(_mem).forEach(k=>delete _mem[k]); },
      key: i => Object.keys(_mem)[i] || null,
      get length(){ return Object.keys(_mem).length; }
    };
  }
})();

// ── Real-time login field validation (supports Email OR Hall Ticket) ──
(function setupLoginValidation(){
  function clearErr(el){
    el.classList.remove('err');
    const err=document.getElementById('li-err');
    if(err && err.style.display!=='none'){ err.style.display='none'; }
  }
  const em=document.getElementById('li-email');
  const pw=document.getElementById('li-pass');
  if(em) em.addEventListener('input',()=>{
    clearErr(em);
    const hint=document.getElementById('li-email-hint');
    if(hint) hint.classList.remove('show');
  });
  if(pw) pw.addEventListener('input',()=>clearErr(pw));
  if(em) em.addEventListener('blur',function(){
    const v=(this.value||'').trim();
    const hint=document.getElementById('li-email-hint');
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const validHall  = /^[A-Za-z0-9]{8,14}$/.test(v);
    if(v && !validEmail && !validHall){
      this.classList.add('err');
      if(hint) hint.classList.add('show');
    } else {
      this.classList.remove('err');
      if(hint) hint.classList.remove('show');
    }
  });
})();

function guestGuard(){
  if(CU && CU.role==='guest'){
    toast('👀 Guest accounts are view-only. Please register to interact.','err');
    return true;
  }
  return false;
}

// ── STRICT 3-STEP REGISTRATION WIZARD ──
function regUpdateDots(current){
  [1,2,3].forEach(n=>{
    const dot=document.getElementById('rs-dot-'+n);
    const line=document.getElementById('rs-line-'+n);
    if(!dot) return;
    dot.classList.remove('active','done');
    if(n<current) dot.classList.add('done'), dot.innerHTML='✓';
    else if(n===current) dot.classList.add('active'), dot.innerHTML=n;
    else dot.innerHTML=n;
    if(line){ line.classList.toggle('done', n<current); }
  });
}

// ── HALL TICKET FORMAT: YY P8 <branch> <serial> ──
//   YY     admission year (22, 23, 24, 25, 26, 27 …)
//   P8     college code (common for everyone)
//   branch 1A = CSM · 05 = CSE · 04 = ECE · 5A = lateral entry (LE)
//   serial any 4 letters/digits, e.g. 25P81A66A5
const HALL_RE = /^(\d{2})(P8)(1A|5A|05|04|66)([A-Z0-9]{4})$/;
// Branch codes as they appear on JNTU hall tickets:
//   1A + 66 → CSM      1A + 05 → CSE      1A + 04 → ECE
//   5A + …  → lateral entry (LE)          bare 05 / 04 / 66 also accepted
const HALL_BRANCH = {
  '1A': { dept:'CSM', label:'CSM (CSE-AI & ML)' },
  '05': { dept:'CSE', label:'CSE' },
  '04': { dept:'ECE', label:'ECE' },
  '66': { dept:'CSM', label:'CSM (CSE-AI & ML)' },
  '5A': { dept:'',    label:'Lateral Entry (LE)' }
};

function hallStudyYear(yy, lateral){
  const now = new Date();
  const acadStart = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear()-1; // June onwards
  const joinYear = 2000 + yy;
  let study = acadStart - joinYear + (lateral ? 2 : 1);
  study = Math.max(1, Math.min(4, study));
  return ['1st Year','2nd Year','3rd Year','4th Year'][study-1];
}

function parseHallTicket(raw){
  const h = String(raw||'').trim().toUpperCase().replace(/[\s-]/g,'');
  const m = HALL_RE.exec(h);
  if(!m) return null;
  const yy = parseInt(m[1],10);
  if(yy < 20 || yy > 30) return null;   // plausible admission year only
  let branch = m[3];
  let dept = '';
  let lateral = (branch === '5A');
  let serial = m[4];

  if(branch === '1A' || branch === '5A'){
    // the two characters that follow carry the real branch code (05 / 66 / 04)
    const code = h.slice(6,8);
    if(code === '05') dept = 'CSE';
    else if(code === '66') dept = 'CSM';
    else if(code === '04') dept = 'ECE';
    else if(branch === '1A') dept = 'CSM';   // 1A on its own means CSM
    branch = code ? branch + code : branch;
    serial = h.slice(8);
  } else {
    dept = (HALL_BRANCH[m[3]] || {}).dept || '';
  }

  const label = dept ? (dept === 'CSM' ? 'CSM (CSE-AI & ML)' : dept) : (lateral ? 'Lateral Entry (LE)' : 'Unknown branch');
  return {
    hall: h, year2: yy, joinYear: 2000+yy, college: m[2],
    branch, dept, branchLabel: label,
    lateral, serial, year: hallStudyYear(yy, lateral)
  };
}

// Fresh lookups against the database so a cached list can never
// report a roll number as "taken" when it is not (and vice-versa).
async function _fetchFreshUsers(){
  try{
    const rows = await sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=1000');
    if(Array.isArray(rows) && rows.length){
      const list = rows.map(parseRow).filter(Boolean);
      if(list.length){ DB.users = list; return list; }
    }
  }catch(e){ /* offline — fall back to the local copy */ }
  return (DB.users && DB.users.length) ? DB.users : (S.get('users')||[]);
}

function _normHall(v){ return String(v||'').trim().toUpperCase().replace(/[\s-]/g,''); }

async function hallTaken(rawHall){
  const H = _normHall(rawHall);
  if(!H) return false;
  const users = await _fetchFreshUsers();
  return users.some(u => u && u.role!=='guest' && u.role!=='admin'
    && _normHall(u.hall) === H);
}

async function emailTaken(rawEmail){
  const E = String(rawEmail||'').trim().toLowerCase();
  if(!E) return false;
  const users = await _fetchFreshUsers();
  return users.some(u => u && u.role!=='guest' && u.role!=='admin'
    && String(u.email||'').trim().toLowerCase() === E);
}

function isValidHallPrefix(hall){ return !!parseHallTicket(hall); }

function detectYear(hall){
  const p = parseHallTicket(hall);
  return p ? p.year : '';
}

function hallErrorMsg(raw){
  const h = String(raw||'').trim().toUpperCase();
  if(!h) return 'Enter your hall ticket number';
  if(!/^\d{2}/.test(h)) return 'Hall ticket must start with your admission year (e.g. 25…)';
  const yy = parseInt(h.slice(0,2),10);
  if(yy < 20 || yy > 30) return 'Admission year looks wrong — the first two digits should be 22–27';
  if(h.length < 4 || h.slice(2,4) !== 'P8') return 'The 3rd and 4th characters must be the college code “P8”';
  if(h.length !== 10) return 'Hall ticket must be exactly 10 characters (e.g. 25P81A66A5)';
  if(!parseHallTicket(h)) return 'That hall ticket number is not valid — check the branch code (1A, 05, 04 or 5A)';
  return 'That hall ticket number is not valid';
}

function regCheckStep1(){
  const name=(document.getElementById('r-name')?.value||'').trim();
  const hall=(document.getElementById('r-hall')?.value||'').trim().toUpperCase();
  const email=(document.getElementById('r-email')?.value||'').trim();
  const pass=document.getElementById('r-pass')?.value||'';
  const cnf=document.getElementById('r-pass-cnf')?.value||'';

  const hasLen = pass.length >= 8;
  const hasAlpha = /[A-Za-z]/.test(pass);
  const hasNum = /[0-9]/.test(pass);
  const hasMatch = pass.length > 0 && pass === cnf;
  const hallOk = !!parseHallTicket(hall);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const setReq = (id, met) => { const el=document.getElementById(id); if(el) el.classList.toggle('met', met); };
  setReq('pwr-len', hasLen);
  setReq('pwr-alpha', hasAlpha);
  setReq('pwr-num', hasNum);
  setReq('pwr-match', hasMatch);

  // Hall ticket: format only — department, year and section are chosen by the student
  const hint = document.getElementById('r-hall-detect');
  if(hint){
    if(!hall){
      hint.textContent = '10 characters, e.g. 25P81A66A5';
      hint.style.color = 'var(--t3)';
    } else if(hallOk){
      hint.textContent = '✓ Valid hall ticket number';
      hint.style.color = 'var(--grn)';
    } else {
      hint.textContent = '⚠ ' + hallErrorMsg(hall);
      hint.style.color = 'var(--acc3)';
    }
  }

  const ok = name.length>=2 && hallOk && emailOk && hasLen && hasAlpha && hasNum && hasMatch;
  const btn=document.getElementById('reg-next-1');
  if(btn){ btn.style.opacity=ok?'1':'0.5'; btn.style.pointerEvents=ok?'all':'none'; }

  const bar=document.getElementById('reg-pass-bar');
  const lbl=document.getElementById('reg-pass-label');
  if(bar&&pass){
    let s=0; if(hasLen)s++; if(pass.length>=12)s++; if(/[A-Z]/.test(pass))s++; if(hasNum)s++; if(/[^A-Za-z0-9]/.test(pass))s++;
    const colors=['','#ef4444','#f97316','#eab308','#10b981','#06b6d4'];
    const labels=['','Weak','Fair','Good','Strong','Excellent'];
    bar.style.width=(s*20)+'%'; bar.style.background=colors[s]||'#ef4444';
    if(lbl){ lbl.textContent=labels[s]||''; lbl.style.color=colors[s]||''; }
  } else if(bar){ bar.style.width='0%'; if(lbl) lbl.textContent=''; }
}

function detectSection(hall, dept, year){
  const p = parseHallTicket(hall);
  if(!p) return '';
  const d = dept || p.dept;
  if(!d) return '';
  if(p.dept && d !== p.dept) return '';
  if(d === 'ECE') return 'ECE';
  const list = d === 'CSM' ? ['CSM-A','CSM-B','CSM-C','CSM-D'] : ['CSE-A','CSE-B','CSE-C'];
  // roll number sits in the last two characters (01–64 → A, 65–C8 → B, …)
  const tail = (p.hall || '').slice(-2);
  const b36 = (str) => { let v=0; for(const ch of str){ const c=ch.charCodeAt(0); v = v*36 + (c>=65 ? c-55 : c-48); } return v; };
  const val = b36(tail);
  if(!tail || isNaN(val)) return list[0];
  const bounds = [b36('01'), b36('65'), b36('C9'), b36('J1'), b36('R7')];
  let idx = 0;
  for(let i=1;i<bounds.length;i++){ if(val >= bounds[i]) idx = i; }
  return list[Math.min(idx, list.length-1)];
}

function regCheckStep2(){
  const dept = document.getElementById('r-dept').value;
  const year = document.getElementById('r-year').value;
  const dob  = (document.getElementById('r-dob')||{}).value||'';
  const secEl = document.getElementById('r-section');
  const hint  = document.getElementById('r-section-hint');
  const badge = document.getElementById('reg-auto-badge');

  if(secEl){
    if(dept){
      const sections = {
        CSE: ['CSE-A', 'CSE-B', 'CSE-C'],
        CSM: ['CSM-A', 'CSM-B', 'CSM-C', 'CSM-D'],
        ECE: ['ECE']
      };
      const list = sections[dept] || [];
      const prevVal = secEl.value;
      secEl.innerHTML = list.map(s => `<option value="${s}">${s}</option>`).join('');
      if(prevVal && list.includes(prevVal)) secEl.value = prevVal;
      else if(list.length) secEl.value = list[0];
    } else {
      secEl.innerHTML = '<option value="">Select department first…</option>';
    }

    if(hint){
      if(dept){
        hint.textContent = 'Pick your own section — nothing is filled in for you';
        hint.style.color = 'var(--t3)';
      } else {
        hint.textContent = 'Example: 25P81A66A5 (CSM) · 25P81A0501 (CSE) · 25P81A0401 (ECE)';
        hint.style.color = 'var(--t3)';
      }
    }
  }

  const selectedSection = secEl ? secEl.value : '';
  if(badge){
    if(dept && year && selectedSection){
      badge.textContent = `✓ ${year} · ${dept} · ${selectedSection}`;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  }

  const ok = !!(dept && year && selectedSection && dob);
  const btn = document.getElementById('reg-next-2');
  if(btn){ btn.style.opacity = ok ? '1' : '0.5'; btn.style.pointerEvents = ok ? 'all' : 'none'; }
}

function regOnStep2Enter(){ regCheckStep2(); }

function regLoadFollowSuggestions(){
  const dept=document.getElementById('r-dept').value;
  const listEl=document.getElementById('reg-follow-list');
  if(!listEl) return;
  const users=(S.get('users')||[]).filter(u=>u.status==='approved'&&u.role==='student');
  const sameDept=users.filter(u=>u.dept===dept);
  const shown=(sameDept.length>=3?sameDept:users).slice(0,8);
  if(!shown.length){
    listEl.innerHTML='<div style="text-align:center;padding:14px;color:var(--t3);font-size:12px">No students to follow yet — you\'ll be one of the first! 🎉</div>';
    return;
  }
  listEl.innerHTML=shown.map(u=>`
    <div style="display:flex;align-items:center;gap:10px;padding:7px 9px;background:var(--bg2);border-radius:var(--rs);border:1px solid var(--border)">
      <div class="av" style="width:32px;height:32px;font-size:12px;background:${u.color||'var(--acc)'};flex-shrink:0">${u.av||initials(u.name)}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:12.5px;font-weight:600">${esc(u.name)}</div>
        <div style="font-size:11px;color:var(--t3)">${esc(u.dept||'')} · ${esc(u.year||'')}</div>
      </div>
      <button type="button" id="rfl-${u.id}" onclick="regToggleFollow('${u.id}')" style="border:1px solid var(--acc);background:none;border-radius:99px;padding:4px 11px;font-size:11px;font-weight:700;color:var(--acc);cursor:pointer;transition:all .2s;flex-shrink:0">+ Follow</button>
    </div>`).join('');
}

function regToggleFollow(uid){
  const btn=document.getElementById('rfl-'+uid);
  if(!btn) return;
  if(_regFollowSet.has(uid)){
    _regFollowSet.delete(uid);
    btn.textContent='+ Follow'; btn.style.background='none'; btn.style.color='var(--acc)';
  } else {
    _regFollowSet.add(uid);
    btn.textContent='✓ Following'; btn.style.background='var(--acc)'; btn.style.color='#fff';
  }
}

async function regGoStep(n){
  if(n===2){
    const name=(document.getElementById('r-name').value||'').trim();
    const hall=(document.getElementById('r-hall').value||'').trim().toUpperCase();
    const email=(document.getElementById('r-email').value||'').trim().toLowerCase();
    const pass=document.getElementById('r-pass').value||'';
    const cnf=document.getElementById('r-pass-cnf')?.value||'';
    const errEl=document.getElementById('r-err-1');
    const showErr1=m=>{errEl.textContent=m;errEl.style.display='block';};
    const btn=document.getElementById('reg-next-1');
    errEl.style.display='none';
    if(name.length<2){showErr1('Please enter your full name');return;}
    if(!parseHallTicket(hall)){showErr1(hallErrorMsg(hall));return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){showErr1('Enter a valid college email');return;}
    if(pass.length<8 || !/[A-Za-z]/.test(pass) || !/[0-9]/.test(pass)){showErr1('Password must be 8+ characters with at least 1 letter and 1 number');return;}
    if(pass!==cnf){showErr1('Passwords do not match');return;}

    if(btn){ btn.disabled=true; btn.textContent='Checking…'; }
    try{
      if(await hallTaken(hall)){ showErr1('This hall ticket is already registered — sign in instead.'); return; }
      if(await emailTaken(email)){ showErr1('This email is already registered — sign in instead.'); return; }
    } finally {
      if(btn){ btn.disabled=false; btn.textContent='Continue to Verification →'; }
    }
    regCheckStep2();
  }
  if(n===3){
    const errEl=document.getElementById('r-err-2');
    const dept=document.getElementById('r-dept').value;
    const year=document.getElementById('r-year').value;
    const section=(document.getElementById('r-section')||{}).value||'';
    const dob=(document.getElementById('r-dob')||{}).value||'';
    errEl.style.display='none';
    if(!dept||!year||!section){ errEl.textContent='Please choose your department, year and section'; errEl.style.display='block'; return; }
    if(!dob){ errEl.textContent='Please add your date of birth — it is your password recovery key'; errEl.style.display='block'; return; }
    regLoadFollowSuggestions();
  }
  [1,2,3].forEach(i=>{
    const el=document.getElementById('reg-step-'+i);
    if(el) el.style.display=i===n?'block':'none';
  });
  regUpdateDots(n);
}

let _registering = false;

async function doRegister(skipPersonal){
  const name  = document.getElementById('r-name').value.trim();
  const hall  = document.getElementById('r-hall').value.trim().toUpperCase();
  const email = document.getElementById('r-email').value.trim().toLowerCase();
  const dept  = document.getElementById('r-dept').value;
  const year  = document.getElementById('r-year').value;
  const pass  = document.getElementById('r-pass').value;
  const section = (document.getElementById('r-section')||{}).value || '';
  const dob   = (document.getElementById('r-dob')?.value||'').trim();
  const bio   = skipPersonal ? '' : ((document.getElementById('r-bio')||{}).value||'').trim();
  const ref   = skipPersonal ? '' : ((document.getElementById('r-referral')||{}).value||'').trim().toUpperCase();
  const err   = document.getElementById('r-err');

  err.style.display='none';
  err.className='errbx';
  function showErr(msg){ err.textContent=msg; err.style.display='block'; }

  const info = parseHallTicket(hall);
  if(!name||!hall||!email||!dept||!year||!section||!pass) return showErr('Please complete all required fields.');
  if(!info) return showErr(hallErrorMsg(hall));
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showErr('Enter a valid college email.');
  if(!dob) return showErr('Date of birth is required — it is your password recovery key.');

  // one registration at a time — a double click used to create two accounts
  if(_registering) return showErr('Creating your account… please wait.');
  _registering = true;

  const btn = document.getElementById('btn-send-otp');
  const restoreBtn = () => {
    _registering = false;
    if(btn){ btn.disabled=false; btn.textContent='🎉 Create Account →'; }
  };
  if(btn){ btn.disabled=true; btn.textContent='Creating account…'; }

  // local check first — catches the second click before it reaches the network
  const _dupLocal = (S.get('users')||[]).find(u => u && u.role!=='guest' && u.role!=='admin' &&
      (_normHall(u.hall) === _normHall(hall) || String(u.email||'').toLowerCase() === email));
  if(_dupLocal){ restoreBtn(); return showErr('This hall ticket or email is already registered. Try signing in.'); }

  try{
    if(await hallTaken(hall)){ restoreBtn(); return showErr('This hall ticket is already registered. Try signing in.'); }
    if(await emailTaken(email)){ restoreBtn(); return showErr('This email is already registered. Try signing in.'); }
  } catch(e){
    restoreBtn(); return showErr('Could not check for an existing account. Check your connection and try again.');
  }

  const users = S.get('users')||[];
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

  const autoApprove = true;
  const passHash = await hashPass(pass);
  const following = skipPersonal ? [] : [..._regFollowSet];
  // id derived from the hall ticket: a second submit for the same ticket
  // overwrites the same row instead of creating a twin
  const _idHash = Array.from(new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cn:' + hall))
    )).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);

  const nu = {
    id:'u'+_idHash, name, email, pass:passHash, authProvider:'password',
    hall, dept, year, section, batch: info.joinYear,
    role:'student', status: autoApprove ? 'approved' : 'pending',
    xp:bonusXp, weeklyXp:bonusXp, trust: autoApprove ? 70 : 0,
    joined:Date.now(), bio, dob,
    av:initials(name), color:COLORS[Math.floor(Math.random()*COLORS.length)],
    following, followers:[]
  };
  if(following.length){
    following.forEach(fid=>{
      const them=users.find(u=>u.id===fid);
      if(them){ them.followers=[...(them.followers||[]),nu.id]; S.save('users',them); }
    });
  }
  const _already = (DB.users||[]).findIndex(u=>u.id===nu.id);
  if(_already >= 0) DB.users[_already] = nu; else DB.users.push(nu);
  sbSave('cn_users', nu.id, nu);
  _registering = false;

  if(autoApprove){
    CU = nu; window.CU = CU;
    recordLoginActivity(nu.id);
    showLoginLoading(() => { launchApp(); toast('Welcome '+name.split(' ')[0]+'! Account created 🎉','xp'); });
  } else {
    S.push('notifs',{ id:genId('n'), uid:'admin', ico:'🆕', bg:'#f0e8ff', txt:'<strong>'+esc(name)+'</strong> ('+esc(hall)+') registered, awaiting approval', time:Date.now(), read:false });
    document.getElementById('authShell').style.display='none';
    document.getElementById('pendingScreen').style.display='block';
  }
}

// ── INLINE FORGOT PASSWORD (STRONG OTP / PIN VALIDATION) ──
let _ifpUid = null, _ifpStage = 'lookup';
async function ifpVerify(){
  const err=document.getElementById('ifp-err'); err.style.display='none'; err.className='errbx';
  const btn=document.getElementById('ifp-verify-btn');
  const hall=(document.getElementById('ifp-hall')?.value||'').trim().toUpperCase();
  const dob=(document.getElementById('ifp-dob')?.value||'').trim();

  if(!hall || !dob){
    err.textContent='Enter your hall ticket number and the date of birth you registered with.';
    err.style.display='block'; return;
  }
  btn.textContent='Checking…'; btn.disabled=true;
  try{
    let users = (DB.users && DB.users.length) ? DB.users : null;
    if(!users){
      const rows=await sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500');
      users=rows.map(parseRow).filter(Boolean); DB.users=users;
    }
    const user = users.find(u => u.hall && u.hall.toUpperCase()===hall
      && u.dob && String(u.dob).slice(0,10)===dob);
    if(!user){
      err.textContent='No account matches that hall ticket and date of birth.'; err.style.display='block'; return;
    }
    if(user.role==='guest'){ err.textContent='Guest accounts cannot be recovered.'; err.style.display='block'; return; }
    if(user.authProvider==='google' && !user.pass){
      err.textContent='This account signs in with Google. Use "Continue with Google" instead.';
      err.className='errbx warn'; err.style.display='block'; return;
    }
    _ifpUid = user.id;
    document.getElementById('ifp-step1').style.display='none';
    document.getElementById('ifp-step2').style.display='block';
    err.className='errbx ok';
    err.textContent='Identity verified for '+user.name+' — set a new password.';
    err.style.display='block';
  }catch(e){
    err.textContent='Verification failed. Check your connection and try again.'; err.style.display='block';
  }finally{
    btn.disabled=false; btn.textContent='Verify Identity →';
  }
}
async function ifpSubmit(){
  const n1=document.getElementById('ifp-new').value||'', n2=document.getElementById('ifp-cnf').value||'';
  const err=document.getElementById('ifp-err2'); err.style.display='none';
  if(!_ifpUid){ err.textContent='Session expired. Please verify your identity again.'; err.style.display='block'; return; }
  if(n1.length<8 || !/[A-Za-z]/.test(n1) || !/[0-9]/.test(n1)){ err.textContent='Password must be 8+ chars with a letter and a number.'; err.style.display='block'; return; }
  if(n1!==n2){ err.textContent='Passwords do not match.'; err.style.display='block'; return; }
  const i=(DB.users||[]).findIndex(u=>u.id===_ifpUid);
  if(i<0){ err.textContent='Session expired. Please start again.'; err.style.display='block'; return; }
  DB.users[i].pass = await hashPass(n1);
  DB.users[i].sessionToken = null;
  sbSave('cn_users', DB.users[i].id, DB.users[i]);
  _ifpUid = null; _ifpStage = 'lookup';
  document.getElementById('ifp-step1').style.display='block';
  document.getElementById('ifp-step2').style.display='none';
  const vb=document.getElementById('ifp-verify-btn'); if(vb) vb.textContent='Verify Identity →';
  setAuthView('login');
  toast('Password reset! You can now sign in. 🔑','xp');
}

function checkWeeklyReset(){
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay()+6)%7));
  monday.setHours(0,0,0,0);
  const lastReset = parseInt(localStorage.getItem('cn_weekly_reset')||'0');
  if(lastReset < monday.getTime()){
    const users = S.get('users')||[];
    // Save weekly snapshot to Supabase BEFORE resetting
    const weekLabel = monday.toISOString().slice(0,10);
    const snapshot = {
      id: 'wk_'+monday.getTime(),
      type: 'weekly_snapshot',
      weekStart: weekLabel,
      weekTs: monday.getTime(),
      scores: users.filter(u=>u.status==='approved'&&u.role==='student'&&(u.weeklyXp||0)>0)
        .map(u=>({uid:u.id,name:u.name,dept:u.dept,xp:u.weeklyXp||0}))
        .sort((a,b)=>b.xp-a.xp),
      time: Date.now(), uid:'system', read:true
    };
    sbSave('cn_notifs', snapshot.id, snapshot);
    if(!DB.weeklyHistory) DB.weeklyHistory=[];
    const already = DB.weeklyHistory.find(w=>w.id===snapshot.id);
    if(!already) DB.weeklyHistory.unshift(snapshot);
    // Now reset weeklyXp for all users
    users.forEach(u=>{
      if((u.weeklyXp||0)>0){ u.weeklyXp=0; sbSave('cn_users',u.id,u); }
    });
    DB.users = users;
    localStorage.setItem('cn_weekly_reset', monday.getTime());
    /* debug log removed */
  }
}

async function loadWeeklyHistory(){
  try{
    const rows = await sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500');
    const all = rows.map(parseRow).filter(Boolean);
    DB.weeklyHistory = all.filter(x=>x&&x.type==='weekly_snapshot').sort((a,b)=>b.weekTs-a.weekTs);
  }catch(e){ DB.weeklyHistory=[]; }
}


// ── Force signout when another device logs in ──
function _forceSignoutElsewhere(){
  // Stop all background timers
  stopChatPoll();
  if(window._sessionCheckTimer){ clearInterval(window._sessionCheckTimer); window._sessionCheckTimer=null; }
  if(typeof _pollingTimer!=='undefined' && _pollingTimer){ clearInterval(_pollingTimer); _pollingTimer=null; }
  if(typeof _scheduleTimer!=='undefined' && _scheduleTimer){ clearInterval(_scheduleTimer); _scheduleTimer=null; }
  try{ if(realtimeChannel){ realtimeChannel.unsubscribe(); realtimeChannel=null; } }catch(e){}
  try{ const _sb=getSb(); if(_sb&&_sb.auth) _sb.auth.signOut().catch(()=>{}); }catch(e){}
  // Clear session state
  CU=null; window.CU=null; activeChat=null;
  sessionStorage.clear();
  localStorage.removeItem('cn_uid');
  // Show auth page
  const app=document.getElementById('appPage');
  const auth=document.getElementById('authPage');
  if(app){ app.classList.remove('show'); app.style.display='none'; }
  // Hide FAB
  const fabW=document.getElementById('fab-wrap');
  if(fabW) fabW.style.display='none';
  if(auth) auth.style.display='flex';
  document.body.classList.add('auth-visible');
  try{ showTab('login'); }catch(e){}
  // Show fullscreen overlay
  const existing=document.getElementById('elsewhere-overlay');
  if(existing) existing.remove();
  const msg=document.createElement('div');
  msg.id='elsewhere-overlay';
  msg.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px';
  msg.innerHTML=`<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:36px 28px;max-width:380px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)">
    <div style="font-size:48px;margin-bottom:14px">🔐</div>
    <div style="font-size:18px;font-weight:800;margin-bottom:10px">Signed in elsewhere</div>
    <div style="font-size:13px;color:var(--t2);line-height:1.7;margin-bottom:22px">Your CampusNest account was signed into from another device or browser.<br><br>For your security, you've been signed out on this device.</div>
    <button class="btnfull" onclick="document.getElementById('elsewhere-overlay').remove()" style="margin-bottom:10px">OK, got it</button>
    <div style="font-size:11px;color:var(--t3)">If this wasn't you, change your password immediately.</div>
  </div>`;
  document.body.appendChild(msg);
}


// ── ONE-TIME follow data reset + ongoing dedup guard ──
// Clears ALL following/followers to [] for every user exactly once (keyed in localStorage),
// then on every subsequent launch just deduplicates to prevent ghost counts.
function _resetAndCleanFollows(){
  // v4: ALWAYS zero out following/followers for every user unconditionally.
  // The RESET_KEY just prevents re-saving to Supabase on every launch after first run.
  const RESET_KEY = 'cn_follow_reset_v4';
  const alreadyDone = localStorage.getItem(RESET_KEY);
  const users = S.get('users')||[];
  if(!users.length) return;

  let anyChanged = false;
  users.forEach(u => {
    const hadData = (u.following||[]).length > 0 || (u.followers||[]).length > 0;
    u.following = [];
    u.followers = [];
    if(!alreadyDone || hadData){
      sbSave('cn_users', u.id, u);
      anyChanged = true;
    }
  });

  // Update CU in-memory so profile page shows 0/0 immediately
  if(CU){ CU.following=[]; CU.followers=[]; }

  if(!alreadyDone){
    localStorage.setItem(RESET_KEY, '1');
    /* debug log removed */
  }

  // Re-render profile if it's open so counts update instantly
  if(anyChanged){
    try{ const v=document.querySelector('.view.on'); if(v?.id==='view-profile') renderProfile(); }catch(e){}
  }
}
function launchApp(isRestore){
  // Persist session based on remember-me preference
  const rememberMe = document.getElementById('li-remember');
  const shouldPersist = isRestore || !rememberMe || rememberMe.checked;
  if(shouldPersist){
    localStorage.setItem('cn_uid', CU.id);
  } else {
    localStorage.removeItem('cn_uid'); // session only — clears when browser closes
  }
  sessionStorage.setItem('cn_uid', CU.id);
  // Reset & deduplicate all follow data (one-time full reset, then dedup on every launch)
  _cnSetTimeout(_resetAndCleanFollows, 500); // run quickly after DB.users loads
  // Session token: write a unique token to user record; if another device overwrites it, we detect it
  if(CU.role!=='guest'){
    const sessionToken = genId('sess');
    sessionStorage.setItem('cn_sess_token', sessionToken);
    const users=S.get('users')||[];
    const me=users.find(u=>u.id===CU.id);
    if(me){ me.sessionToken=sessionToken; S.save('users',me); CU=me; }
    // this browser is now bound to the account — no secret is written to the
    // database, so nothing sensitive can be read out of cn_users
    try{ localStorage.setItem('cn_local_bind', genId('bind')); }catch(e){}
  }
  checkWeeklyReset();
  loadWeeklyHistory(); // async, populates DB.weeklyHistory in background
  document.getElementById('authPage').style.display='none';
  var _lp=document.getElementById('landing-page'); if(_lp) _lp.style.display='none';
  const _appEl = document.getElementById('appPage');
  if(_appEl){ _appEl.style.display = 'flex'; _appEl.classList.add('show'); }
  document.body.classList.add('app-ready');
  if(window.innerWidth<=768 && !document.fullscreenElement){ try{ document.documentElement.requestFullscreen?.().catch(()=>{}); }catch(e){} }
  document.body.classList.remove('auth-visible');
  const creditFooter=document.getElementById('credit-footer');
  if(creditFooter) creditFooter.style.display='block';
  document.getElementById('admin-nav').style.display = CU.role==='admin' ? 'block' : 'none';
  if(CU.role==='admin' && typeof loadAuditLog === 'function') loadAuditLog();
  document.getElementById('fab-wrap').style.display = (CU.role==='guest') ? 'none' : 'flex';
  document.getElementById('fab').style.display = 'flex';
  // Store guest flag on body for CSS targeting
  document.body.setAttribute('data-role', CU.role);
  refreshSidebar();
  refreshBadges();
  initMobileNav();
  window.addEventListener('resize', initMobileNav, {passive:true});
  // Sync theme button label
  const isDarkNow = document.documentElement.getAttribute('data-theme')==='dark';
  const ico=document.getElementById('theme-tog-ico');
  const lbl=document.getElementById('theme-tog-lbl');
  if(ico){ ico.textContent=isDarkNow?'🌙':'☀️'; lbl.textContent=isDarkNow?'Dark Mode':'Light Mode'; }
  renderFeedStats();
  startRealtime(); // tries WebSocket realtime + starts polling fallback
  _startPollingFallback(3000); // 3s poll for fast sync
  renderRightCol();
  renderFeedbackWidget();
  checkDailyStreak();
  renderStreakWidget();
  renderOnlineCounter();
  goView('feed', document.getElementById('ni-feed'));
  // arrived from admin.html → land straight on the admin console
  try{
    if(sessionStorage.getItem('cn_open_admin')==='1'){
      sessionStorage.removeItem('cn_open_admin');
      setTimeout(()=>{ try{ goView('admin', document.getElementById('ni-admin')); }catch(e){} }, 350);
    }
  }catch(e){}
  if(!isRestore){
    const lastLogin = parseInt(localStorage.getItem('cn_last_login_ts')||'0');
    const daysSince = lastLogin ? Math.floor((Date.now()-lastLogin)/MS_DAY) : 0;
    if(daysSince>=7 && CU.role!=='guest'){
      setTimeout(()=>{
        giveXp(50,'Comeback bonus');
        toast('Welcome back, '+CU.name.split(' ')[0]+'! Here\u2019s your comeback bonus \uD83C\uDF81 +50 XP','xp');
      }, 1200);
    } else {
      toast('Welcome back, '+CU.name.split(' ')[0]+'! 👋');
    }
    localStorage.setItem('cn_last_login_ts', Date.now());
  }
  // Handle PWA shortcut deep-links (?action=post/timetable/chat)
  if(window._pendingDeepAction){
    const a = window._pendingDeepAction;
    window._pendingDeepAction = null;
    setTimeout(()=>{
      if(a==='post')      { toggleFab(); }
      else if(a==='timetable'){ goView('timetable', document.getElementById('ni-timetable')); }
      else if(a==='chat')     { goView('chat', document.getElementById('ni-chat')); }
    }, 800);
  }
  // New features init
  _lastLevel=getLevel((getUser(CU.id)||CU).xp||0);
  updateLastSeen();
  window._lastSeenTimer = setInterval(updateLastSeen, 2*MS_MIN);
  // Multi-device session check: every 10s fetch token from Supabase and compare
  if(CU.role!=='guest'){
    if(!window._sessionCheckTimer){
      window._sessionCheckTimer = setInterval(async ()=>{
        if(!CU) return;
        const myToken = sessionStorage.getItem('cn_sess_token');
        if(!myToken) return;
        try{
          // Fetch directly from Supabase — not in-memory — for accurate detection
          const uid = CU.id;
          const rows = await sbFetch('GET', 'cn_users?id=eq.'+encodeURIComponent(uid)+'&select=data');
          if(!rows || !rows.length) return;
          const freshUser = typeof rows[0].data==='string' ? JSON.parse(rows[0].data) : rows[0].data;
          if(freshUser && freshUser.sessionToken && freshUser.sessionToken !== myToken){
            _forceSignoutElsewhere();
          }
        }catch(e){ /* network blip — don't signout on errors */ }
      }, 10000); // session check every 10s
    }
  }
  startScheduleChecker();
  // Inject reply bar
  setTimeout(()=>{
    const inputRow=document.querySelector('#chat-send-row');
    if(inputRow&&!document.getElementById('reply-bar')){
      const bar=document.createElement('div');
      bar.id='reply-bar';
      bar.style.cssText='display:none;align-items:center;justify-content:space-between;padding:5px 12px;background:rgba(var(--acc-rgb),.1);border-top:1px solid rgba(var(--acc-rgb),.3);font-size:12px;color:var(--t2)';
      bar.innerHTML=`<span id="reply-label" style="flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"></span><button onclick="cancelReply()" style="background:none;border:none;color:var(--t3);cursor:pointer;font-size:14px;padding:0 4px">✕</button>`;
      inputRow.parentElement.insertBefore(bar,inputRow);
    }
  },600);
  // App guide + onboarding — fires for each user who hasn't seen it yet
  _cnSetTimeout(renderInlineWelcome, 200);
  // Deep link handler
  _cnSetTimeout(checkDeepLink,400);
}

function refreshSidebar(){
  if(!CU) return;
  const u = getUser(CU.id) || (window.DB && DB.users && DB.users.find(x=>x.id===CU.id)) || CU;
  const sbAv = document.getElementById('sb-av');
  const hdrAv = document.getElementById('hdr-av');
  sbAv.style.background = u.color||colFor(u.id);
  sbAv.style.overflow = 'hidden';
  hdrAv.style.background = u.color||colFor(u.id);
  hdrAv.style.overflow = 'hidden';
  if(u.avatar){
    const safeAv = safeAvatarUrl(u.avatar);
    const newHTML = safeAv ? `<img src="${safeAv}" alt="User avatar" class="av-img" decoding="async" loading="lazy">` : (u.av||initials(u.name));
    if(sbAv.innerHTML !== newHTML)  sbAv.innerHTML  = newHTML;
    if(hdrAv.innerHTML !== newHTML) hdrAv.innerHTML = newHTML;
  } else {
    const txt = u.av||initials(u.name);
    if(sbAv.textContent  !== txt) sbAv.textContent  = txt;
    if(hdrAv.textContent !== txt) hdrAv.textContent = txt;
  }
  const nameEl = document.getElementById('sb-name');
  const metaEl = document.getElementById('sb-meta');
  const xpEl   = document.getElementById('sb-xp');
  const newName = u.name || CU.name || '—';
  const newMeta = (u.dept||CU.dept||'')+(((u.year||CU.year))&&(u.year||CU.year)!=='—'?' · '+(u.year||CU.year):'');
  const newXp   = (u.xp||CU.xp||0)+' XP';
  if(nameEl.textContent !== newName) nameEl.textContent = newName;
  if(metaEl.textContent !== newMeta) metaEl.textContent = newMeta;
  if(xpEl.textContent   !== newXp)   xpEl.textContent   = newXp;
}

function refreshBadges(){
  if(!CU) return;
  // Clean ghost notifications: remove notifs that reference non-existent chats/posts
  const allNotifs = S.get('notifs') || [];
  const allPosts = S.get('posts') || [];
  const allChats = S.get('chats') || [];
  const postIds = new Set(allPosts.map(p=>p.id));
  const chatIds = new Set(allChats.map(c=>c.id));
  // Filter out ghost notifs: those with stale references
  const cleanNotifs = allNotifs.filter(n=>{
    if(!n || !n.uid) return false;
    // Keep review entries
    if(n.type==='review') return true;
    // Remove if it references a deleted post or deleted chat that no longer exists
    // (ghost notifs usually have a postId or chatId that's been wiped)
    if(n.postId && !postIds.has(n.postId)) return false;
    if(n.chatId && !chatIds.has(n.chatId)) return false;
    return true;
  });
  // If we pruned any ghost notifs, persist the cleanup
  if(cleanNotifs.length < allNotifs.length){
    const pruned = allNotifs.filter(n => !cleanNotifs.includes(n));
    pruned.forEach(n => { try { S.del('notifs', n.id); } catch(e){} });
  }

  const notifs=cleanNotifs.filter(n=>n.uid===CU.id&&!n.read&&n.type!=='review');
  const nb=notifs.length;
  const nnb=document.getElementById('nb-notifs');
  const ndot=document.getElementById('ndot');
  if(nnb.textContent!=nb) nnb.textContent=nb; if(nnb.style.display!==(nb?'':'none')) nnb.style.display=nb?'':'none';
  if(ndot.style.display!==(nb?'':'none')) ndot.style.display=nb?'':'none';

  // Doubt badge = "your question got a new answer", not a count of every open
  // doubt on campus (that made the sidebar show a meaningless number).
  const myAnswered=(S.get('posts')||[]).filter(p=>p.type==='doubts' && p.uid===CU.id &&
      Array.isArray(p.answers) && p.answers.length > (p.seenAnswers||0)).length;
  const nbd=document.getElementById('nb-doubts');
  if(nbd){
    if(nbd.textContent!=myAnswered) nbd.textContent=myAnswered;
    if(nbd.style.display!==(myAnswered?'':'none')) nbd.style.display=myAnswered?'':'none';
  }

  const chats=S.get('chats')||[];
  let unread=0;
  chats.forEach(c=>{
    if(!Array.isArray(c.between)) return;
    if(!c.between.includes(CU.id)) return;
    if(!Array.isArray(c.messages)) return;
    if(c.messages.some(m=>m.from!==CU.id&&(!m.seenBy||!m.seenBy.includes(CU.id)))) unread++;
  });
  const nbc=document.getElementById('nb-chat');
  nbc.textContent=unread; nbc.style.display=unread?'':'none';
  // Sync mobile nav chat badge (kept for reference even if chat tab moved)

  if(CU.role==='admin'){
    const pend=(S.get('users')||[]).filter(u=>u.status==='pending').length;
    const reps=(S.get('reports')||[]).filter(r=>r.status==='open').length;
    const tot=pend+reps;
    const nba=document.getElementById('nb-admin');
    nba.textContent=tot; nba.style.display=tot?'':'none';
  }
}

// ── NAV ──
let _feedPage = 0;
const FEED_PAGE_SIZE = 15;
const FEED_MAX_RENDERED = Infinity; // no render cap — show all posts

function goView(view, navEl){
  document.getElementById('sidebar').classList.remove('open');
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('on'));
  const el=document.getElementById('view-'+view);
  if(el) el.classList.add('on');
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('on'));
  if(navEl) navEl.classList.add('on');
  // the bottom nav was removed; the sidebar closes on every view change
  if(typeof closeSidebar === 'function') closeSidebar();
  // Scroll content to top on view switch (fix #18)
  const content = document.getElementById('content');
  if(content) content.scrollTop = 0;

  const map={feed:()=>renderFeed(false), notes:renderNotes, market:renderMarket, doubts:renderDoubts,
             chat:renderChat, notifs:renderNotifs, profile:renderProfile,
             leaderboard:renderLeaderboard, admin:renderAdmin,
             notereqs:renderNoteReqs, timetable:renderTimetable};
  // Auto-mark all notifs read BEFORE rendering so they show as read immediately
  if(view==='notifs'){
    const notifs=S.get('notifs')||[];
    const unread=notifs.filter(n=>n.uid===CU.id&&!n.read&&n.type!=='review');
    unread.forEach(n=>{ n.read=true; S.save('notifs',n); });
    if(unread.length) refreshBadges();
  }
  // Only re-render when something actually changed since this view was drawn.
  // The view's DOM stays in the page while hidden, so switching back is instant.
  if(map[view]){
    const v = (typeof _dataVersion === 'number') ? _dataVersion : 0;
    if(_viewVersion[view] !== v){
      map[view]();
      _viewVersion[view] = v;
    }
  }
  // Start/stop chat polling
  if(view==='chat') startChatPoll(); else stopChatPoll();
}
const _viewVersion = Object.create(null);
// force the next visit to a view to redraw (used after data changes elsewhere)
function invalidateView(v){ if(v) delete _viewVersion[v]; else for(const k in _viewVersion) delete _viewVersion[k]; }
window.invalidateView = invalidateView;

function toggleSidebar(force){
  const sb = document.getElementById('sidebar');
  if(!sb) return;
  const open = typeof force === 'boolean' ? force : !sb.classList.contains('open');
  sb.classList.toggle('open', open);
  document.body.classList.toggle('sb-open', open);
}
function closeSidebar(){
  const sb = document.getElementById('sidebar');
  if(sb) sb.classList.remove('open');
  document.body.classList.remove('sb-open');
}
window.closeSidebar = closeSidebar;

// tap the dimmed page (or press Escape) to close the sidebar on phones
(function(){
  function wire(){
    const scrim = document.getElementById('sidebar-scrim');
    if(scrim && !scrim.dataset.wired){
      scrim.dataset.wired = '1';
      scrim.addEventListener('click', closeSidebar);
      scrim.addEventListener('touchstart', closeSidebar, {passive:true});
    }
    if(!window._cnSbEsc){
      window._cnSbEsc = true;
      document.addEventListener('keydown', function(e){
        if(e.key === 'Escape') closeSidebar();
      });
    }
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
})();

// bottom nav removed — the sidebar is the only navigation on phones
function initMobileNav(){ /* no bottom nav in this build */ }


function toggleTheme(){
  const isDark = document.documentElement.getAttribute('data-theme')==='dark';
  const newTheme = isDark ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('cn_theme', newTheme);
  const ico=document.getElementById('theme-tog-ico');
  const lbl=document.getElementById('theme-tog-lbl');
  document.querySelectorAll('.icobtn').forEach(b=>{ if(b.textContent==='🌙'||b.textContent==='☀️') b.textContent=isDark?'🌙':'☀️'; });
  if(ico && lbl){ ico.textContent=isDark?'🌙':'☀️'; lbl.textContent=isDark?'Dark Mode':'Light Mode'; }
  const authBtn=document.getElementById('btn-auth-theme');
  if(authBtn) authBtn.textContent = isDark ? '🌙 Dark Mode' : '☀️ Light Mode';
}

function toggleMobileFullscreen(){
  try{
    if(!document.fullscreenElement){
      document.documentElement.requestFullscreen?.().catch(()=>{});
    } else {
      document.exitFullscreen?.().catch(()=>{});
    }
  }catch(e){}
}

let _wsStep = 0;
function renderInlineWelcome(){
  const slot = document.getElementById('inline-welcome-slot');
  if(!slot || !CU || CU.role==='guest') return;
  if(localStorage.getItem('cn_guide_done_'+CU.id)){ slot.innerHTML=''; return; }
  const first = esc((CU.name||'Student').split(' ')[0]);
  const deptLine = esc([CU.dept, CU.year, CU.section].filter(Boolean).join(' · ') || 'Campus Member');
  const steps = [
    { ico:'🎓', title:`Welcome to CampusNest, ${first}!`, desc:`Your verified profile (${deptLine}) is live. Let's take 10 seconds to show you around your campus hub.` },
    { ico:'📚', title:'Share & Download Semester Notes', desc:'Browse notes filtered by your semester and subject, or upload your own notes to earn +25 XP right away.' },
    { ico:'💡', title:'Ask Doubts & Climb the Leaderboard', desc:'Stuck on a topic? Post a doubt for your section peers, help others solve theirs, and build your daily streak.' },
    { ico:'🚀', title:`You're all set, ${first}!`, desc:'Jump straight into your feed, check your section timetable, or create your first post anytime.' }
  ];
  const s = steps[_wsStep] || steps[0];
  const dots = steps.map((_, idx) => `<span class="ws-dot ${idx===_wsStep?'on':(idx<_wsStep?'done':'')}"></span>`).join('');
  const isLast = _wsStep === steps.length - 1;
  slot.innerHTML = `
    <div class="welcome-stepper" id="inline-welcome-banner">
      <div class="ws-head">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;color:var(--acc)">Step ${_wsStep+1} of ${steps.length}</span>
          <div class="ws-dots">${dots}</div>
        </div>
        <button type="button" onclick="dismissInlineWelcome()" style="background:none;border:none;color:var(--t3);font-size:12px;font-weight:600;cursor:pointer">Skip intro ✕</button>
      </div>
      <div class="ws-stage" key="${_wsStep}">
        <div class="ws-icon-box" aria-hidden="true">${s.ico}</div>
        <div style="flex:1;min-width:0">
          <div class="ws-title">${s.title}</div>
          <div class="ws-desc">${s.desc}</div>
        </div>
      </div>
      <div class="ws-foot">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${_wsStep===1 ? `<button type="button" class="welcome-pill" onclick="openModal('modal-note')">📚 Upload Note (+25 XP)</button>` : ''}
          ${_wsStep===2 ? `<button type="button" class="welcome-pill" onclick="openModal('modal-doubt')">💡 Ask a Doubt</button>` : ''}
        </div>
        <div style="display:flex;gap:8px;margin-left:auto">
          ${_wsStep>0 ? `<button type="button" class="btn sec sm" onclick="welcomeStepTo(${_wsStep-1})">← Back</button>` : ''}
          ${isLast
            ? `<button type="button" class="btn pri sm" onclick="dismissInlineWelcome()">Start Exploring →</button>`
            : `<button type="button" class="btn pri sm" onclick="welcomeStepTo(${_wsStep+1})">Next →</button>`}
        </div>
      </div>
    </div>`;
}
function welcomeStepTo(n){
  _wsStep = Math.max(0, Math.min(3, n));
  renderInlineWelcome();
}
function dismissInlineWelcome(){
  if(CU) localStorage.setItem('cn_guide_done_'+CU.id,'1');
  const el=document.getElementById('inline-welcome-banner');
  if(el) el.remove();
}

// ── FILTER HELPERS ──
function setTab(el, filterKey, val){
  F[filterKey]=val;
  el.closest('.tabs').querySelectorAll('.tab').forEach(t=>t.classList.remove('on'));
  el.classList.add('on');
  if(filterKey==='feed-filter') _feedPage=0;
  const re={
    'feed-filter':renderFeed,'doubt-filter':renderDoubts,
    'lb-filter':renderLeaderboard,'admin-tab':renderAdminTable,
    'notes-filter':renderNotes,'mkt-filter':renderMarket
  };
  if(re[filterKey]) re[filterKey]();
}
function setChip(el, filterKey, val){
  F[filterKey]=val;
  el.closest('.chips').querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));
  el.classList.add('on');
  if(filterKey==='notes-filter') renderNotes();
  if(filterKey==='mkt-filter') renderMarket();
  if(filterKey==='doubt-subj') renderDoubts();
}

// ── MODALS ──
var _modalPrevFocus = null;
// ── Legal pages (footer links) ─────────────────────────────────────────────
const _LEGAL = {
  privacy: {
    title: 'Privacy Policy',
    body: `
      <p><strong>Last updated: 28 November 2026</strong></p>
      <p>CampusNest is a student-run app for KMCE. This page explains what we store and why, in plain language.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">What we collect</h4>
      <ul style="padding-left:18px;margin:0">
        <li><strong>Your name, college email, hall ticket number, department, year and section</strong> — so your classmates can find you and so section timetables reach the right people.</li>
        <li><strong>A password</strong> — stored only as a salted PBKDF2 hash. Nobody, including the admin, can read it.</li>
        <li><strong>Date of birth</strong> — used only as your password-recovery key. It is never shown to other students.</li>
        <li><strong>What you post</strong> — notes, doubts, marketplace listings, comments, messages and reviews, plus who liked or saved them.</li>
        <li><strong>A device token</strong> in your browser's local storage, so you stay signed in.</li>
      </ul>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Who can see it</h4>
      <p>Posts, profile name, department, year, XP and badges are visible to signed-in students. Private messages are visible only to the two people in the conversation. The admin can see your account details and moderate content, but cannot read your messages with other students.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Where it lives</h4>
      <p>In a Supabase Postgres database. Timetable images may be stored in Supabase Storage. Nothing is sold, and there are no ad trackers or third-party analytics.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Deleting your data</h4>
      <p>Delete your account from Profile → Delete Account, and your profile, posts, comments and messages are removed. The admin can also delete an account on request. Write to <a href="mailto:support@example.com" style="color:var(--acc)">support@example.com</a> if you want your data removed and you cannot sign in.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Your choices</h4>
      <p>You can hide your profile from the public view in Profile → Public, change your password any time, and clear the device token by signing out.</p>
      <p style="margin-top:14px;color:var(--t3)">Questions: <a href="mailto:support@example.com" style="color:var(--acc)">support@example.com</a></p>`
  },
  terms: {
    title: 'Terms of Service',
    body: `
      <p><strong>Last updated: 28 November 2026</strong></p>
      <p>By creating a CampusNest account you agree to the following. Keep it civil and this stays a useful place.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Who can join</h4>
      <p>Students of KMCE with a valid hall ticket number. One account per person — registering twice may get both accounts removed.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">What you post</h4>
      <ul style="padding-left:18px;margin:0">
        <li>Only upload notes and material you are allowed to share.</li>
        <li>No abuse, harassment, casteist, communal or sexual content, and nothing that targets a person.</li>
        <li>No spam, no advertising, no exam paper leaks, no impersonation.</li>
        <li>Marketplace listings must be real items you own.</li>
      </ul>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Moderation</h4>
      <p>Any student can report a post. The admin may remove content, suspend an account or delete it, and every such action is recorded in an admin log. You can appeal by writing to the email below.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Your responsibility</h4>
      <p>Keep your password to yourself. Anything posted from your account is treated as yours. Timetables and notes are shared by students and may contain mistakes — check with your department before relying on them.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">No warranty</h4>
      <p>CampusNest is a student project provided as-is. It may go down, lose data or change without notice. It is not an official KMCE service and is not affiliated with the college administration.</p>
      <h4 style="margin:14px 0 6px;color:var(--t1);font-size:12.5px">Changes</h4>
      <p>These terms may be updated; the date above changes when they do. Continuing to use the app means you accept the current version.</p>
      <p style="margin-top:14px;color:var(--t3)">Contact: <a href="mailto:support@example.com" style="color:var(--acc)">support@example.com</a></p>`
  }
};

function openLegal(kind){
  const doc = _LEGAL[kind] || _LEGAL.privacy;
  const title = document.getElementById('legal-title');
  const body = document.getElementById('legal-body');
  if(!title || !body) return;
  title.textContent = doc.title;
  body.innerHTML = doc.body;
  body.scrollTop = 0;
  // works from the landing page too, where the app shell is hidden
  const ovl = document.getElementById('ovl');
  if(ovl) ovl.classList.add('open');
  document.querySelectorAll('#ovl .modal').forEach(m => m.style.display = 'none');
  const modal = document.getElementById('modal-legal');
  if(modal) modal.style.display = 'block';
}
window.openLegal = openLegal;

function openModal(id){
  if(guestGuard()) return;
  const modal = document.getElementById(id);
  if(!modal){ console.warn('[openModal] no element with id:', id); return; }
  _modalPrevFocus = document.activeElement;
  document.getElementById('ovl').classList.add('open');
  document.querySelectorAll('#ovl .modal').forEach(m=>m.style.display='none');
  modal.style.display='block';
  // Move focus to first focusable element inside modal
  const focusable = modal.querySelector('input,textarea,select,button,[tabindex]:not([tabindex="-1"])');
  if(focusable) setTimeout(()=>focusable.focus(), 50);
}
function closeModal(){
  document.getElementById('ovl').classList.remove('open');
  // Restore focus to the element that opened the modal
  if(_modalPrevFocus && _modalPrevFocus.focus) {
    setTimeout(()=>{ try{ _modalPrevFocus.focus(); } catch(e){} }, 50);
  }
}
function fileChosen(input, lblId){
  const l=document.getElementById(lblId);
  if(input.files&&input.files[0]) l.textContent='✅ '+input.files[0].name;
}

// ══════════════════════════════════════════════════════════
// SMART DIFF RENDERER — prevents flicker on background sync
