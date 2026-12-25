/* feature modules: UI effects, particles, cursor glow, ripples, timetable board
   Split out of the original 10-features.js so a phone doesn't have to parse
   one 210 KB file before the first screen paints. */

(function runWhenReady() {
  function _init() {
// ══════════════════════════════════════════════════
// ── PREMIUM PARTICLE SYSTEM — aurora filaments + nebula orbs
try { (function(){
  const canvas = document.getElementById('stars-canvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  if(!ctx) return; // JSDOM / headless: skip canvas rendering
  let W, H, particles = [], orbs = [], filaments = [];
  const PARTICLE_COUNT = 140, ORB_COUNT = 7, FILAMENT_COUNT = 5;

  const PALETTE = [
    [124,92,252], [0,229,195], [255,95,160], [255,184,48], [56,182,255]
  ];

  function resize(){
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function rand(a,b){ return a + Math.random()*(b-a); }
  function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

  function initParticles(){
    particles = Array.from({length: PARTICLE_COUNT}, () => {
      const [r,g,b] = pick(PALETTE);
      return {
        x: Math.random()*W, y: Math.random()*H,
        r: rand(.15, 1.6),
        vx: rand(-.12,.12), vy: rand(-.25,-.04),
        opacity: rand(.08,.75),
        fade: rand(.0008,.003),
        fadeDir: 1,
        color: `rgba(${r},${g},${b},`,
        glow: `rgba(${r},${g},${b},`,
        twinkle: Math.random()*Math.PI*2,
        twinkleSpeed: rand(.006,.022),
      };
    });

    orbs = Array.from({length: ORB_COUNT}, () => {
      const [r,g,b] = pick(PALETTE);
      return {
        x: Math.random()*W, y: Math.random()*H,
        radius: rand(60,200),
        opacity: rand(.012,.045),
        color: [r,g,b],
        phase: Math.random()*Math.PI*2,
        speed: rand(.0008,.0025),
        vx: rand(-.15,.15), vy: rand(-.1,.1),
      };
    });

    filaments = Array.from({length: FILAMENT_COUNT}, () => createFilament());
  }

  function createFilament(){
    const [r,g,b] = pick(PALETTE);
    return {
      x1: Math.random()*W, y1: Math.random()*H,
      x2: Math.random()*W, y2: Math.random()*H,
      progress: 0, speed: rand(.003,.009),
      opacity: rand(.06,.18),
      width: rand(.3,1.2),
      color: [r,g,b],
      life: 0, maxLife: rand(120,300),
    };
  }

  let _lastDrawTime=0;
  function draw(ts){
    // Cap at 30fps to reduce CPU/GPU load
    if(ts - _lastDrawTime < 33){ requestAnimationFrame(draw); return; }
    _lastDrawTime = ts;
    ctx.clearRect(0,0,W,H);

    // Nebula orbs
    orbs.forEach(o => {
      o.phase += o.speed;
      o.x += o.vx; o.y += o.vy;
      if(o.x < -o.radius) o.x = W + o.radius;
      if(o.x > W+o.radius) o.x = -o.radius;
      if(o.y < -o.radius) o.y = H + o.radius;
      if(o.y > H+o.radius) o.y = -o.radius;
      const pulse = 1 + Math.sin(o.phase)*.2;
      const g = ctx.createRadialGradient(o.x,o.y,0,o.x,o.y,o.radius*pulse);
      const [r,gb,bv] = o.color;
      g.addColorStop(0, `rgba(${r},${gb},${bv},${o.opacity*2})`);
      g.addColorStop(.5,`rgba(${r},${gb},${bv},${o.opacity})`);
      g.addColorStop(1, `rgba(${r},${gb},${bv},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x,o.y,o.radius*pulse,0,Math.PI*2);
      ctx.fill();
    });

    // Aurora filaments
    filaments.forEach((f,i) => {
      f.life++;
      if(f.life > f.maxLife){ filaments[i] = createFilament(); return; }
      const t = f.life/f.maxLife;
      const alpha = f.opacity * Math.sin(t*Math.PI);
      const cx = W/2 + Math.sin(f.life*.02)*80;
      const cy = H/2 + Math.cos(f.life*.015)*60;
      const [r,g,b] = f.color;
      const gr = ctx.createLinearGradient(f.x1,f.y1,f.x2,f.y2);
      gr.addColorStop(0,  `rgba(${r},${g},${b},0)`);
      gr.addColorStop(.4, `rgba(${r},${g},${b},${alpha})`);
      gr.addColorStop(.6, `rgba(${r},${g},${b},${alpha})`);
      gr.addColorStop(1,  `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = gr;
      ctx.lineWidth = f.width;
      ctx.beginPath();
      ctx.moveTo(f.x1,f.y1);
      ctx.quadraticCurveTo(cx + rand(-100,100), cy + rand(-100,100), f.x2, f.y2);
      ctx.stroke();
    });

    // Star particles
    particles.forEach(p => {
      p.y += p.vy;
      p.x += p.vx;
      p.twinkle += p.twinkleSpeed;
      p.opacity += p.fade * p.fadeDir;
      if(p.opacity <= .05 || p.opacity >= .85) p.fadeDir *= -1;
      if(p.y < -5){ p.y = H+5; p.x = Math.random()*W; }
      if(p.x < -5) p.x = W+5;
      if(p.x > W+5) p.x = -5;
      const tw = .35 + Math.sin(p.twinkle)*.65;
      const a = p.opacity * tw;
      // Glow halo
      if(p.r > .8){
        const gr = ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*3.5);
        gr.addColorStop(0, p.glow+(a*.45)+')');
        gr.addColorStop(1, p.glow+'0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(p.x,p.y,p.r*3.5,0,Math.PI*2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = p.color+a+')';
      ctx.fill();
    });

    requestAnimationFrame(draw);
  }

  // Adapt to light mode
  function adaptTheme(){
    const light = document.documentElement.getAttribute('data-theme')==='light';
    canvas.style.opacity = light ? '.25' : '.55';
    particles.forEach(p=>{ p.opacity = light ? Math.min(p.opacity,.35) : p.opacity; });
    orbs.forEach(o=>{ o.opacity = light ? o.opacity*.6 : o.opacity; });
  }
  const themeObs = new MutationObserver(adaptTheme);
  themeObs.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});

  resize();
  initParticles();
  adaptTheme();
  draw();
  window.addEventListener('resize', ()=>{ resize(); initParticles(); }, {passive:true});

})(); } catch(e) { console.warn('Particle system error:', e.message); }

// ══════════════════════════════════════════════════
// 3D TILT EFFECT ON CARDS
// ══════════════════════════════════════════════════
let _tiltRafId=null, _tiltEx=0, _tiltEy=0;
document.addEventListener('mousemove', e=>{ _tiltEx=e.clientX; _tiltEy=e.clientY;
  if(!_tiltRafId) _tiltRafId=requestAnimationFrame(()=>{ 
    _tiltRafId=null;
    // Only query cards in the visible viewport — skip off-screen DOM work
    const cards = document.querySelectorAll('.sc,.ic');
    const vH = window.innerHeight;
    cards.forEach(card=>{
      const rect = card.getBoundingClientRect();
      if(rect.bottom < 0 || rect.top > vH) return; // skip off-screen
      const cx = rect.left + rect.width/2;
      const cy = rect.top + rect.height/2;
      const dx = (_tiltEx - cx) / (rect.width/2);
      const dy = (_tiltEy - cy) / (rect.height/2);
      const dist = Math.sqrt(dx*dx+dy*dy);
      if(dist < 1.5){
        card.style.transform = `translateY(-4px) rotateX(${dy*-6}deg) rotateY(${dx*6}deg) scale(1.02)`;
        card.style.transition = 'transform .1s ease';
      } else {
        card.style.transform = '';
        card.style.transition = 'transform .4s ease';
      }
    });
  });
});

// ══════════════════════════════════════════════════
// AUTH CARD MOUSE PARALLAX
// ══════════════════════════════════════════════════
let _authRafId=null;
document.addEventListener('mousemove', e=>{
  if(_authRafId) return;
  const cx=e.clientX, cy=e.clientY;
  _authRafId=requestAnimationFrame(()=>{
    _authRafId=null;
    const card = document.querySelector('.acard');
    if(!card) return;
    const rect = card.getBoundingClientRect();
    const dx = (cx - rect.left - rect.width/2) / window.innerWidth;
    const dy = (cy - rect.top - rect.height/2) / window.innerHeight;
    card.style.transform = `perspective(1000px) rotateX(${dy*-6}deg) rotateY(${dx*6}deg)`;
  });
});
document.addEventListener('mouseleave', ()=>{
  const card = document.querySelector('.acard');
  if(card) card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
});

// ══════════════════════════════════════════════════
// RIPPLE EFFECT
// ══════════════════════════════════════════════════
function addRipple(e){
  const btn = e.currentTarget;
  // Limit: max 3 active ripples per button
  const active=btn.querySelectorAll('.ripple-span');
  if(active.length>=3) return;
  const ripple = document.createElement('span');
  ripple.className='ripple-span';
  const rect = btn.getBoundingClientRect();
  ripple.style.cssText = `
    position:absolute;border-radius:50%;width:100px;height:100px;
    background:rgba(var(--acc-rgb),.25);transform:scale(0);
    animation:rippleAnim .6s ease-out forwards;
    left:${e.clientX-rect.left-50}px;top:${e.clientY-rect.top-50}px;
    pointer-events:none;z-index:0;`;
  if(!document.getElementById('ripple-style')){
    const st = document.createElement('style');
    st.id='ripple-style';
    st.textContent='@keyframes rippleAnim{to{transform:scale(4);opacity:0}}';
    document.head.appendChild(st);
  }
  btn.style.overflow='hidden';
  btn.style.position='relative';
  btn.appendChild(ripple);
  setTimeout(()=>ripple.remove(), 600);
}
document.querySelectorAll('.ni,.btn,.btnfull').forEach(b=>{ if(!b.dataset.ripple){ b.dataset.ripple='1'; b.addEventListener('click',addRipple); } });
const rippleObserver = new MutationObserver(()=>{
  document.querySelectorAll('.btn:not([data-ripple]),.ni:not([data-ripple])').forEach(b=>{
    b.setAttribute('data-ripple','1');
    b.addEventListener('click',addRipple);
  });
});
rippleObserver.observe(document.body,{childList:true,subtree:true});

// ══════════════════════════════════════════════════
// COUNTER ANIMATION
// ══════════════════════════════════════════════════
function animateCounter(el, target){
  if(isNaN(target)||target===0){el.textContent=target;return;}
  let startTime=null;
  const duration=800;
  function step(ts){
    if(!startTime) startTime=ts;
    const p=Math.min((ts-startTime)/duration,1);
    el.textContent=Math.floor((1-Math.pow(1-p,3))*target);
    if(p<1) requestAnimationFrame(step);
    else el.textContent=target;
  }
  requestAnimationFrame(step);
}
window.animateStats = function(){
  setTimeout(()=>{
    document.querySelectorAll('.sc-val').forEach(el=>{
      const n=parseInt(el.textContent);
      if(!isNaN(n)) animateCounter(el,n);
    });
  },100);
};



// ══════════════════════════════════════════════════
// ❶ PWA — MANIFEST + ACCENT COLOUR + SHORTCUTS + INSTALL
// ══════════════════════════════════════════════════
(function(){
  // ── Accent colour theming ──
  const ACCENT_COLOURS = {
    purple: { acc:'#6A4DFF', bg:'#FFF8EE', name:'Violet (Default)' },
    teal:   { acc:'#00c9a7', bg:'#030a09', name:'Teal' },
    coral:  { acc:'#ff6b6b', bg:'#0a0303', name:'Coral' },
    gold:   { acc:'#f5a623', bg:'#0a0800', name:'Gold' }
  };
  function applyAccent(key){
    const c = ACCENT_COLOURS[key] || ACCENT_COLOURS.purple;
    document.documentElement.style.setProperty('--acc', c.acc);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.acc);
    localStorage.setItem('cn_accent', key);
    rebuildManifest(key);
  }
  function rebuildManifest(accentKey){
    const c = ACCENT_COLOURS[accentKey||'purple'] || ACCENT_COLOURS.purple;
    const accEnc = encodeURIComponent(c.acc);
    const manifest = {
      name: 'CampusNest', short_name: 'CampusNest',
      description: 'Your campus, all in one place',
      start_url: '/', display: 'standalone',
      background_color: c.bg, theme_color: c.acc,
      shortcuts: [
        { name:'New Post',   short_name:'Post',      url:'/?action=post',      icons:[{src:`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><rect width='96' height='96' rx='20' fill='${accEnc}'/><text x='48' y='68' font-size='56' text-anchor='middle' fill='white'>✏️</text></svg>`,sizes:'96x96'}] },
        { name:'Timetable',  short_name:'Schedule',  url:'/?action=timetable', icons:[{src:`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><rect width='96' height='96' rx='20' fill='${accEnc}'/><text x='48' y='68' font-size='56' text-anchor='middle' fill='white'>📅</text></svg>`,sizes:'96x96'}] },
        { name:'Messages',   short_name:'Chat',      url:'/?action=chat',      icons:[{src:`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><rect width='96' height='96' rx='20' fill='${accEnc}'/><text x='48' y='68' font-size='56' text-anchor='middle' fill='white'>💬</text></svg>`,sizes:'96x96'}] }
      ],
      icons: [
        { src:`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect width='192' height='192' rx='40' fill='${accEnc}'/><text x='96' y='130' font-size='110' text-anchor='middle' fill='white'>🏠</text></svg>`, sizes:'192x192', type:'image/svg+xml' },
        { src:`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><rect width='512' height='512' rx='100' fill='${accEnc}'/><text x='256' y='340' font-size='300' text-anchor='middle' fill='white'>🏠</text></svg>`, sizes:'512x512', type:'image/svg+xml' }
      ]
    };
    try {
    const blob = new Blob([JSON.stringify(manifest)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const el = document.getElementById('pwa-manifest');
    if(el) el.href = url;
  } catch(e) {} // JSDOM doesn't support createObjectURL
  }
  // Apply saved accent on load
  const savedAccent = localStorage.getItem('cn_accent') || 'purple';
  if(savedAccent !== 'purple') applyAccent(savedAccent);
  else rebuildManifest('purple');
  window.applyAccent = applyAccent;
  window.ACCENT_COLOURS = ACCENT_COLOURS;

  // ── Handle deep-link shortcuts ──
  const urlParams = new URLSearchParams(location.search);
  const action = urlParams.get('action');
  if(action){
    window._pendingDeepAction = action;
  }

  let _deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    _deferredPrompt = e;
    const btn = document.getElementById('pwa-install-btn');
    if(btn) btn.style.display = 'flex';
    const banner = document.getElementById('pwa-banner');
    if(banner){ banner.style.display='flex'; setTimeout(()=>banner.classList.add('show'),300); }
  });
  window.pwaTriggerInstall = function(){
    if(!_deferredPrompt) return;
    _deferredPrompt.prompt();
    _deferredPrompt.userChoice.then(r=>{
      if(r.outcome==='accepted'){
        toast('CampusNest installed! 🎉','ok');
        const btn=document.getElementById('pwa-install-btn');
        if(btn) btn.style.display='none';
        const banner=document.getElementById('pwa-banner');
        if(banner){ banner.classList.remove('show'); setTimeout(()=>banner.style.display='none',400); }
      }
      _deferredPrompt=null;
    }).catch(e=>console.warn('PWA install error:',e));
  };
  window.addEventListener('appinstalled',()=>{ toast('CampusNest installed! 🎉','ok'); });
})();

// ══════════════════════════════════════════════════
// ❷ HAPTIC FEEDBACK — intensity setting
// ══════════════════════════════════════════════════
function haptic(pattern){
  const level = localStorage.getItem('cn_haptic') || 'light';
  if(level === 'off' || !navigator.vibrate) return;
  if(level === 'strong'){
    // Double the durations for strong
    const strong = Array.isArray(pattern) ? pattern.map(v=>v*2) : [(pattern||8)*2];
    navigator.vibrate(strong);
  } else {
    navigator.vibrate(pattern||[8]);
  }
}
window.haptic = haptic;   // used from the other app scripts
// Attach haptic to key interactions
document.addEventListener('click', e=>{
  const t = e.target.closest('.btn,.mbnav-btn,.ni,.chip,.tab,.icobtn,.btnfull');
  if(t) haptic([6]);
}, {passive:true});

// ══════════════════════════════════════════════════
// ❸ PULL-TO-REFRESH
// ══════════════════════════════════════════════════
(function(){
  let startY=0, pulling=false, threshold=70, currentY=0;
  const indicator = document.getElementById('ptr-indicator');
  const icon = document.getElementById('ptr-icon');
  const label = document.getElementById('ptr-label');
  const content = document.getElementById('content');
  if(!indicator||!content) return;

  content.addEventListener('touchstart', e=>{
    if(content.scrollTop===0) { startY=e.touches[0].clientY; pulling=true; }
  },{passive:true});

  content.addEventListener('touchmove', e=>{
    if(!pulling) return;
    currentY = e.touches[0].clientY - startY;
    if(currentY<=0){ indicator.style.display='none'; return; }
    const pct = Math.min(currentY/threshold,1);
    indicator.style.display='flex';
    icon.style.transform = `rotate(${pct*180}deg)`;
    label.textContent = currentY>=threshold ? 'Release to refresh' : 'Pull to refresh';
    icon.textContent = currentY>=threshold ? '↑' : '↓';
  },{passive:true});

  content.addEventListener('touchend', ()=>{
    if(!pulling) return;
    pulling=false;
    if(currentY>=threshold){
      icon.classList.add('ptr-spinning');
      icon.textContent='↻';
      label.textContent='Refreshing…';
      haptic([10,50,10]);
      manualSync().finally(()=>{
        indicator.style.display='none';
        icon.classList.remove('ptr-spinning');
        icon.textContent='↓';
        label.textContent='Pull to refresh';
        toast('Feed refreshed ✓','ok');
      });
    } else {
      indicator.style.display='none';
    }
    currentY=0;
  },{passive:true});
})();

// ══════════════════════════════════════════════════
// ❹ SWIPE-TO-DISMISS NOTIFICATIONS
// ══════════════════════════════════════════════════
function attachSwipeToDismiss(){
  document.querySelectorAll('.nr:not([data-swipe])').forEach(row=>{
    row.setAttribute('data-swipe','1');
    // inject dismiss bg
    if(!row.querySelector('.nr-dismiss-bg')){
      const bg=document.createElement('div');
      bg.className='nr-dismiss-bg';
      bg.innerHTML='🗑';
      row.appendChild(bg);
    }
    let sx=0, sy=0, swiping=false;
    row.addEventListener('touchstart',e=>{ sx=e.touches[0].clientX; sy=e.touches[0].clientY; swiping=false; },{passive:true});
    row.addEventListener('touchmove',e=>{
      const dx=e.touches[0].clientX-sx;
      const dy=Math.abs(e.touches[0].clientY-sy);
      if(dy>20&&!swiping) return;
      if(dx<-10){ swiping=true; row.classList.add('swiping'); row.style.transform=`translateX(${Math.max(dx,-160)}px)`; }
    },{passive:true});
    row.addEventListener('touchend',e=>{
      if(!swiping){ row.style.transform=''; row.classList.remove('swiping'); return; }
      const dx=e.changedTouches[0].clientX-sx;
      if(dx<-90){
        haptic([10,30,10]);
        row.style.transition='transform .3s ease,opacity .3s ease';
        row.style.transform='translateX(-110%)';
        row.style.opacity='0';
        setTimeout(()=>{
          const nid=row.dataset.nid;
          if(nid){ const notifs=S.get('notifs')||[]; const n=notifs.find(x=>x.id===nid); if(n){ S.del('notifs',n.id); renderNotifs(); } }
          else row.remove();
        },300);
      } else {
        row.style.transition='transform .3s ease';
        row.style.transform='';
        setTimeout(()=>{ row.style.transition=''; row.classList.remove('swiping'); },300);
      }
    },{passive:true});
  });
}
window.attachSwipeToDismiss = attachSwipeToDismiss;   // used from the other app scripts

// ══════════════════════════════════════════════════
// ❺ LAZY LOADING IMAGES
// ══════════════════════════════════════════════════
(function(){
  if(!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        const img=entry.target;
        if(img.dataset.src){ img.src=img.dataset.src; delete img.dataset.src; }
        img.classList.add('loaded');
        io.unobserve(img);
      }
    });
  },{rootMargin:'200px'});
  window._lazyObserve = img => io.observe(img);
  // Observe existing post images
  function observeAll(){ document.querySelectorAll('img.lazy:not([data-observed])').forEach(img=>{ img.setAttribute('data-observed','1'); io.observe(img); }); }
  observeAll();
  const mo=new MutationObserver(observeAll);
  mo.observe(document.body,{childList:true,subtree:true});
})();

// ══════════════════════════════════════════════════
// ❻ CHARACTER COUNTERS
// ══════════════════════════════════════════════════
function attachCharCounter(inputId, max, wrapperId){
  const inp = document.getElementById(inputId);
  const wrap = wrapperId ? document.getElementById(wrapperId) : null;
  if(!inp) return;
  // Create counter el if not already there
  let counter = inp.parentElement.querySelector('.char-counter');
  if(!counter){
    counter = document.createElement('div');
    counter.className = 'char-counter';
    inp.parentElement.appendChild(counter);
  }
  function update(){
    const remaining = max - inp.value.length;
    counter.textContent = remaining + ' left';
    counter.className = 'char-counter' + (remaining<20?' danger':remaining<50?' warn':'');
  }
  inp.addEventListener('input', update);
  update();
}
// Wire up counters after DOM ready & after modals open
function wireCharCounters(){
  attachCharCounter('pm-body', 500);
  attachCharCounter('pm-title', 200);
  attachCharCounter('chat-input', 2000);
  attachCharCounter('ans-body', 800);
  attachCharCounter('nm-body', 400);
  attachCharCounter('doubt-body', 500);
}
document.addEventListener('DOMContentLoaded', wireCharCounters);
setTimeout(wireCharCounters, 1500);

// Also wire on modal open — patch openModal
const _origOpenModal = window.openModal;
window.openModal = function(id){
  if(_origOpenModal) _origOpenModal(id);
  setTimeout(wireCharCounters, 100);
};

// ══════════════════════════════════════════════════
// ❼ MESSAGE DELIVERY STATUS (sent/seen ticks)
// ══════════════════════════════════════════════════
function msgStatusTick(msg, currentUserId){
  if(msg.from !== currentUserId) return '';
  const seen = msg.seenBy && msg.seenBy.some(id=>id!==currentUserId);
  const delivered = !!msg.time;
  if(seen)      return '<span style="color:var(--acc2);font-size:10px;margin-left:3px" title="Seen">✓✓</span>';
  if(delivered) return '<span style="color:var(--t3);font-size:10px;margin-left:3px" title="Delivered">✓✓</span>';
  return           '<span style="color:var(--t3);font-size:10px;margin-left:3px" title="Sent">✓</span>';
}
// Expose for use in renderMsgs
window.msgStatusTick = msgStatusTick;

// ══════════════════════════════════════════════════
// ❽ BETTER EMPTY STATES
// ══════════════════════════════════════════════════
const EMPTY_STATES = {
  feed:    { ico:'🏡', msg:"Nothing here yet — be the first to post!", cta:'Create Post', action:"toggleFab()" },
  notes:   { ico:'📚', msg:"No resources shared yet. Help your classmates!", cta:'Share Notes', action:"openModal('modal-note')" },
  market:  { ico:'🛍️', msg:"No items listed yet. Got something to lend?", cta:'List an Item', action:"openModal('modal-item')" },
  doubts:  { ico:'💡', msg:"No doubts posted yet. Ask away!", cta:'Ask a Doubt', action:"openModal('modal-doubt')" },
  notifs:  { ico:'🔔', msg:"You're all caught up! No new notifications.", cta:null },
  chat:    { ico:'💬', msg:"No conversations yet. Start chatting!", cta:'New Chat', action:"openNewChatSearch()" },
  saved:   { ico:'🔖', msg:"You haven't saved any posts yet.", cta:'Browse Feed', action:"goView('feed',document.getElementById('ni-feed'))" },
  leaderboard: { ico:'🏆', msg:"No rankings yet. Start earning XP!", cta:null },
};
function richEmptyState(type){
  const s = EMPTY_STATES[type] || { ico:'📭', msg:'Nothing here yet.', cta:null };
  return `<div class="empty" style="padding:48px 24px;grid-column:1/-1;width:100%;text-align:center">
    <div class="empty-ico" style="font-size:52px;display:block;text-align:center">${s.ico}</div>
    <p style="font-size:14px;font-weight:600;margin-bottom:6px;color:var(--t1)">${s.msg}</p>
    ${s.cta?`<button class="btn pri" style="margin-top:14px;padding:10px 22px" onclick="${s.action}">${s.cta}</button>`:''}
  </div>`;
}
window.richEmptyState = richEmptyState;

// ══════════════════════════════════════════════════
// ❾ TIMETABLE — Section-locked (view-only for students)
// ══════════════════════════════════════════════════
// ══════════════════════════════════════════════════
//  TIMETABLE — admin-managed section boards (images)
// ══════════════════════════════════════════════════
const TT_STORE_KEY = 'cn_tt_v2';
const TT_ROW_PREFIX = 'tt_';
const TT_TYPE = 'timetable';
const TT_SEED_SECTIONS = [
  {id:'CSE-A', name:'CSE-A', dept:'CSE'},
  {id:'CSE-B', name:'CSE-B', dept:'CSE'},
  {id:'CSE-C', name:'CSE-C', dept:'CSE'},
  {id:'CSM-A', name:'CSM-A', dept:'CSM'},
  {id:'CSM-B', name:'CSM-B', dept:'CSM'},
  {id:'CSM-C', name:'CSM-C', dept:'CSM'},
  {id:'CSM-D', name:'CSM-D', dept:'CSM'},
  {id:'ECE',   name:'ECE',   dept:'ECE'}
];

// ── local cache (offline copy, also the render source before the DB answers) ──
function ttLocalLoad(){
  let data = null;
  try{ data = JSON.parse(localStorage.getItem(TT_STORE_KEY)||'null'); }catch(e){ data = null; }
  if(!data || !Array.isArray(data.sections)){
    data = { sections: TT_SEED_SECTIONS.map(s=>({...s})), images: {}, synced: {} };
  }
  if(!data.images || typeof data.images!=='object') data.images = {};
  if(!data.synced || typeof data.synced!=='object') data.synced = {};
  return data;
}
function ttLocalSave(data){
  try{ localStorage.setItem(TT_STORE_KEY, JSON.stringify(data)); return true; }
  catch(e){
    toast('Browser storage is full — delete an old timetable image first.','err');
    return false;
  }
}

// ── rows currently in the database (kept in DB.notifs) ──
function ttRows(){
  return (DB.notifs||[]).filter(n => n && n.type===TT_TYPE && n.section && n.section.id);
}

// ── merged view: database rows win, never-synced local sections survive ──
function ttLoad(){
  const local = ttLocalLoad();
  const rows = ttRows();
  if(!rows.length) return local;

  const merged = { sections: [], images: {}, synced: Object.assign({}, local.synced||{}) };
  rows.slice().sort((a,b)=>(a.order||0)-(b.order||0)).forEach(r=>{
    merged.sections.push(r.section);
    merged.images[r.section.id] = Array.isArray(r.images) ? r.images : [];
    merged.synced[r.section.id] = r.time || Date.now();
  });
  // keep sections created while offline that never reached the database
  (local.sections||[]).forEach(s=>{
    if(merged.images[s.id] !== undefined) return;      // already from DB
    if(merged.synced[s.id]) return;                    // was in DB, so it was deleted there
    merged.sections.push(s);
    merged.images[s.id] = (local.images||{})[s.id] || [];
  });
  ttLocalSave(merged);
  return merged;
}

// a mutation is in flight — background syncs must not overwrite it
let _ttBusy = false;

// ── push one section (metadata + images) to the database ──
async function ttPushSection(sectionId, data){
  const d = data || ttLocalLoad();
  const sec = d.sections.find(s=>s.id===sectionId);
  if(!sec) return false;
  const row = {
    id: TT_ROW_PREFIX + sectionId,
    type: TT_TYPE,
    uid: '__system__',
    section: sec,
    images: d.images[sectionId] || [],
    order: d.sections.findIndex(s=>s.id===sectionId),
    time: Date.now()
  };
  if(!DB.notifs) DB.notifs = [];
  const i = DB.notifs.findIndex(n=>n && n.id===row.id);
  if(i>=0) DB.notifs[i] = row; else DB.notifs.push(row);

  try{
    await sbFetch('POST','cn_notifs',[{ id:row.id, data:row, updated_at:new Date().toISOString() }]);
    const cur = ttLocalLoad();
    cur.synced = cur.synced || {}; cur.synced[sectionId] = row.time;
    ttLocalSave(cur);
    return true;
  }catch(e){
    console.warn('Timetable save failed:', e && e.message);
    return false;
  }
}

// ── delete one section row from the database ──
async function ttDropSectionRow(sectionId){
  const id = TT_ROW_PREFIX + sectionId;
  if(DB.notifs) DB.notifs = DB.notifs.filter(n=>n && n.id!==id);
  try{
    await sbFetch('DELETE','cn_notifs?id=eq.'+encodeURIComponent(id));
  }catch(e){
    console.warn('Timetable delete failed:', e && e.message);
    return false;
  }
  const d = ttLocalLoad();
  if(d.synced) delete d.synced[sectionId];
  ttLocalSave(d);
  return true;
}

// ── pull the latest timetable rows (independent of the 500-row notif limit) ──
async function ttSyncFromDB(){
  if(_ttBusy) return null;
  try{
    const rows = await sbFetch('GET','cn_notifs?select=data&id=like.'+TT_ROW_PREFIX+'*&limit=200');
    const parsed = (rows||[]).map(parseRow).filter(r=>r && r.type===TT_TYPE && r.section);
    DB.notifs = (DB.notifs||[]).filter(n=>!(n && n.type===TT_TYPE)).concat(parsed);
    return parsed.length;
  }catch(e){
    console.warn('Timetable sync failed:', e && e.message);
    return null;   // offline — keep whatever is cached
  }
}

function getAllSections(){ return ttLoad().sections.map(s=>s.id); }
function getSectionImages(section){ const d=ttLoad(); return (d.images[section]||[]).slice(); }
function getSectionTimetable(section){ return { images: getSectionImages(section) }; }
function saveSectionTimetable(){ /* legacy no-op — boards are image based now */ }

function getCurrentUserSection(){
  if(!CU) return null;
  return CU.section || detectSection(CU.hall||'', CU.dept||'', CU.year||'');
}

let _ttActiveSection = null;

function renderTimetableTabs(){
  const tabsEl = document.getElementById('tt-tabs');
  if(!tabsEl) return;
  const d = ttLoad();
  const mySection = getCurrentUserSection();
  const mine = mySection && d.sections.some(s=>s.id===mySection) ? mySection : null;
  let html = '';
  if(mine){
    html += `<button class="tab ${_ttActiveSection===mine?'on':''}" onclick="switchTTSection('${mine}',this)" style="white-space:nowrap">🎓 ${mine} <span style="font-size:10px;opacity:.7">· mine</span></button>`;
    html += `<span style="display:flex;align-items:center;padding:0 4px;color:var(--t3);font-size:11px;flex-shrink:0">|</span>`;
  }
  d.sections.forEach(s=>{
    if(s.id===mine) return;
    html += `<button class="tab ${_ttActiveSection===s.id?'on':''}" onclick="switchTTSection('${s.id}',this)" style="white-space:nowrap">${esc(s.name)}</button>`;
  });
  if(!d.sections.length){
    html = `<span style="font-size:12px;color:var(--t3)">No sections yet — an admin needs to create one.</span>`;
  }
  tabsEl.innerHTML = html;
}

function switchTTSection(section, btnEl){
  _ttActiveSection = section;
  document.querySelectorAll('#tt-tabs .tab').forEach(t=>t.classList.remove('on'));
  if(btnEl) btnEl.classList.add('on');
  haptic([6]);
  renderTimetableBoard(section);
}
window.switchTTSection = switchTTSection;

function renderTimetable(){
  const isAdmin = CU && CU.role === 'admin';
  const manageBtn = document.getElementById('tt-admin-manage');
  if(manageBtn) manageBtn.style.display = isAdmin ? 'inline-flex' : 'none';

  const d = ttLoad();
  // refresh from the database in the background, then repaint if the view is still open
  ttSyncFromDB().then(n=>{
    if(n === null) return;
    const v = document.getElementById('view-timetable');
    if(v && v.classList.contains('on')) renderTimetableBoard(_ttActiveSection);
  });
  const mySection = getCurrentUserSection();
  if(!_ttActiveSection || !d.sections.some(s=>s.id===_ttActiveSection)){
    _ttActiveSection = (mySection && d.sections.some(s=>s.id===mySection))
      ? mySection
      : (d.sections[0] ? d.sections[0].id : null);
  }
  const phSub = document.getElementById('tt-ph-sub');
  if(phSub) phSub.textContent = mySection ? `Your section: ${mySection}` : 'Section schedules';

  renderTimetableTabs();
  renderTimetableBoard(_ttActiveSection);
}
window.renderTimetable = renderTimetable;

function renderTimetableBoard(section){
  const board = document.getElementById('tt-board');
  const header = document.getElementById('tt-section-header');
  if(!board) return;
  const isAdmin = CU && CU.role === 'admin';
  const mySection = getCurrentUserSection();
  const d = ttLoad();
  const meta = d.sections.find(s=>s.id===section);
  const images = section ? (d.images[section]||[]) : [];

  if(header){
    if(!section){
      header.innerHTML = `<div class="tt-empty"><span class="tt-empty-ico">📭</span>
        <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:4px">No sections yet</div>
        <div style="font-size:12px;color:var(--t3)">${isAdmin?'Create your first section from “Manage Sections”.':'Ask an admin to publish your section timetable.'}</div>
      </div>`;
      board.innerHTML='';
      return;
    }
    const isMine = section === mySection;
    header.innerHTML = `<div style="display:flex;align-items:center;gap:11px;padding:12px 14px;margin-bottom:12px;border-radius:14px;
        background:${isMine?'rgba(var(--acc-rgb),.08)':'rgba(255,255,255,.03)'};
        border:1px solid ${isMine?'rgba(var(--acc-rgb),.25)':'var(--border)'}">
      <div style="width:38px;height:38px;border-radius:11px;display:grid;place-items:center;font-size:18px;background:linear-gradient(140deg,var(--acc),var(--acc3));color:#fff;flex-shrink:0">📅</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:800;color:var(--t1)">${esc(meta?meta.name:section)}</div>
        <div style="font-size:11px;color:var(--t3)">${images.length} timetable sheet${images.length===1?'':'s'} · ${meta&&meta.dept?esc(meta.dept):'—'}</div>
      </div>
      ${isMine?'<span class="tag tg" style="font-size:10.5px">🎓 My Section</span>':''}
      ${isAdmin?'<span class="tag tp" style="font-size:10.5px">✏️ Admin</span>':''}
    </div>`;
  }

  if(!images.length){
    board.innerHTML = `<div class="tt-empty">
      <span class="tt-empty-ico">🗓️</span>
      <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:5px">No timetable published</div>
      <div style="font-size:12px;color:var(--t3);max-width:320px;margin:0 auto 14px;line-height:1.6">
        ${isAdmin?'Upload a screenshot or photo of this section’s timetable — students see it instantly.':'An admin will upload this section’s timetable soon.'}
      </div>
      ${isAdmin?`<button class="btn pri" onclick="ttPickImage('${section}')">⬆️ Upload timetable image</button>`:''}
    </div>`;
    return;
  }

  const cards = images.map((img,idx)=>`
    <div class="tt-imgcard">
      <div class="tt-imgcard-bar">
        <span style="font-size:15px">🖼️</span>
        <div style="flex:1;min-width:0">
          <div class="tt-imgcard-t">${esc(img.name||('Timetable '+(idx+1)))}</div>
          <div class="tt-imgcard-m">${img.time?ago(img.time):''}</div>
        </div>
      </div>
      <img src="${img.url || img.data}" alt="Timetable for ${esc(section)}" loading="lazy" onclick="openLightbox(this.src)">
      <div class="tt-imgcard-foot">
        <button class="btn sec sm" onclick="openLightbox(document.querySelectorAll('#tt-board img')[${idx}].src)">🔍 Open full size</button>
        ${isAdmin?`<button class="btn red sm" onclick="ttDeleteImage('${section}','${img.id}')">🗑 Delete</button>`:''}
        <span style="margin-left:auto;font-size:10.5px;color:var(--t3);align-self:center">Tap the image to zoom</span>
      </div>
    </div>`).join('');

  board.innerHTML = (images.length>1 ? `<div class="tt-board two" style="grid-column:1/-1">${cards}</div>` : cards)
    + (isAdmin?`<button class="btn sec" style="margin-top:2px" onclick="ttPickImage('${section}')">⬆️ Add another image</button>`:'');
}
window.renderTimetableBoard = renderTimetableBoard;
function renderTimetableGrid(section){ renderTimetableBoard(section); }
window.renderTimetableGrid = renderTimetableGrid;

// ── image upload / delete (admin) ──
function ttPickImage(section){
  if(!CU || CU.role!=='admin'){ toast('Admins only','err'); return; }
  let inp = document.getElementById('tt-file-input');
  if(!inp){
    inp = document.createElement('input');
    inp.type='file'; inp.accept='image/*'; inp.id='tt-file-input'; inp.style.display='none';
    document.body.appendChild(inp);
  }
  inp.value='';
  inp.onchange = ()=> ttHandleFile(section, inp.files && inp.files[0]);
  inp.click();
}

function ttHandleFile(section, file){
  if(!_requireAdmin()) return;
  if(file) auditLog('upload timetable', section, file.name + ' (' + Math.round(file.size/1024) + ' KB)');
  if(!file) return;
  if(!/^image\//.test(file.type)){ toast('Please choose an image file','err'); return; }
  if(file.size > 8*1024*1024){ toast('Image is too large — keep it under 8 MB','err'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = async ()=>{
    URL.revokeObjectURL(url);
    const MAX_W = 1100;
    const scale = Math.min(1, MAX_W/img.width);
    const cw = Math.round(img.width*scale), ch = Math.round(img.height*scale);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,cw,ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const data = cv.toDataURL('image/jpeg', 0.72);

    // Prefer Supabase Storage when a bucket is configured — the row then holds
    // a short URL instead of a ~400 KB base64 string.
    let stored = { data };
    if(typeof SB_BUCKET !== 'undefined' && SB_BUCKET){
      try{
        const blob = await (await fetch(data)).blob();
        const objPath = section + '/' + Date.now() + '.jpg';
        const up = await fetch(SB_URL + '/storage/v1/object/' + SB_BUCKET + '/' + objPath, {
          method: 'POST',
          headers: {
            'apikey': SB_KEY,
            'Authorization': 'Bearer ' + SB_KEY,
            'Content-Type': 'image/jpeg',
            'x-upsert': 'true'
          },
          body: blob
        });
        if(up.ok){
          stored = { url: SB_URL + '/storage/v1/object/public/' + SB_BUCKET + '/' + objPath };
        } else {
          console.warn('Storage upload failed, keeping the image inline:', up.status);
        }
      }catch(e){ console.warn('Storage upload error, keeping the image inline:', e.message); }
    }

    const d = ttLocalLoad();
    if(!d.images[section]) d.images[section] = [];
    d.images[section].push(Object.assign({
      id: 'tti'+Date.now(),
      name: file.name.replace(/\.[^.]+$/,'').slice(0,40) || 'Timetable',
      time: Date.now(), by: (CU&&CU.name)||'admin'
    }, stored));
    if(!ttLocalSave(d)) return;
    _ttActiveSection = section;
    renderTimetable();
    toast('Uploading to the database…','info');
    _ttBusy = true;
    ttPushSection(section, d).then(ok=>{
      _ttBusy = false;
      renderTimetable();
      if(ok) toast('Timetable published for '+section+' ✓','xp');
      else toast('Saved on this device only — could not reach the database.','err');
    }).catch(()=>{ _ttBusy = false; });
  };
  img.onerror = ()=>{ URL.revokeObjectURL(url); toast('Could not read that image','err'); };
  img.src = url;
}
window.ttPickImage = ttPickImage;

async function ttDeleteImage(section, id){
  if(!CU || CU.role!=='admin'){ toast('Admins only','err'); return; }
  if(!(await cnConfirm('Delete this timetable image?','Delete Image','🖼️'))) return;
  const d = ttLocalLoad();
  d.images[section] = (d.images[section]||[]).filter(i=>i.id!==id);
  ttLocalSave(d);
  _ttBusy = true;
  let ok = false;
  try{ ok = await ttPushSection(section, d); } finally { _ttBusy = false; }
  renderTimetable();
  toast(ok ? 'Image deleted from the database' : 'Removed here — database delete failed', ok?'ok':'err');
}
window.ttDeleteImage = ttDeleteImage;

// ── manage sections (admin) ──
function openTTManage(){
  if(!CU || CU.role!=='admin'){ toast('Admins only','err'); return; }
  document.getElementById('tt-manage-ovl')?.remove();
  const d = ttLoad();
  const ovl = document.createElement('div');
  ovl.id='tt-manage-ovl';
  ovl.style.cssText='position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;background:rgba(3,4,10,.84);backdrop-filter:blur(12px);padding:16px;animation:fadeIn .2s ease';
  ovl.innerHTML = `
    <div style="background:var(--card-solid);border:1px solid var(--border);border-radius:22px;padding:22px;width:min(440px,96vw);max-height:88vh;overflow-y:auto;box-shadow:var(--shL)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div style="font-size:16px;font-weight:800">⚙️ Manage sections</div>
        <button class="xbtn" onclick="document.getElementById('tt-manage-ovl').remove()" aria-label="Close">✕</button>
      </div>
      <div style="font-size:11.5px;color:var(--t3);margin-bottom:14px">Create, rename or delete sections, then attach timetable images.</div>
      <div id="ttm-list"></div>
      <div style="height:1px;background:var(--border);margin:14px 0"></div>
      <div style="font-size:12px;font-weight:800;color:var(--t2);margin-bottom:8px">➕ New section</div>
      <div class="fr">
        <div class="fg"><label class="fl" for="ttm-name">Section name</label>
          <input class="fi" id="ttm-name" placeholder="e.g. CSE-D" maxlength="14" style="text-transform:uppercase"></div>
        <div class="fg"><label class="fl" for="ttm-dept">Department</label>
          <select class="fi" id="ttm-dept"><option>CSE</option><option>CSM</option><option>ECE</option></select></div>
      </div>
      <button class="btn pri" style="width:100%" onclick="ttCreateSection()">Create section</button>
    </div>`;
  document.body.appendChild(ovl);
  ovl.addEventListener('click', e=>{ if(e.target===ovl) ovl.remove(); });
  ttRenderManageList();
}
window.openTTManage = openTTManage;

function ttRenderManageList(){
  const list = document.getElementById('ttm-list');
  if(!list) return;
  const d = ttLoad();
  list.innerHTML = d.sections.map(s=>`
    <div class="tt-sheet-row">
      <div style="width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:rgba(var(--acc-rgb),.14);color:var(--acc);font-size:12px;font-weight:800;flex-shrink:0">${esc((s.dept||'?').slice(0,2))}</div>
      <div class="tt-sheet-name">${esc(s.name)}
        <div class="tt-sheet-sub">${(d.images[s.id]||[]).length} image${(d.images[s.id]||[]).length===1?'':'s'} · ${esc(s.dept||'—')}</div>
      </div>
      <button class="btn sec sm" onclick="ttUploadFromManage('${s.id}')" title="Upload image">⬆️</button>
      <button class="btn sec sm" onclick="ttRenameSection('${s.id}')" title="Rename">✏️</button>
      <button class="btn red sm" onclick="ttDeleteSection('${s.id}')" title="Delete">🗑</button>
    </div>`).join('') || '<div style="font-size:12px;color:var(--t3);padding:10px 0">No sections yet.</div>';
}

function ttUploadFromManage(section){
  const ovl=document.getElementById('tt-manage-ovl'); if(ovl) ovl.remove();
  ttPickImage(section);
}

function ttCreateSection(){
  if(!_requireAdmin()) return;
  auditLog('create section', (document.getElementById('ttm-name')||{}).value || '', 'timetable section added');
  const nameEl = document.getElementById('ttm-name');
  const deptEl = document.getElementById('ttm-dept');
  const name = (nameEl.value||'').trim().toUpperCase().replace(/\s+/g,'-');
  if(name.length < 2){ toast('Enter a section name','err'); return; }
  const d = ttLoad();
  if(d.sections.some(s=>s.id===name)){ toast('That section already exists','err'); return; }
  d.sections.push({ id:name, name, dept:deptEl.value });
  d.images[name] = d.images[name] || [];
  if(!ttLocalSave(d)) return;
  nameEl.value='';
  ttRenderManageList();
  renderTimetable();
  _ttBusy = true;
  ttPushSection(name, d).then(ok=>{
    _ttBusy = false;
    toast(ok ? 'Section '+name+' created and saved ✓' : 'Section created on this device only — database unreachable', ok?'xp':'err');
  }).catch(()=>{ _ttBusy = false; });
}
window.ttCreateSection = ttCreateSection;

async function ttRenameSection(id){
  const d = ttLoad();
  const s = d.sections.find(x=>x.id===id);
  if(!s) return;
  const next = prompt('Rename section', s.name);
  if(next===null) return;
  const nm = String(next).trim().toUpperCase().replace(/\s+/g,'-');
  if(nm.length < 2){ toast('Name too short','err'); return; }
  if(nm !== id && d.sections.some(x=>x.id===nm)){ toast('Name already used','err'); return; }
  s.name = nm;
  let oldId = null;
  if(nm !== id){
    oldId = s.id; s.id = nm;
    if(d.images[oldId]){ d.images[nm] = d.images[oldId]; delete d.images[oldId]; }
    if(_ttActiveSection === oldId) _ttActiveSection = nm;
  }
  ttLocalSave(d);
  ttRenderManageList();
  renderTimetable();
  (async ()=>{
    _ttBusy = true;
    try{
      if(oldId) await ttDropSectionRow(oldId);
      const ok = await ttPushSection(nm, d);
      toast(ok ? 'Section renamed' : 'Renamed here — database update failed', ok?'ok':'err');
    } finally { _ttBusy = false; }
  })();
}
window.ttRenameSection = ttRenameSection;

async function ttDeleteSection(id){
  if(!_requireAdmin()) return;
  auditLog('delete section', id, 'timetable section removed');
  if(!(await cnConfirm('Delete section '+id+' and its timetable images?','Delete Section','🗑️'))) return;
  const d = ttLocalLoad();
  d.sections = d.sections.filter(s=>s.id!==id);
  delete d.images[id];
  if(_ttActiveSection === id) _ttActiveSection = null;
  ttLocalSave(d);
  ttRenderManageList();
  renderTimetable();
  _ttBusy = true;
  let ok = false;
  try{ ok = await ttDropSectionRow(id); } finally { _ttBusy = false; }
  renderTimetable();
  toast(ok ? 'Section deleted from the database' : 'Removed here — database delete failed', ok?'ok':'err');
}
window.ttDeleteSection = ttDeleteSection;


// ══════════════════════════════════════════════════
// ❿ WIRE NOTIFICATION SWIPE AFTER RENDER
// ══════════════════════════════════════════════════
// expose this chunk's helpers so the later feature files can call them
window.addRipple = addRipple;
window.animateCounter = animateCounter;
window.attachCharCounter = attachCharCounter;
window.attachSwipeToDismiss = attachSwipeToDismiss;
window.getAllSections = getAllSections;
window.getCurrentUserSection = getCurrentUserSection;
window.getSectionImages = getSectionImages;
window.getSectionTimetable = getSectionTimetable;
window.haptic = haptic;
window.msgStatusTick = msgStatusTick;
window.openTTManage = openTTManage;
window.renderTimetable = renderTimetable;
window.renderTimetableBoard = renderTimetableBoard;
window.renderTimetableGrid = renderTimetableGrid;
window.renderTimetableTabs = renderTimetableTabs;
window.richEmptyState = richEmptyState;
window.saveSectionTimetable = saveSectionTimetable;
window.switchTTSection = switchTTSection;
window.ttCreateSection = ttCreateSection;
window.ttHandleFile = ttHandleFile;
window.ttLoad = ttLoad;
window.ttLocalLoad = ttLocalLoad;
window.ttLocalSave = ttLocalSave;
window.ttPickImage = ttPickImage;
window.ttRenderManageList = ttRenderManageList;
window.ttRows = ttRows;
window.ttUploadFromManage = ttUploadFromManage;
window.wireCharCounters = wireCharCounters;

  } // end _init
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _init);
  } else {
    _init();
  }
})();
