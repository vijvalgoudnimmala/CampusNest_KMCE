/* chat polling and the rating widget */
// ── SEARCH ──
// ── CHAT POLLING ──
let _chatPollTimer=null;
function startChatPoll(){
  if(_chatPollTimer) return;
  _chatPollTimer=setInterval(()=>{
    if(typeof syncOne==='function') syncOne('cn_chats').then(()=>{
      const v=document.getElementById('view-chat');
      if(v&&v.classList.contains('on')){
        if(_chatSearchActive && _chatSearchQuery){
          _doChatSearch(_chatSearchQuery);
        }
        renderChatMsgs(); refreshBadges(); checkTyping();
      }
    }).catch(()=>{});
    const v=document.getElementById('view-chat');
    if(v&&v.classList.contains('on')){ checkTyping(); }
  },1500); // 1.5s chat poll for real-time feel
}
function stopChatPoll(){ if(_chatPollTimer){clearInterval(_chatPollTimer);_chatPollTimer=null;} }

// ── FEEDBACK (right-col widget) ──
let _currentRating = 0;
const STAR_LABELS = ['','😞 Poor','😐 Fair','🙂 Good','😊 Great','🤩 Excellent!'];

// Old topbar modal (kept for backward compat but not shown)
function openFeedbackModal(){
  _currentRating = 0;
  if(document.getElementById('star-label')) document.getElementById('star-label').textContent = '';
  if(document.getElementById('fb-text')) document.getElementById('fb-text').value = '';
  updateStarUI(0);
  document.getElementById('ovl').classList.add('open');
  document.querySelectorAll('#ovl .modal').forEach(m=>m.style.display='none');
  document.getElementById('modal-feedback').style.display='block';
}
function setRating(n){
  _currentRating = n;
  updateStarUI(n);
  if(document.getElementById('star-label')) document.getElementById('star-label').textContent = STAR_LABELS[n];
}
function updateStarUI(n){
  document.querySelectorAll('#star-rating .star').forEach((s,i)=>{
    s.style.opacity = i < n ? '1' : '0.3';
    s.style.transform = i < n ? 'scale(1.15)' : 'scale(1)';
  });
}
function submitFeedback(){
  if(!_currentRating){ toast('Please select a star rating','err'); return; }
  const text = (document.getElementById('fb-text')||{}).value||'';
  saveFeedbackEntry(_currentRating, text.trim());
  closeModal();
  // Update the right-col feedback widget to show thank-you (feedback flag is set in saveFeedbackEntry)
  renderFeedbackWidget();
  toast('Thanks for your feedback! ⭐','xp');
}

// Right-col widget rating
let _rcRating = 0;
function rcSetRating(n){
  _rcRating = n;
  const widget = document.getElementById('rc-feedback-widget');
  const stars = widget ? widget.querySelectorAll('.rc-star') : [];
  stars.forEach((s,i)=> s.classList.toggle('on', i < n));
  const lbl = document.getElementById('rc-star-label');
  if(lbl) lbl.textContent = STAR_LABELS[n];
}
function rcSubmitFeedback(){
  if(!_rcRating){ toast('Please tap a star first','err'); return; }
  const widget = document.getElementById('rc-feedback-widget');
  const fbTextEl = widget ? widget.querySelector('textarea') : document.getElementById('rc-fb-text');
  const text = (fbTextEl||{}).value||'';
  saveFeedbackEntry(_rcRating, text.trim());
  // renderFeedbackWidget will show thank-you since cn_fb_done_* is now set
  renderFeedbackWidget();
  toast('Thanks for rating CampusNest! ⭐','xp');
}

// Core: store review inside cn_notifs (type:'review') — no separate table needed
function saveFeedbackEntry(rating, text){
  if(CU && _hasReviewed()){
    toast('You already reviewed CampusNest ⭐','info');
    renderFeedbackWidget();
    return false;
  }
  if(!DB.reviews) DB.reviews = [];
  const entry = {
    id: 'rv'+Date.now(),
    type: 'review',
    uid: CU ? CU.id : 'guest',
    name: CU ? CU.name : 'Guest',
    dept: CU ? (CU.dept||'') : '',
    year: CU ? (CU.year||'') : '',
    rating,
    text,
    time: Date.now()
  };
  DB.reviews.push(entry);
  // Save review into cn_notifs table (which exists) with type:'review'
  S.push('notifs', entry);
  // Cache reviews in localStorage so landing page can show them without login
  _cachePublicReviews();
  // Mark this user as having submitted feedback (persisted across refreshes)
  if(CU) localStorage.setItem('cn_fb_done_'+CU.id, '1');
  return true;
  // Also push a separate human-readable admin notification
  S.push('notifs',{
    id:genId('n'), uid:'admin', ico:'⭐', bg:'#fff7ed',
    txt:`<strong>${esc(entry.name)}</strong> rated ${rating}/5${text?' — "'+esc(text.slice(0,50))+'"':''}`,
    time:Date.now(), read:false
  });
}

// Cache the latest 10 reviews to localStorage for landing page display (no auth needed)
function _cachePublicReviews(){
  try {
    const revs = (DB.reviews||[]).filter(r=>r&&r.text&&r.text.trim().length>5).slice(-10);
    const slim = revs.map(r=>({ name:r.name||'KMCE Student', dept:r.dept||'KMCE', year:r.year||'', rating:r.rating||5, text:r.text.trim() }));
    localStorage.setItem('cn_public_reviews_v2', JSON.stringify(slim));
    try{ localStorage.removeItem('cn_public_reviews'); }catch(e){}
  } catch(e){}
}
window._cachePublicReviews = _cachePublicReviews;

// ── XP BADGES (GitHub-style) ──
function getBadges(u, _cachedPosts){
  const xp = u.xp||0;
  const allPosts = _cachedPosts || (S.get('posts')||[]);
  const posts = allPosts.filter(p=>p.uid===u.id);
  const answers = allPosts.flatMap(p=>(p.answers||[]).filter(a=>a.uid===u.id));
  const bestAnswers = allPosts.filter(p=>p.bestAns && p.answers && p.answers.find(a=>a.uid===u.id&&String(a.time)===String(p.bestAns)));
  const badges = [];
  if(xp>=1000) badges.push({ico:'👑',label:'Legend',color:'#f59e0b'});
  if(xp>=500)  badges.push({ico:'🔥',label:'Expert',color:'#ef4444'});
  if(xp>=300)  badges.push({ico:'⭐',label:'Helper',color:'#8b5cf6'});
  if(xp>=150)  badges.push({ico:'📘',label:'Contributor',color:'#3b82f6'});
  if(xp>=50)   badges.push({ico:'🌱',label:'Explorer',color:'#10b981'});
  if(posts.filter(p=>p.type==='notes').length>=5) badges.push({ico:'📚',label:'Scholar',color:'#06b6d4'});
  if(posts.filter(p=>p.type==='market').length>=3) badges.push({ico:'🛍️',label:'Trader',color:'#f97316'});
  if(bestAnswers.length>=3) badges.push({ico:'💡',label:'Solver',color:'#eab308'});
  if(answers.length>=20) badges.push({ico:'✍️',label:'Answerer',color:'#64748b'});
  if((u.followers||[]).length>=10) badges.push({ico:'👥',label:'Influencer',color:'#ec4899'});
  return badges.slice(0,6); // max 6 badges shown
}
function renderBadges(u, _cachedPosts){
  const badges=getBadges(u, _cachedPosts);
  if(!badges.length) return '<div style="font-size:12px;color:var(--t3)">Keep earning XP to unlock badges! 🏅</div>';
  return badges.map((b,i)=>`<span class="cn-badge" title="${esc(b.label)}" style="animation-delay:${(i*0.05).toFixed(2)}s;border-color:${b.color}55;background:linear-gradient(135deg,${b.color}22,${b.color}0d)">
    <span class="cn-badge-ico" style="background:linear-gradient(135deg,${b.color},${b.color}b3)">${b.ico}</span>${esc(b.label)}</span>`).join('');
}

// ── CLICK NAME → PROFILE ──
function nameClick(uid){
  if(!uid || uid==='admin' || uid==='guest') return;
  if(!CU) return;
  if(uid===CU.id){
    goView('profile', document.getElementById('ni-profile'));
    return;
  }
  viewUserProfile(uid);
}

// ── 5. SAVED POSTS VIEW ──
function renderSaved(){
  const meUser=getUser(CU.id)||CU;
  const bookmarks=meUser.bookmarks||[];
  const posts=(S.get('posts')||[]).filter(p=>bookmarks.includes(p.id)).sort((a,b)=>b.time-a.time);
  const el=document.getElementById('saved-list');
  if(!el) return;
  if(!posts.length){
    el.innerHTML=`<div class="empty"><div class="empty-ico">🔖</div><p>No saved posts yet.</p><button class="btn pri" style="margin-top:12px" onclick="goView('feed',document.getElementById('ni-feed'))">Browse the feed →</button></div>`;
    return;
  }
  el.innerHTML=posts.map(postCard).join('');
}

// ── 1. FORGOT PASSWORD ──
function showForgotPassModal(){ setAuthView('forgot');
  const _ih=document.getElementById('ifp-hall'), _li=document.getElementById('li-email');
  if(_ih) _ih.value = (_li && _li.value && _li.value.indexOf('@')<0) ? _li.value.toUpperCase() : '';
  const _idb=document.getElementById('ifp-dob'); if(_idb) _idb.value='';
  return;
  document.getElementById('fp-email').value=document.getElementById('li-email').value||'';
  document.getElementById('fp-hall').value='';
  document.getElementById('fp-err').style.display='none';
  document.getElementById('fp-err').textContent='';
  document.getElementById('fp-step1').style.display='block';
  document.getElementById('fp-step2').style.display='none';
  document.getElementById('ovl-forgot').style.display='flex';
}
function closeForgotModal(){
  document.getElementById('ovl-forgot').style.display='none';
  _fpVerifiedUid=null;
}
let _fpVerifiedUid=null;
let _fpMethod='email'; // 'email' | 'hall'

function fpSetMethod(m){
  _fpMethod=m;
  const emailBtn=document.getElementById('fp-method-email');
  const hallBtn=document.getElementById('fp-method-hall');
  const emailDiv=document.getElementById('fp-email-method');
  const hallDiv=document.getElementById('fp-hall-method');
  if(emailBtn&&hallBtn){
    emailBtn.style.background=m==='email'?'var(--acc)':'none';
    emailBtn.style.color=m==='email'?'#fff':'var(--t2)';
    hallBtn.style.background=m==='hall'?'var(--acc)':'none';
    hallBtn.style.color=m==='hall'?'#fff':'var(--t2)';
  }
  if(emailDiv) emailDiv.style.display=m==='email'?'block':'none';
  if(hallDiv)  hallDiv.style.display=m==='hall'?'block':'none';
  const errEl=document.getElementById('fp-err');
  if(errEl) errEl.style.display='none';
}
window.fpSetMethod=fpSetMethod;

async function verifyForgotPass(){
  const errEl=document.getElementById('fp-err');
  errEl.style.display='none';
  const btn=document.getElementById('fp-verify-btn');
  btn.textContent='Verifying…'; btn.disabled=true;
  try{
    let users=DB.users;
    if(!users.length){
      const rows=await sbFetch('GET','cn_users?select=data&order=updated_at.asc&limit=500');
      users=rows.map(parseRow).filter(Boolean);
      DB.users=users;
    }
    let user=null;
    if(_fpMethod==='hall'){
      // Hall ticket + DOB path
      const hall=(document.getElementById('fp-hall2')?.value||'').trim().toLowerCase();
      const dob=(document.getElementById('fp-dob')?.value||'').trim(); // YYYY-MM-DD from date input
      if(!hall||!dob){ errEl.textContent='Please fill in your hall ticket and date of birth.'; errEl.style.display='block'; btn.textContent='Verify Identity →'; btn.disabled=false; return; }
      user=users.find(u=>
        u.hall&&u.hall.toLowerCase()===hall&&
        u.dob&&u.dob===dob&&
        u.status==='approved'&&u.role!=='guest'
      );
      if(!user){ errEl.textContent='No account found with that hall ticket and date of birth combination.'; errEl.style.display='block'; btn.textContent='Verify Identity →'; btn.disabled=false; return; }
    } else {
      // Email + hall ticket path (original)
      const email=(document.getElementById('fp-email')?.value||'').trim().toLowerCase();
      const hall=(document.getElementById('fp-hall')?.value||'').trim().toLowerCase();
      if(!email||!hall){ errEl.textContent='Please fill both fields.'; errEl.style.display='block'; btn.textContent='Verify Identity →'; btn.disabled=false; return; }
      user=users.find(u=>
        u.email&&u.email.toLowerCase()===email&&
        u.hall&&u.hall.toLowerCase()===hall&&
        u.status==='approved'&&u.role!=='guest'
      );
      if(!user){ errEl.textContent='No approved account found with that email and hall ticket combination.'; errEl.style.display='block'; btn.textContent='Verify Identity →'; btn.disabled=false; return; }
    }
    _fpVerifiedUid=user.id;
    document.getElementById('fp-step1').style.display='none';
    document.getElementById('fp-step2').style.display='block';
    document.getElementById('fp-new').value='';
    document.getElementById('fp-cnf').value='';
  }catch(e){
    errEl.textContent='Verification failed. Please try again.';
    errEl.style.display='block';
  }
  btn.textContent='Verify Identity →'; btn.disabled=false;
}
async function submitNewPassword(){
  const newV=document.getElementById('fp-new').value;
  const cnf=document.getElementById('fp-cnf').value;
  const errEl=document.getElementById('fp-err2');
  errEl.style.display='none';
  if(!newV||!cnf){ errEl.textContent='Please fill both fields.'; errEl.style.display='block'; return; }
  if(newV.length<8){ errEl.textContent='Password must be at least 8 characters.'; errEl.style.display='block'; return; }
  if(newV!==cnf){ errEl.textContent='Passwords do not match.'; errEl.style.display='block'; return; }
  if(!_fpVerifiedUid){ errEl.textContent='Session expired. Please start again.'; errEl.style.display='block'; return; }
  const users=DB.users;
  const i=users.findIndex(u=>u.id===_fpVerifiedUid);
  if(i<0){ errEl.textContent='User not found. Please try again.'; errEl.style.display='block'; return; }
  users[i].pass=await hashPass(newV);
  sbSave('cn_users',users[i].id,users[i]);
  DB.users=users;
  _fpVerifiedUid=null;
  closeForgotModal();
  toast('Password reset successfully! You can now sign in. 🔑','xp');
}

// ── 7. DAILY STREAK ──
function checkDailyStreak(){
  if(!CU) return;
  const key='cn_streak_'+CU.id;
  const data=JSON.parse(localStorage.getItem(key)||'{"streak":0,"lastDay":""}');
  const today=new Date().toDateString();
  const yesterday=new Date(Date.now()-MS_DAY).toDateString();
  if(data.lastDay===today) return data;
  if(data.lastDay===yesterday){
    data.streak=(data.streak||0)+1;
  } else if(data.lastDay!==today){
    data.streak=1;
  }
  data.lastDay=today;
  localStorage.setItem(key,JSON.stringify(data));
  // Give streak XP bonus
  const bonus=data.streak===7?50:data.streak===3?15:data.streak>=14?100:5;
  giveXp(bonus,'Daily login streak');
  if(data.streak===7||data.streak===14||data.streak===30)
    toast(`🔥 ${data.streak}-day streak! +${bonus} bonus XP!`,'xp');
  else
    toast(`🔥 Day ${data.streak} streak! +${bonus} XP`,'xp');
  return data;
}
function renderStreakWidget(){
  const key='cn_streak_'+CU.id;
  const data=JSON.parse(localStorage.getItem(key)||'{"streak":0,"lastDay":""}');
  const el=document.getElementById('rc-streak');
  if(!el) return;
  const streak=data.streak||0;
  const flame=streak>=7?'🔥':streak>=3?'⚡':'🌱';
  const goal=7, pct=Math.min(100, Math.round((Math.min(streak,goal)/goal)*100));
  const R=22, C=2*Math.PI*R;
  const dots=[1,2,3,4,5,6,7].map(d=>`<i class="${d<=Math.min(streak,7)?'on':''}"></i>`).join('');
  el.innerHTML=`<div class="rc-streak">
      <div class="rc-streak-ring">
        <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
          <circle cx="26" cy="26" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/>
          <circle cx="26" cy="26" r="${R}" fill="none" stroke="url(#rcs-g)" stroke-width="5" stroke-linecap="round"
                  stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-pct/100)).toFixed(1)}"/>
          <defs><linearGradient id="rcs-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="var(--acc)"/><stop offset="100%" stop-color="var(--acc3)"/>
          </linearGradient></defs>
        </svg>
        <div class="rc-streak-ico" aria-hidden="true">${flame}</div>
      </div>
      <div style="flex:1;min-width:0">
        <div style="font-size:16px;font-weight:800;color:var(--t1);line-height:1.1">${streak} day${streak!==1?'s':''}</div>
        <div style="font-size:10.5px;color:var(--t3);margin-top:2px">${streak>=7?'Week complete — bonus unlocked!':'Log in daily for bonus XP'}</div>
      </div>
    </div>
    <div class="rc-days" aria-hidden="true">${dots}</div>`;
}

// ── 10. ONLINE USERS COUNTER ──
function renderOnlineCounter(){
  const el=document.getElementById('rc-online');
  if(!el) return;
  const users=S.get('users')||[];
  const posts=S.get('posts')||[];
  const cutoff=Date.now()-24*3600*1000;
  const recent=new Map();
  posts.filter(p=>p.time>cutoff).forEach(p=>{ if(p.uid) recent.set(p.uid, true); });
  users.filter(u=>u.joined>cutoff).forEach(u=>recent.set(u.id, true));
  // only real students — the admin account is not part of the campus crowd
  const visible=users.filter(u=>u.role==='student');
  const active=visible.filter(u=>recent.has(u.id)).slice(0,5);
  const count=Math.max(visible.filter(u=>recent.has(u.id)).length,1);
  el.innerHTML=`<div style="display:flex;align-items:baseline;gap:6px">
      <span style="font-size:18px;font-weight:800;color:var(--t1);letter-spacing:-.5px">${count}</span>
      <span style="font-size:11.5px;color:var(--t2)">student${count!==1?'s':''} active today</span>
    </div>
    ${active.length?`<div class="rc-avs">${active.map(u=>`<span style="background:${u.color||'var(--acc)'}" title="${esc(u.name)}">${esc(u.av||initials(u.name))}</span>`).join('')}</div>`:''}`;
}

// ── 2. ENHANCED GLOBAL SEARCH (users + posts + notes) ──
function handleSearch(q){
  const clearBtn=document.getElementById('gsearch-clear');
  if(clearBtn) clearBtn.style.display=q?'flex':'none';
  if(!q||q.length<2){
    // restore normal feed view
    const feedList=document.getElementById('feed-list');
    const srHeader=document.getElementById('search-results-header');
    if(srHeader) srHeader.style.display='none';
    renderFeed();
    return;
  }
  const ql=q.toLowerCase();
  const allPosts=S.get('posts')||[];
  const allUsers=S.get('users')||[];

  // match users
  const matchUsers=allUsers.filter(u=>u.status==='approved'&&u.role==='student'&&(
    (u.name||'').toLowerCase().includes(ql)||
    (u.dept||'').toLowerCase().includes(ql)||
    (u.hall||'').toLowerCase().includes(ql)
  ));
  const matchedAuthorIds=new Set(matchUsers.map(u=>u.id));

  // match posts by content
  const matchPosts=allPosts.filter(p=>
    (p.title||'').toLowerCase().includes(ql)||
    (p.body||'').toLowerCase().includes(ql)||
    (p.tags||[]).some(t=>t.toLowerCase().includes(ql))||
    (p.subject||'').toLowerCase().includes(ql)||
    (p.itemName||'').toLowerCase().includes(ql)||
    matchedAuthorIds.has(p.uid)
  ).sort((a,b)=>b.time-a.time);

  // categorise
  const resPosts   = matchPosts.filter(p=>p.type==='post'||!p.type);
  const resNotes   = matchPosts.filter(p=>p.type==='notes');
  const resMarket  = matchPosts.filter(p=>p.type==='market');
  const resDoubts  = matchPosts.filter(p=>p.type==='doubts');

  // Switch to feed view and inject search results
  goView('feed', document.getElementById('ni-feed'));

  // inject search results header if not present
  let srHeader=document.getElementById('search-results-header');
  if(!srHeader){
    srHeader=document.createElement('div');
    srHeader.id='search-results-header';
    const feedEl=document.getElementById('view-feed');
    if(feedEl) feedEl.insertBefore(srHeader, feedEl.querySelector('#feed-list'));
  }

  srHeader.style.display='block';
  srHeader.innerHTML=`
    <div style="margin-bottom:14px">
      <div style="font-size:18px;font-weight:800;margin-bottom:2px">Search Results</div>
      <div style="font-size:12px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">"${esc(q)}" — ${matchPosts.length+matchUsers.length} results</div>
    </div>
    <div class="tabs" style="margin-bottom:14px" id="sr-tabs">
      <button class="tab on" onclick="srTab(this,'all')">All (${matchPosts.length+matchUsers.length})</button>
      <button class="tab" onclick="srTab(this,'people')">👤 People (${matchUsers.length})</button>
      <button class="tab" onclick="srTab(this,'notes')">📚 Notes (${resNotes.length})</button>
      <button class="tab" onclick="srTab(this,'market')">🛍 Items (${resMarket.length})</button>
      <button class="tab" onclick="srTab(this,'doubts')">💡 Doubts (${resDoubts.length})</button>
      <button class="tab" onclick="srTab(this,'posts')">📢 Posts (${resPosts.length})</button>
    </div>`;

  // store for tab switching
  window._srData = { q, matchUsers, matchPosts, resPosts, resNotes, resMarket, resDoubts };
  renderSearchResults('all');
}

function srTab(btn, type){
  document.querySelectorAll('#sr-tabs .tab').forEach(t=>t.classList.remove('on'));
  btn.classList.add('on');
  renderSearchResults(type);
  haptic([6]);
}
window.srTab = srTab;

function renderSearchResults(type){
  const d = window._srData; if(!d) return;
  const list = document.getElementById('feed-list'); if(!list) return;
  let html = '';

  const userCards = d.matchUsers.length ? `
    <div style="margin-bottom:16px">
      <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px">👤 People</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px">
        ${d.matchUsers.slice(0,8).map(u=>`
          <div class="card" style="display:flex;align-items:center;gap:9px;padding:10px;cursor:pointer" onclick="viewUserProfile('${u.id}')">
            ${avEl(u,32,11)}<div><div style="font-weight:700;font-size:12.5px">${esc(u.name)}</div><div style="font-size:10.5px;color:var(--t3)">${esc(u.dept)}</div></div>
          </div>`).join('')}
      </div>
    </div>` : '';

  if(type==='all'){
    if(!d.matchUsers.length && !d.matchPosts.length){
      html=`<div class="empty"><div class="empty-ico">🔍</div><p style="font-weight:600">No results for "${esc(d.q)}"</p><p style="font-size:12px;color:var(--t3);margin-top:4px">Try different keywords or check spelling</p></div>`;
    } else {
      html += userCards;
      if(d.matchPosts.length) html += `<div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px">📄 Content</div>` + d.matchPosts.slice(0,20).map(postCard).join('');
    }
  } else if(type==='people'){
    html = d.matchUsers.length ? userCards : `<div class="empty"><div class="empty-ico">👤</div><p>No matching students</p></div>`;
  } else {
    const map = {notes:d.resNotes, market:d.resMarket, doubts:d.resDoubts, posts:d.resPosts};
    const items = map[type]||[];
    html = items.length ? items.map(postCard).join('') : `<div class="empty"><div class="empty-ico">🔍</div><p>No ${type} matching "${esc(d.q)}"</p></div>`;
  }
  list.innerHTML = html;
}

// Clear search results header when navigating away + handle timetable + notifs swipe
const _srGoView = window.goView;
window.goView = function(view, navEl){
  if(_srGoView) _srGoView(view, navEl);
  if(view !== 'feed'){
    const srHeader = document.getElementById('search-results-header');
    if(srHeader) srHeader.style.display='none';
  }
  if(view === 'timetable'){
    // Always reset to own section on open
    _ttActiveSection = null;
    setTimeout(renderTimetable, 50);
  }
  if(view==='notifs') setTimeout(attachSwipeToDismiss, 100);
};

// ── 11. KEYBOARD SHORTCUTS ──
document.addEventListener('keydown',function(e){
  if(!CU) return;
  if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable) return;
  if(e.key==='/'){ e.preventDefault(); const s=document.getElementById('gsearch'); if(s){s.focus();} }
  if(e.key==='Escape'){ closeModal(); }
  if(e.key==='n'&&!e.ctrlKey&&!e.metaKey){ openModal('modal-post'); }
  if(e.key==='f'&&!e.ctrlKey&&!e.metaKey){ goView('feed',document.getElementById('ni-feed')); }
  if(e.key==='m'&&!e.ctrlKey&&!e.metaKey){ goView('chat',document.getElementById('ni-chat')); }
});

// ── 13. EMPTY STATE CTAs ──
function emptyState(ico, msg, cta, action){
  return `<div class="empty"><div class="empty-ico">${ico}</div><p>${msg}</p>${cta?`<button class="btn pri" style="margin-top:12px" onclick="${action}">${cta}</button>`:''}</div>`;
}

// ── 14. BORROW REQUEST SUCCESS ANIMATION ──
function confirmBorrow(){
  const msg=document.getElementById('borrow-msg').value.trim();
  const dur=document.getElementById('borrow-dur').value;
  if(!msg){ toast('Add a message to the lender','err'); return; }
  const p=(S.get('posts')||[]).find(x=>x.id===pendingBorrowId); if(!p) return;
  _sendMsg(p.uid,`Hi! I'd like to borrow "${p.itemName||p.title}" for ${dur}. ${msg}`);
  pushNotif(p.uid,'🛍️','#e8f0ff',`<strong>${esc(CU.name)}</strong> wants to borrow: ${esc(p.itemName||p.title)}`);
  // Success animation inside modal
  const modal=document.getElementById('modal-borrow');
  if(modal){
    modal.innerHTML=`<div style="text-align:center;padding:32px 20px">
      <div style="font-size:52px;margin-bottom:12px">✅</div>
      <div style="font-size:16px;font-weight:700;margin-bottom:6px">Request Sent!</div>
      <div style="font-size:13px;color:var(--t2);margin-bottom:18px">Your borrow request was sent. Check your messages for a reply.</div>
      <button class="btn pri" onclick="closeModal();goView('chat',document.getElementById('ni-chat'))">Open Messages →</button>
    </div>`;
    setTimeout(()=>{ closeModal(); goView('chat',document.getElementById('ni-chat')); },3000);
  } else {
    closeModal();
    toast('Request sent! Opening chat…');
    goView('chat',document.getElementById('ni-chat'));
  }
  // Show lend receipt
  if(typeof showLendReceipt==='function') setTimeout(()=>showLendReceipt(pendingBorrowId, CU.id), 500);
}

// ── 17. ADMIN ANNOUNCEMENT ──
function sendAnnouncement(){
  if(CU.role!=='admin'){ toast('Admins only','err'); return; }
  const title=document.getElementById('ann-title').value.trim();
  const body=document.getElementById('ann-body').value.trim();
  const type=document.getElementById('ann-type').value;
  if(!title||!body){ toast('Fill in title and message','err'); return; }
  const typeMap={info:{ico:'📢',bg:'#e8f0ff'},event:{ico:'🎉',bg:'#f0e8ff'},warn:{ico:'⚠️',bg:'#ffe8e4'}};
  const t=typeMap[type]||typeMap.info;
  const users=S.get('users')||[];
  const approved=users.filter(u=>u.status==='approved'&&u.id!=='admin');
  // Post as pinned community post
  S.push('posts',{id:genId('p'),uid:CU.id,type:'post',title:`[${type.toUpperCase()}] ${title}`,body,tags:['announcement'],time:Date.now(),likes:[],comments:[],pinned:true,imageData:null});
  // Push notification to all users
  approved.forEach(u=>{
    S.push('notifs',{id:genId('n')+Math.random(),uid:u.id,ico:t.ico,bg:t.bg,txt:`<strong>Admin Announcement:</strong> ${esc(title)} — ${esc(body.slice(0,80))}${body.length>80?'…':''}`,time:Date.now(),read:false});
  });
  closeModal();
  document.getElementById('ann-title').value=''; document.getElementById('ann-body').value='';
  toast(`📢 Announcement sent to ${approved.length} students!`,'xp');
  renderFeed();
}

// ── 16. BULK APPROVE/REJECT ──
function toggleAllPending(checked){
  document.querySelectorAll('.pend-chk').forEach(c=>c.checked=checked);
}
async function bulkApprove(){
  const ids=[...document.querySelectorAll('.pend-chk:checked')].map(c=>c.value);
  if(!ids.length){ toast('Select at least one user','err'); return; }
  if(!(await cnConfirm(`Approve ${ids.length} user(s)?`, 'Bulk Approve', '✅'))) return;
  const btn=document.getElementById('btn-bulk-approve');
  if(btn){ btn.disabled=true; btn.textContent='Approving…'; }
  try {
    ids.forEach(id=>approveUser(id));
    toast(`✅ ${ids.length} user(s) approved!`,'xp');
  } finally {
    if(btn){ btn.disabled=false; btn.textContent='Approve Selected'; }
  }
}
async function bulkReject(){
  const ids=[...document.querySelectorAll('.pend-chk:checked')].map(c=>c.value);
  if(!ids.length){ toast('Select at least one user','err'); return; }
  if(!(await cnConfirm(`Reject ${ids.length} user(s)?`, 'Bulk Reject', '❌'))) return;
  const btn=document.getElementById('btn-bulk-reject');
  if(btn){ btn.disabled=true; btn.textContent='Rejecting…'; }
  try {
    const users=S.get('users')||[];
    ids.forEach(id=>{
      const i=users.findIndex(u=>u.id===id); if(i<0) return;
      users[i].status='rejected'; S.save('users',users[i]);
    });
    toast(`${ids.length} user(s) rejected.`);
    renderAdmin();
  } finally {
    if(btn){ btn.disabled=false; btn.textContent='Reject Selected'; }
  }
}

// ══════════════════════════════════════════════════════════
// FEATURE 1 — ONBOARDING TOUR
