/* welcome stepper and guided tour */
// ══════════════════════════════════════════════════════════
function startOnboarding(){ if(CU){ localStorage.removeItem('cn_guide_done_'+CU.id); renderInlineWelcome(); goView('feed', document.getElementById('ni-feed')); } return;
  const steps=[
    {sel:'#ni-feed',title:'🏠 Community Feed',msg:'See all posts, notes, items and doubts from your campus in one place.'},
    {sel:'#ni-notes',title:'📚 Notes & Resources',msg:'Share and download academic materials. Earn 25 XP per upload!'},
    {sel:'#ni-doubts',title:'💡 Doubt Discussion',msg:'Ask questions, get answers from peers, and earn XP for helping others.'},
    {sel:'#fab',title:'✨ Create Anything',msg:'Tap + to post, share notes, ask doubts, create polls, or schedule a post.'},
    {sel:'#ni-profile',title:'👤 Your Profile',msg:'Track your XP, badges, followers, and manage everything from here.'},
  ];
  let step=0;
  const overlay=document.createElement('div');
  overlay.id='tour-overlay';
  overlay.style.cssText='position:fixed;inset:0;z-index:9998;pointer-events:none';
  document.body.appendChild(overlay);

  function showStep(i){
    document.querySelectorAll('.tour-tip').forEach(e=>e.remove());
    if(i>=steps.length){ endTour(); return; }
    const s=steps[i];
    const el=document.querySelector(s.sel);
    if(!el){ step++; showStep(step); return; }
    const rect=el.getBoundingClientRect();
    const tip=document.createElement('div');
    tip.className='tour-tip';
    tip.style.cssText=`position:fixed;z-index:9999;background:var(--acc);color:#fff;border-radius:16px;padding:16px 18px;max-width:260px;box-shadow:0 8px 40px rgba(var(--acc-rgb),.5);pointer-events:all;animation:cardEntry .4s cubic-bezier(.16,1,.3,1) forwards`;
    const left=Math.min(Math.max(rect.left,12),window.innerWidth-280);
    const top=rect.bottom+10<window.innerHeight-140?rect.bottom+10:rect.top-140;
    tip.style.left=left+'px'; tip.style.top=top+'px';
    tip.innerHTML=`<div style="font-size:14px;font-weight:800;margin-bottom:5px">${s.title}</div>
      <div style="font-size:12.5px;opacity:.9;line-height:1.55;margin-bottom:12px">${s.msg}</div>
      <div style="display:flex;gap:8px;justify-content:space-between;align-items:center">
        <span style="font-size:11px;opacity:.7">${i+1} / ${steps.length}</span>
        <div style="display:flex;gap:6px">
          <button onclick="endTour()" style="background:rgba(255,255,255,.2);border:none;border-radius:8px;padding:5px 10px;font-size:11px;color:#fff;cursor:pointer">Skip</button>
          <button onclick="nextTourStep()" style="background:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11px;font-weight:700;color:var(--acc);cursor:pointer">${i===steps.length-1?'Finish!':'Next →'}</button>
        </div>
      </div>`;
    // Highlight the element
    el.style.outline='3px solid var(--acc)';
    el.style.outlineOffset='3px';
    el.setAttribute('data-tour-hi','1');
    document.body.appendChild(tip);
  }

  window.nextTourStep=function(){ 
    document.querySelectorAll('[data-tour-hi]').forEach(e=>{ e.style.outline=''; e.removeAttribute('data-tour-hi'); });
    step++; showStep(step); 
  };
  window.endTour=function(){ 
    document.querySelectorAll('.tour-tip,[data-tour-hi]').forEach(e=>{ if(e.classList&&e.classList.contains('tour-tip'))e.remove(); else{ e.style.outline=''; e.removeAttribute('data-tour-hi'); } });
    overlay.remove(); 
    localStorage.setItem('cn_tour_done_'+(CU?CU.id:''), '1');
  };
  showStep(0);
}
function maybeStartTour(){
  if(!CU) return;
  const tourKey = 'cn_tour_done_' + CU.id;
  if(!localStorage.getItem(tourKey)) _cnSetTimeout(startOnboarding, 1200);
}

// ── APP GUIDE (shown on first login) ──
const GUIDE_STEPS = [
  { ico:'🎉', title:'Welcome to CampusNest!', sub:'Your verified campus community', content:`<div style="font-size:13.5px;color:var(--t2);line-height:1.8">CampusNest is your <strong style="color:var(--t1)">all-in-one campus platform</strong> — built exclusively for verified college students.<br><br>Here's a quick tour of everything you can do. It only takes 30 seconds!</div>` },
  { ico:'🏠', title:'Community Feed', sub:'Stay in the loop', content:`<div style="display:grid;gap:10px"><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">📝</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Post anything</div><div style="font-size:12px;color:var(--t2)">Share updates, events, memes or questions with your campus</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">❤️</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Like & comment</div><div style="font-size:12px;color:var(--t2)">React to posts and join discussions with classmates</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">🔖</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Save posts</div><div style="font-size:12px;color:var(--t2)">Bookmark anything important to read later</div></div></div></div>` },
  { ico:'📚', title:'Notes & Resources', sub:'Ace your academics', content:`<div style="display:grid;gap:10px"><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">⬆️</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Upload notes → earn 25 XP</div><div style="font-size:12px;color:var(--t2)">Share PDFs, slides & study material and climb the leaderboard</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">⬇️</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Download for free</div><div style="font-size:12px;color:var(--t2)">Access notes shared by seniors and classmates</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">💡</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Ask & answer doubts</div><div style="font-size:12px;color:var(--t2)">Post academic questions, get peer answers, earn XP for helping</div></div></div></div>` },
  { ico:'💬', title:'Messages & Community', sub:'Connect with your campus', content:`<div style="display:grid;gap:10px"><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">💬</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Private & group chats</div><div style="font-size:12px;color:var(--t2)">Message any verified student directly or create group chats</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">🛍️</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Borrow & Lend</div><div style="font-size:12px;color:var(--t2)">List items to lend or find things you need from campus</div></div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:12px;display:flex;gap:10px;align-items:flex-start"><span style="font-size:20px">👥</span><div><div style="font-size:13px;font-weight:700;margin-bottom:2px">Follow classmates</div><div style="font-size:12px;color:var(--t2)">Follow people to see their posts first in your feed</div></div></div></div>` },
  { ico:'⚡', title:'XP & Leaderboard', sub:'Earn, rank, compete', content:`<div style="margin-bottom:14px;font-size:13px;color:var(--t2);line-height:1.7">Every action earns you <strong style="color:var(--gold)">XP points</strong>. Climb the weekly leaderboard and unlock exclusive badges!</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div style="background:var(--bg2);border-radius:var(--rs);padding:10px;text-align:center"><div style="font-size:20px;margin-bottom:3px">📤</div><div style="font-size:11px;font-weight:700">Upload notes</div><div style="font-size:13px;font-weight:800;color:var(--gold)">+25 XP</div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:10px;text-align:center"><div style="font-size:20px;margin-bottom:3px">✅</div><div style="font-size:11px;font-weight:700">Best answer</div><div style="font-size:13px;font-weight:800;color:var(--gold)">+15 XP</div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:10px;text-align:center"><div style="font-size:20px;margin-bottom:3px">📝</div><div style="font-size:11px;font-weight:700">Post content</div><div style="font-size:13px;font-weight:800;color:var(--gold)">+5 XP</div></div><div style="background:var(--bg2);border-radius:var(--rs);padding:10px;text-align:center"><div style="font-size:20px;margin-bottom:3px">🔥</div><div style="font-size:11px;font-weight:700">Daily streak</div><div style="font-size:13px;font-weight:800;color:var(--gold)">+10 XP</div></div></div>` },
  { ico:'✨', title:'You\'re all set!', sub:'Start exploring CampusNest', content:`<div style="text-align:center;padding:10px 0"><div style="font-size:48px;margin-bottom:12px">🚀</div><div style="font-size:14px;color:var(--t2);line-height:1.8;margin-bottom:18px">Tap <strong style="color:var(--acc)">+ Create</strong> to make your first post, or explore the <strong style="color:var(--acc)">Community Feed</strong> to see what's happening on campus.<br><br>Pro tip: Upload your first set of notes to earn <strong style="color:var(--gold)">25 XP</strong> right away!</div><button class="btnfull" onclick="closeGuide();setTimeout(()=>toggleFab(),200)" style="font-size:14px;padding:12px">🎯 Start Exploring →</button></div>` },
];
let _guideStep = 0;

function maybeShowGuide(){
  if(!CU || CU.role==='guest') return;
  const key = 'cn_guide_done_' + CU.id;
  if(!localStorage.getItem(key)) showAppGuide();
}
function showAppGuide(){
  _guideStep = 0;
  _openModal('modal-app-guide');
  renderGuideStep();
}
function renderGuideStep(){
  const s = GUIDE_STEPS[_guideStep];
  if(!s) return;
  document.getElementById('guide-ico').textContent = s.ico;
  document.getElementById('guide-title').textContent = s.title;
  document.getElementById('guide-sub').textContent = s.sub;
  document.getElementById('guide-content').innerHTML = s.content;
  document.getElementById('guide-counter').textContent = `${_guideStep+1} / ${GUIDE_STEPS.length}`;
  // Dots
  document.getElementById('guide-dots').innerHTML = GUIDE_STEPS.map((_,i)=>`<div style="width:${i===_guideStep?'20px':'8px'};height:8px;border-radius:4px;background:${i===_guideStep?'var(--acc)':'var(--border)'};transition:all .3s"></div>`).join('');
  // Back/next buttons
  document.getElementById('guide-back-btn').style.visibility = _guideStep===0?'hidden':'visible';
  const nb = document.getElementById('guide-next-btn');
  nb.textContent = _guideStep===GUIDE_STEPS.length-1 ? '🎉 Done!' : 'Next →';
}
function guideStep(dir){
  const next = _guideStep + dir;
  if(next < 0) return;
  if(next >= GUIDE_STEPS.length){ closeGuide(); return; }
  _guideStep = next;
  renderGuideStep();
}
function closeGuide(){
  if(CU) localStorage.setItem('cn_guide_done_'+CU.id,'1');
  closeModal();
}

// ══════════════════════════════════════════════════════════
// FEATURE 2 — CHANGE PASSWORD
// ══════════════════════════════════════════════════════════
async function submitChangePass(){
  const oldV=document.getElementById('cp-old').value;
  const newV=document.getElementById('cp-new').value;
  const cnf=document.getElementById('cp-cnf').value;
  const err=document.getElementById('cp-err');
  err.style.display='none';
  const showErr=m=>{err.textContent=m;err.style.display='block';};
  if(!oldV||!newV||!cnf){showErr('Please fill all fields');return;}
  if(newV.length<8){showErr('New password must be at least 8 characters');return;}
  if(newV!==cnf){showErr('New passwords do not match');return;}
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id); if(!me){showErr('User not found');return;}
  const passOk = await verifyPass(oldV, me.pass);
  if(!me||!passOk){showErr('Current password is incorrect');return;}
  me.pass=await hashPass(newV);
  S.save('users',me); CU=me;
  closeModal();
  ['cp-old','cp-new','cp-cnf'].forEach(id=>document.getElementById(id).value='');
  toast('Password updated successfully! 🔑','xp');
}

// ══════════════════════════════════════════════════════════
// FEATURE 3 — LAST SEEN / ONLINE TRACKING
// ══════════════════════════════════════════════════════════
let _lastSeenTs=0;
function updateLastSeen(){
  if(!CU) return;
  const now=Date.now();
  if(now-_lastSeenTs < 90000) return; // throttle: max once per 90s
  _lastSeenTs=now;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id); if(!me) return;
  if(!me) return;
  me.lastSeen=now;
  S.save('users',me); CU=me;
}
function lastSeenLabel(ts){
  if(!ts) return 'long ago';
  const d=(Date.now()-ts)/1000;
  if(d<120) return '● Online';
  if(d<3600) return Math.floor(d/60)+'m ago';
  if(d<86400) return Math.floor(d/3600)+'h ago';
  return Math.floor(d/86400)+'d ago';
}
function isOnline(u){ return u&&u.lastSeen&&(Date.now()-u.lastSeen)<2*MS_MIN; }

// ══════════════════════════════════════════════════════════
// FEATURE 4 — PROFILE COMPLETENESS
// ══════════════════════════════════════════════════════════
function profileCompleteness(u){
  let score=0,total=4;
  if(u.avatar) score++;
  if(u.bio&&u.bio.trim().length>10) score++;
  if(u.dept&&u.dept!=='Guest') score++;
  if(u.year&&u.year!=='—'&&u.year!=='-'&&u.year!=='Select Year') score++;
  return Math.round((score/total)*100);
}

// ══════════════════════════════════════════════════════════
// FEATURE 5 — ACCOUNT DELETION
// ══════════════════════════════════════════════════════════

// cnConfirm — reusable branded confirm dialog (replaces all browser confirm() calls) (Fix #3)
function cnConfirm(message, title = 'Are you sure?', icon = '⚠️') {
  return new Promise(resolve => {
    const ovl = document.createElement('div');
    ovl.className = 'confirm-overlay';
    ovl.innerHTML = `
      <div class="confirm-dialog" role="dialog" aria-modal="true">
        <div class="confirm-dialog-icon">${icon}</div>
        <div class="confirm-dialog-title">${title}</div>
        <div class="confirm-dialog-body">${message}</div>
        <div class="confirm-dialog-actions">
          <button class="btn sec" id="_cn_cancel">Cancel</button>
          <button class="btn red" id="_cn_ok">Confirm</button>
        </div>
      </div>`;
    document.body.appendChild(ovl);
    const cleanup = ok => { ovl.remove(); resolve(ok); };
    ovl.querySelector('#_cn_ok').onclick     = () => cleanup(true);
    ovl.querySelector('#_cn_cancel').onclick = () => cleanup(false);
    ovl.addEventListener('click', e => { if (e.target === ovl) cleanup(false); });
  });
}
function deleteMyAccount(){
  // Show a branded custom confirmation dialog instead of browser confirm/prompt
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.id = 'delete-account-overlay';
  overlay.innerHTML = `
    <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="del-acct-title">
      <div class="confirm-dialog-icon">🗑️</div>
      <div class="confirm-dialog-title" id="del-acct-title">Delete your account?</div>
      <div class="confirm-dialog-body">All your posts, messages, and data will be permanently removed. This <strong>cannot</strong> be undone.<br><br>Type <strong>DELETE</strong> to confirm:</div>
      <input class="fi" id="del-acct-confirm-input" placeholder="Type DELETE here" autocomplete="off" style="margin-bottom:16px;text-align:center;letter-spacing:2px;font-weight:700" maxlength="6">
      <div class="errbx" id="del-acct-err" role="alert" style="display:none;margin-bottom:12px"></div>
      <div class="confirm-dialog-actions">
        <button class="btn sec" onclick="document.getElementById('delete-account-overlay').remove()">Cancel</button>
        <button class="btn red" id="del-acct-confirm-btn" onclick="_confirmDeleteMyAccount()">Delete Account</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  setTimeout(()=>document.getElementById('del-acct-confirm-input')?.focus(), 80);
}

function _confirmDeleteMyAccount(){
  const input = (document.getElementById('del-acct-confirm-input')?.value||'').trim();
  const errEl = document.getElementById('del-acct-err');
  if(input !== 'DELETE'){
    errEl.textContent = 'Please type DELETE exactly (all caps) to confirm.';
    errEl.style.display = 'block';
    document.getElementById('del-acct-confirm-input').classList.add('err');
    return;
  }
  document.getElementById('delete-account-overlay')?.remove();
  wipeUser(CU.id, true);
  stopChatPoll();
  try{ if(realtimeChannel){ realtimeChannel.unsubscribe(); realtimeChannel=null; } }catch(e){}
  CU=null; activeChat=null;
  sessionStorage.removeItem('cn_uid'); sessionStorage.removeItem('cn_pin_unlocked'); localStorage.removeItem('cn_uid');
  document.getElementById('appPage').classList.remove('show');
  document.body.classList.remove('app-ready');
  const _cf2=document.getElementById('credit-footer');
  if(_cf2) _cf2.style.display='none';
  document.getElementById('authPage').style.display='none';
  document.body.classList.remove('auth-visible');
  var lp2=document.getElementById('landing-page'); if(lp2) lp2.style.display='block';
  showTab('login');
  toast('Your account has been deleted.','info');
}

// ══════════════════════════════════════════════════════════
// FEATURE 6 — POLL POSTS
// ══════════════════════════════════════════════════════════
function addPollOption(){
  const wrap=document.getElementById('poll-opts-wrap');
  const idx=wrap.querySelectorAll('.fg').length+1;
  if(idx>4){toast('Maximum 4 options','err');return;}
  const d=document.createElement('div');d.className='fg';
  d.innerHTML=`<label class="fl">Option ${idx}</label><input class="fi poll-opt" placeholder="Option ${String.fromCharCode(64+idx)}">`;
  wrap.appendChild(d);
}
function submitPoll(){
  const q=document.getElementById('poll-q').value.trim();
  const opts=[...document.querySelectorAll('.poll-opt')].map(i=>i.value.trim()).filter(Boolean);
  const tags=document.getElementById('poll-tags').value.split(',').map(t=>t.trim()).filter(Boolean);
  if(!q){toast('Enter a question','err');return;}
  if(opts.length<2){toast('Add at least 2 options','err');return;}
  const pollData={id:genId('p'),uid:CU.id,type:'post',postType:'poll',title:q,body:q,tags,time:Date.now(),likes:[],
    pollOptions:opts.map(o=>({text:o,votes:[]}))};
  S.push('posts',pollData);
  giveXp(XP.POST,'Poll posted');
  closeModal();
  document.getElementById('poll-q').value='';
  document.getElementById('poll-tags').value='';
  document.querySelectorAll('.poll-opt').forEach((i,idx)=>{if(idx>1)i.closest('.fg').remove(); else i.value='';});
  renderFeed(); renderFeedStats();
  toast('Poll posted! 📊','xp');
}
function votePoll(pid, optIdx){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  if(posts[i].uid===CU.id){ toast('You cannot vote on your own poll','err'); return; }
  const opts=posts[i].pollOptions||[];
  // Remove previous vote
  opts.forEach(o=>{ o.votes=(o.votes||[]).filter(v=>v!==CU.id); });
  // Add new vote
  if(!opts[optIdx].votes) opts[optIdx].votes=[];
  opts[optIdx].votes.push(CU.id);
  posts[i].pollOptions=opts;
  S.save('posts',posts[i]);
  renderFeed();
}
function pollCard(p){
  const u=getUser(p.uid); if(!u) return '';
  const total=(p.pollOptions||[]).reduce((s,o)=>s+(o.votes||[]).length,0);
  const myVote=(p.pollOptions||[]).findIndex(o=>(o.votes||[]).includes(CU.id));
  const voted=myVote>=0;
  const canDel=p.uid===CU.id||CU.role==='admin';
  return `<div class="card" id="pc-${p.id}" role="article" aria-label="${esc(p.title)}">
    <div style="display:flex;align-items:flex-start;gap:11px;margin-bottom:9px">
      ${avEl(u,36,12)}
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700"><span onclick="nameClick('${u.id}')" style="cursor:pointer;color:inherit">${esc(u.name)}</span><span class="vb">✓</span></div>
        <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${esc(u.dept)} · ${ago(p.time)}</div>
      </div>
      <span class="tag tp">📊 Poll</span>
    </div>
    <div style="font-size:15px;font-weight:700;margin-bottom:12px">${esc(p.title)}</div>
    <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:10px">
      ${(p.pollOptions||[]).map((o,idx)=>{
        const pct=total?Math.round(((o.votes||[]).length/total)*100):0;
        const isWin=voted&&(o.votes||[]).length===Math.max(...(p.pollOptions||[]).map(x=>(x.votes||[]).length));
        return `<div onclick="votePoll('${p.id}',${idx})" style="cursor:pointer;border:2px solid ${myVote===idx?'var(--acc)':isWin&&voted?'var(--grn)':'var(--border)'};border-radius:var(--rs);overflow:hidden;transition:all .2s">
          <div style="padding:9px 12px;position:relative">
            ${voted?`<div style="position:absolute;inset:0;background:${myVote===idx?'rgba(var(--acc-rgb),.12)':isWin?'rgba(var(--grn-rgb),.08)':'rgba(255,255,255,.02)'};width:${pct}%;border-radius:var(--rs);transition:width .5s ease-out"></div>`:''}
            <div style="position:relative;display:flex;justify-content:space-between;align-items:center">
              <span style="font-size:13px;font-weight:600">${esc(o.text)}${myVote===idx?' ✓':''}</span>
              ${voted?`<span style="font-size:12px;font-weight:700;color:var(--t2)">${pct}%</span>`:''}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--t3)">
      <span>📊 ${total} vote${total!==1?'s':''}</span>
      ${voted?'<span style="color:var(--acc)">✓ You voted</span>':'<span>Tap to vote</span>'}
      <div style="margin-left:auto;display:flex;gap:5px">
        ${canDel?`<button class="btn sm red" onclick="delPost('${p.id}')">🗑</button>`:''}
      </div>
    </div>
  </div>`;
}

// ══════════════════════════════════════════════════════════
// FEATURE 7 — ANONYMOUS POSTS
// ══════════════════════════════════════════════════════════
// Anonymous flag stored in post; rendered as "Anonymous Student"

// ══════════════════════════════════════════════════════════
// FEATURE 8 — POST VIEW COUNT
// ══════════════════════════════════════════════════════════
function trackView(pid){
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  if(posts[i].uid===CU.id) return; // skip self-views
  if(!(posts[i].viewers||[]).includes(CU.id)){
    if(!posts[i].viewers) posts[i].viewers=[];
    posts[i].viewers.push(CU.id);
    S.save('posts',posts[i]);
  }
}

// ══════════════════════════════════════════════════════════
// FEATURE 9 — SHARE POST (copy link)
// ══════════════════════════════════════════════════════════
function sharePost(pid){
  const url=location.origin+location.pathname+'?post='+pid;
  navigator.clipboard.writeText(url).then(()=>toast('Link copied! 🔗','info')).catch(()=>toast('Could not copy link','err'));
}
// Handle deep link on load
function checkDeepLink(){
  const params=new URLSearchParams(location.search);
  const pid=params.get('post');
  if(!pid||!CU) return;
  const p=(S.get('posts')||[]).find(x=>x.id===pid);
  if(p){ toast('Jumped to linked post 🔗','info'); }
}

// ══════════════════════════════════════════════════════════
// FEATURE 10 — RICH TEXT / MARKDOWN RENDERING
// ══════════════════════════════════════════════════════════
function renderMd(text){
  if(!text) return '';
  return esc(text)
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/_(.*?)_/g,'<em>$1</em>')
    .replace(/`(.*?)`/g,'<code style="background:var(--bg2);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px">$1</code>')
    .replace(/\n/g,'<br>');
}

// ══════════════════════════════════════════════════════════
// FEATURE 11 — TRENDING POSTS
// ══════════════════════════════════════════════════════════
function getTrendingPosts(){
  const posts=S.get('posts')||[];
  const cutoff=Date.now()-48*3600*1000;
  return [...posts].filter(p=>p.time>cutoff).sort((a,b)=>{
    const scoreA=(a.likes||[]).length*2+(a.answers||[]).length*3+(a.viewers||[]).length;
    const scoreB=(b.likes||[]).length*2+(b.answers||[]).length*3+(b.viewers||[]).length;
    return scoreB-scoreA;
  });
}

// ══════════════════════════════════════════════════════════
// FEATURE 12 — NOTES REQUEST BOARD
// ══════════════════════════════════════════════════════════
function submitNoteRequest(){
  const title=document.getElementById('nr-title').value.trim();
  const body=document.getElementById('nr-body').value.trim();
  const subj=document.getElementById('nr-subj').value;
  const sem=document.getElementById('nr-sem').value;
  if(!title){toast('Enter what you need','err');return;}
  S.push('posts',{id:genId('p'),uid:CU.id,type:'notereq',title,body,tags:[subj,sem],subject:subj,sem,time:Date.now(),likes:[],fulfilled:false});
  closeModal();
  ['nr-title','nr-body'].forEach(id=>document.getElementById(id).value='');
  goView('notereqs',document.getElementById('ni-notereqs'));
  toast('Request posted! Others can see it 📋');
}
function renderNoteReqs(){
  const posts=(S.get('posts')||[]).filter(p=>p.type==='notereq').sort((a,b)=>b.time-a.time);
  const el=document.getElementById('notereqs-list'); if(!el) return;
  el.innerHTML=posts.length?posts.map(p=>{
    const u=getUser(p.uid); if(!u) return '';
    const canDel=p.uid===CU.id||CU.role==='admin';
    return `<div class="card">
      <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:9px">
        ${avEl(u,34,12)}
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700"><span onclick="nameClick('${u.id}')" style="cursor:pointer;color:inherit">${esc(u.name)}</span><span class="vb">✓</span></div>
          <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${ago(p.time)}</div>
        </div>
        ${p.fulfilled?'<span class="tag tg">✓ Fulfilled</span>':'<span class="tag to">📋 Open Request</span>'}
      </div>
      <div style="font-size:14.5px;font-weight:700;margin-bottom:4px">📋 ${esc(p.title)}</div>
      ${p.body?`<div style="font-size:13px;line-height:1.6;color:var(--t2);margin-bottom:9px">${esc(p.body)}</div>`:''}
      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:8px">
        ${(p.tags||[]).map(t=>`<span class="tag tb">${esc(t)}</span>`).join('')}
        <div style="margin-left:auto;display:flex;gap:5px">
          ${p.uid===CU.id&&!p.fulfilled?`<button class="btn sm" style="border-color:var(--grn);color:var(--grn)" onclick="fulfillNoteReq('${p.id}')">✓ Mark Fulfilled</button>`:''}
          ${CU.role!==p.uid?`<button class="btn sec sm" onclick="openModal('modal-note')">📚 Share Notes</button>`:''}
          ${canDel?`<button class="btn sm red" onclick="delPost('${p.id}');renderNoteReqs()">🗑</button>`:''}
        </div>
      </div>
    </div>`;
  }).join(''):`<div class="empty"><div class="empty-ico">📋</div><p>No requests yet. Ask for what you need!</p><button class="btn pri" style="margin-top:12px" onclick="openModal('modal-notereq')">+ Request Notes</button></div>`;
}
function fulfillNoteReq(pid){
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  if(posts[i].uid!==CU.id && CU.role!=='admin'){ toast('Only the requester can mark this as fulfilled','err'); return; }
  posts[i].fulfilled=true; S.save('posts',posts[i]);
  renderNoteReqs(); toast('Marked as fulfilled ✓');
}

// ══════════════════════════════════════════════════════════
// FEATURE 13 — NOTES COLLECTIONS
// ══════════════════════════════════════════════════════════
let pendingCollectionNoteId=null;
function openSaveToCollection(pid){
  if(guestGuard()) return;
  pendingCollectionNoteId=pid;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  const colls=(me.collections||[]);
  const el=document.getElementById('coll-list');
  el.innerHTML=colls.length?colls.map((c,i)=>`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:var(--bg2);border-radius:var(--rs);margin-bottom:6px;cursor:pointer" onclick="addToExistingCollection(${i})">
      <span style="font-size:13px;font-weight:600">📂 ${esc(c.name)}</span>
      <span style="font-size:11px;color:var(--t3)">${c.items.length} item${c.items.length!==1?'s':''}</span>
    </div>`).join(''):'<div style="font-size:12.5px;color:var(--t3);text-align:center;padding:14px">No collections yet — create one below!</div>';
  document.getElementById('coll-new-name').value='';
  _openModal('modal-collection');
}
function addToExistingCollection(idx){
  if(!pendingCollectionNoteId) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  if(!me.collections) me.collections=[];
  const c=me.collections[idx];
  if(!c.items) c.items=[];
  if(c.items.includes(pendingCollectionNoteId)){toast('Already in this collection','info');return;}
  c.items.push(pendingCollectionNoteId);
  S.save('users',me); CU=me;
  closeModal(); toast(`Added to "${c.name}" 📂`,'info');
}
function createAndAddCollection(){
  const name=document.getElementById('coll-new-name').value.trim();
  if(!name){toast('Enter a collection name','err');return;}
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  if(!me.collections) me.collections=[];
  me.collections.push({name,items:pendingCollectionNoteId?[pendingCollectionNoteId]:[]});
  S.save('users',me); CU=me;
  closeModal(); toast(`Collection "${name}" created! 📂`,'xp');
  renderCollections();
}
function renderCollections(){
  const el=document.getElementById('collections-content'); if(!el) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  const colls=me.collections||[];
  if(!colls.length){
    el.innerHTML=`<div class="empty"><div class="empty-ico">📂</div><p>No collections yet.</p><p style="font-size:12.5px;color:var(--t3);margin-top:6px">Save notes to a collection from the Notes section.</p></div>`;
    return;
  }
  el.innerHTML=colls.map((c,ci)=>{
    const posts=(S.get('posts')||[]).filter(p=>c.items.includes(p.id));
    return `<div class="card" style="margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:11px">
        <div><div style="font-size:15px;font-weight:800">📂 ${esc(c.name)}</div><div style="font-size:11.5px;color:var(--t3)">${posts.length} item${posts.length!==1?'s':''}</div></div>
        <button class="btn sm red" onclick="deleteCollection(${ci})">🗑</button>
      </div>
      ${posts.length?posts.map(p=>`
        <div style="display:flex;gap:9px;padding:8px;background:var(--bg2);border-radius:var(--rs);margin-bottom:6px;align-items:center">
          <span style="font-size:16px">📄</span>
          <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</div><div style="font-size:11px;color:var(--t3)">${ago(p.time)}</div></div>
          <button class="btn sm sec" onclick="dlNote('${p.id}')">⬇</button>
          <button class="btn sm red" onclick="removeFromCollection(${ci},'${p.id}')">✕</button>
        </div>`).join(''):'<div style="font-size:12.5px;color:var(--t3);text-align:center;padding:12px">Empty collection</div>'}
    </div>`;
  }).join('');
}
async function deleteCollection(idx){
  if(!(await cnConfirm('Delete this collection? Notes themselves will not be deleted.', 'Delete Collection', '📁'))) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  if(!me.collections||idx<0||idx>=me.collections.length){ toast('Collection not found','err'); return; }
  me.collections.splice(idx,1);
  S.save('users',me); CU=me;
  renderCollections(); toast('Collection deleted','info');
}
function removeFromCollection(ci,pid){
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  me.collections[ci].items=me.collections[ci].items.filter(id=>id!==pid);
  S.save('users',me); CU=me;
  renderCollections();
}

// ══════════════════════════════════════════════════════════
// FEATURE 14 — NOTE STAR RATINGS
// ══════════════════════════════════════════════════════════
function rateNote(pid, stars){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  if(!posts[i].ratings) posts[i].ratings={};
  posts[i].ratings[CU.id]=stars;
  S.save('posts',posts[i]);
  renderNotes(); toast(`Rated ${stars}⭐`,'info');
}
function noteAvgRating(p){
  const ratings=p.ratings||{};
  const vals=Object.values(ratings);
  if(!vals.length) return null;
  return (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1);
}

// ══════════════════════════════════════════════════════════
// FEATURE 15 — DUE DATE + WISHLIST FOR BORROW
