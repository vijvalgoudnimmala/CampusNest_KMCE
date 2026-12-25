/* feature modules: comments, swipe, offline banner, remaining features
   Split out of the original 10-features.js so a phone doesn't have to parse
   one 210 KB file before the first screen paints. */

(function runWhenReady() {
  function _init() {


// ══════════════════════════════════════════════════════════════════════
// BATCH: FEAT 9 (delete comment), 10 (edit comment), 32 (badge unlock
//         animation), 48 (lazy load fix), 49 (offline banner), 50 (swipe dismiss notifs)
// ══════════════════════════════════════════════════════════════════════
(function(){

// ─────────────────────────────────────────────
// FEAT 9 — DELETE OWN COMMENT (no confirm for own, confirm for admin)
// FEAT 10 — EDIT COMMENT (within 10 min of posting)
// ─────────────────────────────────────────────

// Patch renderComments to add edit button + like button on each comment
const _origRC = window.renderComments;
if(_origRC) window.renderComments = function(pid){
  _origRC.call(this, pid);
  // Re-render with enhanced comment rows
  const el = document.getElementById('comments-' + pid); if(!el) return;
  const posts = window.S?.get('posts') || [];
  const p = posts.find(x => x.id === pid); if(!p) return;
  const comments = p.comments || [];
  if(!comments.length) return;

  const commentRows = el.querySelector('div[style*="border-top"]');
  if(!commentRows) return;

  // Replace each comment row with enhanced version
  const existingRows = commentRows.querySelectorAll('div[style*="display:flex"][style*="gap:8px"]');
  existingRows.forEach((row, ci) => {
    const c = comments[ci]; if(!c) return;
    const isOwn = c.uid === window.CU?.id;
    const isAdmin = window.CU?.role === 'admin';
    const canDel = isOwn || isAdmin;
    const canEdit = isOwn && (Date.now() - c.time) < 600000; // 10 min
    const editingId = `ce-${pid}-${ci}`;
    const likes = c.likes || [];
    const liked = likes.includes(window.CU?.id);

    // Inject action buttons if not already there
    const bubble = row.querySelector('div[style*="background:var(--bg2)"]');
    if(!bubble || bubble.querySelector('.comment-actions')) return;

    const actions = document.createElement('div');
    actions.className = 'comment-actions';
    actions.style.cssText = 'display:flex;align-items:center;gap:5px;margin-top:5px;flex-wrap:wrap';
    actions.innerHTML = `
      <button onclick="toggleCommentLike('${pid}',${ci})" style="background:none;border:none;font-size:11px;color:${liked?'var(--acc3)':'var(--t3)'};cursor:pointer;padding:2px 5px;border-radius:5px;font-weight:${liked?'700':'400'};transition:all .15s">
        ❤️ ${likes.length||''}
      </button>
      ${canEdit ? `<button onclick="startEditComment('${pid}',${ci})" style="background:none;border:none;font-size:11px;color:var(--t3);cursor:pointer;padding:2px 5px;border-radius:5px;transition:color .15s" onmouseover="this.style.color='var(--acc)'" onmouseout="this.style.color='var(--t3)'">✏️ Edit</button>` : ''}
      ${canDel ? `<button onclick="deleteOwnComment('${pid}',${ci})" style="background:none;border:none;font-size:11px;color:var(--t3);cursor:pointer;padding:2px 5px;border-radius:5px;transition:color .15s" onmouseover="this.style.color='var(--acc3)'" onmouseout="this.style.color='var(--t3)'">${isOwn?'🗑 Delete':'🗑 Remove'}</button>` : ''}
      ${c._edited ? `<span style="font-size:9.5px;color:var(--t3);font-style:italic">(edited)</span>` : ''}
    `;
    bubble.appendChild(actions);

    // Remove old ✕ delete button (replaced above)
    const oldDel = bubble.closest('div[style*="gap:8px"]')?.querySelector('.btn.sm.red');
    if(oldDel && oldDel.textContent.trim() === '✕') oldDel.remove();
  });
};

window.deleteOwnComment = async function(pid, idx){
  const posts = window.S?.get('posts') || [];
  const i = posts.findIndex(p => p.id === pid); if(i < 0) return;
  const c = posts[i].comments?.[idx];
  if(!c) return;
  const isOwn = c.uid === window.CU?.id;
  if(!isOwn && window.CU?.role !== 'admin') return;
  if(!isOwn && !(await cnConfirm('Remove this comment?', 'Remove Comment', '🗑️'))) return;
  posts[i].comments.splice(idx, 1);
  window.S?.save('posts', posts[i]);
  window.renderComments(pid);
  window.toast?.('Comment deleted', 'info');
};

window.toggleCommentLike = function(pid, idx){
  if(typeof guestGuard === 'function' && guestGuard()) return;
  const posts = window.S?.get('posts') || [];
  const i = posts.findIndex(p => p.id === pid); if(i < 0) return;
  if(!posts[i].comments?.[idx]) return;
  const likes = posts[i].comments[idx].likes || [];
  const uid = window.CU?.id;
  if(likes.includes(uid)){
    posts[i].comments[idx].likes = likes.filter(x => x !== uid);
  } else {
    posts[i].comments[idx].likes = [...likes, uid];
  }
  window.S?.save('posts', posts[i]);
  window.renderComments(pid);
};

window.startEditComment = function(pid, idx){
  const posts = window.S?.get('posts') || [];
  const p = posts.find(x => x.id === pid); if(!p) return;
  const c = p.comments?.[idx]; if(!c) return;
  if(c.uid !== window.CU?.id) return;
  if(Date.now() - c.time > 600000){ window.toast?.('Can only edit within 10 minutes', 'err'); return; }

  const el = document.getElementById('comments-' + pid); if(!el) return;
  const rows = el.querySelectorAll('div[style*="display:flex"][style*="gap:8px"]');
  const row = rows[idx]; if(!row) return;
  const bubble = row.querySelector('div[style*="background:var(--bg2)"]'); if(!bubble) return;

  const textDiv = bubble.querySelector('div[style*="font-size:13px"]');
  if(!textDiv || bubble.querySelector('.edit-comment-box')) return;

  const originalText = c.text;
  textDiv.style.display = 'none';

  const editBox = document.createElement('div');
  editBox.className = 'edit-comment-box';
  editBox.style.cssText = 'margin-top:5px';
  editBox.innerHTML = `
    <textarea style="width:100%;border-radius:8px;border:1px solid var(--acc);background:var(--bg3);color:var(--t1);padding:6px 9px;font-size:12.5px;font-family:inherit;resize:none;outline:none;min-height:60px" maxlength="300" id="edit-box-${pid}-${idx}">${originalText}</textarea>
    <div style="display:flex;gap:6px;margin-top:5px">
      <button onclick="saveEditComment('${pid}',${idx})" style="padding:4px 12px;border-radius:7px;border:none;background:var(--acc);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer">Save</button>
      <button onclick="cancelEditComment('${pid}',${idx})" style="padding:4px 12px;border-radius:7px;border:1px solid var(--border);background:none;color:var(--t2);font-size:11.5px;cursor:pointer">Cancel</button>
    </div>`;
  bubble.insertBefore(editBox, bubble.querySelector('.comment-actions'));
  document.getElementById(`edit-box-${pid}-${idx}`)?.focus();
};

window.saveEditComment = function(pid, idx){
  const inp = document.getElementById(`edit-box-${pid}-${idx}`);
  const text = inp?.value.trim();
  if(!text || text.length < 2){ window.toast?.('Too short','err'); return; }
  const posts = window.S?.get('posts') || [];
  const i = posts.findIndex(p => p.id === pid); if(i < 0) return;
  if(!posts[i].comments?.[idx]) return;
  posts[i].comments[idx].text = text;
  posts[i].comments[idx]._edited = true;
  window.S?.save('posts', posts[i]);
  window.renderComments(pid);
  window.toast?.('Comment updated ✓','ok');
};

window.cancelEditComment = function(pid, idx){
  window.renderComments(pid);
};

// ─────────────────────────────────────────────
// FEAT 32 — BADGE UNLOCK ANIMATION
// Triggers: earning a rare badge (Scholar, Solver, Influencer, Trader, Answerer)
//           OR reaching an XP milestone (handled by existing feat 3)
// Full-screen takeover showing badge icon, name, and what triggered it
// ─────────────────────────────────────────────

// Rare badges with descriptions of what triggered them
const RARE_BADGES = {
  Scholar:    { ico:'📚', color:'#06b6d4', trigger:'Shared 5 or more study resources', rarity:'📖 Academic' },
  Trader:     { ico:'🛍️', color:'#f97316', trigger:'Listed 3 or more items to lend',  rarity:'🛍️ Marketplace' },
  Solver:     { ico:'💡', color:'#eab308', trigger:'Got 3 best answers on doubts',     rarity:'💡 Knowledge' },
  Answerer:   { ico:'✍️', color:'#64748b', trigger:'Posted 20 or more answers',        rarity:'✍️ Contributor' },
  Influencer: { ico:'👥', color:'#ec4899', trigger:'Gained 10 or more followers',      rarity:'👥 Community' },
};

function getSeenBadges(){
  return JSON.parse(localStorage.getItem('cn_seen_badges_' + (window.CU?.id||'')) || '[]');
}
function markBadgeSeen(label){
  const seen = getSeenBadges();
  if(!seen.includes(label)){
    seen.push(label);
    localStorage.setItem('cn_seen_badges_' + (window.CU?.id||''), JSON.stringify(seen));
  }
}

window.showBadgeUnlock = function(badge){
  if(document.getElementById('badge-unlock-ovl')) return;
  const info = RARE_BADGES[badge.label] || {
    ico: badge.ico || '🏅', color: badge.color || 'var(--acc)',
    trigger: 'Keep contributing to your campus!', rarity: '🏅 Achievement'
  };

  const ovl = document.createElement('div');
  ovl.id = 'badge-unlock-ovl';
  ovl.className = 'cn-ach';
  ovl.innerHTML = `
    <div class="cn-ach-card" role="dialog" aria-modal="true" aria-label="Badge unlocked">
      <div class="cn-ach-glow"></div>
      <div class="cn-ach-medal">
        <div class="cn-ach-ring"></div>
        <div class="cn-ach-disc">${info.ico}</div>
      </div>
      <div class="cn-ach-kicker">Badge unlocked</div>
      <div class="cn-ach-title">${esc(badge.label)}</div>
      <div class="cn-ach-desc">${esc(info.trigger || '')}<br>
        <span style="font-size:11px;color:var(--t3)">Now shown on your profile and beside your posts</span>
      </div>
      <button class="cn-ach-btn" onclick="document.getElementById('badge-unlock-ovl').remove()">Awesome 🎉</button>
      <div class="cn-ach-timer"><i></i></div>
    </div>`;

  document.body.appendChild(ovl);

  const card = ovl.querySelector('.cn-ach-card');
  const cols = [info.color || 'var(--acc)', '#ffffff', 'var(--gold)', 'var(--acc3)', 'var(--acc2)'];
  for(let i = 0; i < 14; i++){
    const sp = document.createElement('span');
    sp.className = 'cn-spark';
    const a = (i / 14) * Math.PI * 2, r = 74 + Math.random() * 54;
    sp.style.left = '50%'; sp.style.top = '32%';
    sp.style.background = cols[i % cols.length];
    sp.style.setProperty('--dx', (Math.cos(a) * r).toFixed(1) + 'px');
    sp.style.setProperty('--dy', (Math.sin(a) * r).toFixed(1) + 'px');
    sp.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's';
    sp.style.width = (4 + Math.random() * 5).toFixed(1) + 'px';
    sp.style.height = sp.style.width;
    card.appendChild(sp);
  }

  ovl.addEventListener('click', e => { if(e.target === ovl) ovl.remove(); });
  setTimeout(()=>{ const o = document.getElementById('badge-unlock-ovl'); if(o) o.remove(); }, 9000);
  if(navigator.vibrate) navigator.vibrate([25, 20, 25]);
};

// Hook into giveXp to check for newly earned rare badges after every XP gain
const _origGiveXpB = window.giveXp;
window.giveXp = function(amt, reason){
  const before = typeof getBadges === 'function' ? getBadges(window.getUser&&window.getUser(window.CU?.id)||window.CU||{}).map(b=>b.label) : [];
  if(_origGiveXpB) _origGiveXpB.call(this, amt, reason);
  setTimeout(()=>{
    const after = typeof getBadges === 'function' ? getBadges(window.getUser&&window.getUser(window.CU?.id)||window.CU||{}).map(b=>b.label) : [];
    const seen = getSeenBadges();
    after.forEach(label => {
      if(!before.includes(label) || !seen.includes(label)){
        if(!seen.includes(label) && RARE_BADGES[label]){
          markBadgeSeen(label);
          const badge = (typeof getBadges==='function'?getBadges(window.getUser&&window.getUser(window.CU?.id)||window.CU||{}):[]). find(b=>b.label===label) || RARE_BADGES[label];
          setTimeout(()=> window.showBadgeUnlock(badge||{label,ico:RARE_BADGES[label]?.ico||'🏅',color:RARE_BADGES[label]?.color||'#7c5cfc'}), 600);
        }
      }
    });
  }, 350);
};

// Also check on follow (for Influencer badge) by patching toggleFollow
const _origTF = window.toggleFollow;
if(_origTF) window.toggleFollow = function(uid){
  const before = typeof getBadges === 'function' ? getBadges(window.getUser&&window.getUser(window.CU?.id)||window.CU||{}).map(b=>b.label) : [];
  _origTF.call(this, uid);
  // Check viewed user's badges
  setTimeout(()=>{
    const them = window.getUser&&window.getUser(uid);
    if(!them) return;
    const after = typeof getBadges === 'function' ? getBadges(them).map(b=>b.label) : [];
    const seen = JSON.parse(localStorage.getItem('cn_seen_badges_'+uid)||'[]');
    after.forEach(label=>{
      if(!seen.includes(label) && RARE_BADGES[label] && them.id === window.CU?.id){
        seen.push(label);
        localStorage.setItem('cn_seen_badges_'+uid, JSON.stringify(seen));
        const badge = (typeof getBadges==='function'?getBadges(them):[]).find(b=>b.label===label);
        if(badge) setTimeout(()=>window.showBadgeUnlock(badge), 600);
      }
    });
  }, 400);
};

// ─────────────────────────────────────────────
// FEAT 48 — LAZY LOADING FIX
// Problem: data-src images inside newly-rendered cards weren't always
// being picked up by the MutationObserver fast enough, causing blank
// images until scroll. Fix: force-observe on every renderFeed call
// and add a blur-up placeholder effect.
// ─────────────────────────────────────────────
(function(){
  // Enhanced CSS for blur-up placeholder
  if(!document.getElementById('lazy-fix-style')){
    const s = document.createElement('style');
    s.id = 'lazy-fix-style';
    s.textContent = `
      img.lazy {
        opacity: 0;
        filter: blur(8px) saturate(0);
        transform: scale(1.02);
        transition: opacity .45s ease, filter .45s ease, transform .45s ease;
        background: var(--bg3);
        min-height: 40px;
      }
      img.lazy.loaded {
        opacity: 1;
        filter: none;
        transform: scale(1);
      }
    `;
    document.head.appendChild(s);
  }

  function forceObserveAll(){
    if(!window._lazyObserve) return;
    document.querySelectorAll('img.lazy:not([data-observed])').forEach(img => {
      img.setAttribute('data-observed','1');
      // If already in viewport, load immediately
      const rect = img.getBoundingClientRect();
      if(rect.top < window.innerHeight + 400){
        const src = img.dataset.src;
        if(src){ img.src = src; delete img.dataset.src; }
        img.classList.add('loaded');
      } else {
        window._lazyObserve(img);
      }
    });
  }

  // Patch renderFeed to force-observe after render
  const _origRF = window.renderFeed;
  if(_origRF) window.renderFeed = function(...args){
    _origRF.apply(this, args);
    requestAnimationFrame(()=>{ requestAnimationFrame(forceObserveAll); });
  };

  // Patch renderNotes too
  const _origRN = window.renderNotes;
  if(_origRN) window.renderNotes = function(...args){
    _origRN.apply(this, args);
    requestAnimationFrame(forceObserveAll);
  };

  // Also run on scroll to catch any missed images
  let _scrollTimer;
  if(!window._scrollListenerAdded){ window._scrollListenerAdded=true;
  window.addEventListener('scroll', ()=>{
    clearTimeout(_scrollTimer);
    _scrollTimer = setTimeout(forceObserveAll, 80);
  }, {passive:true});
  } // end _scrollListenerAdded guard

  // Run once on boot
  setTimeout(forceObserveAll, 800);
})();

// ─────────────────────────────────────────────
// FEAT 49 — OFFLINE INDICATOR BANNER
// ─────────────────────────────────────────────
(function(){
  if(!document.getElementById('offline-banner-style')){
    const s = document.createElement('style');
    s.id = 'offline-banner-style';
    s.textContent = `
      #offline-banner {
        position: fixed;
        top: 0; left: 0; right: 0;
        z-index: 9999;
        padding: 10px 16px;
        background: linear-gradient(135deg, rgba(239,68,68,.95), rgba(220,38,38,.95));
        backdrop-filter: blur(10px);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        box-shadow: 0 4px 20px rgba(239,68,68,.4);
        transform: translateY(-100%);
        transition: transform .4s cubic-bezier(.34,1.2,.64,1);
        pointer-events: none;
      }
      #offline-banner.visible {
        transform: translateY(0);
        pointer-events: auto;
      }
      #offline-banner .offline-dot {
        width: 8px; height: 8px;
        border-radius: 50%;
        background: #fff;
        animation: offlinePulse 1.2s ease-in-out infinite;
        flex-shrink: 0;
      }
      #back-online-toast {
        position: fixed;
        top: 16px; left: 50%;
        transform: translateX(-50%) translateY(-80px);
        z-index: 9999;
        padding: 10px 20px;
        background: linear-gradient(135deg,rgba(var(--grn-rgb),.95),rgba(5,150,105,.95));
        backdrop-filter: blur(10px);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        border-radius: 99px;
        box-shadow: 0 4px 20px rgba(var(--grn-rgb),.4);
        transition: transform .4s cubic-bezier(.34,1.56,.64,1);
        white-space: nowrap;
      }
      #back-online-toast.visible { transform: translateX(-50%) translateY(0); }
      @keyframes offlinePulse {
        0%,100% { opacity:1; transform:scale(1); }
        50%      { opacity:.5; transform:scale(.7); }
      }
    `;
    document.head.appendChild(s);
  }

  // Create banner element
  let banner = document.getElementById('offline-banner');
  if(!banner){
    banner = document.createElement('div');
    banner.id = 'offline-banner';
    banner.innerHTML = `<div class="offline-dot"></div><span>You're offline — changes will sync when reconnected</span><button onclick="manualSync&&manualSync()" style="background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.4);border-radius:8px;color:#fff;font-size:11.5px;font-weight:700;padding:3px 10px;cursor:pointer;margin-left:6px">Retry</button>`;
    document.body.appendChild(banner);
  }

  let _wasOffline = false;

  function updateOnlineStatus(){
    const isOnlineNow = navigator.onLine;
    if(!isOnlineNow){
      banner.classList.add('visible');
      document.getElementById('sync-dot') && (document.getElementById('sync-dot').style.background = '#ef4444');
      _wasOffline = true;
    } else {
      banner.classList.remove('visible');
      if(_wasOffline){
        // Show "back online" toast
        let onlineToast = document.getElementById('back-online-toast');
        if(!onlineToast){
          onlineToast = document.createElement('div');
          onlineToast.id = 'back-online-toast';
          onlineToast.textContent = '✅ Back online — syncing…';
          document.body.appendChild(onlineToast);
        }
        setTimeout(()=> onlineToast.classList.add('visible'), 50);
        setTimeout(()=>{ onlineToast.classList.remove('visible'); }, 3500);
        setTimeout(()=> window.manualSync && window.manualSync(), 800);
        _wasOffline = false;
      }
    }
  }

  window.addEventListener('online',  updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus(); // check immediately on load
})();

// ─────────────────────────────────────────────
// FEAT 50 — SWIPE TO DISMISS NOTIFICATIONS (mobile)
// ─────────────────────────────────────────────
(function(){
  if(!document.getElementById('swipe-notif-style')){
    const s = document.createElement('style');
    s.id = 'swipe-notif-style';
    s.textContent = `
      .nr {
        transition: transform .25s ease, opacity .25s ease, max-height .3s ease, padding .3s ease, margin .3s ease;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        overflow: hidden;
        position: relative;
      }
      .nr.swiping { transition: none !important; }
      .nr.swipe-out {
        transform: translateX(110%) !important;
        opacity: 0 !important;
        max-height: 0 !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
        margin-bottom: 0 !important;
        pointer-events: none;
      }
      .nr .swipe-hint {
        position: absolute;
        right: 12px; top: 50%;
        transform: translateY(-50%);
        font-size: 11px;
        color: var(--acc3);
        font-weight: 700;
        opacity: 0;
        transition: opacity .15s;
        pointer-events: none;
        white-space: nowrap;
      }
      .nr.swiping .swipe-hint { opacity: 1; }
    `;
    document.head.appendChild(s);
  }

  function attachSwipeToDismiss(el){
    if(el.dataset.swipeWired) return;
    el.dataset.swipeWired = '1';

    // Add swipe hint label
    if(!el.querySelector('.swipe-hint')){
      const hint = document.createElement('div');
      hint.className = 'swipe-hint';
      hint.textContent = '← swipe to dismiss';
      el.appendChild(hint);
    }

    let startX = 0, startY = 0, currentX = 0, isDragging = false;

    el.addEventListener('touchstart', e => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isDragging = false;
    }, { passive: true });

    el.addEventListener('touchmove', e => {
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      // Only hijack horizontal swipes
      if(!isDragging && Math.abs(dy) > Math.abs(dx)) return;
      if(!isDragging && Math.abs(dx) > 8){
        isDragging = true;
        el.classList.add('swiping');
      }
      if(!isDragging) return;
      currentX = dx;
      if(currentX < 0) return; // only swipe right-to-left to dismiss
      el.style.transform = `translateX(${currentX}px)`;
      el.style.opacity = String(1 - (currentX / 220));
    }, { passive: true });

    el.addEventListener('touchend', () => {
      if(!isDragging){ el.classList.remove('swiping'); return; }
      isDragging = false;
      el.classList.remove('swiping');
      if(currentX > 90){
        // Dismiss
        el.classList.add('swipe-out');
        // Find and delete the notification
        const nid = el.dataset.nid;
        if(nid && window.CU){
          const notifs = window.S?.get('notifs') || [];
          const idx = notifs.findIndex(n => n.id === nid);
          if(idx >= 0){
            notifs.splice(idx, 1);
            window.S?.delete && window.S.delete('notifs', nid);
            window.refreshBadges && window.refreshBadges();
          }
        }
        setTimeout(()=>{ el.remove(); }, 350);
      } else {
        // Snap back
        el.style.transform = '';
        el.style.opacity = '';
      }
      currentX = 0;
    }, { passive: true });
  }

  // Patch renderNotifs to add nid data attr and wire swipe
  const _origRNotifs = window.renderNotifs;
  if(_origRNotifs) window.renderNotifs = function(){
    _origRNotifs.call(this);
    setTimeout(()=>{
      document.querySelectorAll('#notifs-list .nr').forEach((el, i) => {
        // Try to find the notif id — embed it when rendering
        // Use index-based fallback if no data-nid
        attachSwipeToDismiss(el);
      });
    }, 60);
  };

  // Patch pushNotif/renderNotifs to embed nid on .nr elements
  // nid wiring now handled in MutationObserver below - no second renderNotifs patch needed

  // Also observe for dynamically added notif rows
  const mo = new MutationObserver(()=>{
    document.querySelectorAll('#notifs-list .nr:not([data-swipe-wired])').forEach(attachSwipeToDismiss);
  });
  const notifsList = document.getElementById('notifs-list');
  if(notifsList) mo.observe(notifsList, { childList: true, subtree: true });
})();

})(); // end batch


// ══════════════════════════════════════════════════════════════════════
// FEAT 13 — GROUP CHAT SETTINGS PANEL
// FEAT 16 — TYPING INDICATOR IN CHAT LIST
// FEAT 48 — PRIVATE PROFILE MODE
// ══════════════════════════════════════════════════════════════════════
(function(){

// ─────────────────────────────────────────────────────────────────────
// FEAT 13 — GROUP CHAT SETTINGS PANEL
// Tap group name in chat header → slide-up panel:
// member list, rename group, leave group, group admin badge
// ─────────────────────────────────────────────────────────────────────

// Inject group settings button into chat header when a group is selected
const _origSelectChat = window.selectChat;
if(_origSelectChat) window.selectChat = function(cid){
  _origSelectChat.call(this, cid);
  setTimeout(()=> injectGroupSettingsBtn(cid), 60);
};

function injectGroupSettingsBtn(cid){
  const hdr = document.getElementById('chat-hdr'); if(!hdr) return;
  if(hdr.querySelector('.group-settings-btn')) return;
  const chats = window.S?.get('chats')||[];
  const c = chats.find(x=>x.id===cid); if(!c||!c.isGroup) return;

  // Make group name clickable
  const nameDiv = hdr.querySelector('div');
  if(nameDiv){
    nameDiv.style.cursor = 'pointer';
    nameDiv.title = 'Group settings';
    nameDiv.onclick = ()=> openGroupSettings(cid);
  }

  const btn = document.createElement('button');
  btn.className = 'btn sec sm group-settings-btn';
  btn.style.cssText = 'font-size:12px;padding:5px 10px;flex-shrink:0;margin-left:4px';
  btn.textContent = '⚙️';
  btn.title = 'Group settings';
  btn.onclick = ()=> openGroupSettings(cid);
  // Insert before the theme button if present
  const themeBtn = hdr.querySelector('#chat-theme-btn');
  if(themeBtn) hdr.insertBefore(btn, themeBtn);
  else hdr.appendChild(btn);
}

window.openGroupSettings = function(cid){
  const chats = window.S?.get('chats')||[];
  const c = chats.find(x=>x.id===cid); if(!c||!c.isGroup) return;
  const isAdmin = c.groupAdmin === window.CU?.id || window.CU?.role==='admin';
  const members = (c.between||[]).map(id=> window.getUser&&window.getUser(id)).filter(Boolean);

  const ovl = document.createElement('div');
  ovl.id = 'group-settings-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:9500;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);backdrop-filter:blur(8px);animation:fadeIn .2s ease';

  ovl.innerHTML = `
    <div style="background:var(--card-solid);border-radius:20px 20px 0 0;padding:0 0 20px;width:min(500px,100%);border:1px solid var(--border);border-bottom:none;max-height:85vh;overflow-y:auto;animation:slideUp .3s ease">
                     
      <div style="padding:18px 20px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px;position:sticky;top:0;background:var(--card-solid);z-index:2">
        <div style="width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,var(--acc),var(--acc2));display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">👥</div>
        <div style="flex:1;min-width:0">
          <div id="gs-name-display" style="font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${window.esc?window.esc(c.groupName||'Group'):c.groupName||'Group'}</div>
          <div style="font-size:11.5px;color:var(--t3)">${members.length} members</div>
        </div>
        <button onclick="document.getElementById('group-settings-ovl').remove()" style="background:none;border:none;color:var(--t2);font-size:20px;cursor:pointer;padding:4px 8px">✕</button>
      </div>

                                  
      ${isAdmin ? `
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)">
        <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1.3px;margin-bottom:10px;font-family:'Inter',system-ui,sans-serif">Group Name</div>
        <div style="display:flex;gap:8px">
          <input id="gs-rename-inp" class="fi" value="${window.esc?window.esc(c.groupName||''):c.groupName||''}" placeholder="Group name…" style="flex:1;font-size:13px;padding:8px 12px" aria-label="New group name">
          <button class="btn pri sm" onclick="renameGroup('${cid}')">Rename</button>
        </div>
      </div>` : ''}

                           
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)">
        <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1.3px;margin-bottom:12px;font-family:'Inter',system-ui,sans-serif">Members (${members.length})</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${members.map(u=>{
            const isGroupAdmin = u.id === c.groupAdmin;
            const isMe = u.id === window.CU?.id;
            const canKick = isAdmin && !isMe && !isGroupAdmin;
            return `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--bg2);border-radius:var(--rs)">
              ${window.avEl ? window.avEl(u,34,11,false) : ''}
              <div style="flex:1;min-width:0">
                <div style="font-size:13px;font-weight:600">${window.esc?window.esc(u.name):u.name}${isMe?' <span style="font-size:10px;color:var(--acc)">(You)</span>':''}${isGroupAdmin?'<span style="font-size:10px;color:var(--gold);margin-left:5px">👑 Admin</span>':''}</div>
                <div style="font-size:10.5px;color:var(--t3)">${window.esc?window.esc(u.dept||''):u.dept||''}</div>
              </div>
              ${canKick ? `<button class="btn sm red" onclick="kickFromGroup('${cid}','${u.id}')" style="font-size:11px;padding:3px 9px">Remove</button>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>

                      
      <div style="padding:16px 20px;display:flex;flex-direction:column;gap:8px">
        <button class="btn sec" style="width:100%;justify-content:center" onclick="document.getElementById('group-settings-ovl').remove();window.openChatThemePicker&&openChatThemePicker()">🎨 Change Chat Theme</button>
        <button class="btn red" style="width:100%;justify-content:center;background:rgba(239,68,68,.08)" onclick="leaveGroup('${cid}')">🚪 Leave Group</button>
      </div>
    </div>`;

  document.body.appendChild(ovl);
  ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });
};

window.renameGroup = function(cid){
  const inp = document.getElementById('gs-rename-inp');
  const name = inp?.value.trim();
  if(!name){ window.toast?.('Enter a group name','err'); return; }
  const chats = window.S?.get('chats')||[];
  const i = chats.findIndex(x=>x.id===cid); if(i<0) return;
  chats[i].groupName = name;
  window.S?.save('chats', chats[i]);
  const display = document.getElementById('gs-name-display');
  if(display) display.textContent = name;
  window.toast?.('Group renamed ✓','ok');
  window.renderChat?.();
};

window.kickFromGroup = async function(cid, uid){
  if(!(await cnConfirm('Remove this member from the group?', 'Remove Member', '👤'))) return;
  const chats = window.S?.get('chats')||[];
  const i = chats.findIndex(x=>x.id===cid); if(i<0) return;
  chats[i].between = chats[i].between.filter(id=>id!==uid);
  window.S?.save('chats', chats[i]);
  window.pushNotif?.(uid,'👥','rgba(255,95,160,0.12)',`You were removed from the group <strong>"${chats[i].groupName||'Group'}"</strong>`);
  window.toast?.('Member removed','ok');
  document.getElementById('group-settings-ovl')?.remove();
  window.openGroupSettings?.(cid);
};

window.leaveGroup = async function(cid){
  if(!(await cnConfirm("Leave this group? You won't receive messages anymore.", 'Leave Group', '🚪'))) return;
  const chats = window.S?.get('chats')||[];
  const i = chats.findIndex(x=>x.id===cid); if(i<0) return;
  chats[i].between = chats[i].between.filter(id=>id!==window.CU?.id);
  // If leaving user was admin, assign new admin
  if(chats[i].groupAdmin===window.CU?.id && chats[i].between.length>0){
    chats[i].groupAdmin = chats[i].between[0];
    window.pushNotif?.(chats[i].groupAdmin,'👑','rgba(255,184,48,0.12)',`You are now the admin of <strong>"${chats[i].groupName||'Group'}"</strong>`);
  }
  window.S?.save('chats', chats[i]);
  document.getElementById('group-settings-ovl')?.remove();
  if(window.activeChat===cid){ window.activeChat=null; window.closeChatMobile?.(); }
  window.renderChat?.();
  window.toast?.('You left the group','info');
};

// Re-inject settings btn when chat header changes (e.g. on renderChat)
const _origRC13 = window.renderChat;
if(_origRC13) window.renderChat = function(){
  _origRC13.call(this);
  if(window.activeChat) setTimeout(()=> injectGroupSettingsBtn(window.activeChat), 80);
};


// ─────────────────────────────────────────────────────────────────────
// FEAT 16 — TYPING INDICATOR IN CHAT LIST
// Shows "typing…" in the conversation preview row, not just inside chat
// ─────────────────────────────────────────────────────────────────────

// Patch renderChat to show "typing…" in the last-message preview
const _origRC16 = window.renderChat;
if(_origRC16) window.renderChat = function(){
  _origRC16.call(this);
  // After render, replace last-message preview with "typing…" for active typers
  const chats = window.S?.get('chats')||[];
  chats.forEach(c=>{
    if(!c.typingUid || c.typingUid===window.CU?.id) return;
    if(!c.typingTs || (Date.now()-c.typingTs)>3000) return;
    // Find the chat list item for this conversation
    const el = document.querySelector(`#chat-list .ci[onclick*="${c.id}"]`);
    if(!el) return;
    const previewEl = el.querySelector('div[style*="font-size:11.5px"]');
    if(!previewEl || previewEl.dataset.typingInjected) return;
    previewEl.dataset.typingInjected = '1';
    previewEl.innerHTML = `<span style="color:var(--acc2);font-style:italic;display:flex;align-items:center;gap:5px">
      <span style="display:inline-flex;gap:2px;align-items:center">
        <span style="width:4px;height:4px;background:var(--acc2);border-radius:50%;animation:typingPulse 1.2s ease-in-out infinite;animation-delay:0s"></span>
        <span style="width:4px;height:4px;background:var(--acc2);border-radius:50%;animation:typingPulse 1.2s ease-in-out infinite;animation-delay:.2s"></span>
        <span style="width:4px;height:4px;background:var(--acc2);border-radius:50%;animation:typingPulse 1.2s ease-in-out infinite;animation-delay:.4s"></span>
      </span>
      typing…
    </span>`;
  });
};

// Add typingPulse keyframe if not present
if(!document.getElementById('typing-list-style')){
  const s = document.createElement('style');
  s.id = 'typing-list-style';
  s.textContent = `@keyframes typingPulse{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1)}}`;
  document.head.appendChild(s);
}

// Make the chat poll also call renderChat to refresh typing indicators
const _origCheckTyping = window.checkTyping;
if(_origCheckTyping) window.checkTyping = function(){
  _origCheckTyping.call(this);
  // Also refresh chat list typing previews
  const chats = window.S?.get('chats')||[];
  const hasTypers = chats.some(c=> c.typingUid && c.typingUid!==window.CU?.id && c.typingTs && (Date.now()-c.typingTs)<3000);
  if(hasTypers) window.renderChat?.();
};


// ─────────────────────────────────────────────────────────────────────
// FEAT 48 — PRIVATE PROFILE MODE
// Toggle: Profile → Settings buttons row
// Private users: visitors see name+dept+avatar + "🔒 This profile is private" + Follow button
// Still visible in leaderboard and People You May Know
// ─────────────────────────────────────────────────────────────────────

// Helper
function isProfilePrivate(uid){
  const u = window.getUser?.(uid) || (window.S?.get('users')||[]).find(x=>x.id===uid);
  return !!(u?.privateProfile);
}

function setProfilePrivate(val){
  const users = window.S?.get('users')||[];
  const i = users.findIndex(u=>u.id===window.CU?.id); if(i<0) return;
  users[i].privateProfile = val;
  window.S?.save('users', users[i]);
  if(window.CU) window.CU = users[i];
}

// Patch viewUserProfile to show locked view for private profiles
const _origVUP48 = window._origViewUserProfile || window.viewUserProfile;
window._origViewUserProfile = function(uid){
  // Check if target profile is private and viewer is not following
  const u = window.getUser?.(uid)||(window.S?.get('users')||[]).find(x=>x.id===uid);
  const me = window.getUser?.(window.CU?.id)||window.CU;
  const iFollow = (me?.following||[]).includes(uid);
  const isOwn = uid===window.CU?.id;
  const isAdmin = window.CU?.role==='admin';

  // Show private locked view if: profile is private AND viewer is not following AND not own profile AND not admin
  if(u?.privateProfile && !iFollow && !isOwn && !isAdmin){
    const body = document.getElementById('modal-user-body');
    if(!body){ _origVUP48.call(this,uid); return; }

    body.innerHTML = `
      <div style="background:linear-gradient(135deg,var(--acc),var(--acc2));height:80px;border-radius:var(--r) var(--r) 0 0;margin:-20px -20px 0;position:relative;overflow:hidden">
        ${u.banner?`<img src="${u.banner}" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0;filter:blur(6px);opacity:.5">`:''}
      </div>
      <div style="display:flex;align-items:flex-end;gap:12px;margin-top:-32px;margin-bottom:14px;position:relative;z-index:2">
        <div class="av" style="width:64px;height:64px;font-size:22px;background:${u.color||window.colFor?.(u.id)||'#7c5cfc'};border:4px solid var(--card);overflow:hidden;flex-shrink:0;filter:${u?.privateProfile?'none':'none'}">
          ${window.safeAvatarUrl?.(u.avatar)?`<img src="${window.safeAvatarUrl(u.avatar)}" alt="User avatar" class="av-img" decoding="async" loading="lazy">`:(u.av||window.initials?.(u.name)||'?')}
        </div>
        <div style="flex:1;padding-bottom:4px">
          <div style="font-size:16px;font-weight:800">${window.esc?.(u.name)||u.name} <span class="vb">✓</span></div>
          <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${window.esc?.(u.dept)||u.dept||''}</div>
        </div>
      </div>
                                
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--r);padding:28px 20px;text-align:center;margin-bottom:14px">
        <div style="font-size:40px;margin-bottom:10px">🔒</div>
        <div style="font-size:15px;font-weight:800;margin-bottom:6px">This account is private</div>
        <div style="font-size:12.5px;color:var(--t2);margin-bottom:16px;line-height:1.6">Follow ${window.esc?.(u.name)||u.name} to see their XP,<br>posts, badges and activity.</div>
        <button class="btn pri" onclick="toggleFollow('${uid}');document.querySelector('#modal-user-body .btn.pri')?.remove();viewUserProfile('${uid}')" style="padding:10px 28px;font-size:13.5px">
          + Follow
        </button>
      </div>`;
    window._openModal?.('modal-user');
    return;
  }

  // Otherwise render normally
  _origVUP48.call(this, uid);
};
// Wire it
window.viewUserProfile = function(uid){ window._origViewUserProfile(uid); };

// Inject privacy toggle into profile settings buttons row
const _origRP48 = window.renderProfile;
if(_origRP48) window.renderProfile = function(){
  _origRP48.call(this);
  setTimeout(()=>{
    const u = (window.S?.get('users')||[]).find(x=>x.id===window.CU?.id)||window.CU;
    if(!u||u.role==='guest') return;
    const btnRow = document.querySelector('#profile-content div[style*="flex-wrap:wrap"][style*="gap:7px"]');
    if(!btnRow||btnRow.querySelector('.private-toggle-btn')) return;
    const isPrivate = !!u.privateProfile;
    const btn = document.createElement('button');
    btn.className = `btn sec private-toggle-btn`;
    btn.style.cssText = isPrivate ? 'border-color:var(--acc);color:var(--acc);background:rgba(var(--acc-rgb),0.08)' : '';
    btn.innerHTML = isPrivate ? '🔒 Private' : '🔓 Public';
    btn.title = isPrivate ? 'Profile is private — click to make public' : 'Profile is public — click to make private';
    btn.onclick = ()=>{
      const newVal = !isPrivate;
      setProfilePrivate(newVal);
      window.toast?.(newVal ? '🔒 Profile set to private' : '🔓 Profile is now public', 'ok');
      window.renderProfile?.();
    };
    btnRow.appendChild(btn);
  }, 80);
};

// Show a "🔒 Private" badge on profile page near the name
const _origRP48b = window.renderProfile;
if(_origRP48b) window.renderProfile = function(){
  _origRP48b.call(this);
  setTimeout(()=>{
    const u = (window.S?.get('users')||[]).find(x=>x.id===window.CU?.id)||window.CU;
    if(!u||!u.privateProfile) return;
    // Find the name heading on own profile and add badge if not there
    const pcard = document.querySelector('#profile-content .pcard');
    if(!pcard||pcard.querySelector('.private-badge-inline')) return;
    const nameEl = pcard.querySelector('div[style*="font-size:18px"]');
    if(!nameEl||nameEl.querySelector('.private-badge-inline')) return;
    const badge = document.createElement('span');
    badge.className = 'private-badge-inline';
    badge.style.cssText = 'font-size:11px;font-weight:700;color:var(--acc);background:rgba(var(--acc-rgb),0.1);border:1px solid rgba(var(--acc-rgb),0.25);padding:2px 8px;border-radius:99px;margin-left:7px;vertical-align:middle';
    badge.textContent = '🔒 Private';
    nameEl.appendChild(badge);
  }, 100);
};

})(); // end batch



  } // end _init
  if(document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", _init);
  } else {
  } // end _init
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _init);
  } else {
    _init();
  }
})();
