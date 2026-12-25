/* feature modules: notifications, QR referral, lucky wheel
   Split out of the original 10-features.js so a phone doesn't have to parse
   one 210 KB file before the first screen paints. */

(function runWhenReady() {
  function _init() {
// ── Base renderNotifs implementation (was missing — only patches existed) ──
window.renderNotifs = function(){
  if(!window.CU) return;
  const notifs = (window.S && window.S.get('notifs')) || [];
  const mine = notifs.filter(n => n.uid === window.CU.id && n.type !== 'review')
    .sort((a,b) => (b.time||0) - (a.time||0));

  const listEl  = document.getElementById('notifs-list');
  const countEl = document.getElementById('notifs-count');
  if(!listEl) return;

  if(!mine.length){
    listEl.innerHTML = (typeof richEmptyState === 'function')
      ? richEmptyState('notifs')
      : '<div class="empty" style="padding:48px 24px"><div style="font-size:48px">🔔</div><p style="font-size:14px;font-weight:600;margin-top:12px;color:var(--t2)">You\'re all caught up!</p></div>';
    if(countEl) countEl.textContent = '';
    return;
  }

  const unread = mine.filter(n => !n.read).length;
  if(countEl) countEl.textContent = unread ? `${unread} unread` : `${mine.length} notification${mine.length!==1?'s':''}`;

  listEl.innerHTML = mine.map(n => {
    const timeStr = n.time ? new Date(n.time).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : '';
    const unreadDot = !n.read ? `<span style="width:8px;height:8px;border-radius:50%;background:var(--acc);flex-shrink:0;box-shadow:0 0 6px var(--acc)" aria-label="unread"></span>` : '';
    const bg = n.bg || 'rgba(255,255,255,0.06)';
    return `<div class="nr" data-nid="${n.id||''}" role="listitem"
      style="display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border);cursor:pointer;background:${!n.read?'rgba(var(--acc-rgb),0.05)':'transparent'};transition:background .2s"
      onclick="(function(){ if(typeof readNotif==='function') readNotif('${n.id||''}'); })()">
      <div style="width:38px;height:38px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0">${n.ico||'🔔'}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;color:var(--t1);line-height:1.45">${(typeof safeNotifHtml==='function'?safeNotifHtml(n.txt):String(n.txt||''))}</div>
        ${timeStr?`<div style="font-size:11px;color:var(--t3);margin-top:4px;font-family:'Inter',system-ui,sans-serif">${timeStr}</div>`:''}
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        ${unreadDot}
        <button onclick="event.stopPropagation();if(typeof deleteNotif==='function') deleteNotif('${n.id||''}');"
          style="background:none;border:none;color:var(--t3);font-size:16px;cursor:pointer;padding:2px 4px;border-radius:6px;line-height:1"
          title="Dismiss" aria-label="Dismiss notification">×</button>
      </div>
    </div>`;
  }).join('');

  setTimeout(function(){ if(typeof attachSwipeToDismiss==='function') attachSwipeToDismiss(); }, 100);
};

// Tag notif rows with their IDs for swipe dismiss
const _notifsObs = new MutationObserver(()=>{ 
  document.querySelectorAll('#notifs-list .nr:not([data-nid])').forEach((row,i)=>{
    const notifs = S.get('notifs')||[];
    if(notifs[i]) row.dataset.nid = notifs[i].id;
  });
  attachSwipeToDismiss();
});
const notifsListEl = document.getElementById('notifs-list');
if(notifsListEl) _notifsObs.observe(notifsListEl, {childList:true});

// ══════════════════════════════════════════════════
// Post-init: wire all features once app is ready
// ══════════════════════════════════════════════════
window.addEventListener('load', ()=>{
  setTimeout(()=>{
    if(typeof window.wireCharCounters === "function") window.wireCharCounters();
    attachSwipeToDismiss();
    renderTimetable();
  }, 800);
});

// ══════════════════════════════════════════════════
// FEATURE 1 — LOGIN ACTIVITY LOG
// ══════════════════════════════════════════════════
function recordLoginActivity(uid){
  if(!uid) return;
  const key = 'cn_login_log_' + uid;
  let log = [];
  try { log = JSON.parse(localStorage.getItem(key)||'[]'); } catch(e){}
  const entry = {
    time: Date.now(),
    ua: navigator.userAgent,
    device: /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
    browser: (()=>{
      const ua = navigator.userAgent;
      if(ua.includes('Chrome') && !ua.includes('Edg')) return 'Chrome';
      if(ua.includes('Firefox')) return 'Firefox';
      if(ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
      if(ua.includes('Edg')) return 'Edge';
      return 'Browser';
    })()
  };
  log.unshift(entry);
  log = log.slice(0,10); // keep last 10
  localStorage.setItem(key, JSON.stringify(log));
}
window.recordLoginActivity = recordLoginActivity;

function getLoginActivity(uid){
  try {
    return JSON.parse(localStorage.getItem('cn_login_log_'+(uid||''))||'[]');
  } catch(e){ return []; }
}

function renderLoginActivitySection(){
  if(!CU || CU.role==='guest') return '';
  const log = getLoginActivity(CU.id);
  if(!log.length) return '';
  const rows = log.slice(0,5).map((e,i)=>`
    <div style="display:flex;align-items:center;gap:10px;padding:8px 14px;${i<log.length-1?'border-bottom:1px solid var(--border)':''}">
      <div style="font-size:18px;flex-shrink:0">${e.device==='Mobile'?'📱':'💻'}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:12.5px;font-weight:600">${e.browser} on ${e.device}</div>
        <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${new Date(e.time).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</div>
      </div>
      ${i===0?'<span style="font-size:10px;background:rgba(var(--grn-rgb),.12);color:var(--grn);padding:2px 7px;border-radius:99px;font-weight:700;flex-shrink:0">Current</span>':''}
    </div>`).join('');

  return `<div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px">
    <div style="font-size:12.5px;font-weight:700;margin-bottom:10px">🔐 Recent login activity</div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r);overflow:hidden">
      ${rows}
    </div>
    <div style="font-size:11px;color:var(--t3);margin-top:6px">Only stored on this device · last 5 sessions shown</div>
  </div>`;
}
window.renderLoginActivitySection = renderLoginActivitySection;

// ══════════════════════════════════════════════════
// FEATURES 23 & 24 — APP SETTINGS PANEL
// (Accent colour + Haptic intensity)
// ══════════════════════════════════════════════════
function renderAppSettingsSection(){
  if(!CU || CU.role==='guest') return '';
  const currentAccent = localStorage.getItem('cn_accent') || 'purple';
  const currentHaptic = localStorage.getItem('cn_haptic') || 'light';

  const accentBtns = Object.entries(window.ACCENT_COLOURS||{
    purple:{acc:'#6A4DFF',name:'Violet'},
    teal:{acc:'#00c9a7',name:'Teal'},
    coral:{acc:'#ff6b6b',name:'Coral'},
    gold:{acc:'#f5a623',name:'Gold'}
  }).map(([key,c])=>`
    <button onclick="applyAccent('${key}');this.closest('.app-settings-section').querySelectorAll('.acc-btn').forEach(b=>b.style.outline='none');this.style.outline='3px solid '+this.dataset.col;localStorage.setItem('cn_accent','${key}');toast('Theme changed to ${c.name||key} ✓')"
      class="acc-btn"
      data-col="${c.acc}"
      title="${c.name||key}"
      style="width:30px;height:30px;border-radius:50%;background:${c.acc};border:none;cursor:pointer;transition:transform .18s;${currentAccent===key?'outline:3px solid '+c.acc+';outline-offset:2px':''};"
      onmouseover="this.style.transform='scale(1.15)'" onmouseout="this.style.transform='scale(1)'">
    </button>`).join('');

  const hapticOpts = [
    {v:'off',   label:'Off',    desc:'No vibration'},
    {v:'light', label:'Light',  desc:'Subtle taps'},
    {v:'strong',label:'Strong', desc:'Full intensity'},
  ].map(h=>`
    <button onclick="event.stopImmediatePropagation();localStorage.setItem('cn_haptic','${h.v}');this.closest('.haptic-group').querySelectorAll('button').forEach(b=>{b.style.background='var(--bg2)';b.style.borderColor='var(--border)';b.style.color='var(--t2)'});this.style.background='rgba(var(--acc-rgb),.15)';this.style.borderColor='var(--acc)';this.style.color='var(--acc)';if('${h.v}'!=='off'&&navigator.vibrate)navigator.vibrate('${h.v}'==='strong'?[20,40,20]:[10,20,10]);toast('Haptic set to ${h.label}')"
      style="flex:1;padding:7px 6px;background:${currentHaptic===h.v?'rgba(var(--acc-rgb),.15)':'var(--bg2)'};border:1px solid ${currentHaptic===h.v?'var(--acc)':'var(--border)'};border-radius:var(--rs);font-size:11.5px;font-weight:600;color:${currentHaptic===h.v?'var(--acc)':'var(--t2)'};cursor:pointer;transition:all .2s;text-align:center">
      <div>${h.label}</div><div style="font-size:10px;opacity:.7;font-weight:400">${h.desc}</div>
    </button>`).join('');

  return `<div class="app-settings-section" style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px">
    <div style="font-size:12.5px;font-weight:700;margin-bottom:12px">⚙️ App preferences</div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r);overflow:hidden">
                            
      <div style="padding:13px 16px;border-bottom:1px solid var(--border)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
          <div>
            <div style="font-size:12.5px;font-weight:600">App accent colour</div>
            <div style="font-size:11px;color:var(--t3);margin-top:1px">Changes the icon &amp; theme colour</div>
          </div>
        </div>
        <div style="display:flex;gap:10px;align-items:center">${accentBtns}</div>
      </div>
                               
      <div style="padding:13px 16px">
        <div style="margin-bottom:10px">
          <div style="font-size:12.5px;font-weight:600">Vibration / haptic</div>
          <div style="font-size:11px;color:var(--t3);margin-top:1px">Controls button tap feedback on mobile</div>
        </div>
        <div class="haptic-group" style="display:flex;gap:6px">${hapticOpts}</div>
      </div>
    </div>
  </div>`;
}
window.renderAppSettingsSection = renderAppSettingsSection;

// Also patch to handle referral (feat 3) in doRegister
(function(){
  const _orig = window.doRegister;
  window.doRegister = async function(){
    // Store referral code before calling original
    window._pendingReferral = (document.getElementById('r-referral')?.value||'').trim().toUpperCase();
    await _orig.call(this);
  };
})();

// ══════════════════════════════════════════════════
// FEAT 2 — PIN LOCK (with security question for forgot PIN)
// ══════════════════════════════════════════════════
let _pinBuffer = '';
let _pinMode   = 'unlock'; // 'unlock' | 'set' | 'confirm'
let _pinNew    = '';

const PIN_QUESTIONS = [
  "What is your favourite food?",
  "What is your mother's first name?",
  "What was the name of your first school?",
  "What is your favourite movie?",
  "What city were you born in?",
  "What is your pet's name?",
];

function _pinKey(uid)  { return 'cn_pin_' + uid; }
function _pinSQKey(uid){ return 'cn_pin_sq_' + uid; }

function initPinLock(){
  if(!CU || CU.role==='guest') return;
  const storedPin = localStorage.getItem(_pinKey(CU.id));
  if(!storedPin) return;
  if(!sessionStorage.getItem('cn_pin_unlocked')){
    showPinLock();
  }
}
window.initPinLock = initPinLock;

function showPinLock(){
  _pinBuffer=''; _pinMode='unlock';
  const scr = document.getElementById('pin-lock-screen');
  if(!scr) return;
  document.getElementById('pin-sq-panel')?.remove();
  document.getElementById('pin-forgot-panel')?.remove();
  scr.style.display='flex'; scr.style.opacity='1';
  const kp = document.getElementById('pin-keypad');
  if(kp) kp.style.display='grid';
  updatePinDots();
  document.getElementById('pin-prompt').textContent='Enter your PIN';
  document.getElementById('pin-prompt').style.color='';
}

function pinKey(k){
  if(k===''){ return; }
  if(k==='⌫'){ _pinBuffer=_pinBuffer.slice(0,-1); updatePinDots(); return; }
  if(_pinBuffer.length>=4) return;
  _pinBuffer += k;
  updatePinDots();
  if(typeof haptic==='function') haptic([6]);
  if(_pinBuffer.length===4) setTimeout(checkPin, 120);
}
window.pinKey = pinKey;

function updatePinDots(){
  document.querySelectorAll('.pin-dot').forEach((dot,i)=>{
    dot.style.background = i<_pinBuffer.length ? 'var(--acc)' : 'var(--border)';
    dot.style.transform  = i<_pinBuffer.length ? 'scale(1.2)' : 'scale(1)';
    dot.style.transition = 'all .15s';
    dot.style.width='14px'; dot.style.height='14px'; dot.style.borderRadius='50%';
  });
}

function checkPin(){
  const stored = localStorage.getItem(_pinKey(CU.id));
  if(_pinMode==='unlock'){
    if(_pinBuffer===stored){
      sessionStorage.setItem('cn_pin_unlocked','1');
      const scr=document.getElementById('pin-lock-screen');
      if(scr){ scr.style.opacity='0'; scr.style.transition='opacity .3s'; setTimeout(()=>{ scr.style.display='none'; scr.style.opacity='1'; },320); }
      if(typeof haptic==='function') haptic([6,20,6]);
    } else {
      if(typeof haptic==='function') haptic([10,40,10,40,10]);
      document.getElementById('pin-prompt').textContent='Wrong PIN — try again';
      document.getElementById('pin-prompt').style.color='var(--acc3)';
      setTimeout(()=>{ _pinBuffer=''; updatePinDots(); document.getElementById('pin-prompt').textContent='Enter your PIN'; document.getElementById('pin-prompt').style.color=''; },700);
    }
  } else if(_pinMode==='set'){
    _pinNew=_pinBuffer; _pinBuffer=''; _pinMode='confirm';
    document.getElementById('pin-prompt').textContent='Confirm your PIN'; updatePinDots();
  } else if(_pinMode==='confirm'){
    if(_pinBuffer===_pinNew){
      // Confirmed — now ask security question before saving
      _pinBuffer=''; updatePinDots();
      const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='none';
      showSecurityQuestionSetup();
    } else {
      if(typeof haptic==='function') haptic([10,40,10]);
      document.getElementById('pin-prompt').textContent="PINs don't match — start again";
      setTimeout(()=>{ _pinBuffer=''; _pinNew=''; _pinMode='set'; document.getElementById('pin-prompt').textContent='Choose a 4-digit PIN'; updatePinDots(); },800);
    }
  }
}

function showSecurityQuestionSetup(){
  const scr=document.getElementById('pin-lock-screen'); if(!scr) return;
  document.getElementById('pin-prompt').textContent='Set a recovery question';
  document.getElementById('pin-sq-panel')?.remove();
  const panel=document.createElement('div');
  panel.id='pin-sq-panel';
  panel.style.cssText='background:var(--card);border:1px solid var(--border);border-radius:16px;padding:18px;width:min(320px,90vw);animation:spinIn .3s cubic-bezier(.34,1.56,.64,1)';
  panel.innerHTML=`
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;color:var(--t1)">🔐 Recovery Question</div>
    <div style="font-size:11.5px;color:var(--t2);margin-bottom:12px;line-height:1.5">You'll answer this if you forget your PIN.</div>
    <label style="font-size:10.5px;font-weight:600;color:var(--t3);text-transform:uppercase;letter-spacing:1.2px;display:block;margin-bottom:6px">Question</label>
    <select id="pin-sq-select" style="width:100%;padding:9px 12px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg2);color:var(--t1);font-size:12.5px;font-family:inherit;margin-bottom:12px">
      ${PIN_QUESTIONS.map(q=>`<option value="${q}">${q}</option>`).join('')}
    </select>
    <label style="font-size:10.5px;font-weight:600;color:var(--t3);text-transform:uppercase;letter-spacing:1.2px;display:block;margin-bottom:6px">Your Answer</label>
    <input id="pin-sq-answer" type="text" placeholder="e.g. Pizza" style="width:100%;padding:9px 12px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg2);color:var(--t1);font-size:13px;font-family:inherit;outline:none;margin-bottom:12px" autocomplete="off" aria-label="Security question answer">
    <div id="pin-sq-err" style="font-size:12px;color:var(--acc3);margin-bottom:8px;display:none"></div>
    <button onclick="savePinWithQuestion()" style="width:100%;padding:11px;border-radius:12px;border:none;background:var(--acc);color:#fff;font-size:14px;font-weight:800;cursor:pointer">Save PIN →</button>`;
  scr.appendChild(panel);
  setTimeout(()=>document.getElementById('pin-sq-answer')?.focus(), 100);
}

window.savePinWithQuestion = function(){
  const q=(document.getElementById('pin-sq-select')?.value||'').trim();
  const a=(document.getElementById('pin-sq-answer')?.value||'').trim().toLowerCase();
  const errEl=document.getElementById('pin-sq-err');
  if(!a||a.length<2){ errEl.textContent='Please enter an answer (min 2 chars)'; errEl.style.display='block'; return; }
  localStorage.setItem(_pinKey(CU.id), _pinNew);
  localStorage.setItem(_pinSQKey(CU.id), JSON.stringify({q,a}));
  sessionStorage.setItem('cn_pin_unlocked','1');
  _pinNew='';
  document.getElementById('pin-sq-panel')?.remove();
  const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='grid';
  document.getElementById('pin-lock-screen').style.display='none';
  if(typeof toast==='function') toast('PIN set! 🔐 App locks on next visit.','xp');
  if(typeof haptic==='function') haptic([6,20,6]);
  if(typeof renderProfile==='function') renderProfile();
};

function pinLockForgot(){
  const scr=document.getElementById('pin-lock-screen'); if(!scr) return;
  const sqData=JSON.parse(localStorage.getItem(_pinSQKey(CU.id))||'null');
  if(!sqData){
    if(typeof toast==='function') toast('No recovery question set. Signing out…','info');
    setTimeout(()=>{ if(typeof logout==='function') logout(); },1200);
    return;
  }
  const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='none';
  document.getElementById('pin-prompt').textContent='Answer your recovery question';
  document.getElementById('pin-forgot-panel')?.remove();
  const panel=document.createElement('div');
  panel.id='pin-forgot-panel';
  panel.style.cssText='background:var(--card);border:1px solid var(--border);border-radius:16px;padding:18px;width:min(320px,90vw);animation:spinIn .3s cubic-bezier(.34,1.56,.64,1)';
  panel.innerHTML=`
    <div style="font-size:13px;font-weight:700;margin-bottom:10px;color:var(--t1)">🔑 Forgot PIN</div>
    <div style="background:var(--bg2);border-radius:var(--rs);padding:10px 13px;font-size:13px;font-weight:600;color:var(--t1);margin-bottom:12px">${sqData.q}</div>
    <input id="pin-forgot-answer" type="text" placeholder="Your answer…" style="width:100%;padding:9px 12px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg2);color:var(--t1);font-size:13px;font-family:inherit;outline:none;margin-bottom:10px" autocomplete="off" aria-label="Security question answer">
    <div id="pin-forgot-err" style="font-size:12px;color:var(--acc3);margin-bottom:8px;display:none"></div>
    <div style="display:flex;gap:8px">
      <button onclick="cancelForgotPin()" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--border);background:none;color:var(--t2);font-size:13px;font-weight:700;cursor:pointer">← Back</button>
      <button onclick="verifyForgotPinAnswer()" style="flex:2;padding:10px;border-radius:10px;border:none;background:var(--acc);color:#fff;font-size:13px;font-weight:800;cursor:pointer">Verify →</button>
    </div>`;
  scr.appendChild(panel);
  setTimeout(()=>document.getElementById('pin-forgot-answer')?.focus(),100);
}
window.pinLockForgot = pinLockForgot;

window.cancelForgotPin = function(){
  document.getElementById('pin-forgot-panel')?.remove();
  const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='grid';
  document.getElementById('pin-prompt').textContent='Enter your PIN';
  document.getElementById('pin-prompt').style.color='';
  _pinBuffer=''; updatePinDots();
};

window.verifyForgotPinAnswer = function(){
  const sqData=JSON.parse(localStorage.getItem(_pinSQKey(CU.id))||'null');
  const entered=(document.getElementById('pin-forgot-answer')?.value||'').trim().toLowerCase();
  const errEl=document.getElementById('pin-forgot-err');
  if(!entered){ errEl.textContent='Please enter your answer'; errEl.style.display='block'; return; }
  if(entered===sqData?.a){
    document.getElementById('pin-forgot-panel')?.remove();
    localStorage.removeItem(_pinKey(CU.id));
    localStorage.removeItem(_pinSQKey(CU.id));
    _pinBuffer=''; _pinNew=''; _pinMode='set';
    const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='grid';
    document.getElementById('pin-prompt').textContent='Set a new PIN';
    document.getElementById('pin-prompt').style.color='var(--grn)';
    updatePinDots();
    if(typeof haptic==='function') haptic([6,20,6]);
  } else {
    errEl.textContent='Wrong answer — try again';
    errEl.style.display='block';
    if(typeof haptic==='function') haptic([10,40,10]);
    const inp=document.getElementById('pin-forgot-answer');
    if(inp){ inp.value=''; inp.focus(); }
  }
};

function setupPin(){
  _pinBuffer=''; _pinMode='set'; _pinNew='';
  const scr=document.getElementById('pin-lock-screen'); if(!scr) return;
  document.getElementById('pin-sq-panel')?.remove();
  document.getElementById('pin-forgot-panel')?.remove();
  const kp=document.getElementById('pin-keypad'); if(kp) kp.style.display='grid';
  scr.style.display='flex'; scr.style.opacity='1';
  updatePinDots();
  document.getElementById('pin-prompt').textContent='Choose a 4-digit PIN';
  document.getElementById('pin-prompt').style.color='';
}
function removePin(){
  localStorage.removeItem(_pinKey(CU?.id||''));
  localStorage.removeItem(_pinSQKey(CU?.id||''));
  if(typeof toast==='function') toast('PIN removed','info');
  if(typeof renderProfile==='function') renderProfile();
}
window.setupPin=setupPin; window.removePin=removePin;

// Add PIN section to profile settings (inject after login activity section)
(function(){
  const _orig = window.renderLoginActivitySection;
  if(_orig) window.renderLoginActivitySection = function(){
    const base = _orig.call(this);
    const hasPin = !!localStorage.getItem('cn_pin_'+(CU?.id||''));
    const pinSection = `<div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px">
      <div style="font-size:12.5px;font-weight:700;margin-bottom:10px">🔐 App PIN lock</div>
      <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r);overflow:hidden">
        <div style="padding:13px 16px;display:flex;align-items:center;justify-content:space-between">
          <div>
            <div style="font-size:12.5px;font-weight:600">${hasPin?'PIN lock enabled':'Set a PIN lock'}</div>
            <div style="font-size:11px;color:var(--t3);margin-top:1px">${hasPin?'App locks on next visit':'Protect the app with a 4-digit PIN'}</div>
          </div>
          ${hasPin
            ? `<button class="btn red sm" onclick="removePin()">Remove PIN</button>`
            : `<button class="btn pri sm" onclick="setupPin()">Set PIN</button>`}
        </div>
      </div>
    </div>`;
    return (base||'') + pinSection;
  };
})();

// Call initPinLock after launchApp restores session
(function(){
  const _orig = window.launchApp;
  if(_orig) window.launchApp = function(isRestore){
    _orig.call(this, isRestore);
    // Show PIN lock on every app launch (both fresh login and session restore)
    _cnSetTimeout(initPinLock, 300);
  };
})();

// ══════════════════════════════════════════════════
// FEAT 3 — REFERRAL SYSTEM
// ══════════════════════════════════════════════════
// Generate referral code from user ID
function getReferralCode(uid){ return (uid||'').slice(-6).toUpperCase(); }

// Apply referral bonus after registration
(function(){
  const _origLaunch = window.launchApp;
  if(_origLaunch) window.launchApp = function(isRestore){
    _origLaunch.call(this, isRestore);
    if(!isRestore && window._pendingReferral && CU && CU.role!=='guest'){
      const code = window._pendingReferral;
      delete window._pendingReferral;
      // Find the user whose referral code matches
      const users = S.get('users')||[];
      const referrer = users.find(u=> getReferralCode(u.id)===code && u.id!==CU.id);
      if(referrer){
        // Give XP to new user
        setTimeout(()=>{ giveXp(20,'Referral bonus'); toast('🎉 Referral bonus! +20 XP for joining with a code.','xp'); }, 1500);
        // Give XP to referrer
        const ri = users.findIndex(u=>u.id===referrer.id);
        if(ri>=0){
          users[ri].xp  = (users[ri].xp||0)+20;
          users[ri].weeklyXp = (users[ri].weeklyXp||0)+20;
          S.save('users',users[ri]);
          pushNotif(referrer.id,'🎁','#f0e8ff',`<strong>${esc(CU.name)}</strong> joined using your referral code! +20 XP`);
        }
      } else if(code){
        toast('Referral code not found — no bonus applied','info');
      }
    }
  };
})();

// Show referral code on profile
(function(){
  const _orig = window.renderProfile;
  if(_orig) window.renderProfile = function(){
    _orig.call(this);
    // Inject referral code section after stats
    const code = getReferralCode(CU?.id||'');
    const existing = document.getElementById('referral-section');
    if(!existing){
      const container = document.querySelector('#view-profile .content-inner, #profile-content');
      if(container){
        const div = document.createElement('div');
        div.id = 'referral-section';
        div.style.cssText = 'border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px';
        div.innerHTML = `<div style="font-size:12.5px;font-weight:700;margin-bottom:10px">🔗 Your referral code</div>
          <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:13px 16px;display:flex;align-items:center;gap:12px">
            <div style="flex:1">
              <div style="font-size:20px;font-weight:800;font-family:'Inter',system-ui,sans-serif;letter-spacing:4px;color:var(--acc)">${code}</div>
              <div style="font-size:11px;color:var(--t3);margin-top:3px">Friends who register with this code get +20 XP — so do you</div>
            </div>
            <button class="btn sec sm" onclick="showReferralQR()" style="margin-right:6px">📲 QR</button><button class="btn sec sm" onclick="navigator.clipboard.writeText('${code}');toast('Referral code copied! 🔗','ok')">Copy</button>
          </div>`;
        container.appendChild(div);
      }
    }
  };
})();

// ══════════════════════════════════════════════════
// FEAT 17 — FREE GIVEAWAY in submitItem
// ══════════════════════════════════════════════════
(function(){
  const _orig = window.submitItem;
  if(_orig) window.submitItem = function(){
    const type = document.getElementById('im-type')?.value;
    if(type==='giveaway'){
      // Bypass price requirement for giveaways
      const name=document.getElementById('im-name').value.trim();
      const cat =document.getElementById('im-cat').value;
      const cond=document.getElementById('im-cond').value;
      const loc =document.getElementById('im-loc').value.trim();
      const desc=document.getElementById('im-desc').value.trim();
      if(!name){ toast('Enter item name','err'); return; }
      const CAT_EMOJI={Books:'📖',Electronics:'⚡','Lab Equipment':'🧪',Sports:'🏀',Stationery:'✏️'};
      S.push('posts',{id:genId('p'),uid:CU.id,type:'market',title:name,body:desc||name,tags:[cat,'giveaway'],time:Date.now(),likes:[],comments:[],itemName:name,cat,cond,retIn:'No return needed',loc,status:'available',emoji:'🎁',listingType:'giveaway',price:'Free'});
      giveXp(XP.ITEM,'Giveaway listed');
      closeModal();
      document.getElementById('im-name').value=''; document.getElementById('im-desc').value='';
      renderMarket(); renderFeed(); renderFeedStats();
      toast('Giveaway listed! 🎁 Giving back to campus.','xp');
      return;
    }
    _orig.call(this);
  };
})();

// ══════════════════════════════════════════════════
// FEAT 18 — DIGITAL LEND RECEIPT
// ══════════════════════════════════════════════════
function showLendReceipt(pid, borrowerId){
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  const lender=getUser(p.uid); const borrower=getUser(borrowerId)||CU;
  const now=new Date();
  const dateStr=now.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
  const returnDate=new Date(now.getTime()+(p.retIn==='1 week'?7:p.retIn==='2 weeks'?14:p.retIn==='1 month'?30:7)*MS_DAY);
  const returnStr=returnDate.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});

  const ovl=document.createElement('div');
  ovl.className='ovl'; ovl.style.cssText='display:flex;z-index:9996';
  ovl.innerHTML=`<div class="modal" style="max-width:380px;padding:0;overflow:hidden" onclick="event.stopPropagation()">
    <div style="background:linear-gradient(135deg,var(--acc),var(--acc2));padding:20px 22px 16px">
      <div style="font-size:13px;color:rgba(255,255,255,.8);margin-bottom:2px">CampusNest · Lend Receipt</div>
      <div style="font-size:20px;font-weight:800;color:#fff">${esc(p.itemName||p.title)}</div>
    </div>
    <div id="lend-receipt-body" style="padding:18px 22px">
      <div style="display:grid;gap:12px;margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:10px">
          <span style="font-size:11.5px;color:var(--t3)">Lent by</span>
          <span style="font-size:12.5px;font-weight:700">${esc(lender?.name||'?')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:10px">
          <span style="font-size:11.5px;color:var(--t3)">Borrowed by</span>
          <span style="font-size:12.5px;font-weight:700">${esc(borrower?.name||'?')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:10px">
          <span style="font-size:11.5px;color:var(--t3)">Condition</span>
          <span style="font-size:12.5px;font-weight:700">${esc(p.cond||'Good')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:10px">
          <span style="font-size:11.5px;color:var(--t3)">Date borrowed</span>
          <span style="font-size:12.5px;font-weight:700">${dateStr}</span>
        </div>
        <div style="display:flex;justify-content:space-between">
          <span style="font-size:11.5px;color:var(--t3)">Return by</span>
          <span style="font-size:12.5px;font-weight:700;color:var(--acc)">${returnStr}</span>
        </div>
      </div>
      <div style="background:var(--bg2);border-radius:var(--rs);padding:10px 12px;font-size:11.5px;color:var(--t2);margin-bottom:16px;line-height:1.6">
        📋 Both parties agree to return the item in the same condition by the date above.
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn sec" style="flex:1" onclick="this.closest('.ovl').remove()">Close</button>
        <button class="btn pri" style="flex:1" onclick="shareReceipt('${pid}','${borrowerId}')">📤 Share Receipt</button>
      </div>
    </div>
  </div>`;
  ovl.addEventListener('click',e=>{ if(e.target===ovl) ovl.remove(); });
  document.body.appendChild(ovl);
  haptic([6,20,6]);
}
function shareReceipt(pid, borrowerId){
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  const borrower=getUser(borrowerId)||CU;
  const text=`CampusNest Lend Receipt\nItem: ${p.itemName||p.title}\nBorrowed by: ${borrower?.name||'?'}\nDate: ${new Date().toLocaleDateString('en-IN')}\nReturn by: ${p.retIn}\n\nShared via CampusNest`;
  if(navigator.share){ navigator.share({title:'Lend Receipt',text}); }
  else { navigator.clipboard.writeText(text); toast('Receipt copied to clipboard!','ok'); }
}
window.showLendReceipt=showLendReceipt;
window.shareReceipt=shareReceipt;

// Show receipt button after borrow confirmed
(function(){
  const _orig = window.submitBorrow;
  if(_orig) window.submitBorrow = function(){
    const pid = window.pendingBorrowId;
    _orig.call(this);
    if(pid) setTimeout(()=>showLendReceipt(pid, CU.id), 600);
  };
})();

// ══════════════════════════════════════════════════
// FEAT 21 — PDF FILE SHARING IN CHAT
// ══════════════════════════════════════════════════
function sendFileMsg(input){
  if(guestGuard()) return;
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB2){ toast('File too large. Max 2MB.','err'); return; }
  if(!activeChat){ toast('Select a conversation first','err'); return; }
  const reader=new FileReader();
  reader.onload=e=>{
    const chats=S.get('chats')||[];
    const c=chats.find(x=>x.id===activeChat); if(!c) return;
    c.messages.push({from:CU.id,fileData:e.target.result,fileName:file.name,fileType:file.type,time:Date.now()});
    S.save('chats',c);
    const othId=c.isGroup?null:c.between.find(id=>id!==CU.id);
    if(othId) pushNotif(othId,'📄','#e8f0ff',`<strong>${esc(CU.name)}</strong> sent you a file: ${esc(file.name)}`);
    input.value='';
    renderChatMsgs(); renderChat();
    toast('File sent! 📄','ok');
  };
  reader.readAsDataURL(file);
}
window.sendFileMsg=sendFileMsg;

// Patch renderChatMsgs to render file messages
(function(){
  const _orig = window.renderChatMsgs;
  if(_orig) window.renderChatMsgs = function(){
    _orig.call(this);
    // Re-render any file message bubbles (they show as plain text otherwise)
    // Already handled inline — patch msgContent in renderChatMsgs instead:
  };
  // Patch the msgContent logic by overriding the entire function
  window.renderChatMsgs = function(){
    if(!activeChat) return;
    const chats=S.get('chats')||[];
    const c=chats.find(x=>x.id===activeChat); if(!c) return;
    if(!c.messages) return;
    let changed=false;
    c.messages.forEach(m=>{
      if(m.from!==CU.id){ if(!m.seenBy)m.seenBy=[]; if(!m.seenBy.includes(CU.id)){m.seenBy.push(CU.id);changed=true;} }
    });
    if(changed){ S.save('chats',c); refreshBadges(); }
    const el=document.getElementById('chat-msgs');
    if(!el) return;
    el.innerHTML=c.messages.map((m,i)=>{
      const seen=m.from===CU.id&&i===c.messages.length-1&&(m.seenBy||[]).some(uid=>uid!==CU.id);
      const isOut=m.from===CU.id;
      let msgContent;
      if(m.imageData){
        msgContent=`<img class="msg-img" src="${m.imageData}" alt="Image" loading="lazy" decoding="async" onclick="openLightbox(this.src)">`;
      } else if(m.fileData){
        msgContent=`<div style="display:flex;align-items:center;gap:9px;padding:8px 12px;background:rgba(255,255,255,.06);border-radius:var(--rs);min-width:160px">
          <span style="font-size:22px">📄</span>
          <div style="flex:1;min-width:0">
            <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(m.fileName||'File')}</div>
            <div style="font-size:10px;color:rgba(255,255,255,.5)">${m.fileType||'document'}</div>
          </div>
          <a href="${m.fileData}" download="${esc(m.fileName||'file')}" style="background:var(--acc);color:#fff;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;text-decoration:none;flex-shrink:0">⬇</a>
        </div>`;
      } else {
        msgContent=renderMd(m.text||'');
      }
      const replyHtml=m.replyTo?`<div style="border-left:3px solid rgba(var(--acc-rgb),.5);padding:4px 8px;margin-bottom:5px;font-size:11px;color:var(--t2);background:rgba(0,0,0,.12);border-radius:4px;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">↩ ${esc(m.replyTo)}</div>`:'';
      return `<div style="display:flex;flex-direction:column;${isOut?'align-items:flex-end':'align-items:flex-start'}">
        ${c.isGroup&&!isOut?`<div style="font-size:10px;color:var(--t3);margin-bottom:2px">${esc(getUser(m.from)?.name||'?')}</div>`:''}
        <div class="mb ${isOut?'out':'in'}" style="position:relative" oncontextmenu="event.preventDefault();replyToMsg('${c.id}',${i})">
          ${replyHtml}${msgContent}
          <div style="font-size:10px;opacity:.55;margin-top:2px;font-family:'Inter',system-ui,sans-serif;display:flex;align-items:center;gap:3px">${ago(m.time)}${isOut?namedReadReceipt(m,c,CU.id):''}</div>
          ${m.text?`<button class="copy-btn" onclick="navigator.clipboard.writeText(${JSON.stringify(m.text)});toast('Copied!','info')" title="Copy">📋</button>`:''}
        </div>
        ${reactionBar(c.id,i,m.reactions)}
        ${CU.role==='admin'?`<button class="btn sm red" style="font-size:10px;padding:2px 7px;margin-top:2px" onclick="delMsg('${c.id}',${i})">🗑 Remove</button>`:''}
      </div>`;
    }).join('');
    el.scrollTop=el.scrollHeight;
  };
})();

// ══════════════════════════════════════════════════
// FEAT 22 — NAMED READ RECEIPTS
// ══════════════════════════════════════════════════
function namedReadReceipt(m, c, myId){
  const seenBy = (m.seenBy||[]).filter(id=>id!==myId);
  if(!seenBy.length) return '✓';
  if(!c.isGroup) return '<span style="color:var(--acc2)">✓✓</span>';
  // Group: show names on long hover via title attribute
  const names = seenBy.map(id=>getUser(id)?.name?.split(' ')[0]||'?').slice(0,5).join(', ');
  const extra  = seenBy.length>5 ? ` +${seenBy.length-5}` : '';
  return `<span style="color:var(--acc2);cursor:default" title="Seen by: ${names}${extra}">✓✓</span>`;
}
window.namedReadReceipt=namedReadReceipt;

// ══════════════════════════════════════════════════
// FEAT 32 — REFERRAL CODE ON PROFILE (already injected above)
// + FEAT 3 helper
// ══════════════════════════════════════════════════
window.getReferralCode = getReferralCode;

// ── QR Code Referral Modal ──────────────────────────────────────────────────
window.showReferralQR = function() {
  if (!window.CU) return;
  const code = getReferralCode(window.CU.id);
  const shareUrl = location.origin + location.pathname + '?ref=' + code;

  // Remove existing modal if any
  document.getElementById('qr-modal-ovl')?.remove();

  const ovl = document.createElement('div');
  ovl.id = 'qr-modal-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,.82);backdrop-filter:blur(12px);animation:fadeIn .2s ease';
  ovl.innerHTML = `
    <div style="background:var(--card-solid);border:1px solid var(--border);border-radius:24px;padding:28px 24px;width:min(320px,92vw);text-align:center;box-shadow:var(--shL);animation:spinIn .3s cubic-bezier(.34,1.56,.64,1);position:relative">
      <button onclick="document.getElementById('qr-modal-ovl').remove()" style="position:absolute;top:14px;right:14px;background:none;border:none;color:var(--t2);font-size:20px;cursor:pointer;padding:4px 8px;border-radius:8px;line-height:1">✕</button>
      <div style="font-size:22px;margin-bottom:4px">📲</div>
      <div style="font-size:17px;font-weight:800;margin-bottom:2px">Your Referral QR</div>
      <div style="font-size:12px;color:var(--t2);margin-bottom:18px">Friends scan this to join & both get <strong style="color:var(--gold)">+20 XP</strong></div>

                        
      <div style="background:#fff;border-radius:16px;padding:16px;display:inline-block;margin-bottom:16px;box-shadow:0 4px 20px rgba(0,0,0,.15)">
        <canvas id="qr-canvas" style="display:block"></canvas>
      </div>

                           
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--rs);padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:center;gap:10px">
        <span style="font-size:22px;font-weight:900;font-family:'Inter',system-ui,sans-serif;letter-spacing:6px;color:var(--acc)">${code}</span>
      </div>

                      
      <div style="display:flex;gap:8px">
        <button class="btn sec" style="flex:1" onclick="navigator.clipboard.writeText('${code}');toast('Code copied! 🔗','ok')">📋 Copy Code</button>
        <button class="btn pri" style="flex:1" onclick="
          if(navigator.share){navigator.share({title:'Join CampusNest',text:'Use my referral code ${code} and we both get +20 XP!',url:'${shareUrl}'}).catch(()=>{})}
          else{navigator.clipboard.writeText('${shareUrl}');toast('Link copied!','ok')}
        ">🔗 Share Link</button>
      </div>
    </div>`;

  document.body.appendChild(ovl);
  ovl.addEventListener('click', e => { if (e.target === ovl) ovl.remove(); });

  // Render QR code after DOM inserts
  setTimeout(() => {
    const canvas = document.getElementById('qr-canvas');
    if (!canvas) return;
    if (typeof QRCode !== 'undefined') {
      QRCode.toCanvas(canvas, shareUrl, {
        width: 200,
        margin: 1,
        color: { dark: '#1a1a2e', light: '#ffffff' },
        errorCorrectionLevel: 'M'
      }, err => { if (err) canvas.parentElement.innerHTML = '<div style="width:200px;height:200px;display:flex;align-items:center;justify-content:center;color:#999;font-size:12px">QR unavailable</div>'; });
    } else {
      // Fallback: show the code prominently if QR lib not loaded
      canvas.parentElement.innerHTML = `<div style="width:200px;height:200px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px"><div style="font-size:11px;color:#999">Scan to join CampusNest</div><div style="font-size:28px;font-weight:900;font-family:monospace;letter-spacing:4px;color:#7c5cfc">${code}</div><div style="font-size:10px;color:#999">campusnest.app/?ref=${code}</div></div>`;
    }
  }, 50);
};
window.showReferralQR = function(){
  const code = getReferralCode(window.CU?.id||'');
  const url = location.origin + location.pathname + '?ref=' + code;
  const ovl = document.createElement('div');
  ovl.id = 'qr-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:9800;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,0.85);backdrop-filter:blur(12px);animation:fadeIn .2s ease';
  ovl.innerHTML = `<div style="background:var(--card-solid);border:1px solid var(--border);border-radius:24px;padding:28px;text-align:center;max-width:320px;width:92%;box-shadow:var(--shL);animation:spinIn .35s cubic-bezier(.34,1.56,.64,1)">
    <div style="font-size:20px;font-weight:800;margin-bottom:4px">🔗 Your Referral QR</div>
    <div style="font-size:12px;color:var(--t2);margin-bottom:16px">Scan to join with your code <strong style="color:var(--acc);font-family:'Inter',system-ui,sans-serif">${code}</strong></div>
    <div id="qr-container" style="display:flex;align-items:center;justify-content:center;margin-bottom:16px;background:#fff;border-radius:16px;padding:16px">
      <div style="font-size:12px;color:#666">Generating QR…</div>
    </div>
    <div style="font-size:11.5px;color:var(--t3);margin-bottom:14px;word-break:break-all;background:var(--bg2);padding:8px;border-radius:8px">${url}</div>
    <div style="display:flex;gap:8px">
      <button class="btn sec" style="flex:1" onclick="navigator.clipboard.writeText('${url}');toast('Referral link copied! 🔗','ok')">📋 Copy Link</button>
      <button class="btn sec" style="flex:1" onclick="document.getElementById('qr-ovl').remove()">Close</button>
    </div>
  </div>`;
  document.body.appendChild(ovl);
  ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });
  // Load QRCode library and generate
  if(!window.QRCode){
    const s=document.createElement('script');
    s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    s.onload=()=>{
      const container=document.getElementById('qr-container');
      if(container){ container.innerHTML=''; new window.QRCode(container,{text:url,width:180,height:180,colorDark:'#1a1a2e',colorLight:'#ffffff',correctLevel:window.QRCode.CorrectLevel.M}); }
    };
    s.onerror=()=>{ const c=document.getElementById('qr-container'); if(c) c.innerHTML='<div style="font-size:12px;color:#e74c3c">Failed to load QR library</div>'; };
    document.head.appendChild(s);
  } else {
    const container=document.getElementById('qr-container');
    if(container){ container.innerHTML=''; new window.QRCode(container,{text:url,width:180,height:180,colorDark:'#1a1a2e',colorLight:'#ffffff',correctLevel:window.QRCode.CorrectLevel.M}); }
  }
};

// ══════════════════════════════════════════════════
// FEAT 23 — XP LUCKY WHEEL SPIN (once per day)
// ══════════════════════════════════════════════════
(function(){

// ── Wheel segments: [label, xp, color, emoji] ──
const WHEEL_SEGMENTS = [
  { label: '+5 XP',   xp: 5,   color: '#7c5cfc', emoji: '⚡' },
  { label: '+15 XP',  xp: 15,  color: '#00e5c3', emoji: '✨' },
  { label: '+10 XP',  xp: 10,  color: '#ff5fa0', emoji: '🌸' },
  { label: '+50 XP',  xp: 50,  color: '#ffb830', emoji: '🏆' },
  { label: '+5 XP',   xp: 5,   color: '#38b6ff', emoji: '💫' },
  { label: '+25 XP',  xp: 25,  color: '#00e5a0', emoji: '🍀' },
  { label: '+10 XP',  xp: 10,  color: '#ff5fa0', emoji: '🎯' },
  { label: '+100 XP', xp: 100, color: '#ffb830', emoji: '👑', rare: true },
];

const SEG_COUNT = WHEEL_SEGMENTS.length;
function canSpinToday(){
  // Primary: check localStorage key (fast, always reliable)
  const lastSpin = localStorage.getItem('cn_spin_' + ((window.CU||{}).id||''));
  if(lastSpin === new Date().toDateString()) return false;
  // Secondary: check user record as backup
  const users = S.get('users')||[];
  const me = users.find(u=>u.id===(window.CU||{}).id)
    || (window.DB && window.DB.users && window.DB.users.find(u=>u.id===(window.CU||{}).id));
  if(!me) return true;
  return me.lastSpinDate !== new Date().toDateString();
}
window.canSpinToday = canSpinToday;

function markSpun(){
  // Write to localStorage key (instant, no race conditions)
  const uid = (window.CU||{}).id||'';
  if(uid) localStorage.setItem('cn_spin_'+uid, new Date().toDateString());
  // Also write to user record
  const users = S.get('users')||[];
  const i = users.findIndex(u=>u.id===uid);
  if(i<0) return;
  users[i].lastSpinDate = new Date().toDateString();
  S.save('users', users[i]);
  if(window.CU) window.CU = users[i];
}

function nextSpinTime(){
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate()+1);
  tomorrow.setHours(0,0,0,0);
  const ms = tomorrow - now;
  const h = Math.floor(ms/MS_HOUR);
  const m = Math.floor((ms%MS_HOUR)/60000);
  return `${h}h ${m}m`;
}
window.nextSpinTime = nextSpinTime;   // used from the other app scripts

// ── Weighted random: 100XP is rare (1/40 chance) ──
function pickSegment(){
  const weights = WHEEL_SEGMENTS.map(s => s.rare ? 1 : 10);
  const total = weights.reduce((a,b)=>a+b,0);
  let r = Math.random()*total;
  for(let i=0;i<weights.length;i++){
    r -= weights[i];
    if(r<=0) return i;
  }
  return 0;
}

// ── Draw wheel on canvas ──
function _mixHex(hex, white){
  const h=String(hex||'#888').replace('#','');
  const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16);
  const m=v=>Math.round(v+(255-v)*white);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
// The wheel is drawn in two layers so spinning stays smooth:
//   • rim, studs and coloured segments are painted once into an offscreen
//     canvas and just rotated each frame
//   • only the labels are redrawn, with their widths measured once
let _wheelSprite = null, _wheelSpriteDpr = 0, _wheelLabelW = null;

function _buildWheelSprite(dpr){
  const SIZE = 300, cx = SIZE/2, cy = SIZE/2, R = SIZE/2 - 12;
  const c = document.createElement('canvas');
  c.width = Math.round(SIZE*dpr); c.height = Math.round(SIZE*dpr);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);

  ctx.beginPath(); ctx.arc(cx,cy,R+7,0,Math.PI*2);
  ctx.fillStyle='#0b0e1a'; ctx.fill();
  const rim=ctx.createLinearGradient(0,0,SIZE,SIZE);
  rim.addColorStop(0,'rgba(255,255,255,.26)');
  rim.addColorStop(.45,'rgba(255,255,255,.05)');
  rim.addColorStop(1,'rgba(255,255,255,.20)');
  ctx.lineWidth=2.5; ctx.strokeStyle=rim; ctx.stroke();

  for(let i=0;i<24;i++){
    const a=(i/24)*Math.PI*2 - Math.PI/2;
    ctx.beginPath();
    ctx.arc(cx+Math.cos(a)*(R+7), cy+Math.sin(a)*(R+7), 1.7, 0, Math.PI*2);
    ctx.fillStyle = i%3===0 ? 'rgba(255,214,120,.95)' : 'rgba(255,255,255,.28)';
    ctx.fill();
  }

  const arc=(Math.PI*2)/SEG_COUNT;
  for(let i=0;i<SEG_COUNT;i++){
    const startA=i*arc-Math.PI/2, endA=startA+arc;
    const seg=WHEEL_SEGMENTS[i];
    const g=ctx.createRadialGradient(cx,cy,R*0.14,cx,cy,R);
    g.addColorStop(0,_mixHex(seg.color,.42));
    g.addColorStop(.55,seg.color);
    g.addColorStop(1,_mixHex(seg.color,0));
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,startA,endA); ctx.closePath();
    ctx.fillStyle=g; ctx.fill();
    ctx.lineWidth=1.2; ctx.strokeStyle='rgba(0,0,0,.18)'; ctx.stroke();
  }

  // glass sheen + hub, painted once
  const sheen=ctx.createRadialGradient(cx-R*0.34, cy-R*0.42, 6, cx, cy, R*1.05);
  sheen.addColorStop(0,'rgba(255,255,255,.18)');
  sheen.addColorStop(.42,'rgba(255,255,255,.03)');
  sheen.addColorStop(1,'rgba(0,0,0,.16)');
  ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fillStyle=sheen; ctx.fill();

  ctx.beginPath(); ctx.arc(cx,cy,31,0,Math.PI*2);
  const hub=ctx.createLinearGradient(cx-18,cy-18,cx+18,cy+18);
  hub.addColorStop(0,'#ffffff'); hub.addColorStop(1,'#d7d1ff');
  ctx.fillStyle=hub; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle='rgba(124,92,252,.5)'; ctx.stroke();
  ctx.fillStyle='#6b4bf5';
  ctx.font='800 14px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('XP', cx, cy+1);
  return c;
}

function drawWheel(canvas, rotationRad){
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const SIZE = 300;
  if(canvas.width !== Math.round(SIZE*dpr)){
    canvas.width = Math.round(SIZE*dpr);
    canvas.height = Math.round(SIZE*dpr);
    canvas.style.width = SIZE+'px';
    canvas.style.height = SIZE+'px';
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const cx=SIZE/2, cy=SIZE/2, R=SIZE/2-12;
  ctx.clearRect(0,0,SIZE,SIZE);

  if(!_wheelSprite || _wheelSpriteDpr !== dpr){
    _wheelSprite = _buildWheelSprite(dpr);
    _wheelSpriteDpr = dpr;
  }
  ctx.save();
  ctx.translate(cx,cy); ctx.rotate(rotationRad); ctx.translate(-cx,-cy);
  ctx.drawImage(_wheelSprite, 0, 0, SIZE, SIZE);
  ctx.restore();

  // labels stay upright; widths measured once
  if(!_wheelLabelW){
    ctx.font='800 13px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    _wheelLabelW = WHEEL_SEGMENTS.map(seg => ctx.measureText(seg.label).width);
  }
  const arc=(Math.PI*2)/SEG_COUNT;
  ctx.textBaseline='middle';
  ctx.fillStyle='#fff';
  for(let i=0;i<SEG_COUNT;i++){
    const seg=WHEEL_SEGMENTS[i];
    const midA = rotationRad + i*arc - Math.PI/2 + arc/2;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(midA);
    const flip = Math.cos(midA) < 0;
    if(flip){ ctx.rotate(Math.PI); ctx.textAlign='left'; } else { ctx.textAlign='right'; }
    ctx.font='800 13px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.fillText(seg.label, flip ? -(R-15) : (R-15), 0);
    ctx.font='15px system-ui, sans-serif';
    const lw = _wheelLabelW[i] || 0;
    ctx.fillText(seg.emoji, flip ? (-(R-15) + lw + 10) : (R-15 - lw - 10), 1);
    ctx.restore();
  }
}

// ── Open wheel modal ──
window.openLuckyWheel = function(){
  if(typeof guestGuard === 'function' && guestGuard()) return;
  if(document.getElementById('lucky-wheel-ovl')) return;

  const canSpin = canSpinToday();

  const ovl = document.createElement('div');
  ovl.id = 'lucky-wheel-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,4,10,0.86);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);animation:fadeIn .22s ease';
  ovl.innerHTML = `
  <div id="lw-modal" class="lw-shell" role="dialog" aria-modal="true" aria-label="Lucky XP Wheel">
    <button class="lw-close" onclick="document.getElementById('lucky-wheel-ovl').remove()" aria-label="Close">✕</button>
    <div class="lw-head">
      <div class="lw-title">Lucky XP Wheel</div>
      <div class="lw-sub">One free spin a day · up to 100 XP</div>
    </div>
    <div class="lw-stage">
      <div class="lw-pointer" aria-hidden="true">
        <svg width="22" height="26" viewBox="0 0 22 26">
          <defs><linearGradient id="lw-pg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffe9a8"/><stop offset="100%" stop-color="#ffab2e"/>
          </linearGradient></defs>
          <path d="M11 26 L1.5 5.5 A10 10 0 0 1 20.5 5.5 Z" fill="url(#lw-pg)" stroke="rgba(90,50,0,.35)" stroke-width="1.2"/>
        </svg>
      </div>
      <canvas id="lw-canvas" width="300" height="300" aria-label="Prize wheel"></canvas>
    </div>
    <div class="lw-prize" id="lw-prize"></div>
    <button id="lw-spin-btn" class="lw-btn" onclick="window.doSpin()" ${canSpin?'':'disabled'}>
      ${canSpin ? 'Spin the wheel' : 'Next spin in '+nextSpinTime()}
    </button>
    <div class="lw-chips" aria-hidden="true">
      <span class="lw-chip">+5 XP</span>
      <span class="lw-chip">+10 XP</span>
      <span class="lw-chip">+15 XP</span>
      <span class="lw-chip">+25 XP</span>
      <span class="lw-chip">+50 XP</span>
      <span class="lw-chip rare">+100 XP · jackpot</span>
    </div>
    <div class="lw-foot">${canSpin ? '🎯 Your streak keeps the wheel spinning' : '⏳ You already spun today — come back tomorrow'}</div>
  </div>`;

  document.body.appendChild(ovl);
  ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });

  const canvas = document.getElementById('lw-canvas');
  drawWheel(canvas, 0);
  if(!canSpin) drawLockedState();
};

// ── Spin animation ──
window.doSpin = function(){
  if(!canSpinToday()) return;
  const btn = document.getElementById('lw-spin-btn');
  const prizeEl = document.getElementById('lw-prize');
  const canvas = document.getElementById('lw-canvas');
  if(!canvas||!btn) return;

  btn.disabled = true;
  btn.style.opacity = '0.5';
  prizeEl.innerHTML = '';

  const winIdx = pickSegment();
  const seg = WHEEL_SEGMENTS[winIdx];
  const arc = (2*Math.PI)/SEG_COUNT;

  // Calculate final rotation so winning segment lands under pointer (top)
  // Pointer is at top (12 o'clock), segments start at -PI/2
  // We need winIdx segment center to land at top => rotate by -(winIdx*arc + arc/2)
  const baseSpins = (5 + Math.floor(Math.random()*4)) * 2 * Math.PI;
  const finalAngle = baseSpins - (winIdx * arc + arc/2);

  const duration = 4000;
  const start = performance.now();
  let startAngle = 0;

  function easeOut(t){ return 1 - Math.pow(1-t, 4); }

  function animate(now){
    const elapsed = now - start;
    const t = Math.min(elapsed/duration, 1);
    const current = startAngle + easeOut(t)*(finalAngle - startAngle);
    drawWheel(canvas, current);
    if(t < 1){
      requestAnimationFrame(animate);
    } else {
      // Done spinning
      markSpun();
      if(typeof giveXp === 'function') giveXp(seg.xp, `Lucky Wheel ${seg.emoji}`);
      if(typeof _updateWheelBtnLabel === 'function') _updateWheelBtnLabel();

      prizeEl.innerHTML = `
        <div style="animation:spinIn .45s cubic-bezier(.34,1.56,.64,1)">
          <div style="font-size:26px;line-height:1">${seg.emoji}</div>
          <div style="font-size:19px;font-weight:800;color:${seg.color};text-shadow:0 0 22px ${seg.color}99;margin-top:2px">${seg.label}</div>
          <div style="font-size:11px;color:var(--t2);margin-top:2px">${seg.rare?'🎉 JACKPOT — incredible luck!':'Added to your XP'}</div>
        </div>`;

      btn.textContent = `Next spin in ${nextSpinTime()}`;
      btn.disabled = true;
      btn.classList.add('is-done');

      if(seg.rare && navigator.vibrate) navigator.vibrate([50,30,50,30,100]);
      else if(navigator.vibrate) navigator.vibrate(40);
    }
  }
  requestAnimationFrame(animate);
};

// ── Locked-state overlay on canvas ──
function drawLockedState(){
  const canvas = document.getElementById('lw-canvas');
  if(!canvas) return;
  drawWheel(canvas, 0);
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const S = 300;
  ctx.beginPath(); ctx.arc(S/2,S/2,S/2-12,0,Math.PI*2);
  ctx.fillStyle='rgba(5,7,15,.55)'; ctx.fill();
  ctx.font='34px system-ui, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('🔒', S/2, S/2-6);
  ctx.fillStyle='rgba(255,255,255,.82)';
  ctx.font='700 12px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('Come back tomorrow', S/2, S/2+34);
}

// ── Inject spin button into right column (streak widget area) ──
function injectWheelButton(){
  const rcStreak = document.getElementById('rc-streak');
  if(rcStreak && !document.getElementById('lw-rc-btn')){
    const wrap = document.createElement('div');
    wrap.id = 'lw-rc-btn';
    wrap.style.cssText = 'margin-top:12px';
    const canSpin = canSpinToday();
    wrap.innerHTML = `<button id="lw-rc-spin-btn" onclick="openLuckyWheel()" style="width:100%;padding:10px 16px;border-radius:12px;border:1px solid rgba(var(--acc-rgb),0.35);background:linear-gradient(135deg,rgba(var(--acc-rgb),0.12),rgba(var(--acc3-rgb),0.08));color:var(--t1);font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;transition:all .2s">
      🎡 <span id="lw-rc-label">${canSpin ? 'Spin the Lucky Wheel!' : 'Spin today ✓'}</span>
    </button>`;
    rcStreak.closest('div')?.parentElement?.append(wrap);
  }
}

// Update right-col spin label after spinning
function _updateWheelBtnLabel(){
  const lbl = document.getElementById('lw-rc-label');
  if(lbl) lbl.textContent = canSpinToday() ? 'Spin the Lucky Wheel!' : 'Spin today ✓';
  // Also update the leaderboard banner
  const sub = document.getElementById('lb-wheel-sub');
  const cta = document.getElementById('lb-wheel-cta');
  if(sub && cta){
    if(canSpinToday()){
      sub.textContent = 'Spin once a day — win up to 100 XP!';
      cta.textContent = 'Spin Now!';
      cta.style.background = 'linear-gradient(135deg,var(--acc),var(--acc3))';
    } else {
      sub.textContent = `Already spun today · Next spin in ${nextSpinTime()}`;
      cta.textContent = 'Spin today ✓';
      cta.style.background = 'var(--bg3)';
    }
  }
}

// Wait for app to be ready then inject
const _lwCheck = setInterval(()=>{
  if(window.CU && window.CU.id && window.CU.id !== 'guest'){
    injectWheelButton();
    clearInterval(_lwCheck);
  }
}, 800);

// Also expose globally so profile/sidebar can call it
// openLuckyWheel exposed globally above

})();
  } // end _init
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _init);
  } else {
    _init();
  }
})();
