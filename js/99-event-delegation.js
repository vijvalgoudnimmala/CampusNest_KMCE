/* wires every data-* control in the markup to the app */

// ══════════════════════════════════════════════════════
// EVENT DELEGATION — wires all data-* buttons to app.js
// ══════════════════════════════════════════════════════
(function() { function _delegate() {
  if(window._delegateDone) return; window._delegateDone=true;

  // ── Sidebar nav (data-view) ──
  document.getElementById('sidebar')?.addEventListener('click', function(e) {
    var ni = e.target.closest('.ni[data-view]');
    if (!ni) return;
    goView(ni.dataset.view, ni);
  });

  // ── Mobile nav buttons ──
  var mbnMap = {
  };
  Object.keys(mbnMap).forEach(function(id) {
    document.getElementById(id)?.addEventListener('click', mbnMap[id]);
  });

  // ── Sidebar hamburger ──
  document.getElementById('mbtn')?.addEventListener('click', function() { toggleSidebar(); });

  // ── FAB button ──
  document.getElementById('fab')?.addEventListener('click', function() { toggleFab(); });

  // ── FAB menu data-action items ──
  document.getElementById('fab-menu')?.addEventListener('click', function(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    toggleFab();
    var actionMap = {
      'open-post':     function(){ openModal('modal-post'); },
      'open-note':     function(){ openModal('modal-note'); },
      'open-doubt':    function(){ openModal('modal-doubt'); },
      'open-poll':     function(){ openModal('modal-poll'); },
      'open-schedule': function(){ openModal('modal-schedule'); },
    };
    (actionMap[btn.dataset.action] || function(){})();
  });

  // ── data-action buttons anywhere else (one-time, survives re-login) ──
  if(!window._dataActionWired){
    window._dataActionWired = true;
    document.addEventListener('click', function(e) {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.closest('#fab-menu')) return;
      var action = btn.dataset.action;
      const modal  = btn.dataset.modal;
      var actionMap = {
        'logout-pending':  function(){ confirmLogout(); },
        'open-note-req':   function(){ openModal('modal-notereq'); },
        'open-note':       function(){ openModal('modal-note'); },
        'open-market':     function(){ openModal('modal-item'); },
        'open-doubt':      function(){ openModal('modal-doubt'); },
        'open-modal':      function(){ if(modal) openModal(modal); },
        'open-post':       function(){ openModal('modal-post'); },
        'open-poll':       function(){ openModal('modal-poll'); },
        'open-schedule':   function(){ openModal('modal-schedule'); },
      };
      (actionMap[action] || function(){})();
    });
  }

  // ── Auth tab switcher ──
  document.querySelectorAll('.atab[data-auth-tab]').forEach(function(tab) {
    tab.addEventListener('click', function() { showTab(tab.dataset.authTab); });
  });

  // ── Login form ──
  document.getElementById('login-btn')?.addEventListener('click', function() { doLogin(); });
  document.getElementById('li-email')?.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { e.preventDefault(); doLogin(); }
  });
  document.getElementById('li-pass')?.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { e.preventDefault(); doLogin(); }
  });
  document.getElementById('link-forgot')?.addEventListener('click', function() {
    showForgotPassModal();
  });

  // ── Registration wizard steps ──
  document.getElementById('reg-next-1')?.addEventListener('click', function() { regGoStep(2); });
  document.getElementById('reg-next-2')?.addEventListener('click', function() { regGoStep(3); });
  document.getElementById('reg-next-3')?.addEventListener('click', function() { regGoStep(4); });
  // btn-send-otp = completes registration directly
  document.getElementById('btn-send-otp')?.addEventListener('click', function(e) {
    e.preventDefault();
    doRegister();
  });
  document.getElementById('reg-back-2')?.addEventListener('click', function() { regGoStep(1); });
  document.getElementById('reg-back-3')?.addEventListener('click', function() { regGoStep(2); });
  document.getElementById('gs-hall')?.addEventListener('input', function() { this.value = this.value.toUpperCase(); gsAutoDetect(); });
  document.getElementById('gs-dept')?.addEventListener('change', function() { gsAutoDetect(); });

  // ── Input listeners for reg validation ──
  ['r-name','r-hall','r-email','r-pass','r-pass-cnf'].forEach(function(id) {
    document.getElementById(id)?.addEventListener('input', function() {
      if (id === 'r-hall' && this.value) this.value = this.value.toUpperCase();
      regCheckStep1();
    });
  });
  ['r-dept','r-year','r-hall','r-dob'].forEach(function(id) {
    document.getElementById(id)?.addEventListener('input', function() { regCheckStep2(); });
    document.getElementById(id)?.addEventListener('change', function() { regCheckStep2(); });
  });
  document.getElementById('r-bio')?.addEventListener('input', function() {
    var cnt = document.getElementById('r-bio-count');
    if (cnt) cnt.textContent = (200 - this.value.length) + ' left';
  });
  document.getElementById('bio-input')?.addEventListener('input', function() {
    var cnt = document.getElementById('bio-char-count');
    if (cnt) cnt.textContent = (200 - this.value.length) + ' left';
  });

  // ── Feed filter tabs ──
  document.addEventListener('click', function(e) {
    // tabs AND chips — the market categories and doubt subjects are .chip,
    // which used to be ignored here, so clicking them did nothing
    const tab = e.target.closest('.tab[data-tab-group][data-tab-value], .chip[data-tab-group][data-tab-value]');
    if (!tab) return;
    const group = tab.dataset.tabGroup;
    const val   = tab.dataset.tabValue;
    // Update active style within its own row
    const container = tab.closest('.tabs, .chips');
    if (container) {
      container.querySelectorAll('.tab, .chip').forEach(function(t) { t.classList.remove('on'); t.setAttribute('aria-selected','false'); });
      tab.classList.add('on');
      tab.setAttribute('aria-selected','true');
    }
    // Map group to F key and render function
    var groupMap = {
      'feed-filter':   function(v) { F['feed-filter'] = v; F['feed'] = v; _feedPage = 0; renderFeed(); },
      'mkt-filter':    function(v) { F['mkt-filter'] = v; F['mkt'] = v; renderMarket(); },
      'doubt-filter':  function(v) { F['doubt-filter'] = v; F['doubt'] = v; renderDoubts(); },
      'notes-filter':  function(v) { F['notes-filter'] = v; F['notes'] = v; renderNotes(); },
      'lb-filter':     function(v) { F['lb-filter'] = v; F['lb'] = v; renderLeaderboard(); },
      'doubt-subj':    function(v) { F['doubt-subj'] = v; renderDoubts(); },
      'admin-tab':     function(v) { F['admin-tab'] = v; F['admin'] = v; renderAdmin(); },
    };
    (groupMap[group] || function(){})(val);
  });

  // ── Topbar buttons ──
  document.getElementById('btn-theme')?.addEventListener('click', function() { toggleTheme(); });
  document.getElementById('btn-auth-theme')?.addEventListener('click', function() { toggleTheme(); });
  document.getElementById('sync-dot')?.addEventListener('click', function() { manualSync(); });
  document.getElementById('btn-notif')?.addEventListener('click', function() {
    goView('notifs', document.getElementById('ni-notifs'));
  });
  document.getElementById('hdr-av')?.addEventListener('click', function() {
    goView('profile', document.getElementById('ni-profile'));
  });
  document.getElementById('btn-signout')?.addEventListener('click', function() {
    document.getElementById('ovl-signout').style.display = 'flex';
  });
  document.getElementById('btn-signout-confirm')?.addEventListener('click', function() { confirmLogout(); });
  document.getElementById('btn-signout-cancel')?.addEventListener('click',  function() { closeSignoutModal(); });
  document.getElementById('pwa-install-btn')?.addEventListener('click', function() { pwaTriggerInstall(); });

  // ── Search ──
  document.getElementById('gsearch')?.addEventListener('input', function() {
    handleSearch(this.value);
    const clear = document.getElementById('gsearch-clear');
    if (clear) clear.style.display = this.value ? 'flex' : 'none';
  });
  document.getElementById('gsearch-clear')?.addEventListener('click', function() {
    const inp = document.getElementById('gsearch');
    if (inp) { inp.value = ''; handleSearch(''); }
    this.style.display = 'none';
  });

  // ── Main modal overlay close ──
  document.getElementById('ovl')?.addEventListener('click', function(e) {
    if (e.target === this) closeModal();
  });

  // ── Modal focus trap ──
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Tab') return;
    var ovl = document.getElementById('ovl');
    if (!ovl || !ovl.classList.contains('open')) return;
    const modal = ovl.querySelector('.modal[style*="block"]');
    if (!modal) return;
    const focusable = Array.from(modal.querySelectorAll(
      'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // xbtn close buttons
  document.addEventListener('click', function(e) {
    const xbtn = e.target.closest('.xbtn[data-close]');
    if (!xbtn) return;
    const t = xbtn.dataset.close;
    if      (t === 'forgot') closeForgotModal();
    else if (t === 'bio')    closeBioModal();
    else                     closeModal();
  });

  // ── Forgot password flow ──
  document.getElementById('fp-verify-btn')?.addEventListener('click',      function() { verifyForgotPass(); });
  document.getElementById('fp-back-btn')?.addEventListener('click',        function() {
    document.getElementById('fp-step1').style.display = 'block';
    document.getElementById('fp-step2').style.display = 'none';
  });
  document.getElementById('btn-submit-new-pass')?.addEventListener('click', function() { submitNewPassword(); });
  document.getElementById('fp-method-email')?.addEventListener('click',     function() { fpSetMethod('email'); });
  document.getElementById('fp-method-hall')?.addEventListener('click',      function() { fpSetMethod('hall'); });

  // ── Bio overlay ──
  document.getElementById('btn-save-bio')?.addEventListener('click',   function() { saveBioModal(); });
  document.getElementById('ovl-bio')?.addEventListener('click', function(e) {
    if (e.target === this) closeBioModal();
  });

  // ── Chat input send ──
  document.getElementById('chat-send-btn')?.addEventListener('click', function() { sendMsg(); });
  document.getElementById('chat-input')?.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); }
  });
  document.getElementById('chat-input')?.addEventListener('input', function() { onChatInput(); });

  // ── Image lightbox close ──
  document.getElementById('img-lightbox')?.addEventListener('click', function() {
    this.classList.remove('open');
  });

  // ── PIN keypad ──
  document.getElementById('pin-keypad')?.addEventListener('click', function(e) {
    const key = e.target.closest('.pin-key');
    if (key) pinKey(key.textContent.trim());
  });
  document.getElementById('link-pin-forgot')?.addEventListener('click', function() { pinLockForgot(); });

  // ── Admin panel action delegation ──
  document.getElementById('admin-table')?.addEventListener('click', function(e) {
    const btn = e.target.closest('button[onclick]');
    // onclick handled inline by app.js rendered HTML
  });
  document.getElementById('btn-export-csv')?.addEventListener('click', function() { exportUsersCSV(); });
  document.getElementById('tt-admin-manage')?.addEventListener('click', function(){ openTTManage(); });
  document.getElementById('btn-announce')?.addEventListener('click',   function() { _openModal('modal-announcement'); });

  // ── Sidebar user mini → profile ──
  document.getElementById('umini-btn')?.addEventListener('click', function() {
    goView('profile', document.getElementById('ni-profile'));
  });

  // ── New chat button ──
  document.getElementById('btn-new-chat')?.addEventListener('click', function() { openNewChatSearch(); });

  // ── PWA dismiss ──
  document.getElementById('btn-readall')?.addEventListener('click', function() { markAllRead(); });
  document.getElementById('btn-delall')?.addEventListener('click', function() { deleteAllNotifs(); });
  document.getElementById('btn-pwa-dismiss')?.addEventListener('click', function() {
    const banner = document.getElementById('pwa-banner');
    if (banner) { banner.classList.remove('show'); setTimeout(function(){ banner.style.display='none'; }, 400); }
  });

  // ── Leaderboard wheel CTA ──
  document.getElementById('lb-wheel-cta')?.addEventListener('click', function() { openLuckyWheel(); });

  // ── Profile edit button ──
  document.getElementById('btn-edit-profile')?.addEventListener('click', function() { openEditProfile(); });

} if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",_delegate);}else{_delegate();}
})();
