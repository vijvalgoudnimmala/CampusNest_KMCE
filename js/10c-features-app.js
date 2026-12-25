/* feature modules: settings, milestones, badges, profile extras
   Split out of the original 10-features.js so a phone doesn't have to parse
   one 210 KB file before the first screen paints. */

(function runWhenReady() {
  function _init() {

// ══════════════════════════════════════════════════════════════════════
// FEATURES BATCH — 3,5,8,11,13,18,19,23,26,27,30,34,40,49,50
// ══════════════════════════════════════════════════════════════════════
(function(){

// ─────────────────────────────────────────────
// FEAT 3 — XP MILESTONE CELEBRATION (100,250,500,1000)
// ─────────────────────────────────────────────
const XP_MILESTONES = [100, 250, 500, 1000, 2000];
const _origGiveXp = window.giveXp;
window.giveXp = function(amt, reason){
  const before = (window.CU?.xp||0);
  if(_origGiveXp) _origGiveXp.call(this, amt, reason);
  const after = (window.CU?.xp||0);
  XP_MILESTONES.forEach(m=>{
    if(before < m && after >= m) setTimeout(()=>showXpMilestone(m), 400);
  });
};
function showXpMilestone(xp){
  if(document.getElementById('xp-milestone-ovl')) return;
  const labels = {100:'🌱 Explorer',250:'📘 Contributor',500:'⭐ Helper',1000:'🔥 Expert',2000:'👑 Legend'};
  const colors  = {100:'#10b981',250:'#3b82f6',500:'#8b5cf6',1000:'#ef4444',2000:'#f59e0b'};
  const col = colors[xp]||'#7c5cfc';
  const lbl = labels[xp]||xp+' XP';
  const ovl = document.createElement('div');
  ovl.id = 'xp-milestone-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.75);backdrop-filter:blur(12px);animation:fadeIn .3s ease';
  ovl.innerHTML = `
    <div style="text-align:center;padding:40px 32px;background:var(--card-solid);border:2px solid ${col}44;border-radius:28px;box-shadow:0 0 60px ${col}33,0 24px 80px rgba(0,0,0,.7);max-width:320px;width:90%;animation:spinIn .5s cubic-bezier(.34,1.56,.64,1);position:relative;overflow:hidden">
      <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 0%,${col}18 0%,transparent 65%);pointer-events:none"></div>
      <div id="milestone-particles" style="position:absolute;inset:0;pointer-events:none;overflow:hidden"></div>
      <div style="font-size:56px;margin-bottom:8px;animation:orbFloat 2s ease-in-out infinite">🎉</div>
      <div style="font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${col};margin-bottom:6px;font-family:'Inter',system-ui,sans-serif">MILESTONE UNLOCKED</div>
      <div style="font-size:32px;font-weight:900;color:var(--t1);margin-bottom:4px">${xp} XP</div>
      <div style="font-size:18px;font-weight:700;color:${col};margin-bottom:20px">${lbl}</div>
      <div style="font-size:13px;color:var(--t2);margin-bottom:22px;line-height:1.6">You're climbing the ranks! Keep contributing to CampusNest 🚀</div>
      <button onclick="document.getElementById('xp-milestone-ovl').remove()" style="padding:12px 32px;border-radius:12px;border:none;background:${col};color:#fff;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 4px 20px ${col}55">Awesome! 🙌</button>
    </div>`;
  // confetti particles
  document.body.appendChild(ovl);
  const pBox = document.getElementById('milestone-particles');
  for(let i=0;i<30;i++){
    const p=document.createElement('div');
    const size=Math.random()*8+4;
    const x=Math.random()*100, delay=Math.random()*1.5;
    const dur=Math.random()*1.5+1;
    const colors2=['#7c5cfc','#00e5c3','#ff5fa0','#ffb830','#38b6ff'];
    p.style.cssText=`position:absolute;width:${size}px;height:${size}px;border-radius:${Math.random()>0.5?'50%':'3px'};background:${colors2[Math.floor(Math.random()*colors2.length)]};left:${x}%;top:-10px;animation:confettiFall ${dur}s ${delay}s ease-in forwards;opacity:.9`;
    pBox.appendChild(p);
  }
  ovl.addEventListener('click',e=>{ if(e.target===ovl) ovl.remove(); });
  setTimeout(()=>{ const o=document.getElementById('xp-milestone-ovl'); if(o) o.remove(); }, 8000);
  if(navigator.vibrate) navigator.vibrate([40,20,40,20,80]);
}
// confetti keyframe
if(!document.getElementById('milestone-style')){
  const s=document.createElement('style');
  s.id='milestone-style';
  s.textContent=`@keyframes confettiFall{to{transform:translateY(110vh) rotate(720deg);opacity:0}}`;
  document.head.appendChild(s);
}

// ─────────────────────────────────────────────
// FEAT 5 — JACKPOT LEADERBOARD IN WHEEL (recent 100XP winners)
// ─────────────────────────────────────────────
// Patch markSpun to record jackpot wins
const _origMarkSpun = window.markSpun;
window.markSpun = function(xpWon){
  if(_origMarkSpun) _origMarkSpun.call(this);
};
// Feat5: wrap doSpin to log jackpot wins — calls original cleanly
(function(){
  const _base = window.doSpin;
  window.doSpin = function(){
    if(!window.canSpinToday || !window.canSpinToday()) return;
    // Wrap giveXp temporarily to intercept the XP amount for jackpot logging
    const _origGX = window.giveXp;
    window.giveXp = function(amt, reason){
      try {
        if(_origGX) _origGX.call(this, amt, reason);
        // Log jackpot
        if(amt >= 100){
          const log = JSON.parse(localStorage.getItem('cn_jackpot_log')||'[]');
          log.unshift({name: window.CU?.name||'?', xp: amt, time: Date.now()});
          localStorage.setItem('cn_jackpot_log', JSON.stringify(log.slice(0,10)));
          setTimeout(renderJackpotLog, 200);
        }
      } finally {
        // Always restore giveXp even if an error occurred
        window.giveXp = _origGX;
      }
    };
    if(_base) _base.call(this);
  };
})();
function renderJackpotLog(){
  const el=document.getElementById('lw-jackpot-log');
  if(!el) return;
  const log=JSON.parse(localStorage.getItem('cn_jackpot_log')||'[]');
  if(!log.length){el.innerHTML='<div style="font-size:11.5px;color:var(--t3);text-align:center;padding:8px">No jackpots yet — could be you! 🎰</div>';return;}
  el.innerHTML=log.map(e=>`<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:var(--rs);background:rgba(var(--gold-rgb),0.08);border:1px solid rgba(var(--gold-rgb),0.18);margin-bottom:5px">
    <div style="font-size:12px;font-weight:700">👑 ${e.name}</div>
    <div style="font-size:11px;color:var(--gold);font-weight:800;font-family:'Inter',system-ui,sans-serif">+${e.xp} XP · ${window.ago?window.ago(e.time):new Date(e.time).toLocaleDateString()}</div>
  </div>`).join('');
}
// Inject jackpot section into leaderboard wheel modal
const _origOpenWheel = window.openLuckyWheel;
window.openLuckyWheel = function(){
  _origOpenWheel && _origOpenWheel();
  setTimeout(()=>{
    const modal=document.getElementById('lw-modal');
    if(!modal||modal.querySelector('#lw-jackpot-log')) return;
    const section=document.createElement('div');
    section.style.cssText='margin-top:14px;border-top:1px solid var(--border);padding-top:12px';
    section.innerHTML=`<div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:8px;font-family:DM Mono,monospace">👑 Recent Jackpots</div><div id="lw-jackpot-log"></div>`;
    modal.appendChild(section);
    renderJackpotLog();
  },50);
};

// ─────────────────────────────────────────────
// FEAT 8 — MESSAGE SCHEDULING UI IN CHAT
// ─────────────────────────────────────────────
(function(){
  function injectScheduleBtn(){
    const sendBtn=document.querySelector('#view-chat .btn.pri[onclick="sendMsg()"]');
    if(!sendBtn||document.getElementById('schedule-send-btn')) return;
    const btn=document.createElement('button');
    btn.id='schedule-send-btn';
    btn.className='btn sec';
    btn.style.cssText='padding:8px 10px;font-size:13px;flex-shrink:0';
    btn.title='Schedule message';
    btn.textContent='🕐';
    btn.onclick=openScheduleModal;
    sendBtn.parentElement.insertBefore(btn, sendBtn);
  }
  window.openScheduleModal=function(){
    if(typeof guestGuard==='function'&&guestGuard()) return;
    const inp=document.getElementById('chat-input');
    const msg=(inp&&inp.value.trim())||'';
    if(!msg){toast('Type a message first','err');return;}
    if(!window.activeChat){toast('Select a conversation first','err');return;}
    const now=new Date();
    const pad=n=>String(n).padStart(2,'0');
    const defaultDt=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours()+1)}:00`;
    const ovl=document.createElement('div');
    ovl.id='schedule-msg-ovl';
    ovl.style.cssText='position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,0.8);backdrop-filter:blur(10px);animation:fadeIn .2s ease';
    ovl.innerHTML=`<div style="background:var(--card-solid);border:1px solid var(--border);border-radius:20px;padding:24px;width:min(340px,92vw);box-shadow:var(--shL);animation:spinIn .3s cubic-bezier(.34,1.56,.64,1)">
      <div style="font-size:16px;font-weight:800;margin-bottom:4px">🕐 Schedule Message</div>
      <div style="font-size:12px;color:var(--t2);margin-bottom:16px">Message will be sent at your chosen time</div>
      <div style="background:var(--bg2);border-radius:var(--rs);padding:10px 12px;font-size:12.5px;color:var(--t2);margin-bottom:14px;border-left:3px solid var(--acc);word-break:break-word">"${msg.slice(0,100)}${msg.length>100?'…':''}"</div>
      <div class="fg" style="margin-bottom:14px">
        <label class="fl">Send at</label>
        <input class="fi" type="datetime-local" id="schedule-dt" value="${defaultDt}" min="${defaultDt}" aria-label="Schedule date and time">
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn sec" style="flex:1" onclick="document.getElementById('schedule-msg-ovl').remove()">Cancel</button>
        <button class="btn pri" style="flex:1" onclick="confirmScheduleMsg()">Schedule 🕐</button>
      </div>
    </div>`;
    document.body.appendChild(ovl);
    ovl.addEventListener('click',e=>{if(e.target===ovl)ovl.remove();});
  };
  window.confirmScheduleMsg=function(){
    const dt=document.getElementById('schedule-dt')?.value;
    if(!dt){toast('Pick a time','err');return;}
    const sendAt=new Date(dt).getTime();
    if(sendAt<=Date.now()){toast('Choose a future time','err');return;}
    const inp=document.getElementById('chat-input');
    const msg=inp?.value.trim();
    if(!msg){toast('No message to schedule','err');return;}
    const chatId=window.activeChat;
    const pending=JSON.parse(localStorage.getItem('cn_scheduled')||'[]');
    pending.push({chatId,msg,sendAt,uid:window.CU?.id,id:'sch_'+Date.now()});
    localStorage.setItem('cn_scheduled',JSON.stringify(pending));
    if(inp) inp.value='';
    document.getElementById('schedule-msg-ovl')?.remove();
    toast(`📅 Scheduled for ${new Date(sendAt).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}!`,'ok');
  };
  // Poll every 30s to fire scheduled messages
  _cnSetInterval(()=>{
    const pending=JSON.parse(localStorage.getItem('cn_scheduled')||'[]');
    const now=Date.now();
    const toSend=pending.filter(s=>s.sendAt<=now&&s.uid===window.CU?.id);
    const remaining=pending.filter(s=>!(s.sendAt<=now&&s.uid===window.CU?.id));
    if(toSend.length){
      localStorage.setItem('cn_scheduled',JSON.stringify(remaining));
      toSend.forEach(s=>{
        const chats=window.S?.get('chats')||[];
        const c=chats.find(x=>x.id===s.chatId);
        if(!c)return;
        c.messages=c.messages||[];
        c.messages.push({from:s.uid,text:s.msg,time:Date.now()});
        window.S?.save('chats',c);
        if(window.activeChat===s.chatId&&typeof renderChatMsgs==='function') renderChatMsgs();
        toast(`📨 Scheduled message sent!`,'ok');
      });
    }
  },30000);
  // Inject button once app ready
  const _iv=setInterval(()=>{
    if(window.CU){injectScheduleBtn();clearInterval(_iv);}
  },1000);
  // Also re-inject when switching to chat view
  const _origGoView=window.goView;
  if(_origGoView) window.goView=function(view,nav){
    _origGoView.call(this,view,nav);
    if(view==='chat') setTimeout(injectScheduleBtn,100);
  };
})();

// ─────────────────────────────────────────────
// FEAT 11 — UNREAD JUMP BUTTON IN CHAT
// ─────────────────────────────────────────────
(function(){
  let _jumpBtn=null;
  function setupUnreadJump(){
    const msgs=document.getElementById('chat-msgs');
    if(!msgs||msgs.dataset.jumpWired) return;
    msgs.dataset.jumpWired='1';
    if(!_jumpBtn){
      _jumpBtn=document.createElement('button');
      _jumpBtn.id='chat-jump-btn';
      _jumpBtn.style.cssText='position:absolute;bottom:70px;right:16px;z-index:50;background:var(--acc);color:#fff;border:none;border-radius:99px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:var(--glow);display:none;align-items:center;gap:5px;animation:fadeIn .2s ease';
      _jumpBtn.innerHTML='↓ <span id="jump-count">0</span> unread';
      _jumpBtn.onclick=()=>{msgs.scrollTop=msgs.scrollHeight;_jumpBtn.style.display='none';};
      const parent=msgs.parentElement;
      parent.style.position='relative';
      parent.appendChild(_jumpBtn);
    }
    if(!msgs._scrollBound){
      msgs._scrollBound=true;
    msgs.addEventListener('scroll',()=>{
      const atBottom=msgs.scrollHeight-msgs.scrollTop-msgs.clientHeight<60;
      if(atBottom){_jumpBtn.style.display='none';return;}
      const chats=window.S?.get('chats')||[];
      const c=chats.find(x=>x.id===window.activeChat);
      if(!c||!c.messages) return;
      const unread=c.messages.filter(m=>m.from!==window.CU?.id&&!(m.seenBy||[]).includes(window.CU?.id)).length;
      if(unread>0){
        const cnt=document.getElementById('jump-count');
        if(cnt) cnt.textContent=unread;
        _jumpBtn.style.display='flex';
      } else {
        _jumpBtn.style.display='none';
      }
    }, {passive:true})
    }
  }
  // Wire up after chat renders
  const _origRCM=window.renderChatMsgs;
  if(_origRCM) window.renderChatMsgs=function(){
    _origRCM.call(this);
    setTimeout(setupUnreadJump,50);
  };
  _cnSetInterval(()=>{if(window.CU)setupUnreadJump();},2000);
})();

// ─────────────────────────────────────────────
// FEAT 13 — CHAT THEMES PER CONVERSATION
// ─────────────────────────────────────────────
(function(){
  const CHAT_THEMES=[
    {id:'default',label:'Default',a:'',b:''},
    {id:'ocean',  label:'🌊 Ocean',   a:'rgba(var(--blu-rgb),0.12)',b:'rgba(var(--acc2-rgb),0.08)'},
    {id:'sunset', label:'🌅 Sunset',  a:'rgba(var(--acc3-rgb),0.12)',b:'rgba(var(--gold-rgb),0.08)'},
    {id:'forest', label:'🌿 Forest',  a:'rgba(var(--grn-rgb),0.12)',b:'rgba(var(--blu-rgb),0.07)'},
    {id:'candy',  label:'🍭 Candy',   a:'rgba(var(--acc-rgb),0.15)',b:'rgba(var(--acc3-rgb),0.1)'},
    {id:'gold',   label:'✨ Gold',    a:'rgba(var(--gold-rgb),0.14)',b:'rgba(var(--acc3-rgb),0.07)'},
  ];
  function getTheme(cid){
    const map=JSON.parse(localStorage.getItem('cn_chat_themes')||'{}');
    return map[cid]||'default';
  }
  function setTheme(cid,tid){
    const map=JSON.parse(localStorage.getItem('cn_chat_themes')||'{}');
    map[cid]=tid;
    localStorage.setItem('cn_chat_themes',JSON.stringify(map));
    applyChatTheme(cid);
  }
  window.applyChatTheme=function(cid){
    const tid=getTheme(cid);
    const t=CHAT_THEMES.find(x=>x.id===tid)||CHAT_THEMES[0];
    const el=document.getElementById('chat-msgs');
    if(!el) return;
    el.style.background=t.a?`linear-gradient(135deg,${t.a},${t.b})`:'';
  };
  window.openChatThemePicker=function(){
    const cid=window.activeChat; if(!cid) return;
    const cur=getTheme(cid);
    const ovl=document.createElement('div');
    ovl.id='chat-theme-ovl';
    ovl.style.cssText='position:fixed;inset:0;z-index:9500;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,0.5);backdrop-filter:blur(8px);animation:fadeIn .2s ease';
    ovl.innerHTML=`<div style="background:var(--card-solid);border-radius:20px 20px 0 0;padding:20px;width:min(480px,100%);border:1px solid var(--border);border-bottom:none;animation:slideUp .3s ease">
      <div style="font-size:15px;font-weight:800;margin-bottom:14px">🎨 Chat Theme</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">
        ${CHAT_THEMES.map(t=>`<button onclick="setChatThemeAndClose('${cid}','${t.id}')" style="padding:10px 8px;border-radius:12px;border:2px solid ${cur===t.id?'var(--acc)':'var(--border)'};background:${t.a?`linear-gradient(135deg,${t.a},${t.b})`:'var(--bg2)'};color:var(--t1);font-size:12px;font-weight:700;cursor:pointer;transition:all .2s">${t.label}</button>`).join('')}
      </div>
      <button class="btn sec" style="width:100%" onclick="document.getElementById('chat-theme-ovl').remove()">Close</button>
    </div>`;
    document.body.appendChild(ovl);
    ovl.addEventListener('click',e=>{if(e.target===ovl)ovl.remove();});
  };
  window.setChatThemeAndClose=function(cid,tid){
    setTheme(cid,tid);
    document.getElementById('chat-theme-ovl')?.remove();
    toast('Chat theme updated 🎨','ok');
  };
  // Inject theme button into chat header
  function injectThemeBtn(){
    const hdr=document.getElementById('chat-hdr');
    if(!hdr||hdr.querySelector('#chat-theme-btn')) return;
    const btn=document.createElement('button');
    btn.id='chat-theme-btn';
    btn.className='btn sec sm';
    btn.style.cssText='margin-left:auto;flex-shrink:0;font-size:12px;padding:5px 10px';
    btn.textContent='🎨';
    btn.title='Chat theme';
    btn.onclick=window.openChatThemePicker;
    hdr.appendChild(btn);
  }
  // Apply theme whenever a chat is selected
  const _origRC=window.renderChatMsgs;
  if(_origRC) window.renderChatMsgs=function(){
    _origRC.call(this);
    if(window.activeChat) window.applyChatTheme(window.activeChat);
    injectThemeBtn();
  };
  _cnSetInterval(()=>{if(window.activeChat){window.applyChatTheme(window.activeChat);injectThemeBtn();}},2000);
  if(!document.getElementById('slide-up-style')){
    const s=document.createElement('style');
    s.id='slide-up-style';
    s.textContent=`@keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`;
    document.head.appendChild(s);
  }
})();

// ─────────────────────────────────────────────
// FEAT 18 — DUPLICATE NOTE DETECTION
// ─────────────────────────────────────────────
(function(){
  const _orig=window.submitNote;
  if(!_orig) return;
  window.submitNote=function(){
    const title=(document.getElementById('nm-title')?.value||'').trim().toLowerCase();
    const subj=document.getElementById('nm-subj')?.value||'';
    const sem=document.getElementById('nm-sem')?.value||'';
    const posts=window.S?.get('posts')||[];
    const dup=posts.find(p=>p.type==='notes'&&p.uid===window.CU?.id&&p.title?.toLowerCase()===title&&p.subject===subj&&p.sem===sem);
    if(dup){
      const ovl=document.createElement('div');
      ovl.style.cssText='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.7);backdrop-filter:blur(8px);animation:fadeIn .2s ease';
      ovl.innerHTML=`<div style="background:var(--card-solid);border:1px solid rgba(var(--gold-rgb),0.4);border-radius:20px;padding:24px;max-width:320px;width:90%;text-align:center;box-shadow:var(--shL)">
        <div style="font-size:36px;margin-bottom:8px">⚠️</div>
        <div style="font-size:16px;font-weight:800;margin-bottom:6px">Possible Duplicate</div>
        <div style="font-size:12.5px;color:var(--t2);margin-bottom:18px;line-height:1.6">You already uploaded <strong>"${dup.title}"</strong> for ${subj} (${sem}). Are you sure you want to upload again?</div>
        <div style="display:flex;gap:8px">
          <button class="btn sec" style="flex:1" onclick="this.closest('div[style*=fixed]').remove()">Cancel</button>
          <button class="btn pri" style="flex:1;background:var(--gold);border-color:var(--gold)" onclick="this.closest('div[style*=fixed]').remove();_origSubmitNote()">Upload Anyway</button>
        </div>
      </div>`;
      document.body.appendChild(ovl);
      window._origSubmitNote=_orig;
      return;
    }
    _orig.call(this);
  };
})();

// ─────────────────────────────────────────────
// FEAT 19 — OVERDUE RETURN ALERTS
// ─────────────────────────────────────────────
(function(){
  function checkOverdue(){
    if(!window.CU||window.CU.id==='guest') return;
    const posts=window.S?.get('posts')||[];
    const now=new Date();
    posts.forEach(p=>{
      if(p.type!=='market'||!p.borrowedBy||!p.retIn) return;
      const isMine=p.uid===window.CU.id;
      const isBorrower=p.borrowedBy===window.CU.id;
      if(!isMine&&!isBorrower) return;
      // Parse retIn e.g. "3 days", "1 week"
      let daysAllowed=7;
      if(p.retIn){
        const m=String(p.retIn).match(/(\d+)\s*(day|week|month)/i);
        if(m){
          const n=parseInt(m[1]);
          if(/week/i.test(m[2]))daysAllowed=n*7;
          else if(/month/i.test(m[2]))daysAllowed=n*30;
          else daysAllowed=n;
        }
      }
      const borrowedAt=p.borrowedAt||p.time;
      const dueMs=borrowedAt+(daysAllowed*MS_DAY);
      const overdueDays=Math.floor((now-dueMs)/MS_DAY);
      if(overdueDays<=0) return;
      const alertKey=`cn_overdue_alerted_${p.id}`;
      if(localStorage.getItem(alertKey)===String(overdueDays)) return;
      localStorage.setItem(alertKey,overdueDays);
      const who=isBorrower?'you borrowed':'someone borrowed';
      if(typeof window.pushNotif==='function'){
        const targetId=isBorrower?window.CU.id:p.borrowedBy;
        const msg=isBorrower
          ?`⚠️ <strong>"${p.itemName||p.title}"</strong> was due ${overdueDays} day${overdueDays>1?'s':''} ago! Please return it.`
          :`⏰ <strong>"${p.itemName||p.title}"</strong> is ${overdueDays} day${overdueDays>1?'s':''} overdue. Follow up with the borrower.`;
        window.pushNotif(window.CU.id,'⏰','rgba(255,184,48,0.15)',msg);
      }
    });
  }
  _cnSetTimeout(checkOverdue, 3000);
  window._overdueTimer = setInterval(checkOverdue, MS_HOUR); // hourly
})();

// ─────────────────────────────────────────────
// FEAT 23 — DOUBT EXPIRY / AUTO-CLOSE (7 days stale)
// ─────────────────────────────────────────────
(function(){
  function checkStaleDoubts(){
    if(!window.CU||window.CU.id==='guest') return;
    const posts=window.S?.get('posts')||[];
    const now=Date.now();
    posts.forEach(p=>{
      if(p.type!=='doubts'||p.solved||p.uid!==window.CU.id) return;
      const age=now-p.time;
      const sevenDays=7*MS_DAY;
      if(age<sevenDays) return;
      const lastActivity=p.answers?.reduce((mx,a)=>Math.max(mx,a.time||0),p.time)||p.time;
      if(now-lastActivity<sevenDays) return;
      const alertKey=`cn_stale_${p.id}`;
      if(localStorage.getItem(alertKey)) return;
      localStorage.setItem(alertKey,'1');
      if(typeof window.pushNotif==='function'){
        window.pushNotif(window.CU.id,'💡','rgba(255,184,48,0.1)',`Your doubt <strong>"${(p.title||'').slice(0,50)}"</strong> has been open for 7 days with no activity. Mark it solved or bump it!`);
      }
    });
  }
  _cnSetTimeout(checkStaleDoubts,4000);
  window._staleDoubtsTimer = setInterval(checkStaleDoubts,MS_HOUR);
})();

// ─────────────────────────────────────────────
// FEAT 26 — ANONYMOUS DOUBT POSTING
// ─────────────────────────────────────────────
(function(){
  // Inject anonymous toggle into doubt modal
  function injectAnonToggle(){
    const submitBtn=document.querySelector('#modal-doubt .btn.pri[onclick="submitDoubt()"]');
    if(!submitBtn||document.getElementById('anon-doubt-toggle')) return;
    const wrap=document.createElement('div');
    wrap.style.cssText='display:flex;align-items:center;gap:8px;margin-bottom:12px';
    wrap.innerHTML=`<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;color:var(--t2)">
      <input type="checkbox" id="anon-doubt-toggle" aria-label="Post anonymously" style="width:16px;height:16px;accent-color:var(--acc)">
      <span>Post anonymously</span>
      <span style="font-size:10.5px;color:var(--t3)">(your name won't be shown)</span>
    </label>`;
    submitBtn.parentElement.insertBefore(wrap,submitBtn);
  }
  // Patch submitDoubt
  const _orig=window.submitDoubt;
  if(_orig) window.submitDoubt=function(){
    const isAnon=document.getElementById('anon-doubt-toggle')?.checked||false;
    if(isAnon){
      const _origPush=window.S?.push;
      if(_origPush&&window.S){
        const _patch=window.S.push.bind(window.S);
        window.S.push=function(key,obj,...rest){
          if(key==='posts'&&obj.type==='doubts'){
            obj._anonOrigUid=obj.uid;
            obj.uid='anon_'+Date.now();
            obj.anonName='Anonymous Student';
            obj._anon=true;
          }
          return _patch(key,obj,...rest);
        };
        _orig.call(this);
        window.S.push=_patch;
        return;
      }
    }
    _orig.call(this);
  };
  // Patch rendering to show "Anonymous Student" for anon posts
  const _origRC=window.renderDoubts;
  if(_origRC) window.renderDoubts=function(){
    _origRC.call(this);
    // Replace author display for anon posts
    const posts=window.S?.get('posts')||[];
    posts.filter(p=>p._anon&&p.type==='doubts').forEach(p=>{
      document.querySelectorAll(`[data-pid="${p.id}"] .post-author, [data-pid="${p.id}"] .author-name`).forEach(el=>{
        el.textContent='🥷 Anonymous';
      });
    });
  };
  _cnSetInterval(injectAnonToggle,1500);
})();

// ─────────────────────────────────────────────
// FEAT 27 — PROFILE COMPLETENESS METER (extended: +social links)
// ─────────────────────────────────────────────
(function(){
  // Extend profileCompleteness to include social links
  const _orig=window.profileCompleteness;
  window.profileCompleteness=function(u){
    let score=0,total=6;
    if(u.avatar) score++;
    if(u.bio&&u.bio.trim().length>10) score++;
    if(u.dept&&u.dept!=='Guest') score++;
    if(u.year&&u.year!=='—'&&u.year!=='Select Year') score++;
    if(u.github||u.linkedin||u.leetcode) score++;
    if((u.followers||[]).length>0) score++;
    return Math.round((score/total)*100);
  };
  // Inject social link fields into edit profile modal
  function injectSocialFields(){
    const modal=document.getElementById('modal-edit-profile');
    if(!modal||modal.querySelector('#ep-social-section')) return;
    const divider=modal.querySelector('div[style*="height:1px"]');
    if(!divider) return;
    const section=document.createElement('div');
    section.id='ep-social-section';
    section.style.cssText='margin-bottom:16px';
    section.innerHTML=`
      <div style="height:1px;background:var(--border);margin:16px 0"></div>
      <div style="font-size:12px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:12px">🔗 Social Links</div>
      <div class="fg"><label class="fl">GitHub</label><input class="fi" id="ep-github" placeholder="github.com/username" style="font-size:12.5px" aria-label="GitHub profile URL"></div>
      <div class="fg"><label class="fl">LinkedIn</label><input class="fi" id="ep-linkedin" placeholder="linkedin.com/in/username" style="font-size:12.5px" aria-label="LinkedIn profile URL"></div>
      <div class="fg"><label class="fl">LeetCode</label><input class="fi" id="ep-leetcode" placeholder="leetcode.com/username" style="font-size:12.5px" aria-label="LeetCode profile URL"></div>`;
    divider.parentElement.insertBefore(section, divider.nextSibling);
  }
  // Patch openEditProfile to populate social fields
  const _origOpen=window.openEditProfile;
  if(_origOpen) window.openEditProfile=function(){
    _origOpen.call(this);
    setTimeout(()=>{
      injectSocialFields();
      const u=window.getUser&&window.getUser(window.CU?.id)||window.CU;
      if(!u) return;
      const gh=document.getElementById('ep-github');
      const li=document.getElementById('ep-linkedin');
      const lc=document.getElementById('ep-leetcode');
      if(gh) gh.value=u.github||'';
      if(li) li.value=u.linkedin||'';
      if(lc) lc.value=u.leetcode||'';
    },80);
  };
  // Patch saveEditProfile to save social fields
  const _origSave=window.saveEditProfile;
  if(_origSave) window.saveEditProfile=function(){
    const users=window.S?.get('users')||[];
    const i=users.findIndex(u=>u.id===window.CU?.id);
    if(i>=0){
      users[i].github  = document.getElementById('ep-github')?.value.trim()||'';
      users[i].linkedin= document.getElementById('ep-linkedin')?.value.trim()||'';
      users[i].leetcode= document.getElementById('ep-leetcode')?.value.trim()||'';
      window.S?.save('users',users[i]);
      window.CU=users[i];
    }
    _origSave.call(this);
  };
  // Show social links on profile view
  const _origRP=window.renderProfile;
  if(_origRP) window.renderProfile=function(){
    _origRP.call(this);
    setTimeout(()=>{
      const u=window.getUser&&window.getUser(window.CU?.id)||window.CU;
      if(!u) return;
      const links=[];
      if(u.github)   links.push(`<a href="${safeUrl(u.github)}" target="_blank" style="display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border-radius:99px;border:1px solid var(--border);font-size:12px;font-weight:600;color:var(--t2);transition:all .2s" onmouseover="this.style.borderColor='var(--acc)';this.style.color='var(--acc)'" onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--t2)'">⚡ GitHub</a>`);
      if(u.linkedin) links.push(`<a href="${safeUrl(u.linkedin)}" target="_blank" style="display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border-radius:99px;border:1px solid var(--border);font-size:12px;font-weight:600;color:var(--t2);transition:all .2s" onmouseover="this.style.borderColor='var(--acc2)';this.style.color='var(--acc2)'" onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--t2)'">🔗 LinkedIn</a>`);
      if(u.leetcode) links.push(`<a href="${safeUrl(u.leetcode)}" target="_blank" style="display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border-radius:99px;border:1px solid var(--border);font-size:12px;font-weight:600;color:var(--t2);transition:all .2s" onmouseover="this.style.borderColor='var(--gold)';this.style.color='var(--gold)'" onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--t2)'">🟨 LeetCode</a>`);
      if(!links.length) return;
      const pc=document.getElementById('profile-content');
      if(!pc||pc.querySelector('#profile-social-links')) return;
      const el=pc.querySelector('.xpbar-wrap')?.closest('div');
      if(!el) return;
      const div=document.createElement('div');
      div.id='profile-social-links';
      div.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:10px';
      div.innerHTML=links.join('');
      el.after(div);
    },80);
  };
})();

// ─────────────────────────────────────────────
// FEAT 30 — MUTUAL FOLLOWERS INDICATOR
// ─────────────────────────────────────────────
(function(){
  const _orig=window.viewUserProfile;
  if(!_orig) return;
  // Already patched by feat22, patch the inner render
  const __orig=window._origViewUserProfile||_orig;
  window._origViewUserProfile=function(uid){
    __orig.call(this,uid);
    setTimeout(()=>{
      const body=document.getElementById('modal-user-body');
      if(!body||body.querySelector('.mutual-badge')) return;
      const them=window.getUser&&window.getUser(uid);
      const me=window.getUser&&window.getUser(window.CU?.id)||window.CU;
      if(!them||!me) return;
      const myFollowing=me.following||[];
      const theirFollowers=them.followers||[];
      const mutuals=myFollowing.filter(id=>theirFollowers.includes(id)&&id!==uid&&id!==window.CU?.id);
      if(!mutuals.length) return;
      const names=mutuals.slice(0,3).map(id=>{const u=window.getUser&&window.getUser(id);return esc(u?.name?.split(' ')[0]||'?');}).join(', ');
      const extra=mutuals.length>3?` +${mutuals.length-3} more`:'';
      const badge=document.createElement('div');
      badge.className='mutual-badge';
      badge.style.cssText='font-size:11.5px;color:var(--t2);background:var(--bg2);border:1px solid var(--border);border-radius:var(--rs);padding:6px 10px;margin-top:8px;line-height:1.5';
      badge.innerHTML=`👥 <strong>${mutuals.length} mutual</strong> connection${mutuals.length>1?'s':''}: ${names}${extra}`;
      const followBtn=body.querySelector(`#follow-btn-${uid}`);
      if(followBtn) followBtn.parentElement.insertBefore(badge,followBtn.parentElement.firstChild);
      else body.appendChild(badge);
    },80);
  };
})();

// ─────────────────────────────────────────────
// FEAT 34 — "SOMEONE VIEWED YOUR PROFILE"
// ─────────────────────────────────────────────
(function(){
  const _orig=window._origViewUserProfile||window.viewUserProfile;
  if(_orig){
    const _wrapped=window._origViewUserProfile||_orig;
    window._origViewUserProfile=function(uid){
      _wrapped.call(this,uid);
      // Notify the viewed user
      if(uid&&uid!==window.CU?.id&&uid!=='admin'&&uid!=='guest'){
        const viewKey=`cn_profile_view_${uid}_by_${window.CU?.id}_${new Date().toDateString()}`;
        if(!localStorage.getItem(viewKey)){
          localStorage.setItem(viewKey,'1');
          if(typeof window.pushNotif==='function'){
            const me=window.CU;
            window.pushNotif(uid,'👀','rgba(124,92,252,0.12)',`<strong>${me?.name||'Someone'}</strong> viewed your profile`);
          }
        }
      }
    };
  }
})();

// ─────────────────────────────────────────────
// FEAT 40 — "PEOPLE YOU MAY KNOW" SUGGESTIONS
// ─────────────────────────────────────────────
(function(){
  function renderPeopleYouMayKnow(){
    const el=document.getElementById('rc-people-know');
    if(!el) return;
    const me=window.getUser&&window.getUser(window.CU?.id)||window.CU;
    if(!me) return;
    const users=window.S?.get('users')||[];
    const myFollowing=new Set(me.following||[]);
    const suggestions=users.filter(u=>
      u.id!==window.CU?.id&&u.id!=='admin'&&u.id!=='guest'&&
      u.status==='approved'&&u.role==='student'&&
      !myFollowing.has(u.id)&&
      (u.dept===me.dept||u.year===me.year)
    ).sort(()=>Math.random()-0.5).slice(0,4);
    if(!suggestions.length){el.innerHTML='<div style="font-size:11.5px;color:var(--t3)">You follow everyone in your dept! 🎉</div>';return;}
    el.innerHTML=suggestions.map(u=>`
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        ${typeof window.avEl==='function'?window.avEl(u,32,11):''}
        <div style="flex:1;min-width:0">
          <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer" onclick="viewUserProfile('${u.id}')">${u.name||'?'}</div>
          <div style="font-size:10.5px;color:var(--t3)">${u.dept||''}</div>
        </div>
        <button onclick="toggleFollow('${u.id}');renderPeopleYouMayKnow()" style="padding:4px 10px;border-radius:99px;border:1px solid var(--acc);background:transparent;color:var(--acc);font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;transition:all .2s" onmouseover="this.style.background='rgba(var(--acc-rgb),0.12)'" onmouseout="this.style.background='transparent'">Follow</button>
      </div>`).join('');
  }
  window.renderPeopleYouMayKnow=renderPeopleYouMayKnow;
  // Inject section into right column
  function injectPeopleSection(){
    const rcLb=document.getElementById('rc-lb');
    if(!rcLb||document.getElementById('rc-people-know')) return;
    const div=document.createElement('div');
    div.innerHTML=`<div class="divider"></div>
      <div style="font-size:12.5px;font-weight:700;margin-bottom:8px">🤝 People You May Know</div>
      <div id="rc-people-know"></div>`;
    rcLb.closest('aside,div')?.appendChild(div)||document.querySelector('.rcol')?.appendChild(div);
    renderPeopleYouMayKnow();
  }
  const _origRRC=window.refreshRightCol||window.renderRightCol;
  if(_origRRC){
    const fn=window.refreshRightCol?'refreshRightCol':'renderRightCol';
    const __o=window[fn];
    window[fn]=function(){__o.call(this);setTimeout(()=>{injectPeopleSection();renderPeopleYouMayKnow();},80);};
  }
  _cnSetInterval(()=>{if(window.CU)injectPeopleSection();},3000);
})();

// ─────────────────────────────────────────────
// FEAT 49 — ONBOARDING CHECKLIST (new users)
// ─────────────────────────────────────────────
(function(){
  const TASKS=[
    {id:'post',    label:'Make your first post',      icon:'📢', check:()=>(window.S?.get('posts')||[]).some(p=>p.uid===window.CU?.id&&p.type==='post')},
    {id:'notes',   label:'Share study notes',          icon:'📚', check:()=>(window.S?.get('posts')||[]).some(p=>p.uid===window.CU?.id&&p.type==='notes')},
    {id:'doubt',   label:'Ask or answer a doubt',      icon:'💡', check:()=>(window.S?.get('posts')||[]).some(p=>p.uid===window.CU?.id&&p.type==='doubts')},
    {id:'follow',  label:'Follow a classmate',          icon:'👥', check:()=>(window.getUser&&window.getUser(window.CU?.id)?.following||[]).length>0},
    {id:'profile', label:'Complete your profile',       icon:'👤', check:()=>window.profileCompleteness&&window.profileCompleteness(window.getUser&&window.getUser(window.CU?.id)||window.CU)>=80},
    {id:'spin',    label:'Spin the Lucky Wheel',        icon:'🎡', check:()=>!window.canSpinToday||!window.canSpinToday()},
  ];
  function getChecklist(){return JSON.parse(localStorage.getItem('cn_onboarding_dismiss_'+window.CU?.id)||'{}');}
  function isDismissed(){return localStorage.getItem('cn_onboarding_done_'+window.CU?.id)==='1';}
  function renderChecklist(){
    const el=document.getElementById('onboarding-checklist');
    if(!el||isDismissed()) return;
    const done=TASKS.filter(t=>t.check());
    if(done.length===TASKS.length){
      localStorage.setItem('cn_onboarding_done_'+window.CU?.id,'1');
      el.remove();return;
    }
    const pct=Math.round((done.length/TASKS.length)*100);
    el.innerHTML=`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div style="font-size:14px;font-weight:800">🚀 Getting Started</div>
        <button onclick="localStorage.setItem('cn_onboarding_done_${window.CU?.id}','1');document.getElementById('onboarding-checklist').remove()" style="background:none;border:none;color:var(--t3);font-size:16px;cursor:pointer;line-height:1">✕</button>
      </div>
      <div style="font-size:12px;color:var(--t2);margin-bottom:8px">${done.length}/${TASKS.length} completed</div>
      <div style="height:5px;background:var(--bg3);border-radius:99px;overflow:hidden;margin-bottom:12px">
        <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,var(--acc),var(--acc2));border-radius:99px;transition:width .5s ease"></div>
      </div>
      ${TASKS.map(t=>{
        const done2=t.check();
        return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)${t===TASKS[TASKS.length-1]?';border:none':''}">
          <div style="width:20px;height:20px;border-radius:50%;border:2px solid ${done2?'var(--grn)':'var(--border)'};background:${done2?'var(--grn)':'transparent'};display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0;transition:all .3s">${done2?'✓':''}</div>
          <div style="font-size:12.5px;${done2?'color:var(--t3);text-decoration:line-through':'color:var(--t1)'}">${t.icon} ${t.label}</div>
        </div>`;
      }).join('')}`;
  }
  window.renderChecklist=renderChecklist;
  function injectChecklist(){
    if(isDismissed()) return;
    if(!window.CU||window.CU.id==='guest') return;
    const joined=window.CU.joined||0;
    if(Date.now()-joined > 30*MS_DAY) return; // only for users <30 days old
    let el=document.getElementById('onboarding-checklist');
    if(!el){
      el=document.createElement('div');
      el.id='onboarding-checklist';
      el.style.cssText='background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:16px;box-shadow:var(--sh)';
      const feedList=document.getElementById('feed-list');
      if(feedList) feedList.parentElement.insertBefore(el,feedList);
      else{
        const content=document.getElementById('content');
        if(content) content.prepend(el);
      }
    }
    renderChecklist();
  }
  _cnSetInterval(()=>{if(window.CU)injectChecklist();},2500);
  const _origRF=window.renderFeed;
  if(_origRF) window.renderFeed=function(...a){_origRF.call(this,...a);setTimeout(injectChecklist,100);};
})();

// ─────────────────────────────────────────────
// FEAT 50 — APP-WIDE FONT SIZE SETTING
// ─────────────────────────────────────────────
(function(){
  const SIZES=[{id:'sm',label:'Small',scale:0.9},{id:'md',label:'Medium',scale:1},{id:'lg',label:'Large',scale:1.12},{id:'xl',label:'X-Large',scale:1.25}];
  function applyFontSize(id){
    const s=SIZES.find(x=>x.id===id)||SIZES[1];
    document.documentElement.style.fontSize=`${s.scale * 16}px`;
    localStorage.setItem('cn_font_size',id);
  }
  // Apply saved on load
  applyFontSize(localStorage.getItem('cn_font_size')||'md');
  window.openFontSizeModal=function(){
    const cur=localStorage.getItem('cn_font_size')||'md';
    const ovl=document.createElement('div');
    ovl.id='font-size-ovl';
    ovl.style.cssText='position:fixed;inset:0;z-index:9500;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,0.5);backdrop-filter:blur(8px);animation:fadeIn .2s ease';
    ovl.innerHTML=`<div style="background:var(--card-solid);border-radius:20px 20px 0 0;padding:22px;width:min(480px,100%);border:1px solid var(--border);border-bottom:none;animation:slideUp .3s ease">
      <div style="font-size:15px;font-weight:800;margin-bottom:4px">🔤 Text Size</div>
      <div style="font-size:12px;color:var(--t2);margin-bottom:16px">Adjust the app's font size to your preference</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px">
        ${SIZES.map(s=>`<button onclick="applyFontSize('${s.id}');document.querySelectorAll('.fs-opt').forEach(b=>{b.style.borderColor='var(--border)';b.style.background='var(--bg2)';b.style.color='var(--t2)'});this.style.borderColor='var(--acc)';this.style.background='rgba(var(--acc-rgb),0.12)';this.style.color='var(--acc)'" class="fs-opt" style="padding:12px 8px;border-radius:12px;border:2px solid ${cur===s.id?'var(--acc)':'var(--border)'};background:${cur===s.id?'rgba(var(--acc-rgb),0.12)':'var(--bg2)'};color:${cur===s.id?'var(--acc)':'var(--t2)'};font-size:${s.scale*13}px;font-weight:700;cursor:pointer;transition:all .2s">${s.label}</button>`).join('')}
      </div>
      <div style="font-size:12px;color:var(--t3);text-align:center;margin-bottom:14px">Preview: The quick brown fox jumps over the lazy dog</div>
      <button class="btn sec" style="width:100%" onclick="document.getElementById('font-size-ovl').remove()">Done</button>
    </div>`;
    document.body.appendChild(ovl);
    ovl.addEventListener('click',e=>{if(e.target===ovl)ovl.remove();});
  };
  window.applyFontSize=applyFontSize;
  // Inject font size button into sidebar settings area
  function injectFontBtn(){ /* removed per user request */ }
  // Font size button injection removed per user request
  // setInterval(injectFontBtn,1500); -- disabled
})();

})(); // end features batch


// ══════════════════════════════════════════════════════════════════════
// FEAT 6  — NOTE PREVIEW MODAL (PDF / image before download)
// FEAT 28 — PROFILE VISIT COUNTER (total views on own profile)
// FEAT 45 — TIME FORMAT SETTING (12h/24h + DD/MM vs MM/DD)
// ══════════════════════════════════════════════════════════════════════
(function(){

// ─────────────────────────────────────────────
// FEAT 6 — NOTE PREVIEW MODAL
// ─────────────────────────────────────────────

// Inject CSS for preview modal once
(function injectPreviewStyles(){
  if(document.getElementById('note-preview-style')) return;
  const s = document.createElement('style');
  s.id = 'note-preview-style';
  s.textContent = `
    #note-preview-ovl { position:fixed;inset:0;z-index:9800;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,.88);backdrop-filter:blur(14px);animation:fadeIn .22s ease; }
    #note-preview-box { background:var(--card-solid);border:1px solid var(--border);border-radius:22px;width:min(680px,96vw);max-height:90vh;display:flex;flex-direction:column;box-shadow:var(--shL);animation:spinIn .32s cubic-bezier(.34,1.56,.64,1);overflow:hidden; }
    #note-preview-header { display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--border);flex-shrink:0; }
    #note-preview-body   { flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;min-height:200px;background:var(--bg2);padding:16px; }
    #note-preview-footer { display:flex;gap:8px;padding:14px 20px;border-top:1px solid var(--border);flex-shrink:0; }
    .preview-pdf-frame   { width:100%;height:55vh;border:none;border-radius:var(--rs); }
    .preview-img-frame   { max-width:100%;max-height:55vh;border-radius:var(--rs);object-fit:contain; }
    .preview-no-file     { text-align:center;padding:40px 20px;color:var(--t3); }
  `;
  document.head.appendChild(s);
})();

window.openNotePreview = function(pid){
  if(document.getElementById('note-preview-ovl')) return;
  const posts = window.S?.get('posts') || [];
  const p = posts.find(x => x.id === pid);
  if(!p) return;
  const u = window.getUser && window.getUser(p.uid);

  // Track note view on the post
  if(window.CU && window.CU.id !== p.uid){
    const all = window.S?.get('posts') || [];
    const idx = all.findIndex(x => x.id === pid);
    if(idx >= 0){
      all[idx].viewers = [...new Set([...(all[idx].viewers||[]), window.CU.id])];
      window.S?.save('posts', all[idx]);
    }
  }

  // Determine preview type
  const fd = p.fileData || '';
  const fn = (p.fileName || '').toLowerCase();
  const isPdf   = fd.includes('application/pdf') || fn.endsWith('.pdf');
  const isImg   = fd.startsWith('data:image') || /\.(jpg|jpeg|png|gif|webp)$/.test(fn);
  const isZip   = fn.endsWith('.zip');

  let previewHtml;
  if(isPdf && fd){
    // Try object URL for better browser compat; fall back to iframe
    previewHtml = `<div style="width:100%;height:55vh;display:flex;flex-direction:column;gap:0;border-radius:var(--rs);overflow:hidden">
      <div style="background:var(--bg3);padding:8px 12px;font-size:11.5px;color:var(--t3);display:flex;justify-content:space-between;align-items:center">
        <span>📄 ${window.esc?window.esc(p.fileName||'document.pdf'):p.fileName||'document.pdf'}</span>
        <a href="${fd}" download="${p.fileName||'document.pdf'}" class="btn sec sm" style="font-size:11px">⬇ Download</a>
      </div>
      <iframe src="${fd}" title="PDF Preview" style="flex:1;border:none;width:100%"></iframe>
    </div>`;
  } else if(isImg && fd){
    previewHtml = `<img class="preview-img-frame" src="${fd}" alt="${window.esc?window.esc(p.title):p.title}" loading="lazy" decoding="async">`;
  } else if(isZip){
    previewHtml = `<div class="preview-no-file"><div style="font-size:48px;margin-bottom:12px">🗜️</div><div style="font-size:14px;font-weight:700;margin-bottom:6px">ZIP Archive</div><div style="font-size:12.5px">Preview not available for ZIP files.<br>Download to access the contents.</div></div>`;
  } else if(!fd){
    previewHtml = `<div class="preview-no-file"><div style="font-size:48px;margin-bottom:12px">📄</div><div style="font-size:14px;font-weight:700;margin-bottom:6px">No file attached</div><div style="font-size:12.5px">This resource was shared without a file. Download may still work if the author uploads later.</div></div>`;
  } else {
    previewHtml = `<div class="preview-no-file"><div style="font-size:48px;margin-bottom:12px">📁</div><div style="font-size:14px;font-weight:700;margin-bottom:6px">${window.esc?window.esc(p.fileName||'File'):p.fileName||'File'}</div><div style="font-size:12.5px">Preview not available — <strong>download the file</strong> to view it.</div></div>`;
  }

  // Subject + sem chips
  const chips = [p.subject, p.sem, p.noteType].filter(Boolean)
    .map(t => `<span style="padding:2px 9px;border-radius:99px;font-size:11px;font-weight:600;background:rgba(var(--acc-rgb),.12);border:1px solid rgba(var(--acc-rgb),.22);color:var(--acc)">${window.esc?window.esc(t):t}</span>`)
    .join('');

  const liked = (p.likes||[]).includes(window.CU?.id);
  const views = (p.viewers||[]).length;

  const ovl = document.createElement('div');
  ovl.id = 'note-preview-ovl';
  ovl.innerHTML = `
    <div id="note-preview-box">
      <div id="note-preview-header">
        <div style="flex:1;min-width:0">
          <div style="font-size:15px;font-weight:800;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${window.esc?window.esc(p.title):p.title}</div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">
            ${chips}
            ${u ? `<span style="font-size:11.5px;color:var(--t2)">by ${window.esc?window.esc(u.name):u.name}</span>` : ''}
            <span style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">👁 ${views} views</span>
          </div>
        </div>
        <button onclick="document.getElementById('note-preview-ovl').remove()" style="background:none;border:none;color:var(--t2);font-size:20px;cursor:pointer;padding:4px 8px;border-radius:8px;flex-shrink:0;line-height:1">✕</button>
      </div>
      <div id="note-preview-body">${previewHtml}</div>
      <div id="note-preview-footer">
        <button class="btn sec" style="flex:1" onclick="document.getElementById('note-preview-ovl').remove()">Close</button>
        <button class="btn ${liked?'pri':'sec'}" onclick="toggleLike('${pid}',this)" style="padding:10px 16px">❤️ ${(p.likes||[]).length}</button>
        <button class="btn pri" style="flex:2" onclick="dlNote('${pid}');document.getElementById('note-preview-ovl').remove()">⬇ Download</button>
      </div>
    </div>`;

  document.body.appendChild(ovl);
  ovl.addEventListener('click', e => { if(e.target === ovl) ovl.remove(); });
  if(navigator.vibrate) navigator.vibrate(18);
};

// Patch renderNotes to make title clickable → preview
const _origRN = window.renderNotes;
if(_origRN) window.renderNotes = function(){
  _origRN.call(this);
  // Add preview buttons to all note cards in the notes view
  setTimeout(()=>{
    document.querySelectorAll('#notes-list .card').forEach(card => {
      if(card.querySelector('.note-preview-btn')) return;
      // Find the file row (has ⬇ Download button)
      const dlBtn = card.querySelector('button[onclick*="dlNote"]');
      if(!dlBtn) return;
      const pid = (dlBtn.getAttribute('onclick')||'').match(/dlNote\('([^']+)'\)/)?.[1];
      if(!pid) return;
      const previewBtn = document.createElement('button');
      previewBtn.className = 'btn sec sm note-preview-btn';
      previewBtn.textContent = '👁 Preview';
      previewBtn.style.cssText = 'flex-shrink:0;';
      previewBtn.onclick = (e) => { e.stopPropagation(); window.openNotePreview(pid); };
      dlBtn.parentElement.insertBefore(previewBtn, dlBtn);
    });
  }, 60);
};

// Also patch the note title in feed postCard to open preview on click
const _origPC = window.postCard;
if(_origPC) window.postCard = function(p){
  const html = _origPC.call(this, p);
  if(p.type !== 'notes') return html;
  // Inject preview trigger on the file name span
  return html.replace(
    /onclick="dlNote\('([^']+)'\)"/,
    (m, pid) => `onclick="dlNote('${pid}')" ondblclick="openNotePreview('${pid}')" title="Double-click to preview"`
  );
};


// ─────────────────────────────────────────────
// FEAT 28 — PROFILE VISIT COUNTER
// ─────────────────────────────────────────────

// When someone views a user's profile, increment their profileViews count
const _origVUP = window._origViewUserProfile || window.viewUserProfile;
const __pvcOrig = _origVUP;
window._origViewUserProfile = function(uid){
  __pvcOrig && __pvcOrig.call(this, uid);
  // Record view on the viewed user's object
  if(!uid || uid === window.CU?.id || uid === 'admin' || uid === 'guest') return;
  const users = window.S?.get('users') || [];
  const idx = users.findIndex(u => u.id === uid);
  if(idx < 0) return;
  // Only count once per viewer per day
  const viewKey = `cn_pv_${uid}_${window.CU?.id}_${new Date().toDateString()}`;
  if(localStorage.getItem(viewKey)) return;
  localStorage.setItem(viewKey, '1');
  users[idx].profileViews = (users[idx].profileViews || 0) + 1;
  window.S?.save('users', users[idx]);
};

// Show profile views on own profile page
const _origRP2 = window.renderProfile;
if(_origRP2) window.renderProfile = function(){
  _origRP2.call(this);
  setTimeout(()=>{
    const u = (window.S?.get('users')||[]).find(x => x.id === window.CU?.id) || window.CU;
    if(!u || u.role === 'guest') return;
    // Find the followers/following stats row and inject views
    const statsRow = document.querySelector('#profile-content div[style*="gap:20px"]');
    if(!statsRow || statsRow.querySelector('.profile-views-stat')) return;
    const viewDiv = document.createElement('div');
    viewDiv.className = 'profile-views-stat';
    viewDiv.style.cssText = 'text-align:center;flex:1;cursor:default';
    viewDiv.innerHTML = `
      <div style="font-size:20px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${u.profileViews||0}</div>
      <div style="font-size:11px;color:var(--t3)">👁 Profile Views</div>`;
    // Insert divider + stat
    const divider = document.createElement('div');
    divider.style.cssText = 'width:1px;background:var(--border)';
    statsRow.appendChild(divider);
    statsRow.appendChild(viewDiv);
  }, 60);
};


// ─────────────────────────────────────────────
// FEAT 45 — TIME FORMAT SETTING (12h/24h + date format)
// ─────────────────────────────────────────────

// Preference keys
const TF_KEY  = 'cn_time_fmt';   // '12h' | '24h'
const DF_KEY  = 'cn_date_fmt';   // 'dmy' | 'mdy' | 'ymd'

function getTimeFmt(){ return localStorage.getItem(TF_KEY) || '12h'; }
function getDateFmt(){ return localStorage.getItem(DF_KEY) || 'dmy'; }

// Patch ago() to respect time format
const _origAgo = window.ago;
window.ago = function(ts){
  if(!ts) return '';
  const d = (Date.now() - ts) / 1000;
  if(d < 60)    return 'just now';
  if(d < 3600)  return Math.floor(d/60) + 'm ago';
  if(d < 86400) return Math.floor(d/3600) + 'h ago';
  if(d < 604800) return Math.floor(d/86400) + 'd ago';
  // For older posts show formatted date
  return window.cnFormatDate(new Date(ts));
};

// Global date formatter respecting user preference
window.cnFormatDate = function(date, includeTime){
  if(!(date instanceof Date)) date = new Date(date);
  const fmt = getDateFmt();
  const d = date.getDate(), m = date.getMonth()+1, y = date.getFullYear();
  const pad = n => String(n).padStart(2,'0');
  let dateStr;
  if(fmt === 'mdy')      dateStr = `${pad(m)}/${pad(d)}/${y}`;
  else if(fmt === 'ymd') dateStr = `${y}-${pad(m)}-${pad(d)}`;
  else                   dateStr = `${pad(d)}/${pad(m)}/${y}`;  // dmy default

  if(!includeTime) return dateStr;

  const h24 = date.getHours(), min = date.getMinutes();
  let timeStr;
  if(getTimeFmt() === '24h'){
    timeStr = `${pad(h24)}:${pad(min)}`;
  } else {
    const h12 = h24 % 12 || 12;
    const ampm = h24 < 12 ? 'AM' : 'PM';
    timeStr = `${h12}:${pad(min)} ${ampm}`;
  }
  return `${dateStr} ${timeStr}`;
};

// Helper for short time display (used in chat etc.)
window.cnFormatTime = function(ts){
  const date = new Date(ts);
  const h24 = date.getHours(), min = String(date.getMinutes()).padStart(2,'0');
  if(getTimeFmt() === '24h') return `${String(h24).padStart(2,'0')}:${min}`;
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${h24 < 12 ? 'AM' : 'PM'}`;
};

// Open time/date format settings modal
window.openTimeFormatModal = function(){
  const curTf = getTimeFmt();
  const curDf = getDateFmt();
  const now = new Date();
  const examples = {
    dmy: `${String(now.getDate()).padStart(2,'0')}/${String(now.getMonth()+1).padStart(2,'0')}/${now.getFullYear()}`,
    mdy: `${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')}/${now.getFullYear()}`,
    ymd: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`,
  };

  const ovl = document.createElement('div');
  ovl.id = 'time-fmt-ovl';
  ovl.style.cssText = 'position:fixed;inset:0;z-index:9500;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);backdrop-filter:blur(8px);animation:fadeIn .2s ease';
  ovl.innerHTML = `
    <div style="background:var(--card-solid);border-radius:20px 20px 0 0;padding:22px 20px;width:min(480px,100%);border:1px solid var(--border);border-bottom:none;animation:slideUp .3s ease">
      <div style="font-size:16px;font-weight:800;margin-bottom:4px">🕐 Time &amp; Date Format</div>
      <div style="font-size:12px;color:var(--t2);margin-bottom:18px">Changes how timestamps appear throughout the app</div>

      <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1.4px;font-family:'Inter',system-ui,sans-serif;margin-bottom:10px">Time Format</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:18px">
        <button id="tf-12h" onclick="selectTimeFmt('12h')" style="padding:13px;border-radius:12px;border:2px solid ${curTf==='12h'?'var(--acc)':'var(--border)'};background:${curTf==='12h'?'rgba(var(--acc-rgb),.1)':'var(--bg2)'};color:${curTf==='12h'?'var(--acc)':'var(--t1)'};font-size:14px;font-weight:700;cursor:pointer;transition:all .2s">
          <div>12-hour</div>
          <div style="font-size:11px;font-weight:400;color:var(--t3);margin-top:3px">2:30 PM</div>
        </button>
        <button id="tf-24h" onclick="selectTimeFmt('24h')" style="padding:13px;border-radius:12px;border:2px solid ${curTf==='24h'?'var(--acc)':'var(--border)'};background:${curTf==='24h'?'rgba(var(--acc-rgb),.1)':'var(--bg2)'};color:${curTf==='24h'?'var(--acc)':'var(--t1)'};font-size:14px;font-weight:700;cursor:pointer;transition:all .2s">
          <div>24-hour</div>
          <div style="font-size:11px;font-weight:400;color:var(--t3);margin-top:3px">14:30</div>
        </button>
      </div>

      <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1.4px;font-family:'Inter',system-ui,sans-serif;margin-bottom:10px">Date Format</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px">
        ${['dmy','mdy','ymd'].map(fmt => {
          const labels = {dmy:'DD/MM/YYYY',mdy:'MM/DD/YYYY',ymd:'YYYY-MM-DD'};
          const active = curDf === fmt;
          return `<button id="df-${fmt}" onclick="selectDateFmt('${fmt}')" style="padding:12px 8px;border-radius:12px;border:2px solid ${active?'var(--acc)':'var(--border)'};background:${active?'rgba(var(--acc-rgb),.1)':'var(--bg2)'};color:${active?'var(--acc)':'var(--t1)'};font-size:11.5px;font-weight:700;cursor:pointer;transition:all .2s;text-align:center">
            <div>${labels[fmt]}</div>
            <div style="font-size:10px;font-weight:400;color:var(--t3);margin-top:3px">${examples[fmt]}</div>
          </button>`;
        }).join('')}
      </div>

      <div style="background:var(--bg2);border-radius:var(--rs);padding:11px 14px;margin-bottom:16px;font-size:12.5px;color:var(--t2)">
        Preview: <strong id="fmt-preview" style="color:var(--t1);font-family:'Inter',system-ui,sans-serif">${window.cnFormatDate(now, true)}</strong>
      </div>

      <button class="btn pri" style="width:100%" onclick="document.getElementById('time-fmt-ovl').remove();toast('Time format saved ✓','ok')">Done</button>
    </div>`;
  document.body.appendChild(ovl);
  ovl.addEventListener('click', e => { if(e.target === ovl) ovl.remove(); });
};

window.selectTimeFmt = function(fmt){
  localStorage.setItem(TF_KEY, fmt);
  ['12h','24h'].forEach(f => {
    const btn = document.getElementById('tf-'+f);
    if(!btn) return;
    const active = f === fmt;
    btn.style.borderColor = active ? 'var(--acc)' : 'var(--border)';
    btn.style.background  = active ? 'rgba(var(--acc-rgb),.1)' : 'var(--bg2)';
    btn.style.color       = active ? 'var(--acc)' : 'var(--t1)';
  });
  updateFmtPreview();
};

window.selectDateFmt = function(fmt){
  localStorage.setItem(DF_KEY, fmt);
  ['dmy','mdy','ymd'].forEach(f => {
    const btn = document.getElementById('df-'+f);
    if(!btn) return;
    const active = f === fmt;
    btn.style.borderColor = active ? 'var(--acc)' : 'var(--border)';
    btn.style.background  = active ? 'rgba(var(--acc-rgb),.1)' : 'var(--bg2)';
    btn.style.color       = active ? 'var(--acc)' : 'var(--t1)';
  });
  updateFmtPreview();
};

function updateFmtPreview(){
  const el = document.getElementById('fmt-preview');
  if(el) el.textContent = window.cnFormatDate(new Date(), true);
}

// Inject "🕐 Time & Date" button into sidebar settings area alongside font size
function injectTimeFmtBtn(){
  const fbBtn = document.getElementById('font-size-btn');
  if(!fbBtn || document.getElementById('time-fmt-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'time-fmt-btn';
  btn.onclick = window.openTimeFormatModal;
  btn.style.cssText = 'width:100%;margin-top:6px;display:flex;align-items:center;gap:8px;background:var(--bg2);border:1px solid var(--border);border-radius:var(--rs);padding:7px 11px;font-size:12.5px;color:var(--t2);font-weight:600;cursor:pointer;transition:all .2s';
  btn.innerHTML = '<span>🕐</span><span>Time &amp; Date</span>';
  fbBtn.parentElement.insertBefore(btn, fbBtn.nextSibling);
}

// Also add to the profile button row
function injectTimeFmtProfileBtn(){
  const profileBtnRow = document.querySelector('#profile-content .btn.sec[onclick*="startOnboarding"]')?.parentElement;
  if(!profileBtnRow || profileBtnRow.querySelector('.time-fmt-profile-btn')) return;
  const btn = document.createElement('button');
  btn.className = 'btn sec time-fmt-profile-btn';
  btn.onclick = window.openTimeFormatModal;
  btn.textContent = '🕐 Time Format';
  profileBtnRow.appendChild(btn);
}

_cnSetInterval(() => {
  injectTimeFmtBtn();
  injectTimeFmtProfileBtn();
}, 1500);

})(); // end features batch
  } // end _init
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _init);
  } else {
    _init();
  }
})();
