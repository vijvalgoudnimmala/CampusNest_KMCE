// Shared fake Supabase store + helpers for puppeteer tests
const store = { cn_users:{}, cn_posts:{}, cn_chats:{}, cn_notifs:{}, cn_reports:{} };

function seedUsers(list){ list.forEach(u=>store.cn_users[u.id]={id:u.id,data:u,updated_at:new Date().toISOString()}); }
function seedPosts(list){ list.forEach(u=>store.cn_posts[u.id]={id:u.id,data:u,updated_at:new Date().toISOString()}); }

function parseQS(qs){
  const out={}; (qs||'').split('&').filter(Boolean).forEach(p=>{const [k,v]=p.split('='); out[decodeURIComponent(k)]=decodeURIComponent(v||'');}); return out;
}
function handle(method, path, body){
  const [rawPath, rawQs] = path.split('?');
  const table = rawPath.replace(/^\/?rest\/v1\//,'');
  const q = parseQS(rawQs);
  const t = store[table];
  if(!t) return {status:404, body:{message:'table not found'}};
  if(method==='GET'){
    let rows = Object.values(t);
    if(q.id && q.id.startsWith('eq.')) rows = rows.filter(r=>r.id===q.id.slice(3));
    // data->>field=eq./ilike.<value>
    Object.keys(q).forEach(k=>{
      const m = k.match(/^data->>([a-zA-Z_]+)$/);
      if(!m) return;
      const field = m[1];
      const val = String(q[k]);
      if(val.startsWith('eq.')){
        const want = val.slice(3).toLowerCase();
        rows = rows.filter(r=>String((r.data||{})[field]||'').toLowerCase()===want);
      } else if(val.startsWith('ilike.')){
        const want = val.slice(6).toLowerCase();
        rows = rows.filter(r=>String((r.data||{})[field]||'').toLowerCase()===want);
      }
    });
    if(q.id && q.id.startsWith('like.')){
      const pat = q.id.slice(5).replace(/\*/g,'');
      rows = rows.filter(r=>r.id.startsWith(pat));
    }
    const sel = (q.select||'*').split(',');
    if(sel[0]==='id' && sel.length===1) rows = rows.map(r=>({id:r.id}));
    if(q.limit) rows = rows.slice(0, parseInt(q.limit,10));
    return {status:200, body:rows};
  }
  if(method==='POST'){
    (body||[]).forEach(row=>{ t[row.id] = {id:row.id, data:row.data, updated_at:row.updated_at||new Date().toISOString()}; });
    return {status:201, body:null};
  }
  if(method==='PATCH'){
    if(!q.id || !q.id.startsWith('eq.')) return {status:400, body:{message:'id required'}};
    const id = q.id.slice(3);
    if(!t[id]) return {status:404, body:{message:'not found'}};
    if(body && body.data) t[id].data = body.data;
    if(body && body.updated_at) t[id].updated_at = body.updated_at;
    return {status:204, body:null};
  }
  if(method==='DELETE'){
    if(q.id && q.id.startsWith('eq.')){ delete t[q.id.slice(3)]; return {status:204, body:null}; }
    return {status:400, body:{message:'id required'}};
  }
  return {status:405, body:{message:'nope'}};
}

async function attach(page){
  await page.exposeFunction('__sb', async (method, path, bodyStr) => {
    const body = bodyStr ? JSON.parse(bodyStr) : null;
    const res = handle(method, path, body);
    return JSON.stringify(res);
  });
  await page.evaluateOnNewDocument(()=>{
    const orig = window.fetch;
    window.fetch = async function(u, o){
      const url = typeof u==='string'?u:(u&&u.url)||'';
      if(url.includes('/rest/v1/')){
        const path = url.split('/rest/v1/')[1];
        const method = (o&&o.method)||'GET';
        const bodyStr = (o&&o.body)||null;
        const res = JSON.parse(await window.__sb(method, path, bodyStr));
        // 204/205/304 must not carry a body
        const noBody = res.status === 204 || res.status === 205 || res.status === 304;
        return new Response(noBody ? null : JSON.stringify(res.body), {status:res.status});
      }
      return orig.apply(this, arguments);
    };
  });
}
module.exports = { store, seedUsers, seedPosts, attach, handle };
