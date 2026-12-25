/* borrow/wishlist extras, reactions, global search */
// ══════════════════════════════════════════════════════════
function wishlistItem(pid){
  if(guestGuard()) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  if(!me.wishlist) me.wishlist=[];
  const already=me.wishlist.includes(pid);
  if(already){ me.wishlist=me.wishlist.filter(id=>id!==pid); toast('Removed from wishlist','info'); }
  else { me.wishlist.push(pid); toast('Added to wishlist! You\'ll be notified when available 🌟','info'); }
  S.save('users',me); CU=me;
}

// ══════════════════════════════════════════════════════════
// FEATURE 16 — BORROW HISTORY / LENDING STATS
// ══════════════════════════════════════════════════════════
function getBorrowStats(uid){
  const posts=S.get('posts')||[];
  const chats=S.get('chats')||[];
  const listed=posts.filter(p=>p.uid===uid&&p.type==='market').length;
  const borrowed=chats.filter(c=>c.between.includes(uid)&&c.messages.some(m=>m.from!==uid&&m.text&&m.text.includes("borrow"))).length;
  return {listed,borrowed};
}

// ══════════════════════════════════════════════════════════
// FEATURE 17 — MESSAGE REACTIONS
// ══════════════════════════════════════════════════════════
const REACTIONS=['👍','❤️','😂','😮','😢'];
function addReaction(cid, msgIdx, emoji){
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid); if(!c) return;
  const m=c.messages[msgIdx]; if(!m) return;
  if(!m.reactions) m.reactions={};
  if(!m.reactions[emoji]) m.reactions[emoji]=[];
  const already=m.reactions[emoji].includes(CU.id);
  if(already) m.reactions[emoji]=m.reactions[emoji].filter(id=>id!==CU.id);
  else m.reactions[emoji].push(CU.id);
  if(!m.reactions[emoji].length) delete m.reactions[emoji];
  S.save('chats',c);
  renderChatMsgs();
}
function reactionBar(cid, msgIdx, reactions){
  const existing=Object.entries(reactions||{}).filter(([,v])=>v.length);
  return `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px">
    ${existing.map(([e,v])=>`<span onclick="addReaction('${cid}',${msgIdx},'${e}')" style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;padding:1px 6px;border-radius:99px;font-size:11px;background:${v.includes(CU.id)?'rgba(var(--acc-rgb),.18)':'var(--bg2)'};border:1px solid ${v.includes(CU.id)?'var(--acc)':'var(--border)'}">${e} ${v.length}</span>`).join('')}
    <span class="react-picker" data-cid="${cid}" data-idx="${msgIdx}" style="cursor:pointer;display:inline-flex;align-items:center;padding:1px 6px;border-radius:99px;font-size:11px;background:var(--bg2);border:1px solid var(--border);color:var(--t3)" title="Add reaction">😊+</span>
  </div>`;
}
function openReactionPicker(cid, idx){
  const existing=document.getElementById('react-popup');
  if(existing){existing.remove();return;}
  const popup=document.createElement('div');
  popup.id='react-popup';
  popup.style.cssText='position:fixed;z-index:500;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:8px 10px;display:flex;gap:8px;box-shadow:var(--shL);backdrop-filter:blur(20px)';
  popup.innerHTML=REACTIONS.map(e=>`<span onclick="addReaction('${cid}',${idx},'${e}');document.getElementById('react-popup')?.remove()" style="cursor:pointer;font-size:20px;transition:transform .15s" onmouseover="this.style.transform='scale(1.3)'" onmouseout="this.style.transform=''">${e}</span>`).join('');
  document.body.appendChild(popup);
  const close=e=>{if(!popup.contains(e.target)){popup.remove();document.removeEventListener('click',close);}};
  setTimeout(()=>document.addEventListener('click',close),10);
  const btn=document.querySelector(`[data-cid="${cid}"][data-idx="${idx}"]`);
  if(btn){const r=btn.getBoundingClientRect();popup.style.left=r.left+'px';popup.style.top=(r.top-50)+'px';}
}
document.addEventListener('click',e=>{
  if(e.target.classList&&e.target.classList.contains('react-picker')){
    openReactionPicker(e.target.dataset.cid,+e.target.dataset.idx);
  }
});

// ══════════════════════════════════════════════════════════
// FEATURE 18 — REPLY TO MESSAGE
// ══════════════════════════════════════════════════════════
let pendingReply=null;
function replyToMsg(cid, idx){
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid); if(!c) return;
  const m=c.messages[idx]; if(!m) return;
  pendingReply={text:m.text,from:m.from,idx};
  const bar=document.getElementById('reply-bar');
  const lbl=document.getElementById('reply-label');
  if(bar&&lbl){
    const fromUser=getUser(m.from);
    lbl.innerHTML=`Replying to <strong>${esc(fromUser?.name||'?')}</strong>: ${esc((m.text||'').slice(0,55))}`;
    bar.style.display='flex';
    document.getElementById('chat-input').focus();
  }
}
function cancelReply(){
  pendingReply=null;
  const bar=document.getElementById('reply-bar');
  if(bar) bar.style.display='none';
}

// ══════════════════════════════════════════════════════════
// FEATURE 19 — GROUP CHATS
// ══════════════════════════════════════════════════════════
let groupSelectedMembers=[];
function searchGroupMembers(q){
  const users=(S.get('users')||[]).filter(u=>u.status==='approved'&&u.id!==CU.id&&u.id!=='guest'&&u.id!=='admin');
  const res=document.getElementById('grp-results'); if(!res) return;
  if(!q){res.innerHTML='';return;}
  const ql=q.toLowerCase();
  const matched=users.filter(u=>(u.name||'').toLowerCase().includes(ql)||(u.dept||'').toLowerCase().includes(ql)).slice(0,6);
  res.innerHTML=matched.map(u=>`
    <div onclick="toggleGroupMember('${u.id}')" id="gm-${u.id}" style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:var(--rs);cursor:pointer;border:1px solid ${groupSelectedMembers.includes(u.id)?'var(--acc)':'var(--border)'};background:${groupSelectedMembers.includes(u.id)?'rgba(var(--acc-rgb),.1)':'var(--bg2)'}">
      ${avEl(u,28,10,false)}<div style="flex:1"><div style="font-size:12.5px;font-weight:600">${esc(u.name)}</div><div style="font-size:11px;color:var(--t3)">${esc(u.dept)}</div></div>
      ${groupSelectedMembers.includes(u.id)?'<span style="color:var(--acc);font-weight:700">✓</span>':''}
    </div>`).join('');
}
function toggleGroupMember(uid){
  const idx=groupSelectedMembers.indexOf(uid);
  if(idx>=0) groupSelectedMembers.splice(idx,1); else groupSelectedMembers.push(uid);
  if(groupSelectedMembers.length>9){groupSelectedMembers.pop();toast('Max 10 members in a group','err');return;}
  updateGroupSelected();
  searchGroupMembers(document.getElementById('grp-search').value);
}
function updateGroupSelected(){
  const el=document.getElementById('grp-selected'); if(!el) return;
  const users=S.get('users')||[];
  el.innerHTML=groupSelectedMembers.map(id=>{
    const u=users.find(x=>x.id===id); if(!u) return '';
    return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;background:rgba(var(--acc-rgb),.1);border:1px solid rgba(var(--acc-rgb),.3);font-size:11.5px;font-weight:600">${esc(u.name.split(' ')[0])}<span onclick="toggleGroupMember('${id}')" style="cursor:pointer;color:var(--acc);margin-left:2px">✕</span></span>`;
  }).join('');
}
function createGroupChat(){
  const name=document.getElementById('grp-name').value.trim();
  if(!name){toast('Enter a group name','err');return;}
  if(groupSelectedMembers.length<1){toast('Add at least 1 member','err');return;}
  // Validate all member UIDs exist and are approved
  const allUsers=S.get('users')||[];
  const validMembers=groupSelectedMembers.filter(uid=>{
    const u=allUsers.find(x=>x.id===uid);
    return u && u.status==='approved';
  });
  if(validMembers.length<groupSelectedMembers.length){
    toast('Some selected members are no longer available','err'); return;
  }
  const members=[CU.id,...validMembers];
  const gc={id:genId('c'),between:members,messages:[],groupName:name,groupAdmin:CU.id,isGroup:true};
  S.push('chats',gc);
  // Welcome message
  gc.messages = gc.messages || [];
  gc.messages.push({from:CU.id,text:`👋 "${name}" group created!`,time:Date.now()});
  S.save('chats',gc);
  groupSelectedMembers.forEach(uid=>pushNotif(uid,'👥','#e8f0ff',`<strong>${esc(CU.name)}</strong> added you to group: "${esc(name)}"`));
  groupSelectedMembers=[];
  closeModal(); goView('chat',document.getElementById('ni-chat'));
  setTimeout(()=>{ const c=(S.get('chats')||[]).find(x=>x.id===gc.id); if(c) selectChat(c.id); },200);
  toast(`Group "${name}" created! 👥`,'xp');
}

// ══════════════════════════════════════════════════════════
// FEATURE 20 — MESSAGE SEARCH WITHIN CHAT
// ══════════════════════════════════════════════════════════
function searchInChat(q){
  if(!activeChat) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===activeChat); if(!c) return;
  if(!q){ renderChatMsgs(); return; }
  const ql=q.toLowerCase();
  // Escape regex special chars from the raw query (not HTML-escaped version)
  const regexSafe=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const matched=c.messages.filter(m=>m.text&&m.text.toLowerCase().includes(ql));
  const el=document.getElementById('chat-msgs');
  el.innerHTML=matched.length?`<div style="padding:8px 14px;font-size:12px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.5px">${matched.length} result${matched.length!==1?'s':''} for "${esc(q)}"</div>`+matched.map(m=>{
    const isOut=m.from===CU.id;
    const u=getUser(m.from);
    const highlighted=esc(m.text).replace(new RegExp(esc(regexSafe),'gi'),s=>`<mark style="background:rgba(var(--acc-rgb),.3);border-radius:3px;padding:0 2px">${s}</mark>`);
    return `<div style="display:flex;flex-direction:column;${isOut?'align-items:flex-end':'align-items:flex-start'}">
      <div style="font-size:10.5px;color:var(--t3);margin-bottom:2px">${esc(u?.name||'?')} · ${ago(m.time)}</div>
      <div class="mb ${isOut?'out':'in'}">${highlighted}</div>
    </div>`;
  }).join(''):`<div style="padding:38px;text-align:center;color:var(--t3)">No messages matching "${esc(q)}"</div>`;
}

// ══════════════════════════════════════════════════════════
// FEATURE 21 — NOTIFICATION CATEGORIES / MUTE
// ══════════════════════════════════════════════════════════
function muteUser(uid){
  if(guestGuard()) return;
  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id)||CU;
  if(!me.muted) me.muted=[];
  const already=me.muted.includes(uid);
  if(already){ me.muted=me.muted.filter(id=>id!==uid); toast('Unmuted user','info'); }
  else { me.muted.push(uid); toast('User muted — their notifications won\'t disturb you','info'); }
  S.save('users',me); CU=me;
}

// ══════════════════════════════════════════════════════════
// FEATURE 22 — XP GIFTING
// ══════════════════════════════════════════════════════════
let pendingXpGiftUid=null;
function openXpGift(uid){
  if(guestGuard()) return;
  if(uid===CU.id){toast('You cannot gift yourself XP','err');return;}
  const giftKey='cn_gift_'+CU.id+'_'+uid;
  const last=parseInt(localStorage.getItem(giftKey)||'0');
  const today=new Date().toDateString();
  if(last&&new Date(last).toDateString()===today){toast('You already gifted this person XP today','err');return;}
  const u=getUser(uid); if(!u) return;
  pendingXpGiftUid=uid;
  document.getElementById('xpgift-target').innerHTML=`Gifting XP to <strong>${esc(u.name)}</strong> — ${esc(u.dept)}`;
  document.getElementById('xpgift-msg').value='';
  _openModal('modal-xpgift');
}
function confirmXpGift(){
  if(!pendingXpGiftUid) return;
  const amt=parseInt(document.getElementById('xpgift-amt').value);
  const msg=document.getElementById('xpgift-msg').value.trim();
  const giftKey='cn_gift_'+CU.id+'_'+pendingXpGiftUid;
  const users=S.get('users')||[];
  const them=users.find(u=>u.id===pendingXpGiftUid); if(!them) return;
  const me=users.find(u=>u.id===CU.id); if(!me) return;
  if((me.xp||0)<amt){toast('Not enough XP to gift','err');return;}
  // Deduct from sender
  me.xp=(me.xp||0)-amt; me.weeklyXp=Math.max(0,(me.weeklyXp||0)-amt);
  // Add to receiver
  them.xp=(them.xp||0)+amt; them.weeklyXp=(them.weeklyXp||0)+amt;
  S.save('users',me); S.save('users',them); CU=me;
  pushNotif(pendingXpGiftUid,'🎁','#f0e8ff',`<strong>${esc(CU.name)}</strong> gifted you ${amt} XP${msg?' — "'+esc(msg)+'"':''}!`);
  localStorage.setItem(giftKey,Date.now());
  closeModal(); refreshSidebar();
  toast(`Gifted ${amt} XP to ${esc(them.name)}! 🎁`,'xp');
}

// ══════════════════════════════════════════════════════════
// FEATURE 23 — BADGES ON POSTS (top badges shown inline)
// ══════════════════════════════════════════════════════════
function topBadge(u){
  const b=getBadges(u);
  if(!b.length) return '';
  return `<span class="cn-badge-mini" title="${esc(b[0].label)}" style="color:${b[0].color};border-color:${b[0].color}55;background:${b[0].color}18">${b[0].ico} ${esc(b[0].label)}</span>`;
}

// ══════════════════════════════════════════════════════════
// FEATURE 24 — LEVEL UP ANIMATION
// ══════════════════════════════════════════════════════════
let _lastLevel='';
function checkLevelUp(newXp){
  const newLv=getLevel(newXp);
  if(_lastLevel && newLv!==_lastLevel){
    document.getElementById('level-up-ovl')?.remove();
    const ovl=document.createElement('div');
    ovl.id='level-up-ovl';
    ovl.className='cn-ach';
    ovl.innerHTML=`
      <div class="cn-ach-card" role="dialog" aria-modal="true" aria-label="Level up">
        <div class="cn-ach-glow"></div>
        <div class="cn-ach-medal">
          <div class="cn-ach-ring"></div>
          <div class="cn-ach-disc">🎉</div>
        </div>
        <div class="cn-ach-kicker">Level up</div>
        <div class="cn-ach-title">${esc(newLv)}</div>
        <div class="cn-ach-desc">You reached a new level. Keep posting, answering doubts and sharing notes to climb higher.</div>
        <button class="cn-ach-btn" onclick="document.getElementById('level-up-ovl').remove()">Keep going 🚀</button>
        <div class="cn-ach-timer"><i></i></div>
      </div>`;
    document.body.appendChild(ovl);
    ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });
    setTimeout(()=>{ const o=document.getElementById('level-up-ovl'); if(o) o.remove(); }, 7000);
  }
  _lastLevel=newLv;
}

// ══════════════════════════════════════════════════════════
// FEATURE 25 — DEPARTMENT LEADERBOARD
// ══════════════════════════════════════════════════════════
function renderDeptLeaderboard(){
  // students only — the admin account is never shown on a public leaderboard
  const users=(S.get('users')||[]).filter(u=>u.status==='approved'&&u.role==='student');
  const depts={};
  users.forEach(u=>{
    const d=(u.dept||'Other').trim().toUpperCase();
    const displayName=(u.dept||'Other').trim();
    if(!depts[d]) depts[d]={name:displayName,total:0,members:0};
    depts[d].total+=(u.weeklyXp||0);
    depts[d].members++;
  });
  const sorted=Object.values(depts).sort((a,b)=>b.total-a.total);
  const myDept=(getUser(CU.id)||CU).dept||'Other';
  document.getElementById('lb-list').innerHTML=`<div style="padding:12px;font-size:11px;color:var(--t3);text-align:center;font-style:italic">Weekly XP totals by department</div>`+sorted.map((d,i)=>{
    const rank=i+1;
    const isMine=d.name===myDept;
    return `<div class="lbr ${isMine?'lb-you-pin':''}" style="${isMine?'background:rgba(var(--acc-rgb),.08)':''}">
      <div class="lbrank ${rank===1?'g':rank===2?'s':rank===3?'b':''}">${rank===1?'🥇':rank===2?'🥈':rank===3?'🥉':rank}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700">${esc(d.name)}${isMine?' <span style="font-size:11px;color:var(--acc)">(Your dept)</span>':''}</div>
        <div style="font-size:11px;color:var(--t3)">${d.members} student${d.members!==1?'s':''}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:15px;font-weight:800;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${d.total}</div>
        <div style="font-size:10px;color:var(--t3)">this week XP</div>
      </div>
    </div>`;
  }).join('');
}

function renderWeeklyHistory(){
  const history=(DB.weeklyHistory||[]).slice().sort((a,b)=>b.weekTs-a.weekTs);
  const el=document.getElementById('lb-list');
  if(!history.length){
    el.innerHTML='<div style="padding:36px;text-align:center;color:var(--t3)"><div style="font-size:32px;margin-bottom:10px">📅</div><div style="font-size:13px">No past weeks saved yet.<br>Data is saved automatically every Monday.</div></div>';
    return;
  }
  let html='<div style="padding:10px 14px;font-size:11px;color:var(--t3);border-bottom:1px solid var(--border)">Historical weekly XP leaderboards — saved each Monday</div>';
  history.forEach(week=>{
    const scores=(week.scores||[]).filter(s=>s&&s.uid!=='admin'&&s.uid!=='guest');
    const d=new Date(week.weekTs);
    const weekEnd=new Date(week.weekTs+6*MS_DAY);
    const fmt=dt=>dt.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
    html+=`<details style="border-bottom:1px solid var(--border)">
      <summary style="padding:12px 14px;cursor:pointer;display:flex;align-items:center;gap:10px;list-style:none;font-size:13px;font-weight:700">
        <span style="flex:1">📅 Week of ${fmt(d)} – ${fmt(weekEnd)}</span>
        <span style="font-size:11px;color:var(--t3);font-weight:400">${scores.length} participant${scores.length!==1?'s':''}</span>
        <span style="font-size:11px;color:var(--acc)">▾</span>
      </summary>
      <div style="padding:0 0 8px">
        ${scores.length?scores.slice(0,10).map((s,i)=>{
          const rank=i+1;
          const podium = (s.xp||0) > 0 && rank <= 3;   // no medals for a zero score
          const rDisp=podium?(rank===1?'🥇':rank===2?'🥈':'🥉'):rank;
          const rClass=podium?(rank===1?'g':rank===2?'s':'b'):'';
          const isMe=s.uid===CU.id;
          return `<div class="lbr" style="${isMe?'background:rgba(var(--acc-rgb),.08)':''}">
            <div class="lbrank ${rClass}">${rDisp}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600">${esc(s.name)}${isMe?' <span style="font-size:11px;color:var(--acc)">(You)</span>':''}</div>
              <div style="font-size:11px;color:var(--t3)">${esc(s.dept||'')}</div>
            </div>
            <div style="font-size:15px;font-weight:800;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${s.xp} XP</div>
          </div>`;
        }).join(''):'<div style="padding:14px;text-align:center;color:var(--t3);font-size:12px">No activity this week</div>'}
        ${scores.length>10?`<div style="padding:8px 14px;font-size:11px;color:var(--t3);text-align:center">+${scores.length-10} more participants</div>`:''}
      </div>
    </details>`;
  });
  el.innerHTML=html;
}

// ══════════════════════════════════════════════════════════
// FEATURE 26 — SCHEDULE POST
// ══════════════════════════════════════════════════════════
let _scheduleTimer=null;
function submitScheduledPost(){
  const title=document.getElementById('sch-title').value.trim();
  const body=document.getElementById('sch-body').value.trim();
  const tags=document.getElementById('sch-tags').value.split(',').map(t=>t.trim()).filter(Boolean);
  const timeVal=document.getElementById('sch-time').value;
  if(!title){toast('Enter a title','err');return;}
  if(!timeVal){toast('Pick a date and time','err');return;}
  const schedAt=new Date(timeVal).getTime();
  if(schedAt<=Date.now()){toast('Pick a future time','err');return;}
  // Store in localStorage for this session
  const pending=JSON.parse(localStorage.getItem('cn_scheduled')||'[]');
  pending.push({id:genId('p'),uid:CU.id,type:'post',title,body,tags,schedAt,created:Date.now()});
  localStorage.setItem('cn_scheduled',JSON.stringify(pending));
  closeModal();
  ['sch-title','sch-body','sch-tags','sch-time'].forEach(id=>document.getElementById(id).value='');
  const mins=Math.round((schedAt-Date.now())/60000);
  toast(`Post scheduled for ${mins < 60 ? mins+'m' : Math.round(mins/60)+'h'} from now ⏰`,'info');
  startScheduleChecker();
}
function startScheduleChecker(){
  if(_scheduleTimer) return;
  _scheduleTimer=setInterval(()=>{
    const pending=JSON.parse(localStorage.getItem('cn_scheduled')||'[]');
    if(!pending.length) return;
    const now=Date.now();
    const toPost=pending.filter(p=>p.schedAt<=now);
    const remaining=pending.filter(p=>p.schedAt>now);
    toPost.forEach(p=>{
      delete p.schedAt; delete p.created;
      p.time=Date.now(); p.likes=[]; p.comments=[];
      S.push('posts',p);
      giveXp(XP.POST,'Scheduled post published');
      toast(`Scheduled post "${p.title.slice(0,30)}…" is now live! 🎉`,'xp');
      renderFeed(); renderFeedStats();
    });
    if(toPost.length) localStorage.setItem('cn_scheduled',JSON.stringify(remaining));
  },30000);
}

// ══════════════════════════════════════════════════════════
// FEATURE 27 — CONTENT MODERATION QUEUE
// ══════════════════════════════════════════════════════════
const MOD_WORDS=['spam','fake','hack','cheat','scam','abuse','hate'];
function autoModCheck(text){
  const lower=(text||'').toLowerCase();
  return MOD_WORDS.some(w=>lower.includes(w));
}
function flagForModeration(pid, reason){
  if(!DB.modqueue) DB.modqueue=[];
  if(DB.modqueue.find(m=>m.pid===pid)) return;
  DB.modqueue.push({pid,reason,time:Date.now()});
  pushNotif('admin','🛡️','#ffe8e4',`Post flagged by auto-mod: "${reason}"`);
}

// ══════════════════════════════════════════════════════════
// FEATURE 28 — ADMIN DM TO USER
// ══════════════════════════════════════════════════════════
let pendingAdminDmUid=null;
let _adminXpGrantUid = null;
function openAdminXpGrant(uid){
  if(CU.role!=='admin'){ toast('Admin only','err'); return; }
  const u=getUser(uid); if(!u) return;
  _adminXpGrantUid=uid;
  document.getElementById('admin-xp-target').innerHTML=`Granting XP to <strong>${esc(u.name)}</strong> — ${esc(u.dept)} · Current XP: <strong>${u.xp||0}</strong>`;
  document.getElementById('admin-xp-amt').value='50';
  document.getElementById('admin-xp-reason').value='';
  _openModal('modal-admin-xp');
}
function openAdminXpRemove(uid){
  if(CU.role!=='admin'){ toast('Admin only','err'); return; }
  const u=getUser(uid); if(!u) return;
  _adminXpGrantUid=uid;
  document.getElementById('admin-xp-target').innerHTML=`Removing XP from <strong>${esc(u.name)}</strong> — ${esc(u.dept)} · Current XP: <strong>${u.xp||0}</strong>`;
  document.getElementById('admin-xp-amt').value='-50';
  document.getElementById('admin-xp-reason').value='';
  _openModal('modal-admin-xp');
}
function confirmAdminXpGrant(){
  if(CU.role!=='admin'){ toast('Admin only','err'); return; }
  if(!_adminXpGrantUid) return;
  const amt=parseInt(document.getElementById('admin-xp-amt').value)||0;
  const reason=document.getElementById('admin-xp-reason').value.trim()||'Admin XP grant';
  if(amt===0){ toast('Enter a non-zero amount','err'); return; }
  if(Math.abs(amt)>9999){ toast('Amount too large (max ±9999)','err'); return; }
  const users=S.get('users')||[];
  const them=users.find(u=>u.id===_adminXpGrantUid); if(!them) return;
  them.xp=Math.max(0,(them.xp||0)+amt);
  them.weeklyXp=Math.max(0,(them.weeklyXp||0)+amt);
  S.save('users',them);
  const ico=amt>0?'⚡':'📉', bg=amt>0?'#f0e8ff':'#ffe8e4';
  pushNotif(_adminXpGrantUid,ico,bg,`Admin ${amt>0?'granted':'deducted'} <strong>${Math.abs(amt)} XP</strong> — ${esc(reason)}`);
  closeModal();
  toast(`${amt>0?'+':''}${amt} XP ${amt>0?'granted to':'deducted from'} ${esc(them.name)}`,'xp');
  renderAdmin();
  refreshRightCol(); // sync right-col leaderboard immediately
}

function openAdminDm(uid){
  if(CU.role!=='admin'){toast('Admin only','err');return;}
  const u=getUser(uid); if(!u) return;
  pendingAdminDmUid=uid;
  document.getElementById('admindm-target').innerHTML=`Sending private message to <strong>${esc(u.name)}</strong> (${esc(u.dept)})`;
  document.getElementById('admindm-body').value='';
  _openModal('modal-admindm');
}
function sendAdminDm(){
  if(CU.role!=='admin'){ toast('Admin only','err'); return; }
  const body=document.getElementById('admindm-body').value.trim();
  if(!body){toast('Write a message','err');return;}
  if(!pendingAdminDmUid) return;
  _sendMsg(pendingAdminDmUid,body);
  pushNotif(pendingAdminDmUid,'📩','#e8f0ff',`<strong>Admin</strong> sent you a private message`);
  closeModal();
  goView('chat',document.getElementById('ni-chat'));
  setTimeout(()=>{ const c=(S.get('chats')||[]).find(x=>x.between.includes(CU.id)&&x.between.includes(pendingAdminDmUid)); if(c) selectChat(c.id); },200);
  toast('Message sent to user','info');
}

// ══════════════════════════════════════════════════════════
// FEATURE 29 — ANALYTICS DASHBOARD (admin)
// ══════════════════════════════════════════════════════════
function renderAnalytics(){
  const users=S.get('users')||[];
  const posts=S.get('posts')||[];
  const approved=users.filter(u=>u.role==='student'&&u.status==='approved').length;   // students only — not admin/guest
  const pending=users.filter(u=>u.status==='pending').length;
  const totalPosts=posts.length;
  const notesCount=posts.filter(p=>p.type==='notes').length;
  const doubtsCount=posts.filter(p=>p.type==='doubts').length;
  const marketCount=posts.filter(p=>p.type==='market').length;
  const solvedCount=posts.filter(p=>p.type==='doubts'&&p.solved).length;
  const topUsers=[...users].sort((a,b)=>(b.xp||0)-(a.xp||0)).slice(0,5);
  const el=document.getElementById('admin-stats');
  if(!el) return;
  if(el.children.length) el.classList.add('cn-no-anim');
  const prevHTML=el.innerHTML;
  el.innerHTML=`
    <div class="sc"><div class="sc-ico">${cnIcon('users')}</div><div><div class="sc-val">${approved}</div><div class="sc-lbl">Active Students</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('clock')}</div><div><div class="sc-val">${pending}</div><div class="sc-lbl">Pending</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('file')}</div><div><div class="sc-val">${totalPosts}</div><div class="sc-lbl">Total Posts</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('check')}</div><div><div class="sc-val">${solvedCount}/${doubtsCount}</div><div class="sc-lbl">Doubts Solved</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('star')}</div><div><div class="sc-val">${(DB.reviews||[]).length}</div><div class="sc-lbl">Reviews</div></div></div>
  `;
  // Pie chart using inline SVG
  const chartEl=document.getElementById('admin-trend-chart');
  if(chartEl){
    chartEl.style.display='block';
    const pieData=[{l:'📚 Notes',v:notesCount,c:'#7c3aed'},{l:'🛍️ Market',v:marketCount,c:'#06b6d4'},{l:'💡 Doubts',v:doubtsCount,c:'#f472b6'},{l:'📢 Posts',v:posts.filter(p=>p.type==='post').length,c:'#10b981'}];
    const pieTotal=pieData.reduce((s,d)=>s+d.v,0)||1;
    let cumulative=0;
    const slices=pieData.map(d=>{
      const pct=d.v/pieTotal;
      const start=cumulative*360;
      const end=(cumulative+pct)*360;
      cumulative+=pct;
      const r=60,cx=70,cy=70;
      const x1=cx+r*Math.cos((start-90)*Math.PI/180);
      const y1=cy+r*Math.sin((start-90)*Math.PI/180);
      const x2=cx+r*Math.cos((end-90)*Math.PI/180);
      const y2=cy+r*Math.sin((end-90)*Math.PI/180);
      const large=pct>0.5?1:0;
      return `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${d.c}" opacity=".85"/>`;
    }).join('');
    chartEl.innerHTML=`<div style="font-size:12px;font-weight:700;margin-bottom:10px;color:var(--t2)">📊 Content Breakdown</div>
      <div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
        <svg width="140" height="140" viewBox="0 0 140 140">${slices}</svg>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${pieData.map(d=>`<div style="display:flex;align-items:center;gap:7px;font-size:12px"><span style="width:10px;height:10px;background:${d.c};border-radius:3px;display:inline-block;flex-shrink:0;opacity:.85"></span><span style="color:var(--t2)">${d.l}</span><span style="font-weight:700;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${d.v}</span></div>`).join('')}
        </div>
      </div>
      <div style="margin-top:14px">
        <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">🏆 Top Contributors</div>
        ${topUsers.map((u,i)=>`<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--border)">
          <span style="font-size:12px;font-weight:700;width:18px;color:var(--t3)">${i+1}</span>
          ${avEl(u,22,8,false)}
          <span style="flex:1;font-size:12px;font-weight:600">${esc(u.name)}</span>
          <span style="font-size:12px;font-weight:700;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${u.xp||0} XP</span>
          <button class="btn sm sec" onclick="openAdminDm('${u.id}')" style="font-size:10px;padding:2px 6px">💬</button>
        </div>`).join('')}
      </div>`;
  }
}

// ══════════════════════════════════════════════════════════
// FEATURE 30 — MOD QUEUE (admin tab)
// ══════════════════════════════════════════════════════════
function renderModQueue(){
  if(!DB.modqueue) DB.modqueue=[];
  const flagged=(DB.modqueue||[]).map(m=>({...m,post:(S.get('posts')||[]).find(p=>p.id===m.pid)})).filter(m=>m.post);
  return `<thead><tr><th>Post</th><th>Author</th><th>Reason</th><th>When</th><th>Action</th></tr></thead><tbody>
  ${flagged.length?flagged.map(m=>{
    const u=getUser(m.post.uid);
    return `<tr>
      <td><strong>${esc(m.post.title)}</strong></td>
      <td>${esc(u?.name||'?')}</td>
      <td><span class="tag tr">${esc(m.reason)}</span></td>
      <td style="font-size:11px;color:var(--t3)">${ago(m.time)}</td>
      <td style="display:flex;gap:4px;flex-wrap:wrap">
        <button class="btn pri sm" onclick="clearModFlag('${m.pid}')">✓ Clear</button>
        <button class="btn red sm" onclick="removePost('${m.pid}','');clearModFlag('${m.pid}')">Remove</button>
      </td>
    </tr>`;
  }).join(''):`<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--t3)">🛡️ Nothing in the moderation queue</td></tr>`}
  </tbody>`;
}
function clearModFlag(pid){
  if(!DB.modqueue) return;
  DB.modqueue=DB.modqueue.filter(m=>m.pid!==pid);
  renderAdminTable(); toast('Flag cleared','info');
}

// ══════════════════════════════════════════════════════════
// FEATURE 31 — RELATED DOUBTS
// ══════════════════════════════════════════════════════════
function getRelatedDoubts(p){
  const posts=(S.get('posts')||[]).filter(d=>d.type==='doubts'&&d.id!==p.id);
  const tags=new Set(p.tags||[]);
  return posts.filter(d=>(d.tags||[]).some(t=>tags.has(t))||d.subject===p.subject).slice(0,3);
}

// ══════════════════════════════════════════════════════════
// FEATURE 32 — STALE DOUBT AUTO-TAG
// ══════════════════════════════════════════════════════════
function isStale(p){
  if(p.type!=='doubts'||p.solved) return false;
  return (Date.now()-p.time)>30*86400*1000;
}

// ══════════════════════════════════════════════════════════
// FEATURE 33 — PUSH NOTIFICATIONS (service worker)
// ══════════════════════════════════════════════════════════
function requestPushPermission(){
  if(!('Notification' in window)){toast('Push notifications not supported in this browser','info');return;}
  Notification.requestPermission().then(p=>{
    if(p==='granted') toast('Push notifications enabled! 🔔','xp');
    else toast('Notification permission denied','info');
  }).catch(e=>console.warn('Push notification error:',e));
}
function sendPushIfEnabled(title, body){
  if(document.hidden&&Notification.permission==='granted'){
    new Notification('CampusNest — '+title,{body,icon:'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="%237c3aed"/><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="white" font-size="18">CN</text></svg>'});
  }
}

// ══════════════════════════════════════════════════════════
// FEATURE 34 — RATE LIMIT LOGIN ATTEMPTS
// ══════════════════════════════════════════════════════════
// In-memory rate limit (cannot be bypassed by clearing localStorage/sessionStorage)
// ── Login throttling ──
// Persisted in localStorage and escalating: 5 failures → 1 min, then 5 min,
// then 25 min (capped at 30). It is still client-side, so it only slows a
// casual attacker — Supabase Auth (admin.html) does the real rate limiting.
const _LA_KEY = 'cn_login_attempts';
function _laRead(){ try{ return JSON.parse(localStorage.getItem(_LA_KEY) || '{}') || {}; }catch(e){ return {}; } }
function _laWrite(o){ try{ localStorage.setItem(_LA_KEY, JSON.stringify(o)); }catch(e){} }

function checkLoginRateLimit(){
  const st = _laRead();
  if(!st.lockedUntil || Date.now() >= st.lockedUntil) return null;
  const mins = Math.max(1, Math.ceil((st.lockedUntil - Date.now()) / 60000));
  return `Too many failed attempts. Try again in ${mins} min.`;
}
function recordFailedLogin(){
  const st = _laRead();
  st.fails = (st.fails || 0) + 1;
  if(st.fails >= 5){
    st.blocks = (st.blocks || 0) + 1;
    const mins = Math.min(30, Math.pow(5, st.blocks - 1));   // 1 → 5 → 25 → 30
    st.lockedUntil = Date.now() + mins * 60000;
    st.fails = 0;
  }
  _laWrite(st);
}
function resetLoginAttempts(){ _laWrite({}); }

// ══════════════════════════════════════════════════════════
// FEATURE 35 — FAB SPEED DIAL TOGGLE
// ══════════════════════════════════════════════════════════
let fabOpen=false;
function toggleFab(){
  fabOpen=!fabOpen;
  const menu=document.getElementById('fab-menu');
  const btn=document.getElementById('fab');
  if(menu){ menu.style.display=fabOpen?'flex':'none'; }
  if(btn){ btn.style.transform=fabOpen?'rotate(45deg)':''; btn.style.background=fabOpen?'var(--acc3)':''; btn.setAttribute('aria-expanded', fabOpen?'true':'false'); }
}
document.addEventListener('click',e=>{
  if(fabOpen&&!e.target.closest('#fab-wrap')){ fabOpen=false; const menu=document.getElementById('fab-menu');const btn=document.getElementById('fab'); if(menu)menu.style.display='none'; if(btn){btn.style.transform='';btn.style.background='';} }
});

// ══════════════════════════════════════════════════════════
// FEATURE 36 — WISHLIST NOTIFICATION ON ITEM AVAILABLE
// ══════════════════════════════════════════════════════════
function notifyWishlisters(pid){
  const users=S.get('users')||[];
  const p=(S.get('posts')||[]).find(x=>x.id===pid); if(!p) return;
  users.forEach(u=>{
    if((u.wishlist||[]).includes(pid)&&u.id!==CU.id){
      pushNotif(u.id,'🌟','#fff3e8',`Item "${esc(p.itemName||p.title)}" is now available to borrow!`);
    }
  });
}

// ══════════════════════════════════════════════════════════
// UPDATE renderLeaderboard to support dept filter
// ══════════════════════════════════════════════════════════
const _origRenderLeaderboard = renderLeaderboard;
renderLeaderboard = function(){
  if(F['lb-filter']==='dept'){ renderDeptLeaderboard(); return; }
  if(F['lb-filter']==='history'){ renderWeeklyHistory(); return; }
  _origRenderLeaderboard();
};

// ══════════════════════════════════════════════════════════
// UPDATE renderNotes to add star ratings and collection button
// ══════════════════════════════════════════════════════════
const _origRenderNotes = renderNotes;
renderNotes = function(){
  _origRenderNotes();
  // After render, patch each note card to add star rating widget
  const posts=(S.get('posts')||[]).filter(p=>p.type==='notes');
  posts.forEach(p=>{
    const avg=noteAvgRating(p);
    const myRating=(p.ratings||{})[CU.id]||0;
    const ratingHtml=`<div style="display:flex;align-items:center;gap:6px;margin-top:7px;padding-top:7px;border-top:1px solid var(--border)">
      <span style="font-size:11px;color:var(--t3)">Rate:</span>
      ${[1,2,3,4,5].map(s=>`<span onclick="rateNote('${p.id}',${s})" style="cursor:pointer;font-size:16px;opacity:${myRating>=s?1:.3};transition:opacity .15s" title="${s} star${s>1?'s':''}">⭐</span>`).join('')}
      ${avg?`<span style="font-size:11px;color:var(--acc);font-weight:700;font-family:'Inter',system-ui,sans-serif">${avg} avg</span>`:''}
      <button onclick="openSaveToCollection('${p.id}')" class="btn sm sec" style="margin-left:auto;font-size:11px">📂 Save</button>
    </div>`;
    // Find the card by id or inject after download row
    const cards=document.querySelectorAll(`#notes-list .card`);
    const arr=[...posts];
    const idx=arr.findIndex(x=>x.id===p.id);
    if(cards[idx]&&!cards[idx].querySelector('.note-rating')){
      const d=document.createElement('div');d.className='note-rating';d.innerHTML=ratingHtml;
      cards[idx].appendChild(d);
    }
  });
};

// ══════════════════════════════════════════════════════════
// UPDATE viewUserProfile to add gift XP, mute, last seen
// ══════════════════════════════════════════════════════════
const _origViewUserProfile = viewUserProfile;
viewUserProfile = function(uid){
  _origViewUserProfile(uid);
  // Inject extra buttons into the modal after render
  setTimeout(()=>{
    const body=document.getElementById('modal-user-body');
    if(!body) return;
    const u=getUser(uid); if(!u) return;
    const me=getUser(CU.id)||CU;
    const isMuted=(me.muted||[]).includes(uid);
    const lastSeen=u.lastSeen?`<div style="font-size:11px;color:var(--t3);margin-top:2px">🕐 ${lastSeenLabel(u.lastSeen)}</div>`:'';
    // Inject last seen after dept line
    const deptDiv=body.querySelector('div[style*="JetBrains"]');
    if(deptDiv&&!deptDiv.nextSibling?.innerHTML?.includes('🕐')){
      deptDiv.insertAdjacentHTML('afterend',lastSeen);
    }
    // Inject extra action buttons
    const btnRow=body.querySelector(`#follow-btn-${uid}`)?.parentElement;
    if(btnRow&&!btnRow.querySelector('.extra-injected')){
      const extras=document.createElement('div');
      extras.className='extra-injected';
      extras.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
      extras.innerHTML=`
        <button class="btn sec sm" onclick="openXpGift('${uid}')">🎁 Gift XP</button>
        <button class="btn sec sm" onclick="muteUser('${uid}')">${isMuted?'🔔 Unmute':'🔕 Mute'}</button>
        ${topBadge(u)}`;
      btnRow.parentElement.insertBefore(extras,btnRow.nextSibling);
    }
  },50);
};

// ── BOOT ──
function _wireBoot() {
  if(window._wireBootDone) return; window._wireBootDone=true;
  const loginBtn = document.getElementById('login-btn');
  const emailEl  = document.getElementById('li-email');
  const passEl   = document.getElementById('li-pass');
  if(loginBtn) loginBtn.addEventListener('click', doLogin);
  if(emailEl)  emailEl.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); doLogin(); } });
  if(passEl)   passEl.addEventListener('keydown',  e=>{ if(e.key==='Enter'){ e.preventDefault(); doLogin(); } });
}
if(document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _wireBoot);
} else {
  _wireBoot();
}
// ══════════════════════════════════════════════════════════
// SAFE DOM WIRING — runs after full DOM parse
// Attaches chat search listener once, prevents duplicates
// ══════════════════════════════════════════════════════════
(function wireChatSearch() {
  function attach() {
    const input = document.getElementById('chat-search');
    if (!input) return;
    // Remove any pre-existing oninput to avoid duplicate firing
    input.oninput = null;
    // Use addEventListener with a named handler so we can't accidentally add it twice
    if (input.dataset.searchBound) return;
    input.dataset.searchBound = '1';
    input.addEventListener('input', function() {
      handleChatSearch(this.value);
    });
    // Also wire keydown Escape to clear search
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        this.value = '';
        handleChatSearch('');
        this.blur();
      }
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
})();

// Restore saved theme preference
(function(){ const t=localStorage.getItem('cn_theme'); if(t) document.documentElement.setAttribute('data-theme',t); })();

// Expose module-scoped consts to window for tests and cross-script access
window.S = S;
window.DB = DB;
window.XP = XP;
window.LEVELS = LEVELS;
window.parseRow = parseRow;
window.sbFetch = sbFetch;
window.sbSave = sbSave;
window.sbDel = sbDel;

if(document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
