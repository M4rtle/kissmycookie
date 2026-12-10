// Pages Functions: only /api/wishlist/* invokes the backend.
const products = new Set([
  'macaron:surprise','macaron:speculaas','macaron:red-velvet','macaron:creme-brulee','macaron:hazelnoot',
  'macaron:bounty','macaron:lion','macaron:oreo','macaron:pecan-pie','macaron:brownie',
  'macaron:brownie-original','macaron:chunky-monkey','macaron:tiramisu','macaron:aardbei',
  'macaron:citroen','macaron:pistache','macaron:dubai-pistache',
  'sweet:brownies','sweet:salted-brownie-cookie','sweet:pecan-pie','sweet:koekjes','sweet:cupcakes'
]);
// Unit prices stay on the server and in the private admin API; visitors get only a total estimate.
const unitPrices = Object.fromEntries([...products].filter(id=>id.startsWith('macaron:') || ['sweet:brownies','sweet:pecan-pie'].includes(id)).map(id=>[id,id.startsWith('macaron:')?200:400]));
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers});
const hash = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
// Existing deployments already have a D1 binding. Bootstrap only the new table;
// keep the standalone migration for operators and fresh database provisioning.
const analyticsSchemas = new WeakMap();
async function ensureAnalyticsSchema(db) {
  if (!analyticsSchemas.has(db)) {
    const ready = db.prepare(`CREATE TABLE IF NOT EXISTS analytics_daily (
      day TEXT NOT NULL, target TEXT NOT NULL, source TEXT NOT NULL,
      country TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY(day,target,source,country,region,city)
    )`).run().catch(error => { analyticsSchemas.delete(db); throw error; });
    analyticsSchemas.set(db,ready);
  }
  await analyticsSchemas.get(db);
}
async function authorized(request, env) {
  const supplied = request.headers.get('Authorization') || '';
  if (!env.WISHLIST_ADMIN_KEY || env.WISHLIST_ADMIN_KEY.length < 43 || !/^Bearer [A-Za-z0-9_-]{43,128}$/.test(supplied)) return false;
  const [a,b] = await Promise.all([hash(supplied.slice(7)),hash(env.WISHLIST_ADMIN_KEY)]);
  let difference = 0;
  for (let i=0; i<a.length; i++) difference |= a[i]^b[i];
  return difference === 0;
}
async function bodyOf(request, limit = 2048) {
  // Do not trust Content-Length: bound even chunked bodies.
  const reader = request.body?.getReader();
  if (!reader) throw new Error('body');
  let size = 0, chunks = [];
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new Error('body'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2000-01-01' || value > '2199-12-31') return false;
  const date = new Date(value+'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
};
const validSchedule = body => typeof body?.name === 'string' && body.name.trim().length > 0 && body.name.trim().length <= 80 &&
  validDate(body.startDate) && validDate(body.endDate) && body.endDate >= body.startDate;
const validRevision = value => Number.isSafeInteger(value) && value >= 0;
const roundState = (round,today) => round.status === 'closed' || round.status === 'stock' ? round.status :
  round.end_date && round.end_date < today ? 'ended' : round.status === 'baking' || (round.start_date && round.start_date <= today) ? 'baking' : 'planned';
// Dates are inclusive calendar dates in Belgium, independent of the visitor's timezone.
const belgianToday = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const voteRoundQuery = `SELECT id,name,revision FROM wishlist_rounds
  WHERE status IN ('planned','baking') AND (end_date IS NULL OR end_date>=?)
  ORDER BY CASE WHEN status='baking' OR start_date<=? THEN 0 ELSE 1 END,COALESCE(start_date,'9999-12-31'),created_at,id LIMIT 1`;
export async function onRequest({request,env}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/,'');
  if (!['GET','PUT','POST'].includes(request.method)) return json({error:'method'},405);
  const origin = request.headers.get('Origin');
  if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({error:'origin'},403);
  const admin = path === '/api/wishlist/analytics' && request.method === 'GET' || path === '/api/wishlist/orders' || path === '/api/wishlist/admin' || path === '/api/wishlist/rounds' || path === '/api/wishlist/stock' || (path === '/api/wishlist/selection' && request.method !== 'GET');
  if (admin && !await authorized(request,env)) return json({error:'unauthorized'},401);
  if (!env.WISHLIST_DB) return json({error:'unavailable'},503);
  const db = env.WISHLIST_DB;
  const today = belgianToday();
  try {
    if (path === '/api/wishlist/analytics' && request.method === 'POST') {
      if (origin !== url.origin) return json({error:'origin'},403);
      if (/bot|crawler|spider|preview/i.test(request.headers.get('User-Agent') || '') || request.cf?.botManagement?.verifiedBot) return json({ok:true});
      let body; try { body = await bodyOf(request,1024); } catch { return json({error:'body'},400); }
      const sections = new Set(['page:home','page:privacy','section:bake-round','section:bakselectie','section:collectie','section:ontdek','section:sweets','section:sweets-ontdek','section:gemengde-dozen','section:verhaal','section:bestellen']);
      if (!sections.has(body?.target) && !products.has(body?.target)) return json({error:'body'},400);
      // Only a referring hostname: never URLs, queries, IPs or visitor identifiers.
      let source = '';
      try { const ref = new URL(body.source); if (['https:','http:'].includes(ref.protocol) && ref.hostname !== url.hostname) source = ref.hostname.slice(0,120); } catch {}
      const clean = value => typeof value === 'string' ? value.replace(/[\x00-\x1f]/g,'').slice(0,80) : '';
      const country = /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : '';
      const region = country === 'BE' ? clean(request.cf?.region) : '';
      const city = country === 'BE' ? clean(request.cf?.city) : '';
      const cutoff = new Date(Date.now()-90*86400000).toISOString().slice(0,10);
      await ensureAnalyticsSchema(db);
      await db.batch([
        db.prepare('DELETE FROM analytics_daily WHERE day<?').bind(cutoff),
        db.prepare('INSERT INTO analytics_daily(day,target,source,country,region,city) VALUES (?,?,?,?,?,?) ON CONFLICT(day,target,source,country,region,city) DO UPDATE SET views=views+1')
          .bind(today,body.target,source,country,region,city)
      ]);
      return json({ok:true});
    }
    if (path === '/api/wishlist/analytics' && request.method === 'GET') {
      const days = Number(url.searchParams.get('days') || 30);
      if (![7,30,90].includes(days)) return json({error:'period'},400);
      await ensureAnalyticsSchema(db);
      const since = new Date(new Date(today+'T12:00:00Z').getTime()-(days-1)*86400000).toISOString().slice(0,10);
      const rows = (await db.prepare('SELECT * FROM analytics_daily WHERE day>=? AND day<=? ORDER BY day').bind(since,today).all()).results;
      return json({days,since,until:today,rows});
    }
    async function selectionFor(round) {
      const row = await db.prepare('SELECT products_json,revision FROM wishlist_selections WHERE round_id=?').bind(round || '').first();
      return {products:row ? JSON.parse(row.products_json) : [],revision:row?.revision || 0};
    }
    if (path === '/api/wishlist/estimate' && request.method === 'POST') {
      if(origin!==url.origin) return json({error:'origin'},403);
      let body; try { body=await bodyOf(request,4096); } catch { return json({error:'body'},400); }
      if(typeof body?.round!=='string' || !validRevision(body.selectionRevision) || !Array.isArray(body.items) || !body.items.length || body.items.length>products.size ||
        new Set(body.items.map(i=>i?.product)).size!==body.items.length || body.items.some(i=>!products.has(i?.product) || !Number.isSafeInteger(i.quantity) || i.quantity<1 || i.quantity>300) || body.items.reduce((s,i)=>s+i.quantity,0)>300) return json({error:'body'},400);
      const round=await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first(), selection=await selectionFor(body.round);
      if(!round || !['planned','baking'].includes(roundState(round,today)) || selection.revision!==body.selectionRevision || body.items.some(i=>!selection.products.includes(i.product))) return json({error:'selection_changed'},409);
      const complete=body.items.every(i=>unitPrices[i.product]!==undefined);
      return json({complete,totalCents:complete?body.items.reduce((s,i)=>s+i.quantity*unitPrices[i.product],0):null});
    }
    if (path === '/api/wishlist/preorders' && request.method === 'POST') {
      if (origin !== url.origin) return json({error:'origin'},403);
      let body; try { body = await bodyOf(request,16384); } catch { return json({error:'body'},400); }
      // One visitor can send several boxes under one name; each box becomes its own order.
      const validItems=items=>Array.isArray(items) && items.length>0 && items.length<=products.size &&
        new Set(items.map(i=>i?.product)).size===items.length &&
        items.every(i=>products.has(i?.product) && Number.isSafeInteger(i.quantity) && i.quantity>=1 && i.quantity<=100);
      const boxes=body?.boxes===undefined ? [{id:body?.id,items:body?.items}] : body.boxes;
      if (typeof body?.round!=='string' || typeof body.id!=='string' || !/^[a-f0-9-]{36}$/.test(body.id) ||
          !validRevision(body.selectionRevision) || body.website!=='' ||
          typeof body.customer!=='string' || !body.customer.trim() || body.customer.trim().length>100 || /[\x00-\x1f]/.test(body.customer) ||
          !Array.isArray(boxes) || !boxes.length || boxes.length>10 ||
          boxes.some(b=>typeof b?.id!=='string' || !/^[a-f0-9-]{36}$/.test(b.id) || !validItems(b.items)) ||
          new Set(boxes.map(b=>b.id)).size!==boxes.length || (boxes.length>1 && boxes.some(b=>b.id===body.id)) ||
          boxes.reduce((sum,b)=>sum+b.items.reduce((n,i)=>n+i.quantity,0),0)>300) return json({error:'body'},400);
      const customer=body.customer.trim(), plain=boxes.map(b=>b.items.map(({product,quantity})=>({product,quantity})));
      const submission=hex(await hash(JSON.stringify(boxes.length===1?[customer,plain[0]]:[customer,plain])));
      const allItems=plain.flat();
      // Public submissions share the admin stock revision: concurrent saves can never overwrite orders.
      for(let attempt=0;attempt<3;attempt++) {
        const round=await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first();
        if(!round) return json({error:'round_changed'},409);
        const orders=JSON.parse(round.orders_json), old=orders.filter(o=>boxes.some(b=>b.id===o.id));
        // A lost response can be retried even after the baker has edited or closed the order.
        if(old.length) return old.length===boxes.length && old.every(o=>o.source==='website' && o.submission===submission) ? json({ok:true}) : json({error:'duplicate'},409);
        if(!['planned','baking'].includes(roundState(round,today))) return json({error:'round_changed'},409);
        const selection=await selectionFor(round.id);
        if(selection.revision!==body.selectionRevision || !selection.products.length || allItems.some(i=>!selection.products.includes(i.product))) return json({error:'selection_changed'},409);
        // Limits count requests, not boxes: a multi-box request is one visitor action.
        const requests=new Map(orders.filter(o=>o.source==='website').map(o=>[o.group || o.id,o]));
        if(requests.size>=500 || [...requests.values()].filter(o=>Date.parse(o.createdAt)>Date.now()-60000).length>=20) return json({error:'rate_limit'},429);
        const now=new Date().toISOString();
        boxes.forEach((box,index)=>{
          const items=plain[index].map(({product,quantity})=>({product,quantity,unitCents:unitPrices[product] ?? 0}));
          const order={id:box.id,number:today.replaceAll('-','')+'-'+box.id.slice(0,8).toUpperCase(),customer,items,kind:'preorder',status:'active',source:'website',priceEstimate:true,pricingPending:items.some(i=>unitPrices[i.product]===undefined),submission,createdAt:now,updatedAt:now};
          if(boxes.length>1) Object.assign(order,{group:body.id,box:{index:index+1,count:boxes.length}});
          orders.push(order);
        });
        const result=await db.prepare(`UPDATE wishlist_rounds SET orders_json=?,stock_revision=stock_revision+1
          WHERE id=? AND stock_revision=? AND revision=? AND status IN ('planned','baking') AND (end_date IS NULL OR end_date>=?)
          AND EXISTS(SELECT 1 FROM wishlist_selections WHERE round_id=? AND revision=?)`)
          .bind(JSON.stringify(orders),round.id,round.stock_revision,round.revision,today,round.id,selection.revision).run();
        if(result.meta.changes) return json({ok:true});
      }
      return json({error:'round_changed'},409);
    }
    if (path === '/api/wishlist/selection' && request.method === 'GET') {
      const rows = (await db.prepare('SELECT * FROM wishlist_rounds ORDER BY start_date,created_at,id').all()).results;
      const voting = await db.prepare(voteRoundQuery).bind(today,today).first();
      const stockRounds = rows.filter(r=>r.status!=='closed').map(r=>({
        round:{id:r.id,name:r.name},products:JSON.parse(r.stock_json).filter(item=>item.available && item.quantity !== 0).map(item=>item.product)
      })).filter(r=>r.products.length);
      const requested = url.searchParams.get('round');
      const chosen = requested ? rows.find(r=>r.id===requested && r.status!=='closed') : rows.find(r=>r.id === voting?.id) || rows.find(r=>stockRounds.some(s=>s.round.id===r.id));
      const round = chosen ? {id:chosen.id,name:chosen.name,start_date:chosen.start_date,end_date:chosen.end_date,status:chosen.status,state:roundState(chosen,today)} : null;
      // Never expose internal stock quantities, revisions or visitor data publicly.
      return json({round,selection:await selectionFor(round?.id),stock:stockRounds});
    }
    if (path === '/api/wishlist/selection' && request.method === 'PUT') {
      let body; try { body = await bodyOf(request); } catch { return json({error:'body'},400); }
      if (typeof body?.round !== 'string' || !Number.isSafeInteger(body.revision) || body.revision < 0 ||
          !Array.isArray(body.products) || body.products.length > products.size ||
          body.products.some(id=>!products.has(id)) || new Set(body.products).size !== body.products.length) return json({error:'body'},400);
      // The round and revision checks are part of the write, including the first publication.
      const result = await db.prepare(`INSERT INTO wishlist_selections(round_id,products_json,revision)
        SELECT ?,?,1 WHERE EXISTS(SELECT 1 FROM wishlist_rounds WHERE id=? AND status IN ('planned','baking') AND (end_date IS NULL OR end_date>=?))
        AND (EXISTS(SELECT 1 FROM wishlist_selections WHERE round_id=? AND revision=?) OR
          (?=0 AND NOT EXISTS(SELECT 1 FROM wishlist_selections WHERE round_id=?)))
        ON CONFLICT(round_id) DO UPDATE SET products_json=excluded.products_json,revision=wishlist_selections.revision+1
        WHERE wishlist_selections.revision=?`).bind(body.round,JSON.stringify(body.products),body.round,today,body.round,body.revision,body.revision,body.round,body.revision).run();
      return result.meta.changes ? json({ok:true}) : json({error:'selection_changed'},409);
    }
    if (path === '/api/wishlist/admin' && request.method === 'GET') {
      const roundRows = await db.prepare("SELECT * FROM wishlist_rounds ORDER BY CASE WHEN status='closed' THEN 1 ELSE 0 END,start_date DESC,created_at DESC,rowid DESC").all();
      const preferred = await db.prepare(voteRoundQuery).bind(today,today).first();
      const selected = url.searchParams.get('round') || preferred?.id || roundRows.results[0]?.id;
      const chosen = roundRows.results.find(r=>r.id===selected);
      if (selected && !chosen) return json({error:'not_found'},404);
      const counts = await db.prepare('SELECT product_id, COUNT(*) AS count FROM wishlist_votes WHERE round_id=? GROUP BY product_id ORDER BY count DESC, product_id').bind(selected || '').all();
      const visitors = await db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS count FROM wishlist_votes WHERE round_id=?').bind(selected || '').first();
      return json({rounds:roundRows.results.map(({stock_json,orders_json,...r})=>({...r,state:roundState(r,today)})),selected,counts:counts.results,visitors:visitors.count,selection:await selectionFor(selected),orders:JSON.parse(chosen?.orders_json || '[]'),unitPrices,stock:{items:chosen ? JSON.parse(chosen.stock_json) : [],revision:chosen?.stock_revision || 0}});
    }
    if (path === '/api/wishlist/orders' && request.method === 'PUT') {
      let body; try { body = await bodyOf(request,8192); } catch { return json({error:'body'},400); }
      if (typeof body?.round !== 'string' || !validRevision(body.revision) || !validRevision(body.roundRevision) ||
          typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/.test(body.id) || !['save','cancel'].includes(body.action)) return json({error:'body'},400);
      const round = await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first();
      if (!round || round.status === 'closed') return json({error:'round_changed'},409);
      const orders = JSON.parse(round.orders_json), old = orders.find(o=>o.id===body.id);
      const kind = body.kind ?? 'stock';
      if (!['stock','preorder'].includes(kind)) return json({error:'body'},400);
      // Safe retry after a lost response: the same order cannot deduct stock twice.
      if (body.action === 'save' && old && !old.priceEstimate && body.revision < round.stock_revision && JSON.stringify(old.items)===JSON.stringify(body.items) && old.customer===body.customer && (old.kind || 'stock')===kind && old.status==='active') return json({ok:true});
      if (body.action==='cancel' && old?.status==='cancelled') return json({ok:true});
      if (round.stock_revision!==body.revision || round.revision!==body.roundRevision || old?.status==='cancelled') return json({error:'stock_changed'},409);
      if (body.action==='cancel' && !old) return json({error:'body'},400);
      if (body.action==='save' && (typeof body.customer!=='string' || !body.customer.trim() || body.customer.trim().length>100 ||
          !Array.isArray(body.items) || !body.items.length || body.items.length>products.size || new Set(body.items.map(i=>i?.product)).size!==body.items.length ||
          body.items.some(i=>!products.has(i?.product) || !Number.isSafeInteger(i.quantity) || i.quantity<1 || i.quantity>100000 || !Number.isSafeInteger(i.unitCents) || i.unitCents<0 || i.unitCents>1000000))) return json({error:'body'},400);
      const stock=JSON.parse(round.stock_json);
      if(old && old.kind!=='preorder') for(const item of old.items) {
        const s=stock.find(s=>s.product===item.product);
        if(!s || s.quantity===null || s.quantity+item.quantity>100000) return json({error:'unknown_stock'},400);
        if(s.quantity===0) s.available=true;
        s.quantity+=item.quantity;
      }
      if(body.action==='save' && kind==='stock') for(const item of body.items) {
        const s=stock.find(s=>s.product===item.product);
        if(!s || s.quantity===null) return json({error:'unknown_stock'},400);
        if(!s.available || s.quantity<item.quantity) return json({error:'insufficient_stock'},400);
        s.quantity-=item.quantity; if(s.quantity===0)s.available=false;
      }
      const now=new Date().toISOString();
      if(body.action==='cancel') {old.status='cancelled';old.updatedAt=now;}
      else {
        const order={id:body.id,number:old?.number || today.replaceAll('-','')+'-'+body.id.slice(0,8).toUpperCase(),customer:body.customer.trim(),
          items:body.items.map(({product,quantity,unitCents})=>({product,quantity,unitCents})),kind,status:'active',createdAt:old?.createdAt || now,updatedAt:now};
        if(old?.source==='website') Object.assign(order,{source:'website',submission:old.submission,pricingPending:false},old.group?{group:old.group,box:old.box}:{});
        if(old) orders[orders.indexOf(old)]=order; else orders.push(order);
      }
      const result=await db.prepare(`UPDATE wishlist_rounds SET stock_json=?,orders_json=?,stock_revision=stock_revision+1 WHERE id=? AND stock_revision=? AND revision=? AND status!='closed'`)
        .bind(JSON.stringify(stock),JSON.stringify(orders),body.round,body.revision,body.roundRevision).run();
      return result.meta.changes ? json({ok:true}) : json({error:'stock_changed'},409);
    }
    if (path === '/api/wishlist/rounds' && request.method === 'POST') {
      let body; try { body = await bodyOf(request); } catch { return json({error:'body'},400); }
      if (!validSchedule(body)) return json({error:'body'},400);
      const id = crypto.randomUUID();
      await db.prepare("INSERT INTO wishlist_rounds(id,name,start_date,end_date,status) VALUES (?,?,?,?,'planned')").bind(id,body.name.trim(),body.startDate,body.endDate).run();
      return json({id},201);
    }
    if (path === '/api/wishlist/rounds' && request.method === 'PUT') {
      let body; try { body = await bodyOf(request); } catch { return json({error:'body'},400); }
      if (!validSchedule(body) || typeof body.round !== 'string' || !validRevision(body.revision) || !['planned','baking','stock','closed'].includes(body.status)) return json({error:'body'},400);
      const result = await db.prepare(`UPDATE wishlist_rounds SET name=?,start_date=?,end_date=?,status=?,revision=revision+1,
        closed_at=CASE WHEN ?='closed' THEN COALESCE(closed_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ELSE NULL END
        WHERE id=? AND revision=?`).bind(body.name.trim(),body.startDate,body.endDate,body.status,body.status,body.round,body.revision).run();
      return result.meta.changes ? json({ok:true}) : json({error:'round_changed'},409);
    }
    if (path === '/api/wishlist/stock' && request.method === 'PUT') {
      let body; try { body = await bodyOf(request,4096); } catch { return json({error:'body'},400); }
      if (typeof body?.round !== 'string' || !validRevision(body.revision) || !validRevision(body.roundRevision) ||
          !Array.isArray(body.items) || body.items.length > products.size || new Set(body.items.map(item=>item?.product)).size !== body.items.length ||
          body.items.some(item=>!products.has(item?.product) || typeof item.available !== 'boolean' ||
            !(item.quantity === null || (Number.isSafeInteger(item.quantity) && item.quantity >= 0 && item.quantity <= 100000)) ||
            (item.quantity === 0 && item.available))) return json({error:'body'},400);
      const items = body.items.map(({product,available,quantity})=>({product,available,quantity}));
      const result = await db.prepare(`UPDATE wishlist_rounds SET stock_json=?,stock_revision=stock_revision+1
        WHERE id=? AND stock_revision=? AND revision=? AND status!='closed'`).bind(JSON.stringify(items),body.round,body.revision,body.roundRevision).run();
      return result.meta.changes ? json({ok:true}) : json({error:'stock_changed'},409);
    }
    if (path !== '/api/wishlist' || !['GET','PUT'].includes(request.method)) return json({error:'not_found'},404);
    const visitor = request.headers.get('X-Visitor-Id') || '';
    if (!/^[a-f0-9]{64}$/.test(visitor)) return json({error:'visitor'},400);
    const active = await db.prepare(voteRoundQuery).bind(today,today).first();
    if (!active) return request.method === 'GET' ? json({round:null,selected:[]}) : json({error:'round_changed'},409);
    const visitorHash = hex(await hash(active.id + ':' + visitor));
    if (request.method === 'GET') {
      const votes = await db.prepare('SELECT product_id FROM wishlist_votes WHERE round_id=? AND visitor_hash=?').bind(active.id,visitorHash).all();
      return json({round:active,selected:votes.results.map(v=>v.product_id)});
    }
    let body; try { body = await bodyOf(request); } catch { return json({error:'body'},400); }
    if (!products.has(body?.product) || typeof body?.selected !== 'boolean' || typeof body?.round !== 'string') return json({error:'body'},400);
    if (body.round !== active.id) return json({error:'round_changed'},409);
    // Round check belongs in the mutation too, so an in-flight vote cannot enter an archived round.
    const statement = body.selected
      ? db.prepare(`INSERT OR IGNORE INTO wishlist_votes(round_id,product_id,visitor_hash) SELECT ?,?,? WHERE ?=(${voteRoundQuery.replace('SELECT id,name,revision','SELECT id')})`).bind(active.id,body.product,visitorHash,active.id,today,today)
      : db.prepare(`DELETE FROM wishlist_votes WHERE round_id=? AND product_id=? AND visitor_hash=? AND ?=(${voteRoundQuery.replace('SELECT id,name,revision','SELECT id')})`).bind(active.id,body.product,visitorHash,active.id,today,today);
    const results = await db.batch([statement,db.prepare(voteRoundQuery).bind(today,today)]);
    if (results[1].results[0]?.id !== active.id) return json({error:'round_changed'},409);
    return json({ok:true});
  } catch {
    // No request data or credentials in logs/responses.
    return json({error:'unavailable'},503);
  }
}
