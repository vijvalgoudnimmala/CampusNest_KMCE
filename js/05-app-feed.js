/* feed, posts, notes, market, doubts */
// Instead of wiping innerHTML, only replaces cards that changed.
// ══════════════════════════════════════════════════════════
(function(){
  // Fast string hash (djb2)
  function _hash(s){
    let h=5381, i=s.length;
    while(i) h=(h*33)^s.charCodeAt(--i);
    return h>>>0;
  }

  // Patch a list container: reconcile new HTML against existing DOM.
  // Only replaces individual cards whose content hash changed.
  window._diffRender = function(container, newHTML){
    if(!container) return;
    // only animate the very first paint — later syncs must not re-play entry animations
    if(container.children.length > 0) container.classList.add('cn-no-anim');
    else container.classList.remove('cn-no-anim');

    // If container is empty or has very different structure, just set it
    const existingCards = container.children;
    if(!existingCards.length){
      container.innerHTML = newHTML;
      container.dataset.settled = '1';
      return;
    }
    // After the first paint, don't replay the card entry animation — a re-render
    // used to make the whole list slide in again, which read as a screen shake.
    if(container.dataset.settled) container.classList.add('cn-no-anim');
    else container.dataset.settled = '1';

    // Parse new HTML into a temp container (off-DOM — no reflow)
    const tmp = document.createElement('div');
    tmp.innerHTML = newHTML;
    const newCards = tmp.children;

    const newLen = newCards.length;
    const oldLen = existingCards.length;

    // Build hash map of existing cards by data-id attribute
    const oldMap = {};
    for(let i=0; i<oldLen; i++){
      const el = existingCards[i];
      const id = el.dataset.id || el.getAttribute('data-post-id') || ('_idx_'+i);
      oldMap[id] = { el, html: el.outerHTML, idx: i };
    }

    // If count changed significantly, full replace (new posts added/removed)
    if(Math.abs(newLen - oldLen) > 0){
      // Only do full replace if actual content differs
      const newFull = newHTML;
      const oldFull = container.innerHTML;
      if(_hash(newFull) !== _hash(oldFull)){
        // Animate: preserve scroll position
        const scrollTop = container.scrollTop;
        container.innerHTML = newHTML;
        container.scrollTop = scrollTop;
      }
      return;
    }

    // Same count — do card-by-card diff
    for(let i=0; i<newLen; i++){
      const newCard = newCards[i];
      const oldCard = existingCards[i];
      if(!oldCard){
        container.appendChild(newCard.cloneNode(true));
        continue;
      }
      const newH = _hash(newCard.outerHTML);
      const oldH = _hash(oldCard.outerHTML);
      if(newH !== oldH){
        // Only replace this specific card
        container.replaceChild(newCard.cloneNode(true), oldCard);
      }
      // else: identical — skip, no DOM touch
    }

    // Remove extra old cards
    while(container.children.length > newLen){
      container.removeChild(container.lastChild);
    }
  };
})();

// ── FEED ──
function renderFeedStats(){
  const posts=S.get('posts')||[];
  const users=S.get('users')||[];
  const _st=document.getElementById('feed-stats');
  const _stWasFilled = !!(_st && _st.children.length);
  if(_stWasFilled) _st.classList.add('cn-no-anim');
  const _stuCount = users.filter(u=>u.role==='student'&&u.status==='approved').length;
  _st.innerHTML=`
    <div class="sc"><div class="sc-ico">${cnIcon('book')}</div><div><div class="sc-val">${posts.filter(p=>p.type==='notes').length}</div><div class="sc-lbl">Resources</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('bag')}</div><div><div class="sc-val">${posts.filter(p=>p.type==='market').length}</div><div class="sc-lbl">Items Listed</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('check')}</div><div><div class="sc-val">${posts.filter(p=>p.type==='doubts'&&p.solved).length}</div><div class="sc-lbl">Solved</div></div></div>
    <div class="sc"><div class="sc-ico">${cnIcon('users')}</div><div><div class="sc-val">${_stuCount}</div><div class="sc-lbl">${_stuCount===1?'Student':'Students'}</div></div></div>`;
  if(!_stWasFilled){
    if(typeof animateStats==='function') animateStats();
    else setTimeout(()=>{ if(typeof animateStats==='function') animateStats(); }, 300);
  }
}


function renderFeed(reset){
  if(reset!==false) _feedPage=0;
  const filter=F['feed-filter'];
  let posts;
  if(filter==='trending'){
    posts=getTrendingPosts();
  } else {
    posts=(S.get('posts')||[]).filter(p=>{
      if(filter==='all') return true;
      if(filter==='mine') return p.uid===CU.id;
      return p.type===filter;
    }).sort((a,b)=>{
      // Pinned posts always float to top
      if(a.pinned&&!b.pinned) return -1;
      if(!a.pinned&&b.pinned) return 1;
      return b.time-a.time;
    });
  }
  const total=posts.length;
  const showing=posts.slice(0,(_feedPage+1)*FEED_PAGE_SIZE);
  const hasMore=total>((_feedPage+1)*FEED_PAGE_SIZE);
  const list=document.getElementById('feed-list');
  if(!showing.length){
    list.innerHTML=richEmptyState ? richEmptyState('feed') : `<div class="empty"><div class="empty-ico">🏡</div><p>${filter==="mine"?"You haven't posted anything yet!":filter==="trending"?"No trending posts yet today!":"No posts yet. Be the first!"}</p><button class="btn pri" style="margin-top:12px" onclick="toggleFab()">+ Create First Post</button></div>`;
    return;
  }
  _diffRender(list, showing.map(postCard).join('')+(hasMore?`<div class="load-more-wrap"><button class="btn sec" onclick="_feedPage++;renderFeed(false)">Load more (${total-showing.length} remaining)</button></div>`:''));
}

function postCard(p){
  const u=getUser(p.uid); if(!u) return '';
  // Delegate polls to pollCard
  if(p.postType==='poll') return pollCard(p);
  // Anonymous display — hide author from non-admins and non-owners
  const isAnon=p.anonymous&&p.uid!==CU.id&&CU.role!=='admin';
  const displayUser=isAnon?{id:'anon',name:'Anonymous Student',dept:'',av:'👤',color:'#666',avatar:null}:u;
  const liked=(p.likes||[]).includes(CU.id);
  const meUser=getUser(CU.id)||CU;
  const bookmarked=(meUser.bookmarks||[]).includes(p.id);
  const tmap={notes:'📚 Notes',market:'🛍️ Item',doubts:'💡 Doubt',post:'📢 Post'};
  const tclr={notes:'tb',market:'to',doubts:'tp',post:'tg'};
  const urgTag = p.urgency==='urgent'?'<span class="tag tr">🔥 Urgent</span>':p.urgency==='exam'?'<span class="tag tr">😱 Exam!</span>':'';
  const solTag = p.type==='doubts'?(p.solved?'<span class="tag tg">✓ Solved</span>':'<span class="tag to">Open</span>'):'';

  let extra='';
  // ── CampusNest resource object shown inside the post box ──
  let resObj='';
  if(p.type==='notes'){
    const tag1=(p.tags&&p.tags[0])||'Resource';
    const tag2=(p.tags&&p.tags[1])||'';
    resObj=`<div class="pres">
      <div class="pres-ico" aria-hidden="true">📚</div>
      <div class="pres-body">
        <div class="pres-k">CampusNest Library</div>
        <div class="pres-t" title="${esc(p.fileName||p.title)}">${esc(p.fileName||p.title||'Shared resource')}</div>
        <div class="pres-s">${esc(tag1)}${tag2?' · '+esc(tag2):''}${p.fileUrl&&!p.fileData?' · shared as a link':(p.fileData?' · ready to open':' · preview only')}</div>
      </div>
      ${p.fileData
        ? `<button class="pres-cta" onclick="dlNote('${p.id}')">Open ⬇</button>`
        : p.fileUrl
          ? `<button class="pres-cta" onclick="dlNote('${p.id}')">Open link ↗</button>`
          : `<button class="pres-cta" style="opacity:.45;pointer-events:none">No file</button>`}
    </div>`;
  } else if(p.imageData){
    resObj=`<div class="pres">
      <div class="pres-ico" aria-hidden="true">📸</div>
      <div class="pres-body">
        <div class="pres-k">CampusNest Snaps</div>
        <div class="pres-t">${esc(p.title||'Photo from campus')}</div>
        <div class="pres-s">Attached image · tap to view full size</div>
      </div>
      <button class="pres-cta" onclick="openLightbox(document.getElementById('pc-${p.id}').querySelector('.post-img').src)">View</button>
    </div>`;
  }
  if(p.type==='market'){
    const avail=p.status==='available';
    extra=`<div style="margin-top:9px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">
      <span class="ic-st ${avail?'st-av':'st-ln'}" style="position:static">${avail?'✓ Available':'Lent Out'}</span>
      <span class="tag tb">${esc(p.cond||'')}</span><span class="tag to">↩ ${esc(p.retIn||'')}</span>
      ${avail&&p.uid!==CU.id?`<button class="btn pri sm" style="margin-left:auto" onclick="openBorrow('${p.id}')">Request to Borrow</button>`
       :p.uid===CU.id?`<button class="btn sec sm" style="margin-left:auto" onclick="toggleItemStatus('${p.id}',this)">${avail?'Mark as Lent':'Mark as Available'}</button>`
       :'<span style="margin-left:auto;font-size:12px;color:var(--t3)">Currently Lent</span>'}
    </div>`;
  }
  if(p.type==='doubts'){
    const ansHtml = (p.answers||[]).length ? `<div style="margin-top:9px;border-top:1px solid var(--border);padding-top:9px">
      <div style="font-size:11px;font-weight:700;color:var(--t3);margin-bottom:7px;text-transform:uppercase;letter-spacing:.5px">${p.answers.length} Answer${p.answers.length!==1?'s':''}</div>
      ${p.answers.map(a=>{
        const au=getUser(a.uid)||{id:a.uid,name:'Unknown User',dept:'',av:'?',color:'#666',avatar:null};
        const isBest=p.solved&&p.bestAns&&String(a.time)===String(p.bestAns);
        return `<div style="display:flex;gap:7px;margin-bottom:7px">
          ${avEl(au,24,9)}
          <div style="flex:1;background:${isBest?'rgba(var(--grn-rgb),.1)':'var(--bg2)'};border-radius:var(--rs);padding:8px;border:1px solid ${isBest?'rgba(var(--grn-rgb),.3)':'transparent'}">
            <div style="font-size:12px;font-weight:700;margin-bottom:2px"><span onclick="nameClick('${au.id}')" style="cursor:pointer">${esc(au.name)}</span>${isBest?'<span style="margin-left:5px;font-size:10px;background:rgba(var(--grn-rgb),.2);color:#6ee7b7;padding:2px 6px;border-radius:99px">🏆 Best</span>':''}</div>
            <div style="font-size:12.5px;line-height:1.55;color:var(--t2)">${esc(a.body)}</div>
          </div>
        </div>`;
      }).join('')}
    </div>` : '';
    extra=`<div style="margin-top:9px">
      <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:${(p.answers||[]).length?'6px':'0'}">
        <button class="btn sec sm" onclick="openAnswer('${p.id}')">✏️ Answer (${(p.answers||[]).length})</button>
        ${!p.solved&&p.uid===CU.id?`<button class="btn sm" style="border-color:var(--grn);color:var(--grn)" onclick="markSolved('${p.id}')">✓ Mark Solved</button>`:''}
      </div>
      ${ansHtml}
    </div>`;
  }

  const imgHtml = p.imageData ? `<img class="post-img lazy" data-src="${p.imageData}" alt="Post image" onclick="openLightbox(this.dataset.src||this.src)">` : '';
  const viewCount=(p.viewers||[]).length;
  const canDel = p.uid===CU.id || CU.role==='admin';
  // Track view
  if(CU && p.uid !== CU.id) setTimeout(()=>trackView(p.id),600);
  return `<div class="card" id="pc-${p.id}" role="article" aria-label="${esc(p.title)}">
    <div style="display:flex;align-items:flex-start;gap:11px;margin-bottom:9px">
      ${avEl(displayUser,36,12,!isAnon)}
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700"><span onclick="${isAnon?'':('nameClick(\''+displayUser.id+'\')')}" style="cursor:${isAnon?'default':'pointer'};color:inherit">${esc(displayUser.name)}</span>${isAnon?'':' <span class="vb">✓</span>'}${isAnon?'':topBadge(displayUser)}</div>
        <div style="font-size:11px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${esc(displayUser.dept)}${displayUser.year?' · '+esc(displayUser.year):''}${!isAnon?' · '+(u.xp||0)+' XP':''}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px">
        <span style="font-size:10.5px;color:var(--t3);font-family:'Inter',system-ui,sans-serif" title="${new Date(p.time).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}">${ago(p.time)}</span>
        <span class="tag ${tclr[p.type]||'tb'}">${tmap[p.type]||'Post'}</span>
        ${p.pinned?'<span class="tag" style="background:rgba(var(--gold-rgb),.15);color:var(--gold);border:1px solid rgba(var(--gold-rgb),.3)">📌 Pinned</span>':''}
        ${urgTag}${solTag}
      </div>
    </div>
    <div role="heading" aria-level="3" style="font-size:14.5px;font-weight:700;margin-bottom:4px">${esc(p.title)}</div>
    <div style="font-size:13px;line-height:1.6;color:var(--t2)">${esc(p.body)}</div>
    ${imgHtml}
    ${resObj}
    ${extra}
    <div style="display:flex;align-items:center;gap:5px;margin-top:12px;flex-wrap:wrap">
      ${(p.tags||[]).filter(t=>t&&String(t).trim()).map(t=>`<span class="tag tb">${esc(t)}</span>`).join('')}
      <div style="margin-left:auto;display:flex;gap:5px">
        <button class="btn sm ${liked?'pri':''}" onclick="toggleLike('${p.id}',this)">❤️ ${(p.likes||[]).length}</button>
        <button class="btn sm" onclick="toggleComments('${p.id}')">💬 ${(p.comments||[]).length||''}</button>
        <button class="bk-btn ${bookmarked?'on':''}" onclick="toggleBookmark('${p.id}',this)" title="${bookmarked?'Remove bookmark':'Bookmark'}">🔖</button>
        <button class="btn sm" onclick="openReport('${p.id}')">⚑</button>
        ${canDel?`<button class="btn sm red" onclick="delPost('${p.id}')">🗑</button>`:''}
        ${(p.uid===CU.id&&p.type==='post')?`<button class="btn sm sec" onclick="editPost('${p.id}')">✏️</button>`:''}
        <button class="btn sm sec" onclick="sharePost('${p.id}')" title="Copy link">🔗</button>
        ${p.type==='notes'?`<button class="btn sm sec" onclick="openSaveToCollection('${p.id}')" title="Save to collection">📂</button>`:''}
        ${p.type==='notes'&&p.uid!==CU.id?`<button class="btn sm sec" onclick="openXpGift('${p.uid}')" title="Gift XP to author">🎁</button>`:''}
      </div>
      <span style="font-size:11px;color:var(--t3);margin-left:4px">👁 ${viewCount}</span>
    </div>
    <div id="comments-${p.id}" style="display:none"></div>
  </div>`;
}

function toggleLike(pid, btn){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  // Prevent self-liking
  if(posts[i].uid===CU.id){ toast('You cannot like your own post','err'); return; }
  const likes=posts[i].likes||[];
  const li=likes.indexOf(CU.id);
  if(li>=0){
    likes.splice(li,1); btn.classList.remove('pri');
    // Reverse the XP that was given when liked
    if(posts[i].uid!==CU.id){
      const users=S.get('users')||[];
      const oi=users.findIndex(u=>u.id===posts[i].uid);
      if(oi>=0){ users[oi].xp=Math.max(0,(users[oi].xp||0)-XP.LIKE); users[oi].weeklyXp=Math.max(0,(users[oi].weeklyXp||0)-XP.LIKE); S.save('users',users[oi]); }
    }
  } else{
    likes.push(CU.id); btn.classList.add('pri');
    if(posts[i].uid!==CU.id){
      pushNotif(posts[i].uid,'❤️','#ffe8e4',`<strong>${esc(CU.name)}</strong> liked your post`);
      const users=S.get('users')||[];
      const oi=users.findIndex(u=>u.id===posts[i].uid);
      if(oi>=0){ users[oi].xp=(users[oi].xp||0)+XP.LIKE; users[oi].weeklyXp=(users[oi].weeklyXp||0)+XP.LIKE; S.save('users',users[oi]); }
    }
  }
  posts[i].likes=likes; S.save('posts',posts[i]);
  btn.textContent='❤️ '+likes.length;
}

function dlNote(pid){
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  // a Drive/OneDrive link opens in a new tab; an attached file downloads
  if(p.fileUrl && !p.fileData){
    window.open(p.fileUrl, '_blank', 'noopener');
    toast('Opening the shared link…','info');
    return;
  }
  if(!p.fileData){ toast('No file was attached to this resource.','err'); return; }
  if(p.uid!==CU.id){
    // Deduplicate: only award XP once per downloader
    if(!(p.dlBy||[]).includes(CU.id)){
      if(!p.dlBy) p.dlBy=[];
      p.dlBy.push(CU.id);
      const posts2=S.get('posts')||[];
      const idx=posts2.findIndex(x=>x.id===pid);
      if(idx>=0){ posts2[idx].dlBy=p.dlBy; S.save('posts',posts2[idx]); }
      const users=S.get('users')||[];
      const oi=users.findIndex(u=>u.id===p.uid);
      if(oi>=0){ users[oi].xp=(users[oi].xp||0)+XP.DL; users[oi].weeklyXp=(users[oi].weeklyXp||0)+XP.DL; S.save('users',users[oi]); }
      pushNotif(p.uid,'📥','#fff3e8',`<strong>${esc(CU.name)}</strong> downloaded "${esc(p.title)}"`);
    }
  }
  const a=document.createElement('a');
  a.href=p.fileData;
  a.download=p.fileName||'download';
  a.click();
  toast('Downloading '+p.fileName+'…','info');
}

async function delPost(pid){
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  const isOwn=p.uid===CU.id;
  if(!isOwn && CU.role!=='admin'){ toast('Permission denied','err'); return; }
  // Admin confirm (no undo for admin removals)
  if(CU.role==='admin'&&!isOwn){
    if(!(await cnConfirm('Admin: Remove this post by ' + (getUser(p.uid)?.name||'user') + '?', 'Remove Post', '🗑️'))) return;
    S.del('posts', pid);
    (S.get('notifs')||[]).filter(n=>n.postId===pid).forEach(n=>S.del('notifs',n.id));
    pushNotif(p.uid,'⚠️','#ffe8e4',`Admin removed your post: "${esc(p.title)}"`);
    toast('Post removed by admin');
    renderFeed(); renderFeedStats(); renderNotes(); renderMarket(); renderDoubts();
    return;
  }
  // Own post: soft-delete with 5s undo window
  const card = document.getElementById('pc-'+pid);
  if(card){ card.style.opacity='0.35'; card.style.pointerEvents='none'; }
  let undone = false;
  const undoTimer = setTimeout(()=>{
    if(undone) return;
    S.del('posts', pid);
    (S.get('notifs')||[]).filter(n=>n.postId===pid).forEach(n=>S.del('notifs',n.id));
    delete window['undoDelete_'+pid];
    renderFeed(); renderFeedStats(); renderNotes(); renderMarket(); renderDoubts();
  }, 5000);
  // Cleanup global after undo window
  setTimeout(()=>{ delete window['undoDelete_'+pid]; }, 5100);
  // Show undo toast
  const toastEl = document.createElement('div');
  toastEl.className = 'toast ok';
  toastEl.style.cssText = 'display:flex;align-items:center;gap:10px;pointer-events:auto';
  toastEl.innerHTML = `<span>Post deleted</span><button onclick="this.closest('.toast').remove();clearTimeout(${undoTimer});undoDelete_${pid}();" style="background:var(--acc);border:none;color:#fff;font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;cursor:pointer">Undo</button>`;
  window['undoDelete_'+pid] = ()=>{ delete window['undoDelete_'+pid];
    undone=true;
    if(card){ card.style.opacity='1'; card.style.pointerEvents=''; }
    toast('Deletion cancelled ✓','info');
  };
  document.getElementById('toasts').appendChild(toastEl);
  setTimeout(()=>{ toastEl.style.opacity='0'; toastEl.style.transition='opacity .3s'; setTimeout(()=>toastEl.remove(),350); }, 5000);
}

function editPost(pid){
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  // Create edit modal overlay
  const overlay=document.createElement('div');
  overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px';
  overlay.innerHTML=`<div role="dialog" aria-modal="true" aria-label="Edit post" style="background:var(--card);border-radius:var(--rs);padding:20px;width:100%;max-width:480px;display:flex;flex-direction:column;gap:12px">
    <div style="font-size:16px;font-weight:800">Edit Post</div>
    <input class="fi" id="edit-post-title" value="${esc(p.title)}" placeholder="Title" maxlength="200" style="padding:8px 12px" required aria-label="Post title">
    <textarea class="fi" id="edit-post-body" placeholder="Content" maxlength="2000" style="min-height:80px;padding:8px 12px">${esc(p.body)}</textarea>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn sec" onclick="this.closest('[role=dialog]').parentElement.remove()">Cancel</button>
      <button class="btn pri" onclick="saveEditPost('${pid}',this)">Save</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('#ep-title').focus();
  overlay.addEventListener('click',e=>{ if(e.target===overlay) overlay.remove(); });
}
function saveEditPost(pid, btn){
  const overlay=btn.closest('[role=dialog]').parentElement;
  const title=document.getElementById('edit-post-title').value.trim();
  const body=document.getElementById('edit-post-body').value.trim();
  if(!title){ toast('Title cannot be empty','err'); return; }
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  if(!p) return;
  p.title=title; p.body=body; p.edited=Date.now();
  S.save('posts',p);
  overlay.remove();
  toast('Post updated ✓'); renderFeed();
}

function previewPostImg(input){
  const file=input.files&&input.files[0]; if(!file) return;
  const prev=document.getElementById('pm-img-preview');
  const reader=new FileReader();
  reader.onload=e=>{ prev.src=e.target.result; prev.style.display='block'; };
  reader.readAsDataURL(file);
}

function openLightbox(pidOrSrc){
  // Accept either a post id (lazy) or a direct src string
  let src = pidOrSrc;
  if(!pidOrSrc.startsWith('data:') && !pidOrSrc.startsWith('http') && !pidOrSrc.startsWith('blob:')){
    const posts = S.get('posts')||[];
    const p = posts.find(x=>x.id===pidOrSrc);
    if(p && p.imageData) src = p.imageData;
  }
  document.getElementById('img-lightbox-src').src=src;
  document.getElementById('img-lightbox').classList.add('open');
}

function _checkPostRateLimit(){
  return true; // Rate limit removed — all post types allowed freely
}
function submitPost(){
  if(!_checkPostRateLimit()) return;
  if(!validateFields(['pm-title','pm-body'])) return;
  const title=document.getElementById('pm-title').value.trim();
  const body =document.getElementById('pm-body').value.trim();
  const tags =document.getElementById('pm-tags').value.split(',').map(t=>t.trim()).filter(Boolean);
  if(!title){ toast('Enter a title','err'); return; }
  const imgFile=document.getElementById('pm-img-file');
  const compressAndSave=(file, cb)=>{
    if(!file){ cb(null); return; }
    const img=new Image(), url=URL.createObjectURL(file);
    img.onload=()=>{
      URL.revokeObjectURL(url);
      const MAX=1200; // max 1200px on longest side for posts
      const scale=Math.min(1,MAX/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.round(img.width*scale);
      canvas.height=Math.round(img.height*scale);
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      cb(canvas.toDataURL('image/jpeg',0.72));
    };
    img.src=url;
  };
  const doSave=(imageData)=>{
    const isAnon=document.getElementById('pm-anon')?.checked||false;
    const pid=genId('p');
    S.push('posts',{ id:pid, uid:CU.id, type:'post', title, body, tags, time:Date.now(), likes:[], comments:[], imageData:imageData||null, anonymous:isAnon });
    giveXp(XP.POST,'Post published');
    // Auto-mod check
    if(autoModCheck(title+' '+body)){
      setTimeout(()=>{ const posts=S.get('posts')||[]; const p=posts.find(x=>x.id===pid); if(p) flagForModeration(pid,'Auto-mod: flagged keyword'); },200);
    }
    closeModal();
    ['pm-title','pm-body','pm-tags'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('pm-img-file').value='';
    document.getElementById('pm-img-preview').style.display='none';
    document.getElementById('pm-img-lbl').textContent='📷 Click to attach an image (optional)';
    const anonEl=document.getElementById('pm-anon'); if(anonEl) anonEl.checked=false;
    renderFeed(); renderFeedStats();
  };
  if(imgFile.files&&imgFile.files[0]){
    if(imgFile.files[0].size>MB5){ toast('Image too large. Max 5MB.','err'); return; }
    if(imgFile.files[0].size>MB2){ toast('Compressing image…','info'); }
    compressAndSave(imgFile.files[0], doSave);
  } else { doSave(null); }
}

// ── NOTES ──
function renderNotes(){
  const posts=(S.get('posts')||[]).filter(p=>p.type==='notes'&&(F['notes-filter']==='all'||p.sem===F['notes-filter'])).sort((a,b)=>b.time-a.time);
  _diffRender(document.getElementById('notes-list'), posts.length ? posts.map(p=>{
    const u=getUser(p.uid); if(!u) return '';
    const liked=(p.likes||[]).includes(CU.id);
    const canDel=p.uid===CU.id||CU.role==='admin';
    return `<div class="card">
      <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:9px">
        ${avEl(u,34,12)} <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700"><span onclick="nameClick('${u.id}')" style="cursor:pointer;color:inherit">${esc(u.name)}</span><span class="vb">✓</span></div>
        </div>
        <span style="font-size:10.5px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${ago(p.time)}</span>
      </div>
      <div role="heading" aria-level="3" style="font-size:14.5px;font-weight:700;margin-bottom:4px">${esc(p.title)}</div>
      <div style="font-size:13px;line-height:1.6;color:var(--t2)">${esc(p.body)}</div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:11px;padding:9px;background:var(--bg2);border-radius:var(--rs)">
        <span>${p.fileUrl&&!p.fileData?'🔗':'📄'}</span><span style="font-size:11.5px;font-family:'Inter',system-ui,sans-serif;flex:1">${esc(p.fileName||p.title+'.pdf')}</span>
        <button class="btn sec sm" onclick="dlNote('${p.id}')" ${(p.fileData||p.fileUrl)?'':'style="opacity:.45"'}>${p.fileUrl&&!p.fileData?'↗ Open link':(p.fileData?'⬇ Download':'No file')}</button>
      </div>
      <div style="display:flex;align-items:center;gap:5px;margin-top:11px;flex-wrap:wrap">
        ${(p.tags||[]).filter(t=>t&&String(t).trim()).map(t=>`<span class="tag tb">${esc(t)}</span>`).join('')}
        <div style="margin-left:auto;display:flex;gap:5px">
          <button class="btn sm ${liked?'pri':''}" onclick="toggleLike('${p.id}',this)">❤️ ${(p.likes||[]).length}</button>
          <button class="btn sm" onclick="toggleComments('${p.id}')">💬 ${(p.comments||[]).length||''}</button>
          <button class="bk-btn ${(CU.bookmarks||[]).includes(p.id)?'on':''}" onclick="toggleBookmark('${p.id}',this)" title="Bookmark">🔖</button>
          <button class="btn sm" onclick="openReport('${p.id}')">⚑</button>
          <button class="btn sm sec" onclick="sharePost('${p.id}')" title="Copy link">🔗</button>
          ${p.uid===CU.id?`<button class="btn sm sec" onclick="editPost('${p.id}')">✏️</button>`:''}
          ${canDel?`<button class="btn sm red" onclick="delPost('${p.id}')">🗑</button>`:''}
        </div>
      </div>
      <div id="comments-${p.id}" style="display:none"></div>
    </div>`;
  }).join('') : (window.richEmptyState ? richEmptyState('notes') : '<div class="empty"><div class="empty-ico">📚</div><p>No resources yet!</p><button class="btn pri" style="margin-top:12px" onclick="openModal(\'modal-note\')">+ Share the First Resource</button></div>'));
}

// ── Resource upload ───────────────────────────────────────────────────────
const NOTE_MAX_UPLOAD = 50 * 1024 * 1024;  // biggest file we accept at all
const NOTE_INLINE_MAX = 2 * 1024 * 1024;   // biggest file we keep inside the row

function noteFileChosen(input){
  const file = input.files && input.files[0];
  const drop = document.getElementById('nm-drop');
  const sub  = document.getElementById('nm-file-sub');
  const st   = document.getElementById('nm-file-status');
  if(!file){
    if(drop) drop.classList.remove('has');
    if(sub) sub.textContent = 'Nothing selected yet';
    if(st){ st.hidden = true; st.className='fstatus'; }
    return;
  }
  const kb = file.size / 1024;
  const size = kb > 1024 ? (kb/1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB';
  if(drop) drop.classList.add('has');
  if(sub) sub.textContent = file.name + ' · ' + size;
  if(!st) return;
  st.hidden = false;
  const isImg = /^image\//.test(file.type);
  if(file.size > NOTE_MAX_UPLOAD){
    st.className = 'fstatus bad';
    st.textContent = '⚠ ' + size + ' is over the 50 MB limit. Share it as a Drive link instead.';
  } else if(isImg){
    st.className = 'fstatus';
    st.textContent = '✓ Ready — ' + size + ' image, compressed to a small preview before upload';
  } else if(file.size > NOTE_INLINE_MAX && !(typeof SB_BUCKET !== 'undefined' && SB_BUCKET)){
    st.className = 'fstatus bad';
    st.textContent = '⚠ ' + size + ' is too big to store in the database (2 MB limit). Put it on Google Drive and paste the link below.';
  } else {
    st.className = 'fstatus';
    st.textContent = '✓ Ready — ' + file.name + ' (' + size + ') will be attached';
  }
}
window.noteFileChosen = noteFileChosen;

// Shrink an image before it is stored: max 1400px on the long side, JPEG 0.78
function compressImageFile(file, cb){
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    try{
      const MAX = 1400;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale);
      cv.height = Math.round(img.height * scale);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cb(cv.toDataURL('image/jpeg', 0.78));
    }catch(e){ cb(null); }
  };
  img.onerror = () => { URL.revokeObjectURL(url); cb(null); };
  img.src = url;
}
window.compressImageFile = compressImageFile;

async function submitNote(){
  if(!_checkPostRateLimit()) return;
  if(!validateFields(['nm-title'])) return;

  const title = (document.getElementById('nm-title').value || '').trim();
  const subj  = (document.getElementById('nm-subj').value || '').trim();
  const sem   = (document.getElementById('nm-sem').value || '').trim();
  const type  = (document.getElementById('nm-type').value || 'Notes').trim();
  const link  = (document.getElementById('nm-link').value || '').trim();
  const fi    = document.getElementById('nm-file');
  const file  = fi.files && fi.files[0];
  const st    = document.getElementById('nm-file-status');
  const btn   = document.getElementById('nm-submit');

  if(!title){ toast('Give the resource a title','err'); return; }
  if(link && !/^https?:\/\/\S+$/i.test(link)){ toast('That link should start with https://','err'); return; }
  if(!link && file && file.size > NOTE_MAX_UPLOAD){ toast('Over the 50 MB limit — share it as a Drive link','err'); return; }
  const isImage = file && /^image\//.test(file.type);
  if(!link && file && !isImage && file.size > NOTE_INLINE_MAX && !SB_BUCKET){
    toast('That file is too big for the database — paste a Drive link instead','err'); return;
  }
  if(!link && !file && !(await cnConfirm('Share this as a post without a file or a link?','No file attached','📄'))) return;

  const busy = (label) => { if(btn){ btn.disabled = true; btn.textContent = label; } };
  const done = () => { if(btn){ btn.disabled = false; btn.textContent = 'Share +25 XP'; } };

  const publish = (fileName, fileData, fileUrl) => {
    S.push('posts', {
      id: genId('p'), uid: CU.id, type: 'notes', title,
      body: 'Sharing ' + type + (subj ? ' for ' + subj : '') + (sem ? ' (' + sem + ')' : ''),
      tags: [subj, sem].filter(Boolean).map(t => t.split(' ')[0]),
      time: Date.now(), likes: [], comments: [],
      subject: subj, sem, noteType: type,
      fileName, fileData: fileData || null, fileUrl: fileUrl || null
    });
    giveXp(XP.NOTE, 'Resource shared');
    closeModal();
    const t = document.getElementById('nm-title'); if(t) t.value = '';
    const l = document.getElementById('nm-link'); if(l) l.value = '';
    const sb = document.getElementById('nm-file-sub'); if(sb) sb.textContent = 'Nothing selected yet';
    if(st){ st.hidden = true; st.className = 'fstatus'; }
    const drop = document.getElementById('nm-drop'); if(drop) drop.classList.remove('has');
    if(fi) fi.value = '';
    done();
    renderNotes(); renderFeed(); renderFeedStats();
    toast(fileUrl ? 'Resource shared with its link ✓' : 'Resource published ✓', 'xp');
  };

  if(link){ publish(title.replace(/\s+/g, '_').slice(0, 40) + ' (link)', null, link); return; }

  if(file){
    if(st){ st.hidden = false; st.className = 'fstatus work'; st.textContent = 'Preparing ' + file.name + '…'; }
    busy('Uploading…');

    // images are shrunk first — a 20 MB photo becomes a few hundred KB
    const finish = (fileName, dataUrl) => {
      if(st){ st.className = 'fstatus'; st.textContent = '✓ Attached — publishing…'; }
      publish(fileName, dataUrl, null);
    };

    if(isImage){
      compressImageFile(file, dataUrl => {
        if(dataUrl){ finish(file.name, dataUrl); return; }
        // compression failed → fall back to the raw file if it fits
        if(file.size <= NOTE_INLINE_MAX){
          const r = new FileReader();
          r.onload = e => finish(file.name, e.target.result);
          r.onerror = () => { done(); toast('Could not read that file','err'); };
          r.readAsDataURL(file);
        } else { done(); toast('Could not compress that image — try a smaller one','err'); }
      });
      return;
    }

    // documents: keep small ones inline, push bigger ones to Storage
    if(file.size <= NOTE_INLINE_MAX){
      const reader = new FileReader();
      reader.onload = e => finish(file.name, e.target.result);
      reader.onerror = () => { done(); toast('File read error','err'); };
      reader.readAsDataURL(file);
      return;
    }
    uploadToBucket('notes', file, (file.name.split('.').pop() || 'bin')).then(url => {
      if(url) publish(file.name, null, url);
      else { done(); toast('Upload failed — share it as a Drive link instead','err'); }
    });
    return;
  }

  publish(title.replace(/\s+/g, '_') + '.pdf', null, null);
}

// emoji per category, used on listing cards
const CAT_EMOJI = { Books:'📖', Electronics:'⚡', 'Lab Equipment':'🧪', Sports:'🏀', Stationery:'✏️' };

function renderMarketChips(){
  const box = document.getElementById('mkt-cat-chips');
  if(!box) return;
  const items = (S.get('posts')||[]).filter(p=>p.type==='market');
  const cats = [...new Set(items.map(p=>p.cat).filter(Boolean))].sort();
  const active = F['mkt-filter'] || 'all';
  const catChip = c => `<button class="chip ${active===c?'on':''}" data-tab-group="mkt-filter" data-tab-value="${esc(c)}">${esc(c)}</button>`;
  box.innerHTML = `<button class="chip ${active==='all'?'on':''}" data-tab-group="mkt-filter" data-tab-value="all">All categories</button>` +
    cats.map(catChip).join('');
  // suggestions for the listing dialog
  const dl = document.getElementById('dl-item-cats');
  if(dl) dl.innerHTML = (cats.length ? cats : ['Books','Electronics','Lab Equipment','Sports','Stationery'])
    .map(c => `<option>${esc(c)}</option>`).join('');
}
window.renderMarketChips = renderMarketChips;

function renderDoubtChips(){
  const box = document.getElementById('doubt-subj-chips');
  if(!box) return;
  const doubts = (S.get('posts')||[]).filter(p=>p.type==='doubts');
  const subs = [...new Set(doubts.map(p=>p.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).slice(0,14);
  const active = F['doubt-subj'] || 'all';
  const chip = v => `<button class="chip ${active===v?'on':''}" data-tab-group="doubt-subj" data-tab-value="${esc(v)}">${esc(v)}</button>`;
  box.innerHTML = `<button class="chip ${active==='all'?'on':''}" data-tab-group="doubt-subj" data-tab-value="all">All subjects</button>` +
    subs.map(chip).join('');
  // suggestions for the ask-a-doubt and share-a-resource dialogs
  ['dl-subjects','dl-subjects-2'].forEach(id=>{
    const dl = document.getElementById(id);
    if(dl) dl.innerHTML = subs.map(v => `<option>${esc(v)}</option>`).join('');
  });
}
window.renderDoubtChips = renderDoubtChips;

function renderMarket(){
  try{ renderMarketChips(); }catch(e){}
  const mktFilter=F['mkt-filter']||'all';
  const allMarket=(S.get('posts')||[]).filter(p=>p.type==='market');
  // "available" and "mine" are real filters — they used to fall through to an
  // empty list because nothing has cat === 'available'
  const posts=allMarket.filter(p=>{
    if(mktFilter==='all') return true;
    if(mktFilter==='available') return p.status==='available';
    if(mktFilter==='mine') return p.uid===CU.id;
    if(mktFilter==='giveaway') return p.listingType==='giveaway';
    return p.cat===mktFilter;
  }).sort((a,b)=>b.time-a.time);
  const mktFilterLabel = {'all':'items','available':'available items','mine':'your items','giveaway':'giveaways'}[mktFilter] || (mktFilter+' items').toLowerCase();
  _diffRender(document.getElementById('mkt-grid'), posts.length?posts.map(p=>{
    const u=getUser(p.uid); if(!u) return '';
    const avail=p.status==='available';
    const canDel=p.uid===CU.id||CU.role==='admin';
    return `<div class="ic">
      <div class="ic-img"><span style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;animation:floatEmpty 3.2s ease-in-out infinite">${p.emoji||CAT_EMOJI[p.cat]||'📦'}</span><span class="ic-st ${avail?'st-av':'st-ln'}">${avail?'✓ Available':'Lent Out'}</span></div>
      <div class="ic-body">
        <div style="font-size:13.5px;font-weight:700;margin-bottom:3px">${esc(p.itemName||p.title)}</div>
        <div style="font-size:11px;color:var(--t3);display:flex;align-items:center;gap:4px;margin-bottom:7px">${avEl(u,16,7)}<span onclick="nameClick('${u.id}')" style="cursor:pointer;transition:color .15s" onmouseover="this.style.color='var(--acc)'" onmouseout="this.style.color='var(--t3)'">${esc(u.name)}</span></div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">
          <span class="tag tb">${esc(p.cond)}</span><span class="tag to">↩ ${esc(p.retIn)}</span>
          ${p.listingType==='sell'?`<span class="tag" style="background:rgba(var(--gold-rgb),.15);color:var(--gold);border:1px solid rgba(var(--gold-rgb),.3)">🏷️ ${esc(p.price||'For Sale')}</span>`:p.listingType==='rent'?`<span class="tag" style="background:rgba(var(--grn-rgb),.12);color:var(--grn);border:1px solid rgba(var(--grn-rgb),.25)">💰 ${esc(p.price||'Rent')}</span>`:''}
        </div>
        ${p.loc?`<div style="font-size:11px;color:var(--t3);margin-bottom:8px">📍 ${esc(p.loc)}</div>`:''}
        ${avail&&p.uid!==CU.id
          ?`<button class="btn pri" style="width:100%;justify-content:center" onclick="openBorrow('${p.id}')">Request to Borrow</button>`
          :p.uid===CU.id
          ?`<button class="btn sec" style="width:100%;justify-content:center" onclick="toggleItemStatus('${p.id}',this)">${avail?'Mark as Lent':'Mark as Available'}</button>`
          :`<button class="btn" style="width:100%;justify-content:center;color:var(--t3)">Currently Unavailable</button>`
        }
        ${canDel?`<button class="btn red" style="width:100%;justify-content:center;margin-top:5px" onclick="delPost('${p.id}')">🗑 Remove</button>`:''}
      </div>
    </div>`;
  }).join(''):(window.richEmptyState?richEmptyState('market'):(function(){var msg='No '+(mktFilterLabel||'items')+' listed yet'+(mktFilter!=='all'?' in this category':'')+'.';return '<div class="empty" style="grid-column:1/-1"><div class="empty-ico">🛍️</div><p>'+msg+'</p><button class="btn pri" style="margin-top:12px" onclick="openModal(\u0027modal-item\u0027)">+ List an Item</button></div>';}())));
}

function toggleItemStatus(pid, btn){
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  posts[i].status=posts[i].status==='available'?'lent':'available';
  S.save('posts',posts[i]);
  btn.textContent=posts[i].status==='available'?'Mark as Lent':'Mark as Available';
  toast('Status updated!');
  if(posts[i].status==='available') notifyWishlisters(pid);
  renderMarket();
}

function submitItem(){
  if(!_checkPostRateLimit()) return;
  if(!validateFields(['im-name'])) return;
  const name=document.getElementById('im-name').value.trim();
  const cat =document.getElementById('im-cat').value;
  const type=document.getElementById('im-type').value;
  const ret =document.getElementById('im-ret').value;
  const cond=document.getElementById('im-cond').value;
  const loc =document.getElementById('im-loc').value.trim();
  const desc=document.getElementById('im-desc').value.trim();
  const price=type!=='lend'?(document.getElementById('im-price').value||'').trim():'';
  if(!name){ toast('Enter item name','err'); return; }
  if(type!=='lend'&&!price){ toast('Enter a price','err'); return; }
  // Prevent duplicate: same user, same item name, same type, within last 5 minutes
  const recentDup=(S.get('posts')||[]).find(p=>p.uid===CU.id&&p.type==='market'&&
    p.itemName&&p.itemName.toLowerCase()===name.toLowerCase()&&
    p.listingType===type&&(Date.now()-p.time)<MS_5MIN);
  if(recentDup){ toast('You just listed this item. Wait a moment before listing again.','err'); return; }
  S.push('posts',{ id:genId('p'), uid:CU.id, type:'market', title:name, body:desc||name, tags:[cat], time:Date.now(), likes:[], comments:[], itemName:name, cat, cond, retIn:ret, loc, status:'available', emoji:CAT_EMOJI[cat]||'📦', listingType:type, price:price?'₹'+price:'' });
  giveXp(XP.ITEM,'Item listed');
  closeModal();
  document.getElementById('im-name').value=''; document.getElementById('im-desc').value='';
  document.getElementById('im-price').value=''; document.getElementById('im-price-wrap').style.display='none';
  document.getElementById('im-type').value='lend';
  renderMarket(); renderFeed(); renderFeedStats();
}

function openBorrow(pid){
  if(guestGuard()) return;
  pendingBorrowId=pid;
  const p=(S.get('posts')||[]).find(x=>x.id===pid); if(!p) return;
  const owner=getUser(p.uid);
  document.getElementById('borrow-preview').innerHTML=`<strong style="font-size:14px">${esc(p.itemName||p.title)}</strong><br><span style="color:var(--t3);font-size:11.5px">Listed by ${esc(owner?.name)} · ${esc(p.cond)} · Return in ${esc(p.retIn)}</span>`;
  document.getElementById('borrow-msg').value='';
  _openModal('modal-borrow');
}

// ── DOUBTS ──
function renderDoubts(){
  try{ renderDoubtChips(); }catch(e){}
  // opening the view clears the "new answer" badge on your own doubts
  (S.get('posts')||[]).forEach(p=>{
    if(p && p.type==='doubts' && p.uid===CU.id && Array.isArray(p.answers) &&
       (p.seenAnswers||0) !== p.answers.length){
      p.seenAnswers = p.answers.length;
      S.save('posts', p);
    }
  });
  if(typeof refreshBadges === 'function') setTimeout(refreshBadges, 60);
  let posts=(S.get('posts')||[]).filter(p=>p.type==='doubts');
  const f=F['doubt-filter'];
  const subj=F['doubt-subj']||'all';
  if(f==='open')   posts=posts.filter(p=>!p.solved);
  else if(f==='solved') posts=posts.filter(p=>p.solved);
  else if(f==='mine')   posts=posts.filter(p=>p.uid===CU.id);
  if(subj!=='all'){
    const want=String(subj).trim().toLowerCase();
    posts=posts.filter(p=>String(p.subject||'').trim().toLowerCase()===want
      || (p.tags||[]).some(t=>String(t).trim().toLowerCase()===want));
  }
  posts.sort((a,b)=>b.time-a.time);

  const doubtSubjLabel = subj === 'all' ? '' : ` for ${subj}`;
  _diffRender(document.getElementById('doubts-list'), posts.length?posts.map(p=>{
    // Use a fallback user object when the poster isn't found (e.g. not yet synced, or anonymous post)
    const u=getUser(p.uid) || (p._anon ? {id:p.uid,name:'🥷 Anonymous',dept:'',av:'?',color:'#888',avatar:null} : {id:p.uid,name:p.anonName||'Unknown User',dept:'',av:'?',color:'#888',avatar:null});
    const urgTag=p.urgency==='urgent'?'<span class="tag tr">🔥 Urgent</span>':p.urgency==='exam'?'<span class="tag tr">😱 Exam!</span>':'';
    const canDel=p.uid===CU.id||CU.role==='admin';

    const answers=(p.answers||[]).length?`<div style="margin-top:11px;border-top:1px solid var(--border);padding-top:11px">
      <div style="font-size:11px;font-weight:700;color:var(--t3);margin-bottom:8px;text-transform:uppercase;letter-spacing:.5px">${(p.answers||[]).length} Answer${(p.answers||[]).length!==1?'s':''}</div>
      ${p.answers.map(a=>{
        const au=getUser(a.uid)||{id:a.uid,name:'Unknown User',dept:'',av:'?',color:'#666',avatar:null};
        const isBest = p.solved && p.bestAns && String(a.time)===String(p.bestAns);
        const canDelAns=CU.role==='admin'||a.uid===CU.id;
        return `<div style="display:flex;gap:8px;margin-bottom:9px">
          ${avEl(au,26,9)}
          <div style="flex:1;background:${isBest?'rgba(var(--grn-rgb),.1)':'var(--bg2)'};border-radius:var(--rs);padding:9px;border:1px solid ${isBest?'rgba(var(--grn-rgb),.3)':'transparent'}">
            <div style="font-size:12px;font-weight:700;margin-bottom:3px"><span onclick="nameClick('${au.id}')" style="cursor:pointer;transition:color .15s" onmouseover="this.style.color='var(--acc)'" onmouseout="this.style.color=''">${esc(au.name)}</span><span class="vb">✓</span>${isBest?'<span style="margin-left:6px;font-size:10px;background:rgba(var(--grn-rgb),.2);color:#6ee7b7;padding:2px 7px;border-radius:99px">🏆 Best</span>':''}</div>
            <div style="font-size:13px;line-height:1.6;color:var(--t2)">${esc(a.body)}</div>
            <div style="margin-top:5px;display:flex;gap:5px;align-items:center;flex-wrap:wrap">
              <button class="btn sm" onclick="likeAns('${p.id}','${a.time}',this)">👍 ${(a.likes||[]).length}</button>
              ${p.uid===CU.id&&!p.solved?`<button class="btn sm" style="border-color:var(--grn);color:var(--grn)" onclick="markBest('${p.id}','${a.time}')">✓ Best</button>`:''}
              ${canDelAns?`<button class="btn sm red" onclick="delAnswer('${p.id}','${a.time}')">🗑</button>`:''}
              <span style="font-size:10px;color:var(--t3);font-family:'Inter',system-ui,sans-serif;margin-left:auto">${ago(a.time)}</span>
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>`:'';

    return `<div class="card">
      <div style="display:flex;gap:11px">
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;padding-top:2px">
          <button class="btn sm" style="padding:3px 7px;${(p.votedBy||{})[CU.id]===1?'color:var(--grn);border-color:var(--grn)':''}" onclick="voteD('${p.id}',1)">▲</button>
          <span id="dv-${p.id}" style="font-size:13px;font-weight:800;font-family:'Inter',system-ui,sans-serif;color:${(p.votes||0)>0?'var(--grn)':(p.votes||0)<0?'#ef4444':'var(--t1)'}">${p.votes||0}</span>
          <button class="btn sm" style="padding:3px 7px;${(p.votedBy||{})[CU.id]===-1?'color:#ef4444;border-color:#ef4444':''}" onclick="voteD('${p.id}',-1)">▼</button>
        </div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:7px;flex-wrap:wrap">
            ${avEl(u,24,9)}<span onclick="nameClick('${u.id}')" style="font-size:12.5px;font-weight:600;cursor:pointer;transition:color .15s" onmouseover="this.style.color='var(--acc)'" onmouseout="this.style.color=''">${esc(u.name)}</span>
            <span style="font-size:10.5px;color:var(--t3)">${ago(p.time)}</span>
            ${urgTag}<span class="tag ${p.solved?'tg':'to'}">${p.solved?'✓ Solved':'Open'}</span>
            <span class="tag tb" style="margin-left:auto">${esc(p.subject)}</span>
          </div>
          <div role="heading" aria-level="3" style="font-size:14.5px;font-weight:700;margin-bottom:4px">${esc(p.title)}</div>
          <div style="font-size:13px;line-height:1.6;color:var(--t2)">${renderMd(p.body)}</div>
          <div style="display:flex;gap:5px;margin-top:9px;flex-wrap:wrap;align-items:center">
            ${(p.tags||[]).map(t=>`<span class="tag tp">${esc(t)}</span>`).join('')}
            ${isStale(p)?'<span class="tag" style="background:rgba(100,100,100,.15);color:var(--t3);border:1px solid rgba(100,100,100,.3)">🕰️ Stale</span>':''}
            <div style="margin-left:auto;display:flex;gap:5px">
              <button class="btn sec sm" onclick="openAnswer('${p.id}')">✏️ Answer</button>
              ${!p.solved&&p.uid===CU.id?`<button class="btn sm" style="border-color:var(--grn);color:var(--grn)" onclick="markSolved('${p.id}')">✓ Solved</button>`:''}
              <button class="btn sm" onclick="openReport('${p.id}')">⚑</button>
              ${canDel?`<button class="btn sm red" onclick="delPost('${p.id}')">🗑</button>`:''}
        ${p.uid===CU.id?`<button class="btn sm sec" onclick="editPost('${p.id}')">✏️</button>`:''}
            </div>
          </div>
          ${answers}
          ${(()=>{const rel=getRelatedDoubts(p);return rel.length?`<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border)"><div style="font-size:10.5px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">🔗 Related Doubts</div><div style="display:flex;flex-direction:column;gap:5px">${rel.map(r=>`<div onclick="document.getElementById('dv-${r.id}')?.closest('.card')?.scrollIntoView({behavior:'smooth'})" style="display:flex;align-items:center;gap:6px;padding:5px 9px;background:var(--bg2);border-radius:var(--rs);cursor:pointer;font-size:12.5px"><span class="tag ${r.solved?'tg':'to'}" style="font-size:10px;padding:1px 5px">${r.solved?'✓':'Open'}</span>${esc(r.title.slice(0,65))}${r.title.length>65?'…':''}</div>`).join('')}</div></div>`:'';})()}
        </div>
      </div>
    </div>`;
  }).join(''):(window.richEmptyState?richEmptyState('doubts'):`<div class="empty"><div class="empty-ico">💡</div><p>No doubts${doubtSubjLabel} yet. Ask one!</p><button class="btn pri" style="margin-top:12px" onclick="openModal('modal-doubt')">+ Ask a Doubt</button></div>`));
  refreshBadges();
}

function voteD(pid, dir){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  // No self-voting
  if(posts[i].uid===CU.id){ toast('You cannot vote on your own doubt','err'); return; }
  // Per-user vote tracking (toggle: clicking same direction removes vote)
  if(!posts[i].votedBy) posts[i].votedBy={};
  const prev=posts[i].votedBy[CU.id]||0;
  if(prev===dir){
    // Same direction clicked again — remove vote
    posts[i].votes=(posts[i].votes||0)-dir;
    delete posts[i].votedBy[CU.id];
  } else {
    // New vote or direction change
    posts[i].votes=(posts[i].votes||0)-prev+dir;
    posts[i].votedBy[CU.id]=dir;
  }
  S.save('posts',posts[i]);
  const el=document.getElementById('dv-'+pid);
  if(el){
    el.textContent=posts[i].votes;
    el.style.color=posts[i].votes>0?'var(--grn)':posts[i].votes<0?'#ef4444':'var(--t1)';
  }
  // Update button states
  const card=el?el.closest('.card'):null;
  if(card){
    const [upBtn,,downBtn]=card.querySelectorAll('[onclick^="voteD"]');
    if(upBtn) upBtn.style.color=posts[i].votedBy[CU.id]===1?'var(--grn)':'';
    if(downBtn) downBtn.style.color=posts[i].votedBy[CU.id]===-1?'#ef4444':'';
  }
}

function likeAns(pid, atime, btn){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  const ai=posts[i].answers.findIndex(a=>String(a.time)===String(atime)); if(ai<0) return;
  const likes=posts[i].answers[ai].likes||[];
  const li=likes.indexOf(CU.id);
  if(li>=0) likes.splice(li,1); else likes.push(CU.id);
  posts[i].answers[ai].likes=likes;
  S.save('posts',posts[i]);
  btn.textContent='👍 '+likes.length;
}

function markBest(pid, atime){
  if(guestGuard()) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  // Prevent double-awarding if already marked best
  if(posts[i].bestAns && posts[i].solved){ toast('Best answer already marked','err'); return; }
  const ans=posts[i].answers.find(a=>String(a.time)===String(atime));
  posts[i].solved=true;
  posts[i].bestAns=String(atime);
  S.save('posts',posts[i]);
  if(ans){
    const users=S.get('users')||[];
    const oi=users.findIndex(u=>u.id===ans.uid);
    if(oi>=0){ users[oi].xp=(users[oi].xp||0)+XP.BEST; users[oi].weeklyXp=(users[oi].weeklyXp||0)+XP.BEST; S.save('users',users[oi]); }
    pushNotif(ans.uid,'🏆','#fff3e8',`Your answer was marked Best! +${XP.BEST} XP`);
  }
  toast('Best answer marked! +'+XP.BEST+' XP awarded','xp');
  renderDoubts();
}

function markSolved(pid){
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  posts[i].solved=true; S.save('posts',posts[i]);
  renderDoubts(); renderFeed();
  toast('Marked as solved ✓');
}

async function delAnswer(pid, atime){
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  const ans=posts[i].answers.find(a=>String(a.time)===String(atime));
  const isOwn=ans&&ans.uid===CU.id;
  if(!(await cnConfirm(isOwn?'Delete your answer?':'Admin: Remove this answer?', 'Delete Answer', '🗑️'))) return;
  posts[i].answers=(posts[i].answers||[]).filter(a=>String(a.time)!==String(atime));
  S.save('posts',posts[i]);
  if(ans&&!isOwn) pushNotif(ans.uid,'⚠️','#ffe8e4','Admin removed one of your answers.');
  toast('Answer removed'); renderDoubts();
}

function openAnswer(pid){
  if(guestGuard()) return;
  pendingDoubtId=pid;
  const p=(S.get('posts')||[]).find(x=>x.id===pid); if(!p) return;
  document.getElementById('ans-preview').innerHTML=`<strong>${esc(p.title)}</strong><br><span style="color:var(--t3)">${esc(p.body.slice(0,120))}${p.body.length>120?'…':''}</span>`;
  document.getElementById('ans-body').value='';
  _openModal('modal-answer');
}

function submitAnswer(){
  const body=document.getElementById('ans-body').value.trim();
  if(!body){ toast('Write your answer first','err'); return; }
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pendingDoubtId); if(i<0) return;
  if(!posts[i].answers) posts[i].answers=[];
  posts[i].answers.push({ uid:CU.id, body, time:Date.now(), likes:[] });
  S.save('posts',posts[i]);
  giveXp(XP.ANSWER,'Answer posted');
  if(posts[i].uid!==CU.id) pushNotif(posts[i].uid,'💬','#e8f0ff',`<strong>${esc(CU.name)}</strong> answered: ${esc(posts[i].title)}`);
  closeModal();
  renderDoubts();
}

function submitDoubt(){
  if(!_checkPostRateLimit()) return;
  if(!validateFields(['dm-title','dm-body'])) return;
  const title=document.getElementById('dm-title').value.trim();
  const body =document.getElementById('dm-body').value.trim();
  const subj =document.getElementById('dm-subj').value;
  const urg  =document.getElementById('dm-urg').value;
  const tags =document.getElementById('dm-tags').value.split(',').map(t=>t.trim()).filter(Boolean);
  if(!title){ toast('Enter a question title','err'); return; }
  if(!body){  toast('Add a description','err'); return; }
  const cleanTags=[subj,...tags].map(t=>String(t||'').trim()).filter(Boolean);
  S.push('posts',{ id:genId('p'), uid:CU.id, type:'doubts', title, body, tags:cleanTags, time:Date.now(), likes:[], comments:[], subject:(subj||'').trim(), urgency:urg, solved:false, answers:[], votes:0 });
  giveXp(XP.DOUBT,'Doubt posted');
  closeModal();
  ['dm-title','dm-body','dm-tags'].forEach(id=>document.getElementById(id).value='');
  renderDoubts(); renderFeed();
}

// ── CHAT ──
async function clearChatMessages(cid, e){
  if(e) e.stopPropagation();
  if(!(await cnConfirm('Clear all messages in this conversation? The conversation will remain.', 'Clear Messages', '🧹'))) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid); if(!c) return;
  c.messages=[];
  S.save('chats',c); // persists to Supabase via S.save
  toast('Messages cleared','info');
  renderChat();
  if(activeChat===cid) renderChatMsgs();
}

async function deleteChat(cid, e){
  if(e){ e.stopPropagation(); }
  if(!(await cnConfirm('Delete this conversation? This will remove it from your chat list.', 'Delete Conversation', '🗑️'))) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid); if(!c) return;
  // everyone — admins included — only leaves their own side of a conversation
  c.between=c.between.filter(id=>id!==CU.id);
  if(c.between.length===0){
    S.del('chats', cid);
  } else {
    S.save('chats',c);
  }
  if(activeChat===cid){ activeChat=null; }
  toast('Conversation deleted','info');
  renderChat();
  document.getElementById('chat-hdr').innerHTML='<span style="color:var(--t3)">Select a conversation</span>';
  document.getElementById('chat-msgs').innerHTML='<div style="padding:40px;text-align:center;color:var(--t3);font-size:13px">Select a conversation to start chatting</div>';
}

function renderChat(){
  // If search is active, don't overwrite search results
  if (_chatSearchActive) return;
  // Clear any active search state so we always show the full list
  const searchInput = document.getElementById('chat-search');
  if(searchInput && searchInput.value && document.activeElement !== searchInput) {
    searchInput.value = '';
  }
  const allChats=S.get('chats')||[];
  // everyone — admins included — sees only their own conversations
  const chats=allChats.filter(c=>Array.isArray(c.between)&&c.between.includes(CU.id));
  const el=document.getElementById('chat-list');
  if(!chats.length){ el.innerHTML='<div style="padding:40px 20px;text-align:center"><div style="font-size:42px;margin-bottom:12px">💬</div><div style="font-size:14px;font-weight:700;margin-bottom:6px">No conversations yet</div><div style="font-size:12.5px;color:var(--t3)">Request to borrow an item to start a chat!</div></div>'; return; }
  el.innerHTML=chats.map(c=>{
    const othId=c.between.find(id=>id!==CU.id);
    const oth=getUser(othId); if(!oth) return '';
    const msgs = Array.isArray(c.messages) ? c.messages : [];
    const last=msgs[msgs.length-1];
    const adminLabel='';
    const unread=msgs.some(m=>m.from!==CU.id&&(!m.seenBy||!m.seenBy.includes(CU.id)));
    return `<div class="ci ${activeChat===c.id?'on':''}" onclick="selectChat('${c.id}')" style="position:relative">
      ${avEl(oth,34,12)}
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:${unread?'700':'600'}">${esc(oth.name)}${unread?'<span style="display:inline-block;width:7px;height:7px;background:var(--acc);border-radius:50%;margin-left:6px;vertical-align:middle"></span>':''}</div>
        ${adminLabel}
        <div style="font-size:11.5px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last?(last.imageData?'📎 Image':esc((last.text||'').slice(0,38))):'…'}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">
        <div style="font-size:10px;color:var(--t3);font-family:'Inter',system-ui,sans-serif">${last?ago(last.time):''}</div>
        <div style="display:flex;gap:3px">
          <button class="btn sm" style="padding:2px 5px;font-size:10px;line-height:1.4;opacity:.6" onclick="clearChatMessages('${c.id}',event)" title="Clear messages">🧹</button>
          <button class="btn sm red" style="padding:2px 6px;font-size:10px;line-height:1.4;opacity:.7" onclick="deleteChat('${c.id}',event)" title="Delete conversation">🗑</button>
        </div>
      </div>
    </div>`;
  }).join('');
  if(activeChat) renderChatMsgs();
}

function selectChat(cid){
  activeChat=cid;
  // Clear any pending reply to prevent it going to the wrong chat
  if(pendingReply) cancelReply();
  // Mobile: show message pane
  const grid=document.getElementById('chat-grid');
  if(grid) grid.classList.add('msg-open');
  // Mark all incoming messages in this chat as seen
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid);
  if(c){
    let changed=false;
    c.messages.forEach(m=>{
      if(m.from!==CU.id){
        if(!m.seenBy) m.seenBy=[];
        if(!m.seenBy.includes(CU.id)){ m.seenBy.push(CU.id); changed=true; }
      }
    });
    if(changed) S.save('chats',c);
  }
  renderChat();
  if(!c) return;
  const othId=c.between.find(id=>id!==CU.id);
  const oth=getUser(othId);
  const joinedStr=oth&&oth.joined?'Member since '+new Date(oth.joined).toLocaleDateString('en-IN',{month:'short',year:'numeric'}):'';
  document.getElementById('chat-hdr').innerHTML=oth
    ?`<button class="chat-back-btn" onclick="closeChatMobile()">← Back</button>
      ${avEl(oth,34,12)}<div><div style="font-size:13.5px;font-weight:600">${esc(oth.name)}<span class="vb">✓</span></div><div style="font-size:11px;color:var(--t3)">${esc(oth.dept)} · ${esc(oth.year)}</div></div>
      <span style="margin-left:auto;color:var(--grn);font-size:11px">● Online</span>`
    :'<span style="color:var(--t3)">Conversation</span>';
  renderChatMsgs();
  refreshBadges();
}

function closeChatMobile(){
  activeChat=null;
  const grid=document.getElementById('chat-grid');
  if(grid) grid.classList.remove('msg-open');
  document.getElementById('chat-hdr').innerHTML='<span style="color:var(--t3);font-size:13px">Select a conversation</span>';
  document.getElementById('chat-msgs').innerHTML='<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:var(--t3);gap:10px;padding:40px"><div style="font-size:44px">💬</div><div style="font-size:14px;font-weight:600">Select a conversation</div><div style="font-size:12px;text-align:center">Choose from the left or start a new chat</div></div>';
}

function renderChatMsgs(){
  if(!activeChat) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===activeChat); if(!c) return;
  // Mark all incoming messages as seen since chat is open
  if(!c || !c.messages) return;
  let changed=false;
  c.messages.forEach(m=>{
    if(m.from!==CU.id){ if(!m.seenBy)m.seenBy=[]; if(!m.seenBy.includes(CU.id)){m.seenBy.push(CU.id);changed=true;} }
  });
  if(changed){ S.save('chats',c); refreshBadges(); }
  const el=document.getElementById('chat-msgs');
  el.innerHTML=c.messages.map((m,i)=>{
    const seen=m.from===CU.id&&i===c.messages.length-1&&(m.seenBy||[]).some(uid=>uid!==CU.id);
    const isOut=m.from===CU.id;
    const msgContent=m.imageData
      ? `<img class="msg-img" src="${m.imageData}" alt="Image" loading="lazy" decoding="async" onclick="openLightbox(this.src)">`
      : renderMd(m.text||'');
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
}

// ── Typing indicator ──
let _typingTimer=null;
function onChatInput(){
  if(!activeChat) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===activeChat); if(!c) return;
  c.typingUid=CU.id; c.typingTs=Date.now();
  S.save('chats',c);
  clearTimeout(_typingTimer);
  _typingTimer=setTimeout(()=>{
    const c2=(S.get('chats')||[]).find(x=>x.id===activeChat); if(!c2) return;
    delete c2.typingUid; delete c2.typingTs;
    S.save('chats',c2);
  },2500);
}

function checkTyping(){
  if(!activeChat) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===activeChat); if(!c) return;
  const bar=document.getElementById('typing-bar');
  const nameEl=document.getElementById('typing-name');
  if(c.typingUid&&c.typingUid!==CU.id&&c.typingTs&&(Date.now()-c.typingTs)<3000){
    const typer=getUser(c.typingUid);
    if(typer){ nameEl.textContent=typer.name.split(' ')[0]+' is typing…'; bar.style.display='flex'; return; }
  }
  bar.style.display='none';
}

// ── Send image in chat ──
function sendImageMsg(input){
  if(guestGuard()) return;
  const file=input.files&&input.files[0]; if(!file) return;
  if(file.size>MB5){ toast('Image too large. Max 5MB.','err'); return; }
  if(!activeChat){ toast('Select a conversation first','err'); return; }
  const reader=new FileReader();
  reader.onload=e=>{
    const chats=S.get('chats')||[];
    const c=chats.find(x=>x.id===activeChat); if(!c) return;
    c.messages = c.messages || [];
    c.messages.push({from:CU.id,imageData:e.target.result,time:Date.now()});
    S.save('chats',c);
    const othId=c.between.find(id=>id!==CU.id);
    if(othId) pushNotif(othId,'🖼️','#e8f0ff',`<strong>${esc(CU.name)}</strong> sent you an image`);
    input.value='';
    renderChatMsgs(); renderChat();
  };
  reader.readAsDataURL(file);
}

// ── Open new chat compose (search-based) ──
function openNewChatSearch(){
  if(guestGuard()) return;
  const input = document.getElementById('chat-search');
  if(!input) return;
  // Navigate to chat view first if not already there
  const chatView = document.getElementById('view-chat');
  if(chatView && !chatView.classList.contains('on')) {
    const chatNav = document.getElementById('ni-chat');
    goView('chat', chatNav);
  }
  // Small timeout to let the view transition complete before focusing
  setTimeout(function() {
    const inp = document.getElementById('chat-search');
    if(inp) { inp.value = ''; inp.focus(); handleChatSearch(''); }
  }, 80);
}

function _sendMsg(toUid, text){
  if(!CU) return;
  const chats=S.get('chats')||[];
  // Find existing 1-on-1 chat between these two users (order-independent, non-group)
  let c=chats.find(x=>
    !x.isGroup &&
    Array.isArray(x.between) &&
    x.between.length===2 &&
    x.between.includes(CU.id) &&
    x.between.includes(toUid)
  );
  if(!c){ c={id:genId('c'),between:[CU.id,toUid],messages:[]}; chats.push(c); }
  c.messages.push({from:CU.id,text,time:Date.now()});
  S.save('chats',c);
  activeChat=c.id;
}

// ── POST COMMENTS ──
function toggleComments(pid){
  const el=document.getElementById('comments-'+pid);
  if(!el) return;
  const open=el.style.display==='block';
  el.style.display=open?'none':'block';
  if(!open) renderComments(pid);
}
function renderComments(pid){
  const el=document.getElementById('comments-'+pid); if(!el) return;
  const posts=S.get('posts')||[];
  const p=posts.find(x=>x.id===pid); if(!p) return;
  const comments=p.comments||[];
  el.innerHTML=`
    <div style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px">
      ${comments.map((c,ci)=>{
        const cu=getUser(c.uid); if(!cu) return '';
        const canDel=c.uid===CU.id||CU.role==='admin';
        return `<div style="display:flex;gap:8px;margin-bottom:8px;align-items:flex-start">
          ${avEl(cu,26,9,true)}
          <div style="flex:1;background:var(--bg2);border-radius:var(--rs);padding:7px 10px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
              <span style="font-size:12px;font-weight:700;cursor:pointer" onclick="nameClick('${cu.id}')">${esc(cu.name)}</span>
              <div style="display:flex;align-items:center;gap:5px">
                <span style="font-size:10px;color:var(--t3)">${ago(c.time)}</span>
                ${canDel?`<button class="btn sm red" style="padding:1px 6px;font-size:10px" onclick="deleteComment('${pid}',${ci})">✕</button>`:''}
              </div>
            </div>
            <div style="font-size:13px;color:var(--t2)">${esc(c.text)}</div>
          </div>
        </div>`;
      }).join('')}
      ${!comments.length?'<div style="font-size:12px;color:var(--t3);margin-bottom:8px">No comments yet. Be first!</div>':''}
      <div style="display:flex;gap:7px;margin-top:4px;flex-direction:column">
        <div style="display:flex;gap:7px">
          <input class="fi" id="ci-${pid}" placeholder="Write a comment…" maxlength="300" style="flex:1;font-size:12px;padding:6px 10px" oninput="(function(el){const c=el.closest('.card').querySelector('.ci-counter');if(c){const r=300-el.value.length;c.textContent=r+' left';c.className='ci-counter char-counter'+(r<20?' danger':r<50?' warn':'')}})(this)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();submitComment('${pid}');}">
          <button class="btn pri sm" onclick="submitComment('${pid}')">Send</button>
        </div>
        <div class="ci-counter char-counter" style="text-align:right">300 left</div>
      </div>
    </div>`;
}
window.renderComments = renderComments;
function submitComment(pid){
  if(guestGuard()) return;
  const input=document.getElementById('ci-'+pid); if(!input) return;
  const text=input.value.trim();
  if(!text||text.length<2){ toast('Comment too short','err'); return; }
  if(text.length>300){ toast('Max 300 characters','err'); return; }
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  if(!posts[i].comments) posts[i].comments=[];
  const comment={uid:CU.id,text,time:Date.now()};
  posts[i].comments.push(comment);
  S.save('posts',posts[i]);
  input.value='';
  // Notify post author
  if(posts[i].uid!==CU.id) pushNotif(posts[i].uid,'💬','#e8f0ff',`<strong>${esc(CU.name)}</strong> commented on your post`);
  renderComments(pid);
}
async function deleteComment(pid, idx){
  if(!(await cnConfirm('Delete this comment?', 'Delete Comment', '🗑️'))) return;
  const posts=S.get('posts')||[];
  const i=posts.findIndex(p=>p.id===pid); if(i<0) return;
  posts[i].comments.splice(idx,1);
  S.save('posts',posts[i]);
  renderComments(pid);
  toast('Comment deleted','info');
}

function sendMsg(){
  if(guestGuard()) return;
  const input=document.getElementById('chat-input');
  const text=input.value.trim();
  if(!text||!activeChat) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===activeChat); if(!c) return;
  const msgObj={from:CU.id,text,time:Date.now()};
  if(pendingReply){ msgObj.replyTo=pendingReply.text.slice(0,80); cancelReply(); }
  c.messages = c.messages || [];
  c.messages.push(msgObj);
  try { S.save('chats',c); } catch(e) { toast('Message failed to send. Check your connection.','err'); return; }
  input.value='';
  const meU=getUser(CU.id)||CU;
  const recipients=c.isGroup?c.between.filter(id=>id!==CU.id):
    [c.between.find(id=>id!==CU.id)].filter(Boolean);
  recipients.forEach(othId=>{
    const them=getUser(othId); if(!them) return;
    if(!(them.muted||[]).includes(CU.id))
      pushNotif(othId,'💬','#e8f0ff',`<strong>${esc(CU.name)}</strong>${c.isGroup?' in '+esc(c.groupName||'Group'):''}: ${esc(text.slice(0,55))}`);
  });
  renderChatMsgs(); renderChat();
  sendPushIfEnabled('New message',`${CU.name}: ${text.slice(0,60)}`);
}

async function delMsg(cid, idx){
  if(!(await cnConfirm('Admin: Remove this message?', 'Remove Message', '🗑️'))) return;
  const chats=S.get('chats')||[];
  const c=chats.find(x=>x.id===cid); if(!c) return;
  if(!c || !c.messages) return;
  const removed=c.messages[idx];
  c.messages.splice(idx,1);
  S.save('chats',c);
  if(removed) pushNotif(removed.from,'⚠️','#ffe8e4','Admin removed one of your messages.');
  toast('Message removed'); renderChatMsgs();
}

