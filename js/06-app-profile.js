/* notifications, profile, reports */
// ── NOTIFS ──

function readNotif(id){
  const notifs=S.get('notifs')||[];
  const i=notifs.findIndex(n=>n.id===id); if(i>=0){ notifs[i].read=true; S.save('notifs',notifs[i]); }
  renderNotifs(); refreshBadges();
}

function markAllRead(){
  const notifs=S.get('notifs')||[];
  const mine=notifs.filter(n=>n.uid===CU.id&&!n.read);
  if(!mine.length){ toast('Nothing to mark','info'); return; }
  mine.forEach(n=>{ n.read=true; S.save('notifs',n); });
  renderNotifs(); refreshBadges();
  toast('All notifications marked as read');
}

function deleteNotif(id){
  S.del('notifs', id);
  renderNotifs(); refreshBadges();
}

async function deleteAllNotifs(){
  const notifs=S.get('notifs')||[];
  const mine=notifs.filter(n=>n.uid===CU.id);
  if(!mine.length) return;
  if(!(await cnConfirm(`Delete all ${mine.length} notification${mine.length!==1?'s':''}? This cannot be undone.`, 'Delete Notifications', '🔔'))) return;
  mine.forEach(n=>S.del('notifs',n.id));
  renderNotifs(); refreshBadges();
  toast('All notifications deleted','info');
}

// ── Open modal without guest guard (for report, answer, borrow which have their own guards) ──
function _openModal(id){
  document.getElementById('ovl').classList.add('open');
  document.querySelectorAll('#ovl .modal').forEach(m=>m.style.display='none');
  document.getElementById(id).style.display='block';
}

// ── REPORT ──
function openReport(pid){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid);
  if(p&&p.uid===CU.id){ toast('You cannot report your own post.','err'); return; }
  const existing=(S.get('reports')||[]).find(r=>r.postId===pid&&r.reporterId===CU.id&&r.status==='open');
  if(existing){ toast('You already reported this post. Admin will review it.','info'); return; }
  pendingReportId=pid;
  document.getElementById('rep-detail').value='';
  _openModal('modal-report');
}
function submitReport(){
  const reason=document.getElementById('rep-reason').value;
  const detail=document.getElementById('rep-detail').value.trim();
  S.push('reports',{id:genId('r'),postId:pendingReportId,reporterId:CU.id,reason,detail,status:'open',time:Date.now()});
  pushNotif('admin','🚨','#ffe8e4',`New report: ${reason} by ${esc(CU.name)}`);
  closeModal(); toast('Report submitted. Admin will review.','info');
}

// ── PROFILE ──
function renderProfile(){
  if(!CU) return;
  const users=S.get('users')||[];
  const u=users.find(x=>x.id===CU.id)||CU; CU=u;
  const myPosts=(S.get('posts')||[]).filter(p=>p.uid===CU.id);
  const lv=getLevel(u.xp||0), nx=nextXp(u.xp||0);
  const pct=nx?Math.min(100,Math.round(((u.xp||0)/nx)*100)):100;
  const isGuest = CU.role==='guest';

  document.getElementById('profile-content').innerHTML=`
    <div class="pcard">
      <div class="pbanner" id="profile-banner" style="${u.banner?`background-image:url('${u.banner}');background-size:cover;background-position:center;`:''}" >
        ${!isGuest?`<button onclick="document.getElementById('banner-file-inp').click()" title="Change banner" style="position:absolute;bottom:8px;right:10px;background:rgba(0,0,0,.55);border:none;border-radius:8px;padding:5px 11px;font-size:11px;font-weight:600;color:#fff;z-index:5;backdrop-filter:blur(4px)">📷 Banner</button>
        <input type="file" id="banner-file-inp" accept="image/*" style="display:none" onchange="updateBanner(this)" aria-label="Upload banner image">`:''}
      </div>
      <div style="padding:0 22px 22px">
        <div style="display:flex;align-items:flex-end;gap:13px;margin-top:-48px;margin-bottom:16px;flex-wrap:wrap;position:relative;z-index:2">
          <div style="position:relative;flex-shrink:0;overflow:visible">
            <div class="av" style="width:84px;height:84px;font-size:28px;background:${u.color||colFor(u.id)};border:4px solid var(--card);box-shadow:0 0 0 2px var(--acc);overflow:hidden;flex-shrink:0">
              ${safeAvatarUrl(u.avatar)?`<img src="${safeAvatarUrl(u.avatar)}" alt="User avatar" class="av-img" decoding="async" loading="lazy">`:(u.av||initials(u.name))}
            </div>
            ${!isGuest?`<label title="Change photo" style="position:absolute;bottom:2px;right:2px;width:26px;height:26px;background:var(--acc);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer;border:2px solid var(--card);z-index:3">
              📷<input type="file" accept="image/*" style="display:none" onchange="updateAvatar(this)">
            </label>`:''}
          </div>
          <div style="flex:1;padding-bottom:3px;min-width:140px">
            <div style="font-size:18px;font-weight:800">${esc(u.name)}${isGuest?'':' <span class="vb">✓</span>'}</div>
            <div style="font-size:11.5px;color:var(--t3);font-family:'Inter',system-ui,sans-serif;margin-top:1px">${esc(u.dept)} · ${esc(u.year)} · Hall: ${esc(u.hall)}</div>
            ${u.joined?`<div class="join-badge">📅 ${memberSince(u.joined)}</div>`:''}
            ${u.bio?`<div style="font-size:13px;color:var(--t2);margin-top:5px">${esc(u.bio)}</div>`:''}
          </div>
          ${isGuest
            ? `<span style="padding:5px 14px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(var(--gold-rgb),.12);border:1px solid rgba(var(--gold-rgb),.3);color:var(--gold)">👀 Guest</span>`
            : `<button class="btn sec" onclick="editBio()">Edit Bio</button>`}
        </div>

        <div style="background:var(--bg2);border-radius:var(--rs);padding:14px;margin-bottom:14px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px">
            <div><div style="font-size:13.5px;font-weight:700">${lv}</div><div style="font-size:11px;color:var(--t3)">Current Level</div></div>
            <div style="text-align:right"><div style="font-size:20px;font-weight:800;font-family:\'JetBrains Mono\',monospace">${u.xp||0} XP</div>${nx?`<div style="font-size:11px;color:var(--t3)">${nx-(u.xp||0)} XP to next level</div>`:'<div style="font-size:11px;color:var(--acc)">Max Level! 👑</div>'}</div>
          </div>
          ${nx?`<div class="xpbar-wrap"><div class="xpbar" style="width:${pct}%"></div></div><div style="font-size:10.5px;color:var(--t3);margin-top:3px;font-family:\'JetBrains Mono\',monospace">${pct}% to next</div>`:''}
        </div>

        <div style="display:flex;gap:20px;margin-bottom:14px;padding:14px;background:var(--bg2);border-radius:var(--rs)">
          <div onclick="showMyFollowList('followers')" style="cursor:pointer;text-align:center;flex:1">
            <div style="font-size:20px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${(u.followers||[]).length}</div>
            <div style="font-size:11px;color:var(--t3)">Followers</div>
          </div>
          <div style="width:1px;background:var(--border)"></div>
          <div onclick="showMyFollowList('following')" style="cursor:pointer;text-align:center;flex:1">
            <div style="font-size:20px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${(u.following||[]).length}</div>
            <div style="font-size:11px;color:var(--t3)">Following</div>
          </div>
          <div style="width:1px;background:var(--border)"></div>
          <div style="text-align:center;flex:1">
            <div style="font-size:20px;font-weight:800;font-family:'Inter',system-ui,sans-serif">${myPosts.length}</div>
            <div style="font-size:11px;color:var(--t3)">Posts</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:9px;margin-bottom:14px">
          ${[['Total XP',u.xp||0],['This Week',u.weeklyXp||0],['Posts',myPosts.length],['Trust Score',`${Math.min(100,70+Math.floor((u.xp||0)/50))}%`]].map(([l,v])=>`
          <div style="text-align:center;padding:12px;background:var(--bg2);border-radius:var(--rs)">
            <div style="font-size:18px;font-weight:800;font-family:\'JetBrains Mono\',monospace">${v}</div><div style="font-size:11px;color:var(--t3)">${l}</div>
          </div>`).join('')}
        </div>

        <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:9px">🏅 Badges</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${renderBadges(u)}</div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:9px">How to Earn XP</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;font-size:12px">
            ${[['📢 Post',XP.POST],['📚 Share resource',XP.NOTE],['🛍️ List item',XP.ITEM],['💡 Ask doubt',XP.DOUBT],['✏️ Answer',XP.ANSWER],['🏆 Best answer',XP.BEST],['❤️ Get like',XP.LIKE],['📥 Download',XP.DL]].map(([a,x])=>
              `<div style="background:var(--bg2);border-radius:8px;padding:7px 9px;display:flex;justify-content:space-between"><span>${a}</span><span style="font-weight:700;color:var(--acc)">+${x}</span></div>`
            ).join('')}
          </div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:9px">My Recent Posts (${myPosts.length})</div>
          ${myPosts.sort((a,b)=>b.time-a.time).map(p=>`
          <div style="display:flex;align-items:center;gap:9px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px">
            <span style="font-size:17px">${{notes:'📚',market:'🛍️',doubts:'💡',post:'📢'}[p.type]||'📌'}</span>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</div>
              <div style="font-size:10.5px;color:var(--t3)">${ago(p.time)} · ❤️ ${(p.likes||[]).length}</div>
            </div>
            ${!isGuest?`<button class="btn sm red" onclick="delPost('${p.id}');renderProfile()">🗑</button>`:''}
          </div>`).join('')}
          ${myPosts.length===0?`<div style="color:var(--t3);font-size:13px">${isGuest?'Guest accounts cannot post.':'No posts yet — start contributing!'}</div>`:''}
        </div>

        ${!isGuest?(()=>{
          const saved=(u.bookmarks||[]).map(id=>(S.get('posts')||[]).find(p=>p.id===id)).filter(Boolean);
          return `<div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:9px">🔖 Saved Posts (${saved.length})</div>
          ${saved.length?saved.sort((a,b)=>b.time-a.time).slice(0,4).map(p=>`
          <div style="display:flex;align-items:center;gap:9px;padding:9px;background:var(--bg2);border-radius:var(--rs);margin-bottom:7px">
            <span style="font-size:17px">${{notes:'📚',market:'🛍️',doubts:'💡',post:'📢'}[p.type]||'📌'}</span>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</div>
              <div style="font-size:10.5px;color:var(--t3)">${ago(p.time)}</div>
            </div>
            <button class="btn sm red" onclick="toggleBookmark('${p.id}');renderProfile()" title="Remove">✕</button>
          </div>`).join('')
          :'<div style="color:var(--t3);font-size:13px">No saved posts yet — bookmark posts to find them here!</div>'}
          </div>`;
        })():''}

        ${!isGuest ? renderLoginActivitySection() : ''}

        <button class="btn red" onclick="logout()">🚪 Sign Out</button>
        ${!isGuest?`<div style="margin-top:14px;background:var(--card);border:1px solid var(--border);border-radius:var(--rs);padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <span style="font-size:12.5px;font-weight:700">Profile Completeness</span>
            <span style="font-size:12px;font-weight:700;color:${profileCompleteness(u)===100?'var(--grn)':'var(--acc)'};">${profileCompleteness(u)}%</span>
          </div>
          <div class="xpbar-wrap"><div class="xpbar" style="width:${profileCompleteness(u)}%;background:${profileCompleteness(u)===100?'var(--grn)':'var(--acc)'}"></div></div>
          ${profileCompleteness(u)<100?`<div style="font-size:11px;color:var(--t3);margin-top:4px">Add ${[!u.avatar&&'photo',!(u.bio&&u.bio.length>10)&&'bio',(!u.dept||u.dept==='Guest')&&'department',(!u.year||u.year==='—')&&'year'].filter(Boolean).join(', ')} to complete your profile</div>`:'<div style="font-size:11px;color:var(--grn);margin-top:4px">✓ Profile complete!</div>'}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:12px">
          <button class="btn sec" onclick="if(guestGuard())return;_openModal('modal-chpass')">🔑 Change Password</button>
          <button class="btn sec" onclick="requestPushPermission()">🔔 Enable Push</button>
          <button class="btn sec" onclick="startOnboarding()">🎓 App Tour</button>
          <button class="btn red" style="background:rgba(239,68,68,.08)" onclick="deleteMyAccount()">🗑 Delete Account</button>
        </div>`:''}
      </div>
    </div>`;
}
function editBio(){
  const ovl = document.getElementById('ovl-bio');
  const inp = document.getElementById('bio-input');
  const cnt = document.getElementById('bio-char-count');
  if(!ovl || !inp) return;
  inp.value = CU.bio || '';
  cnt.textContent = (200 - inp.value.length) + ' left';
  ovl.style.display = 'flex';
  setTimeout(()=>inp.focus(), 80);
}
function closeBioModal(){
  const ovl = document.getElementById('ovl-bio');
  if(ovl) ovl.style.display = 'none';
}
function saveBioModal(){
  const bio = (document.getElementById('bio-input').value||'').trim();
  const users = S.get('users')||[];
  const i = users.findIndex(u=>u.id===CU.id);
  if(i>=0){ users[i].bio=bio; S.save('users',users[i]); CU=users[i]; }
  closeBioModal();
  renderProfile();
  toast('Bio updated! ✓');
}function updateAvatar(input){
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB2){ toast('Image too large. Max 2MB.','err'); return; }
  // Compress to max 200px canvas before storing
  const img=new Image();
  const url=URL.createObjectURL(file);
  img.onload=()=>{
    URL.revokeObjectURL(url);
    const MAX=200;
    const canvas=document.createElement('canvas');
    const scale=Math.min(1, MAX/Math.max(img.width,img.height));
    canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const compressed=canvas.toDataURL('image/jpeg',0.75);
    const users=S.get('users')||[];
    const i=users.findIndex(u=>u.id===CU.id); if(i<0) return;
    users[i].avatar=compressed;
    S.save('users',users[i]); CU=users[i];
    renderProfile(); refreshSidebar(); toast('Profile picture updated! 🎉','xp');
  };
  img.src=url;
}

function updateBanner(input){
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB10){ toast('Image too large. Max 10MB.','err'); return; }
  // Compress banner to max 1200px wide before storing
  const img=new Image();
  const url=URL.createObjectURL(file);
  img.onload=()=>{
    URL.revokeObjectURL(url);
    const MAX_W=1200, MAX_H=400;
    const scale=Math.min(1, MAX_W/img.width, MAX_H/img.height);
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const compressed=canvas.toDataURL('image/jpeg',0.82);
    const users=S.get('users')||[];
    const i=users.findIndex(u=>u.id===CU.id); if(i<0) return;
    users[i].banner=compressed;
    S.save('users',users[i]); CU=users[i];
    renderProfile(); toast('Banner updated! 🎉','xp');
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); toast('Could not load image.','err'); };
  img.src=url;
}

// ── EDIT PROFILE (sidebar button) ──
let _epAvatarData = null; // null=no change, false=remove, string=new data
let _epBannerData = null;

function openEditProfile(){
  if(guestGuard()) return;
  const u = getUser(CU.id)||CU;
  _epAvatarData = null; _epBannerData = null;
  const _nameEl = document.getElementById('ep-name');
  if(_nameEl) _nameEl.value = u.name||'';
  // Pre-fill avatar preview
  const avPrev = document.getElementById('ep-av-preview');
  const safeAv = safeAvatarUrl(u.avatar);
  avPrev.innerHTML = safeAv
    ? `<img src="${safeAv}" alt="User avatar" class="av-img" decoding="async" loading="lazy">`
    : (u.av||initials(u.name));
  avPrev.style.background = u.color||colFor(u.id);
  // Pre-fill banner preview
  const banPrev = document.getElementById('ep-banner-preview');
  const safeBan = safeAvatarUrl(u.banner);
  banPrev.innerHTML = safeBan
    ? `<img src="${safeBan}" style="width:100%;height:100%;object-fit:cover" decoding="async" loading="lazy">`
    : '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--t3)">No banner set</div>';
  // Bio
  const bioEl = document.getElementById('ep-bio');
  bioEl.value = u.bio||'';
  document.getElementById('ep-bio-count').textContent = 200 - (u.bio||'').length;
  bioEl.oninput = ()=>{ document.getElementById('ep-bio-count').textContent = 200 - bioEl.value.length; };
  // Password fields
  ['ep-old-pass','ep-new-pass','ep-cnf-pass'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('ep-pass-strength').style.width='0%';
  document.getElementById('ep-pass-hint').textContent='';
  document.getElementById('ep-err').style.display='none';
  // Password strength meter
  document.getElementById('ep-new-pass').oninput = epPasswordStrength;
  _openModal('modal-edit-profile');
}

function epPasswordStrength(){
  const v = document.getElementById('ep-new-pass').value;
  const bar = document.getElementById('ep-pass-strength');
  const hint = document.getElementById('ep-pass-hint');
  if(!v){ bar.style.width='0%'; hint.textContent=''; return; }
  let score=0;
  if(v.length>=8) score++;
  if(v.length>=12) score++;
  if(/[A-Z]/.test(v)) score++;
  if(/[0-9]/.test(v)) score++;
  if(/[^A-Za-z0-9]/.test(v)) score++;
  const labels=['','Weak','Fair','Good','Strong','Very Strong'];
  const colors=['','#ef4444','#f97316','#eab308','#10b981','#06b6d4'];
  bar.style.width=(score*20)+'%';
  bar.style.background=colors[score]||'#ef4444';
  hint.textContent=labels[score]||'';
  hint.style.color=colors[score]||'#ef4444';
}

function epPreviewAvatar(input){
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB2){ toast('Max 2MB','err'); return; }
  const img=new Image(); const url=URL.createObjectURL(file);
  img.onload=()=>{
    URL.revokeObjectURL(url);
    const MAX=200, canvas=document.createElement('canvas');
    const scale=Math.min(1,MAX/Math.max(img.width,img.height));
    canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    _epAvatarData=canvas.toDataURL('image/jpeg',0.75);
    const prev=document.getElementById('ep-av-preview');
    prev.innerHTML=`<img src="${_epAvatarData}" alt="User avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  };
  img.src=url;
}
function epRemoveAvatar(){ _epAvatarData=false; const prev=document.getElementById('ep-av-preview'); prev.innerHTML=initials((getUser(CU.id)||CU).name); }

function epPreviewBanner(input){
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB5){ toast('Max 5MB for banner','err'); return; }
  const img=new Image(); const url=URL.createObjectURL(file);
  img.onload=()=>{
    URL.revokeObjectURL(url);
    const MAX_W=1200, MAX_H=400;
    const scale=Math.min(1, MAX_W/img.width, MAX_H/img.height);
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    _epBannerData=canvas.toDataURL('image/jpeg',0.82);
    document.getElementById('ep-banner-preview').innerHTML=`<img src="${_epBannerData}" style="width:100%;height:100%;object-fit:cover">`;
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); toast('Could not load image.','err'); };
  img.src=url;
}
function epRemoveBanner(){ _epBannerData=false; document.getElementById('ep-banner-preview').innerHTML='<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--t3)">No banner set</div>'; }

async function saveEditProfile(){
  const errEl=document.getElementById('ep-err');
  errEl.style.display='none';
  const showErr=m=>{ errEl.textContent=m; errEl.style.display='block'; };

  // Prevent double-submit during async password hashing
  const saveBtn=document.getElementById('ep-save-btn');
  if(saveBtn){ saveBtn.disabled=true; saveBtn.textContent='Saving…'; }
  const restoreBtn=()=>{ if(saveBtn){ saveBtn.disabled=false; saveBtn.textContent='Save Changes'; } };

  const users=S.get('users')||[];
  const me=users.find(u=>u.id===CU.id); if(!me){ showErr('User not found'); restoreBtn(); return; }

  // Display name (students may rename themselves freely)
  const _nameInput = document.getElementById('ep-name');
  const _newName = (_nameInput ? _nameInput.value : '').trim().replace(/\s+/g,' ');
  if(_newName.length < 2 || _newName.length > 40){ showErr('Name must be between 2 and 40 characters'); restoreBtn(); return; }
  if(/[<>{}]/.test(_newName)){ showErr('Name contains characters that are not allowed'); restoreBtn(); return; }
  const _nameChanged = _newName !== (me.name||'');
  me.name = _newName;
  if(!me.avatar) me.av = initials(_newName);

  // Handle avatar
  if(_epAvatarData===false) me.avatar='';
  else if(_epAvatarData) me.avatar=_epAvatarData;

  // Handle banner
  if(_epBannerData===false) me.banner='';
  else if(_epBannerData) me.banner=_epBannerData;

  // Bio
  const bio=document.getElementById('ep-bio').value.trim();
  me.bio=bio;

  // Password change (only if any password field filled)
  const oldV=document.getElementById('ep-old-pass').value;
  const newV=document.getElementById('ep-new-pass').value;
  const cnfV=document.getElementById('ep-cnf-pass').value;
  if(oldV||newV||cnfV){
    if(!oldV){ showErr('Enter your current password to change it'); restoreBtn(); return; }
    if(newV.length<8){ showErr('New password must be at least 8 characters'); restoreBtn(); return; }
    if(newV!==cnfV){ showErr('New passwords do not match'); restoreBtn(); return; }
    const passOk=await verifyPass(oldV,me.pass);
    if(!passOk){ showErr('Current password is incorrect'); restoreBtn(); return; }
    me.pass=await hashPass(newV);
    toast('Password updated 🔑','xp');
  }

  S.save('users',me); CU=me;
  restoreBtn();
  closeModal();
  renderProfile(); refreshSidebar();
  try{ renderRightCol(); }catch(e){}
  toast(_nameChanged ? 'Name updated to '+me.name+' ✓' : 'Profile saved! ✓','xp');
}

function loginAsGuest(){
  const guest = DB.users.find(u=>u.id==='guest');
  if(guest){ CU=guest; sessionStorage.setItem('cn_uid','guest'); showLoginLoading(()=>launchApp()); }
  else { toast('Guest account unavailable. Try again shortly.','err'); }
}

function logout(){
  if(CU && CU.role === 'guest'){ confirmLogout(); return; }
  const ovl = document.getElementById('ovl-signout');
  if(ovl){ ovl.style.display = 'flex'; return; }
  confirmLogout();
}
function closeSignoutModal(){
  const ovl = document.getElementById('ovl-signout');
  if(ovl){ ovl.style.display = 'none'; }
}
function confirmLogout(){
  closeSignoutModal();
  // Clear any open modal overlay so its backdrop-filter blur doesn't persist on the auth page
  const _ovl = document.getElementById('ovl');
  if(_ovl){ _ovl.classList.remove('open'); _ovl.querySelectorAll('.modal').forEach(m=>m.style.display='none'); }
  // Clear session token from Supabase so other devices know this session ended cleanly
  if(CU && CU.role!=='guest'){
    const users=S.get('users')||[];
    const me=users.find(u=>u.id===CU.id);
    if(me){ me.sessionToken=null; sbSave('cn_users',me.id,me); }
  }
  // Stop all background processes before clearing CU
  stopChatPoll();
  if(typeof _cnClearAll==='function') _cnClearAll(); // clear all tracked intervals & timeouts
  if(typeof _typingTimer!=='undefined'&&_typingTimer){clearTimeout(_typingTimer);_typingTimer=null;}
  if(window._sessionCheckTimer){ clearInterval(window._sessionCheckTimer); window._sessionCheckTimer=null; }
  if(window._lastSeenTimer){ clearInterval(window._lastSeenTimer); window._lastSeenTimer=null; }
  if(window._overdueTimer){ clearInterval(window._overdueTimer); window._overdueTimer=null; }
  if(window._staleDoubtsTimer){ clearInterval(window._staleDoubtsTimer); window._staleDoubtsTimer=null; }
  if(typeof _scheduleTimer!=='undefined' && _scheduleTimer){ clearInterval(_scheduleTimer); _scheduleTimer=null; }
  if(typeof _pollingTimer!=='undefined' && _pollingTimer){ clearInterval(_pollingTimer); _pollingTimer=null; }
  try{ if(realtimeChannel){ realtimeChannel.unsubscribe(); realtimeChannel=null; } }catch(e){}
  CU=null; activeChat=null;
  if(typeof _typingTimer !== 'undefined' && _typingTimer) { clearTimeout(_typingTimer); }
  sessionStorage.clear();
  localStorage.removeItem('cn_uid');
  // Fully hide appPage (remove class AND inline style so it doesn't bleed behind landing)
  const _appPg = document.getElementById('appPage');
  if(_appPg){ _appPg.classList.remove('show'); _appPg.style.display='none'; }
  document.body.classList.remove('app-ready');
  const _cf=document.getElementById('credit-footer');
  if(_cf) _cf.style.display='none';
  // Hide FAB completely on logout
  const _fabWrap = document.getElementById('fab-wrap');
  if(_fabWrap){ _fabWrap.style.display='none'; }
  document.getElementById('authPage').style.display='none';
  document.body.classList.remove('auth-visible');
  // Return to landing page
  var lp=document.getElementById('landing-page'); if(lp){ lp.style.display='block'; }
  // the landing sections fade in on scroll; if they were hidden while the app
  // was open the observer never ran, which left a blank page after signing out
  if(typeof window.revealLandingNow === 'function'){ window.revealLandingNow(); setTimeout(window.revealLandingNow, 120); }
  window.scrollTo({ top: 0, behavior: 'auto' });
  document.getElementById('li-email').value='';
  document.getElementById('li-pass').value='';
  document.getElementById('li-err').style.display='none';
  // Reset boot guards so listeners re-wire on next login
  window._wireBootDone=false; window._delegateDone=false;
  showTab('login');
  try{
    const fw=document.createElement('div');
    fw.style.cssText='position:fixed;inset:0;z-index:10000;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;animation:fadeInFast .2s ease';
    fw.innerHTML='<div style="width:58px;height:58px;border-radius:16px;background:linear-gradient(135deg,var(--acc),var(--acc2));display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;box-shadow:0 10px 30px rgba(var(--acc-rgb),.3)">🎓</div><div style="font-size:18px;font-weight:800;color:var(--t1)">See you next class! 👋</div><div style="font-size:13px;color:var(--t3)">Signed out safely from CampusNest</div>';
    document.body.appendChild(fw);
    setTimeout(()=>{ fw.style.opacity='0'; fw.style.transition='opacity .25s ease'; setTimeout(()=>fw.remove(),260); }, 650);
  }catch(e){}
  toast('Signed out safely. See you soon! 👋', 'info');
}

// ── LEADERBOARD ──
function renderLeaderboard(){
  if(!CU) return;
  const users=(S.get('users')||[]).filter(u=>u.status==='approved'&&u.role==='student'); // students only, no admin
  const f=F['lb-filter'];
  // highest XP first; equal scores fall back to name so the order is never random
  const scoreOf = u => f==='weekly' ? (u.weeklyXp||0) : (u.xp||0);
  const sorted=[...users].sort((a,b)=>{
    const d = scoreOf(b) - scoreOf(a);
    return d !== 0 ? d : String(a.name||'').localeCompare(String(b.name||''));
  });
  // nothing earned yet → no medals, no fake podium
  const anyXp = sorted.some(u => scoreOf(u) > 0);
  const myRankIdx=sorted.findIndex(u=>u.id===CU.id);
  const makeRow=(u,i,isPin)=>{
    const rank=i+1;
    const xpVal=scoreOf(u);
    // a medal only means something once that student has earned XP
    const podium = xpVal > 0 && rank <= 3;
    const rDisp = podium ? (rank===1?'🥇':rank===2?'🥈':'🥉') : rank;
    const rClass = podium ? (rank===1?'g':rank===2?'s':'b') : '';
    const mine=u.id===CU.id;
    return `<div class="lbr ${isPin?'lb-you-pin':''}" style="${mine&&!isPin?'background:rgba(var(--acc-rgb),.08);':''}" >
      <div class="lbrank ${rClass}">${rDisp}</div>
      ${avEl(u,32,11)}
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600">${mine?esc(u.name):`<span onclick="nameClick('${u.id}')" style="cursor:pointer;transition:color .15s" onmouseover="this.style.color='var(--acc)'" onmouseout="this.style.color=''">${esc(u.name)}</span>`}${mine?' <span style="font-size:11px;color:var(--acc)">(You)</span>':''}</div>
        <div style="font-size:11px;color:var(--t3)">${esc(u.dept)} · ${getLevel(u.xp||0)}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:15px;font-weight:800;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${xpVal}</div>
        <div style="font-size:10px;color:var(--t3)">${f==='weekly'?'this week':'all time'} XP</div>
      </div>
    </div>`;
  };
  // Show all rows; if user is outside visible range, pin at bottom
  const rows=sorted.map((u,i)=>makeRow(u,i,false)).join('');
  // Only show pin row when user is outside the visible 50-row window
  const visibleCount=50;
  const showPin=myRankIdx>=visibleCount;
  const pinRow=showPin?makeRow(sorted[myRankIdx],myRankIdx,true):'';
  document.getElementById('lb-list').innerHTML = sorted.length===0
    ? `<div style="text-align:center;padding:60px 20px;color:var(--t3)"><div style="font-size:40px;margin-bottom:12px;animation:floatEmpty 3s ease-in-out infinite">🏆</div><div style="font-weight:700">No students yet</div><div style="font-size:12px;margin-top:6px">Be the first to earn XP!</div></div>`
    : (!anyXp
        ? `<div style="text-align:center;padding:54px 22px;color:var(--t3)">
             <div style="font-size:40px;margin-bottom:12px;animation:floatEmpty 3s ease-in-out infinite">🏁</div>
             <div style="font-weight:800;color:var(--t1);font-size:15px">The board is empty</div>
             <div style="font-size:12.5px;margin-top:6px;line-height:1.6">Nobody has earned XP ${f==='weekly'?'this week':'yet'}.<br>Post, answer a doubt or share notes — ranks appear as people score.</div>
           </div>`
        : `<div style="overflow-y:auto;max-height:500px">${rows}</div>${pinRow}`);
  // Update lucky wheel banner state
  const sub = document.getElementById('lb-wheel-sub');
  const cta = document.getElementById('lb-wheel-cta');
  const banner = document.getElementById('lb-wheel-banner');
  if(sub && cta && banner){
    if(canSpinToday()){
      sub.textContent = 'Spin once a day — win up to 100 XP!';
      cta.textContent = 'Spin Now!';
      cta.style.background = 'linear-gradient(135deg,var(--acc),var(--acc3))';
      banner.style.opacity = '1';
    } else {
      sub.textContent = `Already spun today · Next spin in ${nextSpinTime()}`;
      cta.textContent = 'Spin today ✓';
      cta.style.background = 'var(--bg3)';
      banner.style.opacity = '0.65';
    }
  }
}

// ── ADMIN ──
function renderAdmin(){
  if(CU.role!=='admin'){ goView('feed',document.getElementById('ni-feed')); toast('Access denied','err'); return; }
  const users=S.get('users')||[];
  const reports=S.get('reports')||[];
  const posts=S.get('posts')||[];
  const pend=users.filter(u=>u.status==='pending');
  const openR=reports.filter(r=>r.status==='open');
  document.getElementById('cnt-pending').textContent=pend.length;
  try{ renderAuditTrail(); }catch(e){}
  try{ renderDuplicates(); }catch(e){}
  document.getElementById('cnt-reports').textContent=openR.length;
  // Activity trend chart — last 7 days
  const chartEl=document.getElementById('admin-trend-chart');
  const days=[]; const now=Date.now();
  for(let i=6;i>=0;i--){
    const d=new Date(now-i*MS_DAY);
    const label=d.toLocaleDateString('en-IN',{weekday:'short'});
    const dayStart=new Date(d); dayStart.setHours(0,0,0,0);
    const dayEnd=new Date(d); dayEnd.setHours(23,59,59,999);
    const newUsers=users.filter(u=>u.joined>=dayStart.getTime()&&u.joined<=dayEnd.getTime()).length;
    const newPosts=posts.filter(p=>p.time>=dayStart.getTime()&&p.time<=dayEnd.getTime()).length;
    days.push({label,newUsers,newPosts});
  }
  const maxVal=Math.max(1,...days.map(d=>Math.max(d.newUsers,d.newPosts)));
  if(chartEl){
    chartEl.style.display='block';
    chartEl.innerHTML=`<div style="font-size:12px;font-weight:700;margin-bottom:12px;color:var(--t2)">📈 Activity – Last 7 Days</div>
      <div style="display:flex;align-items:flex-end;gap:8px;height:80px">
        ${days.map(d=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px">
          <div style="width:100%;display:flex;gap:2px;align-items:flex-end;height:60px">
            <div style="flex:1;background:var(--acc);border-radius:3px 3px 0 0;height:${Math.round((d.newUsers/maxVal)*100)}%;min-height:${d.newUsers?3:0}px;opacity:.85" title="${d.newUsers} users"></div>
            <div style="flex:1;background:var(--acc2);border-radius:3px 3px 0 0;height:${Math.round((d.newPosts/maxVal)*100)}%;min-height:${d.newPosts?3:0}px;opacity:.85" title="${d.newPosts} posts"></div>
          </div>
          <div style="font-size:10px;color:var(--t3)">${d.label}</div>
        </div>`).join('')}
      </div>
      <div style="display:flex;gap:14px;margin-top:8px;font-size:11px;color:var(--t3)">
        <span><span style="display:inline-block;width:10px;height:10px;background:var(--acc);border-radius:2px;margin-right:4px;opacity:.85"></span>New Users</span>
        <span><span style="display:inline-block;width:10px;height:10px;background:var(--acc2);border-radius:2px;margin-right:4px;opacity:.85"></span>New Posts</span>
      </div>`;
  }
  // Rich analytics
  renderAnalytics();
  renderAdminTable();
}
function renderAdminTable(){
  const users=S.get('users')||[];
  const reports=S.get('reports')||[];
  const tab = (F['admin-tab']==='chats') ? 'pending' : F['admin-tab'];   // 'All Chats' was removed
  let html='';

  if(tab==='pending'){
    const pending=users.filter(u=>u.status==='pending');
    html=`<thead><tr>
      <th><input type="checkbox" id="chk-all-pend" onchange="toggleAllPending(this.checked)" title="Select all" aria-label="Select all pending users"></th>
      <th>Name</th><th>Email</th><th>Hall Ticket</th><th>Dept</th><th>Year</th><th>Applied</th><th>Action</th>
    </tr></thead><tbody>
    ${pending.length?`<tr><td colspan="8" style="padding:8px 12px;background:var(--bg2)">
      <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">
        <span style="font-size:12px;color:var(--t2)">Bulk actions:</span>
        <button class="btn pri sm" onclick="bulkApprove()">✓ Approve Selected</button>
        <button class="btn red sm" onclick="bulkReject()">✕ Reject Selected</button>
      </div>
    </td></tr>`:''}
    ${pending.length?pending.map(u=>`<tr>
      <td><input type="checkbox" class="pend-chk" value="${u.id}"></td>
      <td><strong>${esc(u.name)}</strong></td>
      <td style="font-family:'Inter',system-ui,sans-serif;font-size:11.5px">${esc(u.email)}</td>
      <td style="font-family:'Inter',system-ui,sans-serif;font-size:11.5px">${esc(u.hall)}</td>
      <td>${esc(u.dept)}</td><td>${esc(u.year)}</td>
      <td style="font-size:11px;color:var(--t3)">${ago(u.joined)}</td>
      <td style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn pri sm" onclick="approveUser('${u.id}')">✓ Approve</button>
        <button class="btn red sm" onclick="rejectUser('${u.id}')">✕ Reject</button>
      </td>
    </tr>`).join(''):`<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--t3)">No pending registrations 🎉</td></tr>`}
    </tbody>`;
  } else if(tab==='users'){
    const all=users.filter(u=>u.id!=='admin');
    html=`<thead><tr><th>Name</th><th>Email</th><th>Hall</th><th>Status</th><th>XP</th><th>Action</th></tr></thead><tbody>
    ${all.map(u=>`<tr>
      <td><strong>${esc(u.name)}</strong></td>
      <td style="font-family:'Inter',system-ui,sans-serif;font-size:11px">${esc(u.email)}</td>
      <td style="font-family:'Inter',system-ui,sans-serif;font-size:11px">${esc(u.hall)}</td>
      <td><span style="display:inline-flex;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;background:${u.status==='approved'?'#e6f9f0':u.status==='pending'?'#fff3e8':'#ffe8e4'};color:${u.status==='approved'?'#166b47':u.status==='pending'?'#c05c00':'#c0200e'}">${u.status}</span></td>
      <td style="font-family:'Inter',system-ui,sans-serif">${u.xp||0}</td>
      <td style="display:flex;gap:4px;flex-wrap:wrap">
        ${u.status==='approved'?`<button class="btn red sm" onclick="suspendUser('${u.id}')">Suspend</button><button class="btn red sm" onclick="wipeUser('${u.id}')">🗑 Wipe</button><button class="btn sec sm" onclick="openAdminDm('${u.id}')">💬 DM</button><button class="btn sm" style="border-color:var(--gold);color:var(--gold)" onclick="openAdminXpGrant('${u.id}')">⚡ Grant XP</button><button class="btn sm" style="border-color:rgba(255,60,80,.4);color:#ff8096" onclick="openAdminXpRemove('${u.id}')">📉 Remove XP</button><button class="btn sec sm" onclick="openAdminAcademic('${u.id}')" title="Change department / year / section">🎓 Academic</button>`:'' }
        ${u.status==='pending'?`<button class="btn pri sm" onclick="approveUser('${u.id}')">Approve</button><button class="btn red sm" onclick="rejectUser('${u.id}')">Reject</button>`:'' }
        ${u.status==='rejected'||u.status==='suspended'?`<button class="btn sec sm" onclick="approveUser('${u.id}')">Reinstate</button><button class="btn red sm" onclick="wipeUser('${u.id}')">🗑 Wipe</button><button class="btn sec sm" onclick="openAdminDm('${u.id}')">💬 DM</button>`:'' }
      </td>
    </tr>`).join('')}
    </tbody>`;
  } else if(tab==='chats'){
    const allChats=S.get('chats')||[];
    html=`<thead><tr><th>Between</th><th>Messages</th><th>Last Activity</th><th>Action</th></tr></thead><tbody>
    ${allChats.length?allChats.filter(c=>c&&Array.isArray(c.between)&&Array.isArray(c.messages)).map(c=>{
      const names=c.between.map(id=>getUser(id)?.name||id).join(' ↔ ');
      const last=c.messages[c.messages.length-1];
      return `<tr>
        <td><strong>${esc(names)}</strong></td>
        <td style="font-family:'Inter',system-ui,sans-serif">${c.messages.length}</td>
        <td style="font-size:11px;color:var(--t3)">${last?ago(last.time):'—'}</td>
        <td><button class="btn red sm" onclick="adminDeleteChat('${c.id}')">🗑 Delete</button></td>
      </tr>`;
    }).join(''):`<tr><td colspan="4" style="text-align:center;padding:28px;color:var(--t3)">No conversations</td></tr>`}
    </tbody>`;
  } else if(tab==='reviews'){
    // pull the real rows once when the tab opens, so a stale in-memory list
    // can never show a review that is already gone (or hide one that exists)
    if(Date.now() - (_reviewsSyncedAt || 0) > 5000){
      _reviewsSyncedAt = Date.now();
      sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500')
        .then(rows=>{
          DB.notifs = (rows||[]).map(parseRow).filter(Boolean);
          DB.reviews = DB.notifs.filter(x=>x && x.type==='review');
          if(F['admin-tab']==='reviews') renderAdminTable();
        })
        .catch(()=>{});
    }
    const reviews=(DB.reviews||[]).sort((a,b)=>b.time-a.time);
    const total=reviews.length;
    const avg=total?Math.round((reviews.reduce((s,r)=>s+r.rating,0)/total)*10)/10:0;
    const dist=[1,2,3,4,5].map(n=>({n,count:reviews.filter(r=>r.rating===n).length}));
    html=`<thead><tr><td colspan="5" style="padding:16px">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <button class="btn sec sm" onclick="adminRefreshReviews()">🔄 Refresh</button>
      </div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center;padding:14px;background:var(--bg2);border-radius:var(--rs);margin-bottom:4px">
        <div style="text-align:center">
          <div style="font-size:42px;font-weight:900;font-family:'Inter',system-ui,sans-serif;color:var(--acc)">${avg||'—'}</div>
          <div style="font-size:18px;letter-spacing:2px">${'⭐'.repeat(Math.round(avg))}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:3px">${total} review${total!==1?'s':''}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px">
          ${[5,4,3,2,1].map(n=>{
            const c=dist.find(d=>d.n===n).count;
            const pct=total?Math.round(c/total*100):0;
            return `<div style="display:flex;align-items:center;gap:7px;font-size:11px">
              <span style="color:var(--t3);width:16px;text-align:right">${n}⭐</span>
              <div style="flex:1;height:8px;background:var(--border);border-radius:99px;overflow:hidden">
                <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,var(--acc),var(--acc2));border-radius:99px;transition:width .5s"></div>
              </div>
              <span style="color:var(--t3);width:28px">${c}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </td></tr>
    <tr><th>User</th><th>Dept</th><th>Rating</th><th>Comment</th><th>When</th><th>Action</th></tr></thead><tbody>
    ${reviews.length?reviews.map(r=>`<tr>
      <td><strong>${esc(r.name)}</strong></td>
      <td style="font-size:11px;color:var(--t3)">${esc(r.dept||'—')}</td>
      <td><span style="font-size:14px">${'⭐'.repeat(r.rating||0)}</span></td>
      <td style="font-size:12px;color:var(--t2);max-width:220px">${esc(r.text||'—')}</td>
      <td style="font-size:11px;color:var(--t3)">${ago(r.time)}</td>
      <td><button class="btn red sm" onclick="adminDeleteReview('${r.id}')" title="Delete this review">🗑 Delete</button></td>
    </tr>`).join(''):`<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--t3)">No reviews yet — ask users to rate CampusNest!</td></tr>`}
    </tbody>`;
    // Silently try background refresh via cn_notifs (reviews stored there)
    sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500')
      .then(rows=>{ DB.notifs=rows.map(parseRow).filter(Boolean); DB.reviews=DB.notifs.filter(x=>x&&x.type==='review'); if(F['admin-tab']==='reviews') renderAdminTable(); }).catch(e=>console.warn('Notifs sync failed:',e.message))
      .catch(()=>{});
  } else if(tab==='modqueue'){
    html=renderModQueue();
  } else {
    html=`<thead><tr><th>Reason</th><th>Reporter</th><th>Details</th><th>Status</th><th>Action</th></tr></thead><tbody>
    ${reports.length?reports.map(r=>{
      const rep=getUser(r.reporterId);
      return `<tr>
        <td><strong>${esc(r.reason)}</strong></td>
        <td>${esc(rep?.name||'?')}</td>
        <td style="font-size:12px;color:var(--t2);max-width:200px">${esc(r.detail||'—')}</td>
        <td><span style="display:inline-flex;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;background:${r.status==='open'?'#ffe8e4':'#e6f9f0'};color:${r.status==='open'?'#c0200e':'#166b47'}">${r.status}</span></td>
        <td style="display:flex;gap:4px;flex-wrap:wrap">
          ${r.status==='open'?`
            <button class="btn red sm" onclick="removePost('${r.postId}','${r.id}')">Remove Post</button>
            <button class="btn sec sm" onclick="dismissReport('${r.id}')">Dismiss</button>`:'—'}
        </td>
      </tr>`;
    }).join(''):`<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--t3)">No reports</td></tr>`}
    </tbody>`;
  }
  document.getElementById('admin-table').innerHTML=html;
}


// ── ADMIN: delete a review ──
async function adminDeleteReview(id){
  if(!CU || CU.role!=='admin'){ toast('Admins only','err'); return; }
  const rev = (DB.reviews||[]).find(r=>r && r.id===id)
    || (DB.notifs||[]).find(n=>n && n.id===id && n.type==='review');
  if(!rev){ toast('Review not found','err'); return; }
  if(!(await cnConfirm('Delete the '+(rev.rating||0)+'★ review from '+esc(rev.name||'a student')+'? This also removes it from the database.','Delete Review','🗑️'))) return;

  // 1. delete in the database first — the row lives in cn_notifs with type:'review'
  let dbOk = false, dbMsg = '';
  try{
    await sbFetch('DELETE','cn_notifs?id=eq.'+encodeURIComponent(id));
    // 2. confirm it is really gone
    const check = await sbFetch('GET','cn_notifs?select=id&id=eq.'+encodeURIComponent(id));
    dbOk = !Array.isArray(check) || check.length === 0;
    if(!dbOk) dbMsg = 'row still present';
  }catch(e){
    dbOk = false; dbMsg = (e && e.message) || 'request failed';
  }
  if(!dbOk){
    toast('Database delete failed ('+dbMsg+') — review kept. Check the connection and try again.','err');
    return;
  }

  // 3. only now drop it locally
  auditLog('delete review', id, (rev.rating||0) + '★ by ' + (rev.name||'student'));
  DB.reviews = (DB.reviews||[]).filter(r=>r && r.id!==id);
  if(DB.notifs) DB.notifs = DB.notifs.filter(n=>n && n.id!==id);
  // let that student review again (they no longer have a stored review)
  if(rev.uid){ try{ localStorage.removeItem('cn_fb_done_'+rev.uid); }catch(e){} }
  try{ _cachePublicReviews(); }catch(e){}
  try{ if(typeof window._refreshLandingReviews==='function') window._refreshLandingReviews(); }catch(e){}
  renderAdminTable();
  toast('Review deleted from the database','ok');
}
window.adminDeleteReview = adminDeleteReview;

// ── ADMIN: change a student's academic details ──
function openAdminAcademic(uid){
  if(!CU || CU.role!=='admin'){ toast('Admins only','err'); return; }
  const u = (S.get('users')||[]).find(x=>x.id===uid);
  if(!u){ toast('User not found','err'); return; }
  const ovl=document.createElement('div');
  ovl.id='admin-academic-ovl';
  ovl.style.cssText='position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,.82);backdrop-filter:blur(12px);padding:16px;animation:fadeIn .2s ease';
  const sections={CSE:['CSE-A','CSE-B','CSE-C'],CSM:['CSM-A','CSM-B','CSM-C','CSM-D'],ECE:['ECE']};
  const secList=sections[u.dept]||['ECE'];
  ovl.innerHTML=`
    <div class="modal" style="max-width:400px;width:100%;background:var(--card-solid);border:1px solid var(--border);border-radius:20px;padding:22px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div style="font-size:16px;font-weight:800">🎓 Academic details</div>
        <button class="xbtn" onclick="document.getElementById('admin-academic-ovl').remove()" aria-label="Close">✕</button>
      </div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:14px">${esc(u.name)} · ${esc(u.hall||'—')}</div>
      <div class="fg"><label class="fl" for="aa-dept">Department</label>
        <select class="fi" id="aa-dept">
          ${['CSE','CSM','ECE'].map(d=>`<option value="${d}" ${u.dept===d?'selected':''}>${d}</option>`).join('')}
        </select>
      </div>
      <div class="fr">
        <div class="fg"><label class="fl" for="aa-year">Year</label>
          <select class="fi" id="aa-year">
            ${['1st Year','2nd Year','3rd Year','4th Year'].map(y=>`<option value="${y}" ${u.year===y?'selected':''}>${y}</option>`).join('')}
          </select>
        </div>
        <div class="fg"><label class="fl" for="aa-section">Section</label>
          <select class="fi" id="aa-section">
            ${secList.map(s=>`<option value="${s}" ${u.section===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="fi-hint" style="margin-bottom:12px">Students cannot edit these fields themselves — this is the only place they change.</div>
      <div style="display:flex;gap:8px">
        <button class="btn sec" style="flex:1" onclick="document.getElementById('admin-academic-ovl').remove()">Cancel</button>
        <button class="btn pri" style="flex:1" onclick="saveAdminAcademic('${uid}')">Save changes</button>
      </div>
    </div>`;
  document.body.appendChild(ovl);
  ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });
  const deptEl=document.getElementById('aa-dept');
  deptEl.addEventListener('change', ()=>{
    const list=sections[deptEl.value]||['ECE'];
    document.getElementById('aa-section').innerHTML=list.map(s=>`<option value="${s}">${s}</option>`).join('');
  });
}
window.openAdminAcademic = openAdminAcademic;

function saveAdminAcademic(uid){
  if(!_requireAdmin()) return;
  const users=S.get('users')||[];
  const _before = (users.find(x=>x.id===uid)||{});
  const i=users.findIndex(x=>x.id===uid);
  if(i<0){ toast('User not found','err'); return; }
  const dept=document.getElementById('aa-dept').value;
  const year=document.getElementById('aa-year').value;
  const section=document.getElementById('aa-section').value;
  auditLog('edit academics', uid,
    (users[i].name||uid) + ': ' + (_before.dept||'?') + ' ' + (_before.year||'') + ' → ' + dept + ' ' + year + ' ' + section);
  users[i].dept=dept; users[i].year=year; users[i].section=section;
  S.save('users', users[i]);
  const ovl=document.getElementById('admin-academic-ovl'); if(ovl) ovl.remove();
  renderAdminTable();
  toast(users[i].name+' → '+dept+' · '+year+' · '+section,'ok');
}
window.saveAdminAcademic = saveAdminAcademic;

// ── Duplicate accounts ──
// Two rows with the same hall ticket (or the same email) are almost always a
// double-submitted registration. New duplicates are prevented at sign-up; this
// finds the ones that already exist and lets an admin remove the extra.
function findDuplicateUsers(){
  const users = (S.get('users')||[]).filter(u => u && u.role !== 'guest');
  // a pair can look duplicated for more than one reason — report each set once
  const keys = [
    ['same hall ticket', u => _normHall(u.hall)],
    ['same email',       u => String(u.email||'').trim().toLowerCase()],
    ['same name & class',u => {
      const n = String(u.name||'').trim().toLowerCase();
      return n ? n + '|' + String(u.dept||'').toLowerCase() + '|' + String(u.year||'').toLowerCase() : '';
    }]
  ];
  const reported = new Set();
  const groups = [];
  keys.forEach(([label, keyFn]) => {
    const map = new Map();
    users.forEach(u => {
      const k = keyFn(u);
      if(!k) return;
      if(!map.has(k)) map.set(k, []);
      map.get(k).push(u);
    });
    map.forEach((list, k) => {
      if(list.length < 2) return;
      const sig = list.map(u => u.id).sort().join(',');
      if(reported.has(sig)) return;
      reported.add(sig);
      const shown = label === 'same name & class'
        ? (list[0].name || '') + ' · ' + (list[0].dept || '') + ' ' + (list[0].year || '')
        : (label === 'same email' ? k : k);
      groups.push({ label, value: shown, users: list });
    });
  });
  return groups;
}

function renderDuplicates(){
  const el = document.getElementById('admin-dupes');
  if(!el) return;
  const groups = findDuplicateUsers();
  if(!groups.length){ el.innerHTML = ''; return; }
  const posts = S.get('posts')||[];
  el.innerHTML = `
    <div style="background:rgba(255,184,48,.08);border:1px solid rgba(255,184,48,.30);border-radius:14px;padding:14px">
      <div style="font-size:12.5px;font-weight:800;color:#FFD98F;margin-bottom:4px">
        ${groups.length} duplicate account${groups.length!==1?'s':''} found
      </div>
      <div style="font-size:11.5px;color:var(--t3);margin-bottom:10px;line-height:1.5">
        Two or more rows point at the same person. Keep one, remove the rest.
      </div>
      ${groups.map(g => `
        <div style="border-top:1px solid rgba(255,255,255,.08);padding-top:9px;margin-top:9px">
          <div style="font-size:11px;color:var(--t3);letter-spacing:.6px;text-transform:uppercase;margin-bottom:6px">
            ${esc(g.label)} · ${esc(g.value)}
          </div>
          ${g.users.map(u => {
            const owned = posts.filter(p => p.uid === u.id).length;
            return `<div style="display:flex;align-items:center;gap:9px;padding:4px 0">
              ${avEl(u,24,9)}
              <div style="flex:1;min-width:0">
                <div style="font-size:12.5px">${esc(u.name)}</div>
                <div style="font-size:10.5px;color:var(--t3)">${esc(u.email||'')} · ${owned} post${owned!==1?'s':''} · ${u.status||''}</div>
              </div>
              <button class="btn red sm" onclick="removeDuplicateUser('${u.id}')">Remove</button>
            </div>`;
          }).join('')}
        </div>`).join('')}
    </div>`;
}

async function removeDuplicateUser(id){
  if(!_requireAdmin()) return;
  const u = (S.get('users')||[]).find(x => x.id === id);
  if(!u) return;
  const posts = (S.get('posts')||[]).filter(p => p.uid === id).length;
  const warn = posts ? `\n\nThis account owns ${posts} post(s) — they stay in the database but lose their author.` : '';
  if(!(await cnConfirm('Remove the duplicate account "' + u.name + '" (' + (u.email||u.hall||id) + ')?' + warn,
                       'Remove Duplicate', '🗑️'))) return;
  S.del('users', id);
  auditLog('remove duplicate', id, (u.name||'') + ' · ' + (u.email||u.hall||''));
  toast('Duplicate removed.', 'ok');
  renderAdmin();
}
window.renderDuplicates = renderDuplicates;
window.removeDuplicateUser = removeDuplicateUser;

// ── Admin activity trail ──
// Reads DB.audit (cn_audit rows) and shows the last handful of admin actions.
function renderAuditTrail(){
  const el = document.getElementById('admin-audit');
  if(!el) return;
  const rows = (DB.audit || []).slice(0, 8);
  const when = t => {
    const s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if(s < 60) return s + 's ago';
    if(s < 3600) return Math.round(s/60) + 'm ago';
    if(s < 86400) return Math.round(s/3600) + 'h ago';
    return Math.round(s/86400) + 'd ago';
  };
  const icon = a => /delete|wipe|suspend|remove/.test(a) ? '🗑' : /upload|create|approve/.test(a) ? '✅' : '✏️';
  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--t3)">Recent admin activity</div>
      <button class="btn sec sm" onclick="loadAuditLog()">Refresh</button>
    </div>
    ${rows.length ? `<div style="background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden">
      ${rows.map(r => `
        <div style="display:flex;gap:10px;align-items:flex-start;padding:10px 13px;border-bottom:1px solid var(--border)">
          <div style="font-size:14px;line-height:1.4">${icon(r.action||'')}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:12.5px"><strong>${esc(r.byName||r.by||'admin')}</strong> ${esc(r.action||'')}${r.target?' · '+esc(r.target):''}</div>
            ${r.detail?`<div style="font-size:11px;color:var(--t3);margin-top:1px">${esc(r.detail)}</div>`:''}
          </div>
          <div style="font-size:10.5px;color:var(--t3);white-space:nowrap">${when(r.time||0)}</div>
        </div>`).join('')}
    </div>`
    : `<div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;text-align:center;font-size:12px;color:var(--t3)">
         No admin actions recorded yet. Approvals, deletions and timetable changes appear here.
       </div>`}`;
}
window.renderAuditTrail = renderAuditTrail;

function approveUser(uid){
  if(!_requireAdmin()) return;
  const users=S.get('users')||[];
  const i=users.findIndex(u=>u.id===uid); if(i<0) return;
  users[i].status='approved'; users[i].trust=70;
  auditLog('approve user', uid, users[i].name || '');
  S.save('users', users[i]); // persist just this user change
  S.push('notifs',{id:genId('n'),uid,ico:'✅',bg:'#e6f9f0',txt:'Your account has been <strong>approved</strong>! Welcome to CampusNest 🎉',time:Date.now(),read:false});
  toast(users[i].name+' approved! ✓','xp');
  renderAdmin();
  // Update pending tab count immediately
  const pendEl=document.getElementById('cnt-pending');
  if(pendEl) pendEl.textContent=Math.max(0,parseInt(pendEl.textContent||'0')-1);
}
async function rejectUser(uid){
  if(!(await cnConfirm('Reject this registration?', 'Reject Registration', '❌'))) return;
  const users=S.get('users')||[];
  const i=users.findIndex(u=>u.id===uid); if(i<0) return;
  users[i].status='rejected';
  S.save('users', users[i]); // persist just this user change
  toast('Registration rejected.'); renderAdmin();
}
async function suspendUser(uid){
  if(!_requireAdmin()) return;
  if(!(await cnConfirm('Suspend this user?', 'Suspend User', '🚫'))) return;
  const _target = (getUser(uid)||{}).name || uid;
  const users=S.get('users')||[];
  const i=users.findIndex(u=>u.id===uid); if(i<0) return;
  users[i].status='suspended';
  S.save('users', users[i]); // persist just this user change
  auditLog('suspend user', uid, _target);
  S.push('notifs',{id:genId('n'),uid,ico:'🔒',bg:'#ffe8e4',txt:'Your account has been <strong>suspended</strong> by admin.',time:Date.now(),read:false});
  toast('User suspended.'); renderAdmin();
}
async function wipeUser(uid, skipConfirm=false){
  // an admin can delete anyone; anyone can delete their own account
  const _isSelf = !!(CU && uid === CU.id);
  if(!_isSelf && !_requireAdmin()) return;
  const u=getUser(uid); if(!u) return;
  if(!skipConfirm && !(await cnConfirm(
        'Permanently delete <strong>' + esc(u.name) + '</strong> and everything they posted, wrote and shared? This cannot be undone.',
        'Delete user', '🗑️'))) return;
  auditLog('wipe user', uid, u.name || '');
  // Delete user row from Supabase
  S.del('users', uid);
  // Delete all posts by this user
  const posts=S.get('posts')||[];
  posts.filter(p=>p.uid===uid).forEach(p=>S.del('posts',p.id));
  // Remove user from chats (delete DMs, remove from groups)
  const chats=S.get('chats')||[];
  chats.filter(c=>c.between.includes(uid)).forEach(c=>{
    if(c.isGroup){
      // Remove user from group chat, wipe their messages too
      c.between=c.between.filter(id=>id!==uid);
      c.messages=(c.messages||[]).filter(m=>m.from!==uid);
      if(c.between.length>0) S.save('chats',c);
      else S.del('chats',c.id);
    } else {
      S.del('chats',c.id);
    }
  });
  // Scrub user's messages from all chats (content orphan prevention)
  const allChatsForScrub=S.get('chats')||[];
  allChatsForScrub.forEach(c=>{
    if(!Array.isArray(c.messages)) return;
    const before=c.messages.length;
    c.messages=c.messages.filter(m=>m.from!==uid);
    if(c.messages.length!==before) S.save('chats',c);
  });
  // Delete all notifs for this user — reviews live here too (type:'review')
  const notifs=S.get('notifs')||[];
  notifs.filter(n=>n.uid===uid).forEach(n=>S.del('notifs',n.id));

  // The in-memory list only holds what was loaded, so sweep the database itself:
  // otherwise a review row can survive the account and keep showing on the site.
  try{
    const nrows = await sbFetch('GET','cn_notifs?select=id&data->>uid=eq.'+encodeURIComponent(uid)+'&limit=500');
    for(const r of (nrows||[])){
      if(!r || !r.id) continue;
      if(DB.notifs) DB.notifs = DB.notifs.filter(n=>n && n.id!==r.id);
      await sbFetch('DELETE','cn_notifs?id=eq.'+encodeURIComponent(r.id)).catch(()=>{});
    }
  }catch(e){ console.warn('notif sweep failed:', e.message); }
  try{
    const prows = await sbFetch('GET','cn_posts?select=id&data->>uid=eq.'+encodeURIComponent(uid)+'&limit=500');
    for(const r of (prows||[])){
      if(!r || !r.id) continue;
      if(DB.posts) DB.posts = DB.posts.filter(p=>p && p.id!==r.id);
      await sbFetch('DELETE','cn_posts?id=eq.'+encodeURIComponent(r.id)).catch(()=>{});
    }
  }catch(e){ console.warn('post sweep failed:', e.message); }

  // drop their review from memory and from the landing-page cache
  DB.reviews = (DB.reviews||[]).filter(r=>r && r.uid!==uid);
  try{ if(typeof _cachePublicReviews==='function') _cachePublicReviews(); }catch(e){}
  // Clean ghost references from other users' followers/following arrays
  const allUsers=S.get('users')||[];
  allUsers.forEach(other=>{
    const hadFollow=(other.following||[]).includes(uid)||(other.followers||[]).includes(uid);
    if(hadFollow){
      other.following=(other.following||[]).filter(id=>id!==uid);
      other.followers=(other.followers||[]).filter(id=>id!==uid);
      S.save('users',other);
    }
  });
  toast(`"${u.name}" permanently deleted.`,'info');
  renderAdmin();
}
async function removePost(pid, rid){
  if(!(await cnConfirm('Remove this post and resolve report?', 'Remove Post', '🗑️'))) return;
  S.del('posts', pid); // permanently delete from Supabase
  dismissReport(rid);
  toast('Post removed.');
}
function dismissReport(rid){
  const reps=S.get('reports')||[];
  const i=reps.findIndex(r=>r.id===rid); if(i<0) return;
  reps[i].status='resolved';
  S.save('reports', reps[i]);
  renderAdmin(); toast('Report dismissed.');
}

let _reviewsSyncedAt = 0;

function adminRefreshReviews(){
  const btn = document.querySelector('[onclick="adminRefreshReviews()"]');
  if(btn){ btn.textContent='⏳ Syncing…'; btn.disabled=true; }
  // Reviews live inside cn_notifs — re-sync that table and filter
  sbFetch('GET','cn_notifs?select=data&order=updated_at.asc&limit=500')
    .then(rows=>{
      DB.notifs = rows.map(parseRow).filter(Boolean);
      DB.reviews = DB.notifs.filter(x=>x&&x.type==='review');
      renderAdminTable();
      toast('Reviews updated ✓');
    })
    .catch(()=>{
      const b = document.querySelector('[onclick="adminRefreshReviews()"]');
      if(b){ b.textContent='🔄 Refresh'; b.disabled=false; }
    });
}

async function adminDeleteChat(cid){
  if(!(await cnConfirm('Permanently delete this conversation?', 'Delete Conversation', '🗑️'))) return;
  S.del('chats', cid);
  if(activeChat===cid) activeChat=null;
  toast('Conversation deleted.','info');
  renderAdminTable();
}

// ── RIGHT COL ──
function renderRightCol(){
  const users=S.get('users')||[];
  const u=users.find(x=>x.id===CU.id)||CU;
  const lv=getLevel(u.xp||0), nx=nextXp(u.xp||0);
  const pct=nx?Math.min(100,Math.round(((u.xp||0)/nx)*100)):100;

  // identity strip
  const meAv=document.getElementById('rc-me-av');
  if(meAv){
    const safe=safeAvatarUrl(u.avatar);
    meAv.innerHTML = safe ? `<img src="${safe}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:13px">` : (u.av||initials(u.name));
    meAv.style.background = safe ? 'transparent' : (u.color||'var(--acc)');
  }
  const meName=document.getElementById('rc-me-name'); if(meName) meName.textContent=u.name||'—';
  const meMeta=document.getElementById('rc-me-meta');
  if(meMeta) meMeta.textContent=[u.dept,u.year,u.section].filter(Boolean).join(' · ')||'Verified student';
  const meLvl=document.getElementById('rc-me-lvl');
  if(meLvl){
    const lvIdx=Math.max(1,(LEVELS||[]).filter(v=>(u.xp||0)>=v[0]).length);
    meLvl.textContent='Lv '+lvIdx;
  }

  const xpEl=document.getElementById('rc-xp');
  if(xpEl) xpEl.innerHTML=`
    <div class="rc-xp-top">
      <div class="rc-xp-num">${u.xp||0}<small>XP</small></div>
      <span class="rc-lvl">${esc(lv||'Newcomer')}</span>
    </div>
    <div class="rc-bar"><i style="width:${pct}%"></i></div>
    <div class="rc-note">${nx?`${Math.max(0,nx-(u.xp||0))} XP to the next level`:'👑 Top level — legend'}</div>`;

  const studs=[...users.filter(x=>x.status==='approved'&&x.role==='student')]
    .sort((a,b)=>{ const d=(b.weeklyXp||0)-(a.weeklyXp||0); return d!==0 ? d : String(a.name||'').localeCompare(String(b.name||'')); });
  window._cachedLbStuds = studs;
  const lbEl=document.getElementById('rc-lb');
  const anyXp = studs.some(s=>(s.weeklyXp||0) > 0);
  if(lbEl) lbEl.innerHTML = (!studs.length || !anyXp)
    ? '<div style="font-size:11px;color:var(--t3);padding:6px 0;line-height:1.5">No XP earned this week yet — ranks fill up as students score.</div>'
    : studs.slice(0,4).map((s,i)=>{
        const xp = s.weeklyXp||0;
        const podium = xp > 0 && i < 3;
        return `
    <div class="rc-lbrow">
      <div class="rc-rank">${podium?(i===0?'🥇':i===1?'🥈':'🥉'):i+1}</div>
      ${avEl(s,24,9)}
      <div class="rc-lbname">${esc(s.name)}${s.id===CU.id?' <span style="color:var(--t3);font-weight:500">(you)</span>':''}</div>
      <div class="rc-lbxp">${xp}</div>
    </div>`;
      }).join('');
}

function refreshRightCol(){ if(CU){ renderRightCol(); renderStreakWidget(); renderOnlineCounter(); renderFeedbackWidget(); } }

// One review per student — checked locally and against the stored reviews
function _hasReviewed(){
  if(!CU) return true;
  try{ if(localStorage.getItem('cn_fb_done_'+CU.id)) return true; }catch(e){}
  return (DB.reviews||[]).some(r=>r && r.uid===CU.id);
}
window._hasReviewed = _hasReviewed;

function renderFeedbackWidget(){
  // two mount points: the right rail on desktop, a card in Profile on phones
  const targets = ['rc-feedback-widget','profile-feedback-widget']
    .map(id => document.getElementById(id)).filter(Boolean);
  if(!targets.length) return;
  targets.forEach(w => _renderFeedbackInto(w));
}

function _renderFeedbackInto(widget){
  if(!widget) return;
  if(!CU || CU.role==='guest'){
    widget.innerHTML = `<div style="font-size:11.5px;color:var(--t3);line-height:1.5;margin-top:6px">Sign in with your hall ticket to rate CampusNest.</div>`;
    return;
  }
  if(_hasReviewed()){
    const mine = (DB.reviews||[]).filter(r=>r && r.uid===CU.id).sort((a,b)=>(b.time||0)-(a.time||0))[0];
    widget.innerHTML = `<div class="rc-done">
      <div style="font-size:26px;margin-bottom:5px">🙏</div>
      <div style="font-size:12.5px;font-weight:800;color:var(--acc)">Thanks for rating!</div>
      <div style="font-size:12px;color:var(--t2);margin-top:4px;letter-spacing:1px">${mine?'⭐'.repeat(mine.rating||0):''}</div>
      <div style="font-size:10px;color:var(--t3);margin-top:8px;line-height:1.5">One review per student — that keeps the average honest.</div>
    </div>`;
    return;
  }
  widget.innerHTML = `<div style="font-size:11.5px;color:var(--t2);margin-bottom:8px;line-height:1.5">How's your experience? You can review once.</div>
    <div class="rc-stars" id="rc-stars">
      <span onclick="rcSetRating(1)" class="rc-star" role="button" tabindex="0" aria-label="1 star">⭐</span>
      <span onclick="rcSetRating(2)" class="rc-star" role="button" tabindex="0" aria-label="2 stars">⭐</span>
      <span onclick="rcSetRating(3)" class="rc-star" role="button" tabindex="0" aria-label="3 stars">⭐</span>
      <span onclick="rcSetRating(4)" class="rc-star" role="button" tabindex="0" aria-label="4 stars">⭐</span>
      <span onclick="rcSetRating(5)" class="rc-star" role="button" tabindex="0" aria-label="5 stars">⭐</span>
    </div>
    <div id="rc-star-label" style="text-align:center;font-size:10.5px;color:var(--acc);font-weight:700;height:15px;margin-bottom:7px"></div>
    <textarea id="rc-fb-text" class="fi" placeholder="Optional: tell us more…" maxlength="280" style="font-size:12px;min-height:54px;resize:none;margin-bottom:8px"></textarea>
    <button class="btnfull" onclick="rcSubmitFeedback()" style="font-size:12px;padding:9px">Submit review ⭐</button>`;
  _rcRating = 0;
}

