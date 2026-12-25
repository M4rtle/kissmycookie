import {createRequire} from 'node:module';import {readFile,mkdir} from 'node:fs/promises';import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');const b=await chromium.launch({channel:'chrome',headless:true}),db=localDatabase(),on=await handler(),key='a'.repeat(43);
const P=['creme-brulee','pecan-pie','tiramisu','chunky-monkey','brownie','bounty'].map(x=>'macaron:'+x);
const mk=(n,customer,q,extra={})=>({id:crypto.randomUUID(),number:'20261220-000'+n,customer,status:'active',kind:'preorder',source:'website',createdAt:'2026-12-1'+n+'T10:00:00Z',updatedAt:'2026-12-18T10:00:00Z',items:P.slice(0,4).map(product=>({product,quantity:q,unitCents:200})),...extra});
const orders=[mk(1,'An Peeters',4),mk(2,'Bram Claes',2,{paid:true}),mk(3,'Cleo Maes',3,{items:[{product:P[0],quantity:16,unitCents:200},{product:'sweet:brownies',quantity:2,unitCents:400}]}),mk(4,'Dirk Jans',4,{kind:'stock',completedAt:'2026-12-20T10:00:00Z',customerLabelPrintedAt:'2026-12-20T10:00:00Z'}),mk(5,'An Peeters',1,{kind:'stock',paid:true,completedAt:'2026-12-20T10:00:00Z'})];
const stock=[...P.map((product,i)=>({product,quantity:[40,30,8,5,30,42][i],available:true})),{product:'sweet:brownies',quantity:3,available:true}];
await db.prepare("UPDATE wishlist_rounds SET start_date='2026-12-15',end_date='2099-01-07',status='baking',orders_json=?,stock_json=? WHERE id='first-round'").bind(JSON.stringify(orders),JSON.stringify(stock)).run();
await db.prepare("INSERT OR REPLACE INTO wishlist_selections (round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify(stock.map(s=>s.product))).run();
try{for(const w of [1440,390,320]){const c=await b.newContext({locale:'nl-BE',viewport:{width:w,height:1000}});
await c.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());if(u.pathname.startsWith('/api/wishlist')){const x=await on({request:new Request(q.url(),{method:q.method(),headers:q.headers(),body:q.postData()||undefined}),env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});return r.fulfill({status:x.status,headers:Object.fromEntries(x.headers),body:Buffer.from(await x.arrayBuffer())});}
const n=u.pathname==='/opvolging'?'/opvolging.html':u.pathname;try{await r.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf'}[extname(n)]||'application/octet-stream',body:await readFile(resolve('site','.'+n))});}catch{await r.fulfill({status:404,body:''});}});
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('https://cookie.test/opvolging?view=analytics#key='+key);await p.locator('#overview-stock tbody tr').first().waitFor();
const tiles=await p.locator('.overview-tile').evaluateAll(nodes=>nodes.map(n=>[n.dataset.filter,n.querySelector('strong').textContent.replace(/\s/g,' '),n.querySelector('small').textContent]));
assert.deepEqual(tiles,[['preorder','3','42 stuks te voorzien'],['unpaid','€ 104,00','3 van 5 orders'],['unprinted','4','4 van 5 orders']]);
const rows=await p.locator('#overview-stock tbody tr').evaluateAll(nodes=>nodes.map(n=>[...n.cells].map(cell=>cell.textContent)));
assert.deepEqual(rows[0],['Chunky Monkey (Macaron)','5','6','Tekort-1']);assert.deepEqual(rows[1],['Brownies (Cookies & sweets)','3','2','Laatste stuks1']);assert.deepEqual(rows[3].slice(1),['40','22','18']);
assert.equal(await p.locator('#overview-boxes tbody tr').count(),7);assert.ok(await p.locator('#round-context').isVisible());
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling at '+w);
for(const [language,word] of [['en','Short'],['fr','Manque'],['nl','Tekort']]){await p.locator('[data-language='+language+']').click();assert.equal(await p.locator('.overview-badge').first().textContent(),word);}
await mkdir('research',{recursive:true});await p.waitForTimeout(400);await p.screenshot({path:'research/dashboard-'+w+'.png',fullPage:true});
for(const [filter,,note] of tiles){
  await p.evaluate(()=>document.querySelector('#nav-analytics').click());await p.locator('.overview-tile[data-filter='+filter+']').click();
  assert.ok(await p.locator('#tab-orders').isVisible());assert.equal(await p.locator('#order-filter').inputValue(),filter);
  // Phones show one stage at a time; the stage buttons carry the counts.
  assert.equal(await p.locator('.order-card:not([hidden])').count(),{preorder:3,unpaid:3,unprinted:4}[filter]);
  if(w<760)assert.equal((await p.locator('#order-stage-switch .count-badge').allTextContents()).reduce((a,b)=>a+Number(b),0),{preorder:3,unpaid:3,unprinted:4}[filter]);
}
await p.evaluate(()=>document.querySelector('#nav-analytics').click());await p.locator('#overview-boxes>button').click();
assert.ok(await p.locator('#packaging-fields').isVisible());assert.deepEqual(errors,[]);
await c.close();}console.log('Dashboard overview: counts, stock after preorders, boxes, shortcuts, NL/EN/FR and 320/390/1440 verified.');}finally{await b.close();db.close();}
