// Recipe quantities are served only through the authenticated administration API.
const defaultRecipeBook=(()=>{
  const ingredient=(name,quantity,unit='g')=>({name,quantity,unit});
  const parse=lines=>lines.split(';').map(line=>{const [quantity,unit,...name]=line.trim().split(' ');return ingredient(name.join(' '),Number(quantity),unit);});
  const recipes={};
  function add(id,name,kind,yieldAmount,lines,notes=''){recipes[id]={id,name,kind,yield:yieldAmount,ingredients:parse(lines),notes};}
  add('shell','Macaron','shell',70,'160 g eiwit;150 g witte suiker;190 g amandelbloem;170 g poedersuiker','70 shells = 35 complete macarons. Kleurstof apart voorzien.');
  add('chocolate-shell','Chocolate macaron','shell',70,'160 g eiwit;150 g witte suiker;180 g amandelbloem;10 g rauwe cacao;170 g poedersuiker');
  const base='140 g volle room;50 g witte suiker;65 g volle room;14 g maizena;';
  add('dark','Fondant ganache','filling',449,base+'100 g fondantchocolade;80 g boter');
  add('milk','Melkchocoladeganache','filling',449,base+'100 g melkchocolade;80 g boter');
  add('french','Franse botercrème','filling',715,'110 g witte suiker;30 g water;120 g eigeel;450 g boter;5 g vanille');
  add('tiramisu','Tiramisu botercrème','filling',695,'305 g boter;12 g melkpoeder;14 g water;170 g mascarpone;150 g witte suiker;9 g meringuepoeder;35 g tiramisu smaakpasta');
  add('banana','Banaan ganache met walnoot','filling',524,base+'100 g witte chocolade;50 g boter;30 g banaan smaakpasta;75 g walnoten','Circa 75 g getoaste, gehakte walnoten per basisrecept (voorlopige inschatting).');
  add('caramel-milk','Melkchocoladeganache met karamel','filling',449,base+'100 g melkchocolade;50 g boter;30 g karamel smaakpasta');
  add('coconut','Sweet coconut','filling',997,'350 g kokosschilfers;397 g gecondenseerde melk;250 ml kokosroom','Nestlé-blik: 305 ml = 397 g. Voorlopig geschatte opbrengst 997 g; 250 ml kokosroom is hiervoor als circa 250 g ingeschat. Vervang dit door het gewogen eindgewicht na het bereiden.');
  add('salted','Salted caramel','filling',470,'200 g witte suiker;60 g water;85 g boter;125 g volle room;1 tl vanille','Zout naar smaak; verdamping maakt de opbrengst onzeker.');
  add('pecan','Pecan caramel','filling',270,'110 g donkerbruine suiker;10 g glucose;10 g boter;10 g vanille;90 g volle room;40 g pecannoten','Circa 40 g gehakte pecannoten per basisrecept, inbegrepen in deze bereiding. Zout naar smaak. Controleer of 10 g vanille klopt.');
  add('brownies','Brownie · 28 × 37 cm (karton)','sweet',20,'340 g boter;410 g fondantchocolade;410 g witte suiker;135 g donkerbruine suiker;196 g eigeel;291 g eiwit;220 g bloem;3 el cacao;2 tl instant espresso;2 tl vanille;1.5 tl zout','Opbrengst 20 porties is een schatting bij circa 7 × 7 cm. Foto: 30 minuten op 175 °C, halverwege draaien. Au bain-marie chocolade en boter; suikers erbij; laten afkoelen; eieren in twee keer toevoegen; droge ingrediënten mengen.');
  add('pecan-bars','Pecan pie bars · 28 × 37 cm (karton)','sweet',20,'420 g bloem;100 g poedersuiker;380 g boter;0.5 tl zout;290 g witte suiker;56 g donkerbruine suiker;490 g glucose;110 g boter;5 stuk eieren;500 g pecannoten;1 tl vanille;0.75 tl zout','Bodem: eerste vier ingrediënten, 20 min op 180 °C. Vulling: overige ingrediënten mengen behalve noten; gehakte noten op bodem, vulling erop. Foto: 50–55 min; handgeschreven met vulling 180 °C, circa 70 min. Baktijd controleren.');
  add('brownies-small','Brownie · 23 × 33 cm','sweet',12,'250 g boter;300 g fondantchocolade;300 g witte suiker;100 g donkerbruine suiker;140 g eigeel;220 g eiwit;160 g bloem;2 el cacao;2 tl instant espresso;2 tl vanille;1 tl zout','Opbrengst 12 is een schatting. 30 min op 175 °C.');
  add('pecan-bars-small','Pecan pie bars · 23 × 33 cm','sweet',12,'300 g bloem;70 g poedersuiker;270 g boter;0.25 tl zout;232 g witte suiker;45 g donkerbruine suiker;392 g glucose;88 g boter;4 stuk eieren;400 g pecannoten;1 tl vanille;0.5 tl zout','Bodem: eerste vier ingrediënten, 20 min. Vulling: overige ingrediënten; 60–70 min volgens tabel.');

  add('spread','Speculoospasta','filling',1000,'1000 g speculoospasta','Kant-en-klare kern; benodigde massa, geen bereiding.');
 for(const id of ['pecan-bars','pecan-bars-small'])recipes[id].ingredients.forEach((ingredient,index)=>{ingredient.stage=index<4?'bodem':'vulling';});
 return recipes;
})();
// Pages Functions: only /api/wishlist/* invokes the backend.
const products = new Set([
  'macaron:surprise','macaron:speculaas','macaron:red-velvet','macaron:creme-brulee','macaron:hazelnoot',
  'macaron:bounty','macaron:lion','macaron:oreo','macaron:pecan-pie','macaron:brownie',
  'macaron:brownie-original','macaron:chunky-monkey','macaron:tiramisu','macaron:aardbei',
  'macaron:citroen','macaron:pistache','macaron:dubai-pistache',
  'sweet:brownies','sweet:salted-brownie-cookie','sweet:pecan-pie','sweet:koekjes','sweet:cupcakes'
]);
// Bound persisted recipes and per-round plans independently from orders and stock.
function validRecipeWorkspace(value){
  const record=v=>v && typeof v==='object' && !Array.isArray(v);
  const range=(n,min,max)=>Number.isFinite(n) && n>=min && n<=max;
  if(!record(value) || !record(value.recipes || {}) || !record(value.plans || {}))return false;
  const recipes=Object.entries(value.recipes || {}),plans=Object.entries(value.plans || {});
  return recipes.length<=100 && plans.length<=500 && recipes.every(([id,r])=>
    Object.hasOwn(defaultRecipeBook,id) && record(r) && typeof r.name==='string' && r.name.length<=100 &&
    r.kind===defaultRecipeBook[id].kind && range(r.yield,0,100000) && (r.kind!=='shell' || r.yield===70) && typeof r.notes==='string' && r.notes.length<=4000 &&
    Array.isArray(r.ingredients) && r.ingredients.length>0 && r.ingredients.length<=100 && r.ingredients.every(i=>record(i) &&
      typeof i.name==='string' && i.name.trim().length>0 && i.name.length<=100 && ['g','ml','tl','el','stuk','blik'].includes(i.unit) && range(i.quantity,0.001,100000) && (i.stage===undefined || ['bodem','vulling'].includes(i.stage)))) &&
    plans.every(([id,p])=>id.length<=100 && record(p) && range(p.buffer,0,100) && range(p.filling,1,100) && range(p.loss,0,100) && (p.fullTrays===undefined || typeof p.fullTrays==='boolean') &&
      (p.trayOverrides===undefined || record(p.trayOverrides) && Object.keys(p.trayOverrides).length<=products.size && Object.entries(p.trayOverrides).every(([product,enabled])=>products.has(product) && product.startsWith('macaron:') && typeof enabled==='boolean')) &&
      record(p.targets) && Object.entries(p.targets).length<=products.size && Object.entries(p.targets).every(([product,n])=>products.has(product) && Number.isSafeInteger(n) && range(n,0,100000)));
}
// Unit prices stay on the server and in the private admin API; visitors get only a total estimate.
const unitPrices = Object.fromEntries([...products].filter(id=>id.startsWith('macaron:') || ['sweet:brownies','sweet:pecan-pie'].includes(id)).map(id=>[id,id.startsWith('macaron:')?200:400]));
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers});
const hash = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
// Web Push (RFC 8291/8292), using the Workers Web Crypto API. No customer data
// leaves this backend: the encrypted payload contains only a generic alert.
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const unb64 = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const utf8 = value => new TextEncoder().encode(value);
const concat = (...parts) => {const result=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}return result;};
const pushSchemas = new WeakMap();
async function ensurePushSchema(db) {
  if (!pushSchemas.has(db)) {
    const ready=db.batch([
      db.prepare('CREATE TABLE IF NOT EXISTS push_config (id INTEGER PRIMARY KEY CHECK(id=1), public_key TEXT NOT NULL, private_jwk TEXT NOT NULL)'),
      db.prepare('CREATE TABLE IF NOT EXISTS push_subscriptions (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, language TEXT NOT NULL, owner TEXT NOT NULL, updated_at INTEGER NOT NULL)')
    ]).catch(error=>{pushSchemas.delete(db);throw error;});
    pushSchemas.set(db,ready);
  }
  await pushSchemas.get(db);
}
async function pushConfig(db) {
  let config=await db.prepare('SELECT * FROM push_config WHERE id=1').first();
  if (!config) {
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const publicKey=b64url(await crypto.subtle.exportKey('raw',pair.publicKey));
    const privateJwk=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
    await db.prepare('INSERT OR IGNORE INTO push_config(id,public_key,private_jwk) VALUES (1,?,?)').bind(publicKey,privateJwk).run();
    config=await db.prepare('SELECT * FROM push_config WHERE id=1').first();
  }
  return config;
}
function validPushEndpoint(value) {
  try {
    if(typeof value!=='string' || value.length>2048) return false;
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password && !url.port && !url.hash && (
      url.hostname==='fcm.googleapis.com' && /^\/(fcm\/send|wp)\/.+/.test(url.pathname) ||
      url.hostname==='updates.push.services.mozilla.com' && url.pathname.startsWith('/wpush/') ||
      url.hostname==='web.push.apple.com' && url.pathname.startsWith('/'));
  } catch {return false;}
}
function validPushKeys(keys) {
  try {return /^[A-Za-z0-9_-]{87}$/.test(keys?.p256dh) && unb64(keys.p256dh)[0]===4 && /^[A-Za-z0-9_-]{22}$/.test(keys?.auth);} catch {return false;}
}
async function hkdf(input,salt,info,length) {
  const key=await crypto.subtle.importKey('raw',input,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
}
async function encryptedPush(subscription,payload) {
  const receiver=unb64(subscription.p256dh), auth=unb64(subscription.auth);
  const remote=await crypto.subtle.importKey('raw',receiver,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const sender=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
  const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:remote},pair.privateKey,256));
  const ikm=await hkdf(shared,auth,concat(utf8('WebPush: info\0'),receiver,sender),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(ikm,salt,utf8('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(ikm,salt,utf8('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,concat(utf8(JSON.stringify(payload)),new Uint8Array([2]))));
  return concat(salt,new Uint8Array([0,0,16,0,sender.length]),sender,ciphertext);
}
async function deliverPush(db,config,row,kind='preorder',round=null) {
  if (!validPushEndpoint(row.endpoint)) return false;
  const copy={nl:{preorder:'Er is een nieuwe voorbestelling binnengekomen.',test:'Je meldingen werken op dit toestel.'},en:{preorder:'A new preorder has arrived.',test:'Notifications are working on this device.'},fr:{preorder:'Une nouvelle précommande est arrivée.',test:'Les notifications fonctionnent sur cet appareil.'}};
  const payload={title:kind==='test'?'Kiss My Cookie · Test':'Kiss My Cookie',body:(copy[row.language] || copy.nl)[kind],tag:kind==='test'?'kmc-test':'kmc-preorders',round};
  const jwt=b64url(utf8(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64url(utf8(JSON.stringify({aud:new URL(row.endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:'https://kissmycookie.be'})));
  const key=await crypto.subtle.importKey('jwk',JSON.parse(config.private_jwk),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const signature=b64url(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf8(jwt)));
  const body=await encryptedPush(row,payload);
  // Workers rejects redirect:'error' unless a compatibility flag is enabled.
  // Manual mode never forwards the subscription or VAPID token to a redirect.
  const response=await fetch(row.endpoint,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{
    Authorization:'vapid t='+jwt+'.'+signature+', k='+config.public_key,
    TTL:'86400',Urgency:'high','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'
  },body});
  if ([404,410].includes(response.status)) await db.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').bind(row.endpoint).run();
  if (!response.ok) console.error('Push service rejected delivery',response.status);
  return response.ok;
}
async function notifyPreorder(db,env,round) {
  await ensurePushSchema(db);
  const owner=hex(await hash(env.WISHLIST_ADMIN_KEY || ''));
  const rows=(await db.prepare('SELECT * FROM push_subscriptions WHERE owner=?').bind(owner).all()).results;
  if (!rows.length) return;
  const config=await pushConfig(db);
  await Promise.all(rows.map(row=>deliverPush(db,config,row,'preorder',round).catch(()=>console.error('Push service unavailable'))));
}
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
// What visitors can still buy: counted stock minus open preorders, which are only
// deducted from the count once an order is ready. Uncounted stock has no number.
function publicStock(round) {
  const reserved = new Map();
  for (const order of JSON.parse(round.orders_json || '[]')) if (order.status==='active' && order.kind==='preorder')
    for (const item of order.items) reserved.set(item.product,(reserved.get(item.product) || 0)+item.quantity);
  const free = JSON.parse(round.stock_json).filter(item=>item.available)
    .map(item=>({product:item.product,left:item.quantity===null?null:item.quantity-(reserved.get(item.product) || 0)}))
    .filter(item=>item.left===null || item.left>0);
  return {round:{id:round.id,name:round.name},products:free.map(item=>item.product),
    remaining:Object.fromEntries(free.filter(item=>item.left!==null).map(item=>[item.product,item.left]))};
}
function orderableProducts(round,selection,today) {
  const state=roundState(round,today);
  return ['planned','baking'].includes(state) ? selection.products :
    ['stock','ended'].includes(state) ? publicStock(round).products : [];
}
function fitsStock(round,items,today) {
  if(!['stock','ended'].includes(roundState(round,today)))return true;
  const stock=publicStock(round), totals=new Map();
  for(const item of items)totals.set(item.product,(totals.get(item.product) || 0)+item.quantity);
  return [...totals].every(([product,quantity])=>stock.products.includes(product) &&
    (stock.remaining[product]===undefined || quantity<=stock.remaining[product]));
}
const roundState = (round,today) => round.status === 'closed' || round.status === 'stock' ? round.status :
  round.end_date && round.end_date < today ? 'ended' : round.status === 'baking' || (round.start_date && round.start_date <= today) ? 'baking' : 'planned';
// Dates are inclusive calendar dates in Belgium, independent of the visitor's timezone.
const belgianToday = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const voteRoundQuery = `SELECT id,name,revision FROM wishlist_rounds
  WHERE status IN ('planned','baking') AND (end_date IS NULL OR end_date>=?)
  ORDER BY CASE WHEN status='baking' OR start_date<=? THEN 0 ELSE 1 END,COALESCE(start_date,'9999-12-31'),created_at,id LIMIT 1`;
export async function onRequest({request,env,waitUntil}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/,'');
  if (!['GET','PUT','POST'].includes(request.method)) return json({error:'method'},405);
  const origin = request.headers.get('Origin');
  if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({error:'origin'},403);
  const admin = path === '/api/wishlist/packaging' || path === '/api/wishlist/recipes' || path.startsWith('/api/wishlist/push') || path === '/api/wishlist/analytics' && request.method === 'GET' || path === '/api/wishlist/orders' || path === '/api/wishlist/admin' || path === '/api/wishlist/rounds' || path === '/api/wishlist/stock' || (path === '/api/wishlist/selection' && request.method !== 'GET');
  if (admin && !await authorized(request,env)) return json({error:'unauthorized'},401);
  if (!env.WISHLIST_DB) return json({error:'unavailable'},503);
  const db = env.WISHLIST_DB;
  const today = belgianToday();
  try {
    if (path === '/api/wishlist/admin' || path === '/api/wishlist/packaging') {
      await db.prepare('CREATE TABLE IF NOT EXISTS packaging_workspace (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, revision INTEGER NOT NULL)').run();
      await db.prepare('INSERT OR IGNORE INTO packaging_workspace (id,payload,revision) VALUES (1,?,0)').bind(JSON.stringify({items:['15x15x5','15x15x8','19x19x5','19x19x8','21x21x5','21x21x8','21x21x10'].map(id=>({id,quantity:null,macarons:null})),usage:[]})).run();
      // Fill the capacities the bakery measured once; later edits, also blanks, win.
      const stored=await db.prepare('SELECT * FROM packaging_workspace WHERE id=1').first(),workspace=JSON.parse(stored.payload);
      // The 19x19x8 box joined later: one in stock, two layers of sixteen. The new
      // revision makes an older open page reload before it can save.
      if(!workspace.items.some(box=>box.id==='19x19x8')){
        workspace.items.splice(workspace.items.findIndex(box=>box.id==='19x19x5')+1,0,{id:'19x19x8',quantity:1,macarons:32});
        await db.prepare('UPDATE packaging_workspace SET payload=?,revision=revision+1 WHERE id=1 AND revision=? AND payload=?').bind(JSON.stringify(workspace),stored.revision,stored.payload).run();
        Object.assign(stored,await db.prepare('SELECT * FROM packaging_workspace WHERE id=1').first());
      }
      if(!workspace.measured){
        const measured={'15x15x5':9,'15x15x8':18,'19x19x5':16,'19x19x8':32};
        workspace.items=workspace.items.map(box=>({...box,macarons:box.macarons ?? measured[box.id] ?? null}));workspace.measured=true;
        await db.prepare('UPDATE packaging_workspace SET payload=? WHERE id=1 AND revision=? AND payload=?').bind(JSON.stringify(workspace),stored.revision,stored.payload).run();
      }
    }
    if (path === '/api/wishlist/packaging' && request.method === 'PUT') {
      let body;try {body=await bodyOf(request,16384);} catch {return json({error:'body'},400);}
      if(!validRevision(body?.revision) || !['save','use','return'].includes(body.action))return json({error:'body'},400);
      const row=await db.prepare('SELECT * FROM packaging_workspace WHERE id=1').first(),packaging=JSON.parse(row.payload);
      // Repeating an already applied consumption/return is harmless.
      // An order can need several boxes; they are used and returned as one set.
      const used=packaging.usage.filter(item=>item.round===body.round && item.order===body.order);
      const boxes=Array.isArray(body.boxes)?body.boxes:[body.box];
      if(body.action==='use' && (!boxes.length || boxes.length>10 || boxes.some(id=>typeof id!=='string')))return json({error:'body'},400);
      if(body.action==='use' && used.length && used.map(item=>item.box).sort().join()===[...boxes].sort().join())return json({ok:true});
      if(body.action==='return' && !used.length && typeof body.round==='string' && typeof body.order==='string')return json({ok:true});
      if(row.revision!==body.revision)return json({error:'packaging_changed'},409);
      let round;
      if(body.action==='save') {
        if(!Array.isArray(body.items) || body.items.length!==packaging.items.length || new Set(body.items.map(i=>i?.id)).size!==packaging.items.length || body.items.some(i=>!packaging.items.some(b=>b.id===i?.id) || ![i.quantity,i.macarons].every(n=>n===null || Number.isSafeInteger(n) && n>=0 && n<=100000)))return json({error:'body'},400);
        packaging.items=body.items.map(({id,quantity,macarons})=>({id,quantity,macarons}));
      } else {
        if(typeof body.round!=='string' || typeof body.order!=='string')return json({error:'body'},400);
        round=await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first();
        const order=JSON.parse(round?.orders_json || '[]').find(o=>o.id===body.order);
        if(!order || round.status==='closed')return json({error:'round_changed'},409);
        if(body.action==='use') {
          // Capacities are per macaron; sweets are packed separately by hand.
          const chosen=boxes.map(id=>packaging.items.find(b=>b.id===id)),macarons=order.items.filter(i=>i.product.startsWith('macaron:')).reduce((s,i)=>s+i.quantity,0);
          if(used.length || order.status!=='active' || !macarons || chosen.some(box=>!box?.macarons) || macarons>chosen.reduce((s,box)=>s+box.macarons,0))return json({error:'box_fit'},400);
          if(packaging.usage.length+chosen.length>10000)return json({error:'body'},400);
          const at=new Date().toISOString();
          for(const box of chosen){
            if(box.quantity===null || box.quantity<1)return json({error:'box_stock'},400);
            box.quantity--;packaging.usage.push({round:body.round,order:body.order,box:box.id,at});
          }
        } else {
          for(const item of used){
            const box=packaging.items.find(b=>b.id===item.box);
            if(box.quantity===null || box.quantity>=100000)return json({error:'box_stock'},400);
            box.quantity++;
          }
          packaging.usage=packaging.usage.filter(item=>!used.includes(item));
        }
      }
      const guard=round?' AND EXISTS (SELECT 1 FROM wishlist_rounds WHERE id=? AND orders_json=? AND revision=? AND status!=\'closed\')':'';
      const statement=db.prepare('UPDATE packaging_workspace SET payload=?,revision=revision+1 WHERE id=1 AND revision=?'+guard);
      const result=await statement.bind(JSON.stringify(packaging),body.revision,...(round?[round.id,round.orders_json,round.revision]:[])).run();
      return result.meta.changes?json({ok:true}):json({error:'packaging_changed'},409);
    }
    if (path === '/api/wishlist/recipes') {
      await db.prepare('CREATE TABLE IF NOT EXISTS recipe_workspace (id TEXT PRIMARY KEY, payload TEXT NOT NULL, revision INTEGER NOT NULL)').run();
      if(request.method === 'GET') {
        const row=await db.prepare("SELECT payload,revision FROM recipe_workspace WHERE id='book'").first();
        const value=row ? JSON.parse(row.payload) : {};
        for(const [id,recipe] of Object.entries(value.recipes || {})){
          if(defaultRecipeBook[id]?.kind==='shell')recipe.yield=70;
          if(['pecan-bars','pecan-bars-small'].includes(id))recipe.ingredients.forEach((ingredient,index)=>{ingredient.stage ||= index<4?'bodem':'vulling';});
          if(id==='banana'){
            if(!recipe.ingredients.some(i=>/walnoot|walnoten/i.test(i.name))){recipe.ingredients.push({name:'walnoten',quantity:75,unit:'g'});if(recipe.yield===449)recipe.yield=524;}
            if(recipe.notes==='Getoaste gehakte walnoten: hoeveelheid ontbreekt op foto; apart aanvullen.')recipe.notes=defaultRecipeBook.banana.notes;
          }
          if(id==='coconut'){
            const milk=recipe.ingredients.find(i=>i.name==='gecondenseerde melk' && i.unit==='blik' && i.quantity===1);
            if(milk){milk.unit='g';milk.quantity=397;if(recipe.yield===0)recipe.yield=997;}
            if(recipe.notes==='Blikinhoud en eindgewicht onbekend. Weeg de opbrengst vóór definitieve planning.')recipe.notes=defaultRecipeBook.coconut.notes;
          }
          if(id==='pecan' && !recipe.ingredients.some(i=>i.name.toLowerCase().includes('pecan'))){recipe.ingredients.push({name:'pecannoten',quantity:40,unit:'g'});if(recipe.yield===230)recipe.yield=270;}
          if(id==='pecan' && recipe.notes==='Zout en pecannoten ontbreken als hoeveelheid op foto. Controleer of 10 g vanille klopt.')recipe.notes=defaultRecipeBook.pecan.notes;
        }
        return json({defaults:defaultRecipeBook,value,revision:row?.revision || 0});
      }
      if(request.method !== 'PUT')return json({error:'method'},405);
      let body;try{body=await bodyOf(request,120000);}catch{return json({error:'body'},400);}
      if(!validRevision(body?.revision) || !validRecipeWorkspace(body.value))return json({error:'body'},400);
      const result=await db.prepare(`INSERT INTO recipe_workspace(id,payload,revision) SELECT 'book',?,1 WHERE ?=0 OR EXISTS(SELECT 1 FROM recipe_workspace WHERE id='book' AND revision=?)
        ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,revision=recipe_workspace.revision+1 WHERE recipe_workspace.revision=?`)
        .bind(JSON.stringify(body.value),body.revision,body.revision,body.revision).run();
      if(!result.meta.changes)return json({error:'changed'},409);
      return json({ok:true,revision:body.revision+1});
    }
    if (path === '/api/wishlist/push' || path === '/api/wishlist/push/test') {
      await ensurePushSchema(db);
      const owner = hex(await hash(env.WISHLIST_ADMIN_KEY));
      const config = await pushConfig(db);
      if (path === '/api/wishlist/push' && request.method === 'GET') return json({publicKey:config.public_key});
      if (request.method !== 'POST') return json({error:'method'},405);
      let body; try { body = await bodyOf(request,4096); } catch { return json({error:'body'},400); }
      if (!validPushEndpoint(body?.endpoint)) return json({error:'body'},400);
      if (path === '/api/wishlist/push/test') {
        const row = await db.prepare('SELECT * FROM push_subscriptions WHERE endpoint=? AND owner=?').bind(body.endpoint,owner).first();
        if (!row) return json({error:'not_found'},404);
        const result = await deliverPush(db,config,row,'test');
        return result ? json({ok:true}) : json({error:'delivery'},502);
      }
      if (body.action === 'remove') {
        await db.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND owner=?').bind(body.endpoint,owner).run();
        return json({ok:true});
      }
      if (body.action !== 'subscribe' || !validPushKeys(body.keys) || !['nl','en','fr'].includes(body.language)) return json({error:'body'},400);
      // Bound the number of registered devices, including abandoned installations.
      await db.prepare("DELETE FROM push_subscriptions WHERE updated_at<? OR owner<>?").bind(Date.now()-365*86400000,owner).run();
      const existing = await db.prepare('SELECT endpoint FROM push_subscriptions WHERE endpoint=?').bind(body.endpoint).first();
      const count = await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first();
      if (!existing && count.count>=30) return json({error:'limit'},409);
      await db.prepare(`INSERT INTO push_subscriptions(endpoint,p256dh,auth,language,owner,updated_at) VALUES (?,?,?,?,?,?)
        ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,language=excluded.language,owner=excluded.owner,updated_at=excluded.updated_at`)
        .bind(body.endpoint,body.keys.p256dh,body.keys.auth,body.language,owner,Date.now()).run();
      return json({ok:true});
    }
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
      if(!round || selection.revision!==body.selectionRevision || body.items.some(i=>!orderableProducts(round,selection,today).includes(i.product)) || !fitsStock(round,body.items,today)) return json({error:'selection_changed'},409);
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
        if(roundState(round,today)==='closed') return json({error:'round_changed'},409);
        const selection=await selectionFor(round.id);
        if(selection.revision!==body.selectionRevision || allItems.some(i=>!orderableProducts(round,selection,today).includes(i.product)) || !fitsStock(round,allItems,today)) return json({error:'selection_changed'},409);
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
          WHERE id=? AND stock_revision=? AND revision=? AND status<>'closed'
          AND COALESCE((SELECT revision FROM wishlist_selections WHERE round_id=?),0)=?`)
          .bind(JSON.stringify(orders),round.id,round.stock_revision,round.revision,round.id,selection.revision).run();
        if(result.meta.changes) {
          // Delivery failure must never turn a saved order into a failed submission.
          const delivery = notifyPreorder(db,env,round.id).catch(()=>console.error('Preorder push delivery failed'));
          if (waitUntil) waitUntil(delivery); else await delivery;
          return json({ok:true});
        }
      }
      return json({error:'round_changed'},409);
    }
    if (path === '/api/wishlist/selection' && request.method === 'GET') {
      const rows = (await db.prepare('SELECT * FROM wishlist_rounds ORDER BY start_date,created_at,id').all()).results;
      const voting = await db.prepare(voteRoundQuery).bind(today,today).first();
      const stockRounds = rows.filter(r=>r.status!=='closed').map(publicStock).filter(r=>r.products.length);
      const requested = url.searchParams.get('round');
      const chosen = requested ? rows.find(r=>r.id===requested && r.status!=='closed') : rows.find(r=>r.id === voting?.id) || rows.find(r=>stockRounds.some(s=>s.round.id===r.id));
      const round = chosen ? {id:chosen.id,name:chosen.name,start_date:chosen.start_date,end_date:chosen.end_date,status:chosen.status,state:roundState(chosen,today)} : null;
      // Only the remaining number of available products is public, never orders, hidden counts, revisions or visitor data.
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
      const packagingRow=await db.prepare('SELECT * FROM packaging_workspace WHERE id=1').first();
      return json({packaging:{...JSON.parse(packagingRow.payload),revision:packagingRow.revision},rounds:roundRows.results.map(({stock_json,orders_json,...r})=>({...r,state:roundState(r,today)})),selected,counts:counts.results,visitors:visitors.count,selection:await selectionFor(selected),orders:JSON.parse(chosen?.orders_json || '[]'),unitPrices,stock:{items:chosen ? JSON.parse(chosen.stock_json) : [],revision:chosen?.stock_revision || 0}});
    }
    if (path === '/api/wishlist/orders' && request.method === 'POST') {
      let body; try { body = await bodyOf(request,262144); } catch { return json({error:'body'},400); }
      if (typeof body?.round!=='string' || !Array.isArray(body.labels) || !body.labels.length || body.labels.length>500 ||
          body.labels.some(label=>typeof label?.id!=='string') || new Set(body.labels.map(label=>label.id)).size!==body.labels.length) return json({error:'body'},400);
      const round=await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first();
      if(!round)return json({error:'round_changed'},409);
      const orders=JSON.parse(round.orders_json),now=new Date().toISOString();
      for(const label of body.labels){
        const order=orders.find(order=>order.id===label.id);
        if(!order || order.status!=='active' || (order.updatedAt || null)!==(label.updatedAt || null))return json({error:'order_changed'},409);
        order.customerLabelPrintedAt=now;
      }
      const result=await db.prepare('UPDATE wishlist_rounds SET orders_json=?,stock_revision=stock_revision+1 WHERE id=? AND stock_revision=? AND revision=?')
        .bind(JSON.stringify(orders),body.round,round.stock_revision,round.revision).run();
      return result.meta.changes ? json({ok:true,printedAt:now}) : json({error:'stock_changed'},409);
    }
    if (path === '/api/wishlist/orders' && request.method === 'PUT') {
      let body; try { body = await bodyOf(request,8192); } catch { return json({error:'body'},400); }
      if (typeof body?.round !== 'string' || !validRevision(body.revision) || !validRevision(body.roundRevision) ||
          typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/.test(body.id) || !['save','cancel','complete','payment','customer-payment'].includes(body.action)) return json({error:'body'},400);
      const round = await db.prepare('SELECT * FROM wishlist_rounds WHERE id=?').bind(body.round).first();
      if (!round || round.status === 'closed') return json({error:'round_changed'},409);
      const orders = JSON.parse(round.orders_json), old = orders.find(o=>o.id===body.id);
      if(body.action==='payment' || body.action==='customer-payment'){
        if(typeof body.paid!=='boolean' || !old || old.status!=='active')return json({error:'body'},400);
        if(round.revision!==body.roundRevision || round.stock_revision!==body.revision)return json({error:'stock_changed'},409);
        const customerKey=name=>name.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ');
        const targets=body.action==='customer-payment'?orders.filter(order=>order.status==='active' && customerKey(order.customer)===customerKey(old.customer)):[old];
        const now=new Date().toISOString();
        for(const order of targets){order.paid=body.paid;order.updatedAt=now;}
        const result=await db.prepare("UPDATE wishlist_rounds SET orders_json=?,stock_revision=stock_revision+1 WHERE id=? AND stock_revision=? AND revision=? AND status!='closed'")
          .bind(JSON.stringify(orders),body.round,body.revision,body.roundRevision).run();
        return result.meta.changes ? json({ok:true}) : json({error:'stock_changed'},409);
      }
      const kind = body.kind ?? 'stock';
      if (!['stock','preorder'].includes(kind)) return json({error:'body'},400);
      // Safe retry after a lost response: the same order cannot deduct stock twice.
      if (body.action === 'save' && old && !old.priceEstimate && body.revision < round.stock_revision && JSON.stringify(old.items)===JSON.stringify(body.items) && old.customer===body.customer && (old.kind || 'stock')===kind && old.status==='active') return json({ok:true});
      if (body.action==='cancel' && old?.status==='cancelled') return json({ok:true});
      if (body.action==='complete' && old?.status==='active' && old.kind==='stock' && old.completedAt) return json({ok:true});
      if (round.stock_revision!==body.revision || round.revision!==body.roundRevision || old?.status==='cancelled') return json({error:'stock_changed'},409);
      if (body.action==='complete' && (!old || old.status!=='active' || old.kind!=='preorder')) return json({error:'body'},400);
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
      const reserved=new Map();
      for(const order of orders) if(order.id!==old?.id && order.status==='active' && order.kind==='preorder')
        for(const item of order.items)reserved.set(item.product,(reserved.get(item.product) || 0)+item.quantity);
      if(body.action==='complete' || body.action==='save' && kind==='stock') for(const item of body.action==='complete'?old.items:body.items) {
        const s=stock.find(s=>s.product===item.product);
        if(!s || s.quantity===null) return json({error:'unknown_stock'},400);
        if(!s.available || s.quantity-(reserved.get(item.product) || 0)<item.quantity) return json({error:'insufficient_stock'},400);
        s.quantity-=item.quantity; if(s.quantity===0)s.available=false;
      }
      const now=new Date().toISOString();
      if(body.action==='cancel') {old.status='cancelled';old.updatedAt=now;}
      else if(body.action==='complete') {old.kind='stock';old.completedAt=now;old.updatedAt=now;}
      else {
        const order={id:body.id,number:old?.number || today.replaceAll('-','')+'-'+body.id.slice(0,8).toUpperCase(),customer:body.customer.trim(),
          items:body.items.map(({product,quantity,unitCents})=>({product,quantity,unitCents})),kind,status:'active',createdAt:old?.createdAt || now,updatedAt:now};
        if(old?.paid!==undefined)order.paid=old.paid;
        if(old?.customerLabelPrintedAt && old.customer===order.customer && JSON.stringify(old.items)===JSON.stringify(order.items))order.customerLabelPrintedAt=old.customerLabelPrintedAt;
        if(old?.completedAt && kind==='stock') order.completedAt=old.completedAt;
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
