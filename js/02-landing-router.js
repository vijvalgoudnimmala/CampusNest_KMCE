/* landing page → auth → app screen switching */

// ══ LANDING PAGE ROUTER ══
// These functions control which "screen" is visible:
// landing-page → authPage (login/register) → appPage

// ── Core screen switcher ──
function _goAuth(tab) {
  var lp = document.getElementById('landing-page');
  lp.style.display = 'none';
  // Disconnect landing scroll observer — stops layout recalculations while hidden
  if(window._landingRevealObs) { window._landingRevealObs.disconnect(); }
  var ap = document.getElementById('authPage');
  ap.style.display = 'flex';
  document.body.classList.add('auth-visible');
  window.scrollTo(0, 0);
  setTimeout(function(){
    var ps = document.getElementById('pendingScreen');
    var ac = document.getElementById('authCard');
    if(ps) ps.style.display = 'none';
    if(ac) ac.style.display = 'block';
    if(typeof showTab === 'function') showTab(tab);
  }, 30);
}

// The landing sections start at opacity 0 and fade in when scrolled into view.
// If the page was hidden while the app was open (a reload while signed in, or a
// sign-out), the observer never fired and the landing came back blank — so
// whenever the landing is shown, reveal whatever is already on screen.
function revealLandingNow(){
  var els = document.querySelectorAll('#landing-page .reveal');
  els.forEach(function(el){
    var r = el.getBoundingClientRect();
    if(r.top < window.innerHeight + 120 && r.bottom > -120) el.classList.add('visible');
  });
}
window.revealLandingNow = function(){ document.querySelectorAll('#landing-page .reveal').forEach(function(el){ el.classList.add('visible'); }); };
window._revealLandingOnScreen = revealLandingNow;

function showLanding() {
  var lp = document.getElementById('landing-page');
  lp.style.display = 'block';
  document.getElementById('authPage').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.classList.remove('auth-visible');
  // Reconnect scroll reveal observer
  if(window._landingRevealObs) {
    document.querySelectorAll('#landing-page .reveal').forEach(function(el){
      window._landingRevealObs.observe(el);
    });
  }
  revealLandingNow();
  setTimeout(revealLandingNow, 120);
}

function showLogin()    { _goAuth('login'); }
function showRegister() { _goAuth('reg');   }

// ── Landing navbar scroll
(function(){
  var lnav = document.getElementById('navbar');
  window.addEventListener('scroll', function(){
    if(lnav) lnav.classList.toggle('scrolled', window.scrollY > 40);
  });
})();

// ── Scroll reveal for landing sections
(function(){
  var revealObs = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('#landing-page .reveal').forEach(function(el){ revealObs.observe(el); });
  window._landingRevealObs = revealObs;
  // first paint + whenever the tab regains focus
  setTimeout(revealLandingNow, 60);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) setTimeout(revealLandingNow, 60); });
})();

// ── Smooth scroll for landing anchor links
document.querySelectorAll('#landing-page a[href^="#"]').forEach(function(anchor){
  anchor.addEventListener('click', function(e){
    var target = document.querySelector(this.getAttribute('href'));
    if(target){ e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
  });
});

// ══ LIVE DATA — stats + leaderboard pulled from real DB ══
// Called by initApp after DB.users / DB.posts are loaded
window.updateLandingLiveData = function(){
  try {
    // students only — the admin account and the guest viewer are not "students"
    var users = (window.DB && DB.users) ? DB.users.filter(function(u){
      return u && u.status==='approved' && u.role==='student';
    }) : [];
    var posts  = (window.DB && DB.posts)  ? DB.posts  : [];

    // ── Stats strip ──
    var students = users.length;
    var notes    = posts.filter(function(p){ return p && p.type==='notes'; }).length;
    var items    = posts.filter(function(p){ return p && p.type==='market'; }).length;
    var doubts   = posts.filter(function(p){ return p && p.type==='doubts' && p.solved; }).length;
    var xpTotal  = users.reduce(function(s,u){ return s + (u.xp||0); }, 0);

    function fmt(n){
      if(n >= 1000) return (n/1000).toFixed(n>=10000?0:1).replace('.0','') + 'K+';
      return n > 0 ? String(n) : '—';
    }

    var elS = document.getElementById('ls-students');
    var elN = document.getElementById('ls-notes');
    var elI = document.getElementById('ls-items');
    var elD = document.getElementById('ls-doubts');
    var elX = document.getElementById('ls-xp');

    function animCount(el, val, formatted){
      if(!el) return;
      if(el.textContent === formatted) return; // skip if unchanged
      el.style.transition = 'opacity .25s';
      el.style.opacity = '0';
      setTimeout(function(){
        el.textContent = formatted;
        el.style.opacity = '1';
      }, 200);
    }
    animCount(elS, students, students > 0 ? students + (students>=10?'+':'') : '—');
    animCount(elN, notes,    fmt(notes));
    animCount(elI, items,    fmt(items));
    animCount(elD, doubts,   fmt(doubts));
    animCount(elX, xpTotal,  fmt(xpTotal));

    // ── Live Leaderboard ──
    var top5 = users.slice().sort(function(a,b){ return (b.xp||0)-(a.xp||0); }).slice(0,5);
    var medals = ['🥇','🥈','🥉'];
    var rankColors = [
      'rgba(var(--gold-rgb),0.12)',
      'rgba(var(--acc-rgb),0.12)',
      'rgba(var(--acc2-rgb),0.12)',
      'rgba(var(--blu-rgb),0.12)',
      'rgba(var(--acc3-rgb),0.12)'
    ];

    var rowsEl = document.getElementById('ls-lb-rows');
    if(rowsEl && top5.length){
      var html = top5.map(function(u, i){
        var rank  = medals[i] || String(i+1);
        var isTop = i < 3;
        var name  = (u.name||'Student').split(' ').slice(0,2).join(' ');
        var dept  = (u.dept||'') + (u.year && u.year!=='—' ? ' — '+u.year : '');
        var xp    = (u.xp||0).toLocaleString();
        var av    = u.av || (u.name ? u.name.charAt(0).toUpperCase() : '?');
        return '<div class="lb-row">'
          + '<div class="lb-rank'+(isTop?' top':'')+'">'+rank+'</div>'
          + '<div class="lb-av" style="background:'+rankColors[i]+'">'+av+'</div>'
          + '<div class="lb-info">'
          +   '<div class="lb-name">'+name+'</div>'
          +   '<div class="lb-dept">'+dept+'</div>'
          + '</div>'
          + '<div class="lb-xp">⚡ '+xp+'</div>'
          + '</div>';
      }).join('');

      if(rowsEl.innerHTML !== html) rowsEl.innerHTML = html;
    } else if(rowsEl && !top5.length) {
      rowsEl.innerHTML = '<div style="padding:20px;text-align:center;color:var(--t3);font-size:13px">No data yet — be the first! 🚀</div>';
    }

    // Pulse the live dot
    var dot = document.getElementById('ls-lb-dot');
    if(dot){ dot.textContent = '● Live'; dot.style.color = 'var(--grn)'; }

    // ── Live Testimonials / Reviews (uses window._landingReviews populated by direct Supabase fetch) ──
    var testGrid = document.getElementById('ls-testimonials');
    if(testGrid && window._landingReviews && window._landingReviews.length){
      var liveRevs = window._landingReviews;
      var colors = ['rgba(var(--acc-rgb),0.12)', 'rgba(var(--acc2-rgb),0.12)', 'rgba(var(--blu-rgb),0.12)'];
      var revHtml = liveRevs.map(function(r, i){
        var stars = '★'.repeat(Math.min(r.rating||5,5));
        var av = (r.name||'S').charAt(0).toUpperCase();
        var dept = (r.dept||'KMCE')+( r.year ? ' '+r.year : '');
        return '<div class="test-card reveal visible" style="animation:fadeInFast .4s ease both;animation-delay:'+(i*0.1)+'s">'
          + '<div class="test-stars">'+stars+'</div>'
          + '<p class="test-text">'+r.text+'</p>'
          + '<div class="test-author">'
          +   '<div class="test-av" style="background:'+colors[i%3]+'">'+av+'</div>'
          +   '<div>'
          +     '<div class="test-name">'+r.name+'</div>'
          +     '<div class="test-role">'+dept+'</div>'
          +   '</div>'
          + '</div>'
          + '</div>';
      }).join('');
      var track1 = _reviewStrip(revHtml, liveRevs.length);
      if(testGrid.innerHTML !== track1) testGrid.innerHTML = track1;
    }

  } catch(e){ console.warn('updateLandingLiveData:', e); }
};

// Poll every 5s while landing is visible
window._landingLiveTimer = null;
function _startLandingLivePoll(){
  if(window._landingLiveTimer) return;
  window._landingLiveTimer = setInterval(function(){
    var lp = document.getElementById('landing-page');
    if(lp && lp.style.display !== 'none'){
      if(typeof updateLandingLiveData === 'function') updateLandingLiveData();
      // Also re-render reviews if we already have them cached
      if(window._landingReviews && window._landingReviews.length){
        if(typeof updateLandingLiveData === 'function') updateLandingLiveData();
      }
    }
  }, 5000);
}
_startLandingLivePoll();

// A strip that loops needs enough cards to fill the width — with one or two
// reviews the duplicated copy just looks like the same review twice, so short
// lists are shown as a normal centred row instead.
function _reviewStrip(cardsHtml, count){
  if(count < 4) return '<div class="test-static">' + cardsHtml + '</div>';
  return '<div class="test-marquee"><div class="test-track">' + cardsHtml + cardsHtml + '</div></div>';
}

// ── Show REAL LIVE reviews on landing page (Supabase + localStorage cache) ──
(function showLandingReviews(){
  var colors = ['rgba(var(--acc-rgb),0.12)','rgba(var(--acc2-rgb),0.12)','rgba(var(--blu-rgb),0.12)'];
  function _escR(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  function renderReviews(reviews){
    var testGrid = document.getElementById('ls-testimonials');
    if(!testGrid) return;
    if(!reviews || !reviews.length){
      // no reviews left (or none yet) — say so instead of leaving stale cards
      var empty = '<div style="text-align:center;padding:28px;color:var(--t3);font-size:13px">Be the first to share your experience! ⭐</div>';
      if(testGrid.innerHTML !== empty) testGrid.innerHTML = empty;
      return;
    }
    var list = reviews.slice(0, 10);
    var out = list.map(function(r, i){
      var rating = Math.max(1, Math.min(Number(r.rating)||5, 5));
      var stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
      var name = r.name || r.userName || 'KMCE Student';
      var av = name.charAt(0).toUpperCase();
      var dept = (r.dept||'KMCE') + (r.year ? ' · ' + r.year : '');
      var body = r.text || r.msg || r.comment || '';
      return '<div class="test-card reveal visible" style="animation:fadeInFast .35s ease both;animation-delay:'+(i*0.08)+'s">'
        + '<div class="test-stars" aria-label="'+rating+' out of 5 stars">'+stars+'</div>'
        + '<p class="test-text">'+_escR(body)+'</p>'
        + '<div class="test-author">'
        +   '<div class="test-av" style="background:'+colors[i%3]+'">'+_escR(av)+'</div>'
        +   '<div>'
        +     '<div class="test-name">'+_escR(name)+'</div>'
        +     '<div class="test-role">'+_escR(dept)+'</div>'
        +   '</div>'
        + '</div>'
        + '</div>';
    }).join('');
    var track = _reviewStrip(out, list.length);
    if(testGrid.innerHTML !== track) testGrid.innerHTML = track;
  }

  function loadFromCache(){
    try {
      var raw = localStorage.getItem('cn_public_reviews_v2');
      if(!raw) return false;
      var reviews = JSON.parse(raw);
      if(!Array.isArray(reviews)) return false;
      if(!reviews.length){ renderReviews([]); return true; }   // nothing to show, say so
      var sorted = reviews.slice().sort(function(a,b){ return (b.time||0)-(a.time||0); });
      window._landingReviews = sorted;
      renderReviews(sorted);
      return true;
    } catch(e){ return false; }
  }

  async function fetchLiveReviews(){
    try {
      var url = (typeof SB_URL!=='undefined' ? SB_URL : '');
      var key = (typeof SB_KEY!=='undefined' ? SB_KEY : '');
      if(!url || !key) return;
      var res = await fetch(url + '/rest/v1/cn_notifs?select=data&order=updated_at.desc&limit=200', {
        headers: { 'apikey': key, 'Authorization': 'Bearer ' + key }
      });
      if(!res.ok) return;
      var rows = await res.json();
      var reviews = (rows||[]).map(function(row){
        var d = row && row.data;
        if(typeof d === 'string'){ try{ d = JSON.parse(d); }catch(e){ d = null; } }
        return d;
      }).filter(function(x){
        return x && x.type === 'review' && (x.text || x.msg || x.comment);
      }).sort(function(a,b){ return (b.time||0)-(a.time||0); });

      if(reviews.length){
        window._landingReviews = reviews;
        try{ localStorage.setItem('cn_public_reviews_v2', JSON.stringify(reviews.slice(0, 20))); }catch(e){}
        renderReviews(reviews);
      } else if(!loadFromCache()){
        var testGrid = document.getElementById('ls-testimonials');
        if(testGrid){
          testGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--t3);font-size:13px">Be the first to share your experience! ⭐</div>';
        }
      }
    } catch(e){}
  }

  window._refreshLandingReviews = fetchLiveReviews;
  loadFromCache();
  setTimeout(fetchLiveReviews, 150);
  setInterval(function(){
    var lp = document.getElementById('landing-page');
    if(lp && lp.style.display !== 'none') fetchLiveReviews();
  }, 10000);
})();
