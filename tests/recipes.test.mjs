import test from 'node:test';
import assert from 'node:assert/strict';
import '../site/recipe-data.js';
import '../site/recipe-pdf.js';
import {localDatabase,handler} from './d1-local.mjs';
const {products,calculate}=globalThis.KMCRecipes;
const initialDb=localDatabase(),initialHandler=await handler();
const recipes=(await(await initialHandler({env:{WISHLIST_DB:initialDb,WISHLIST_ADMIN_KEY:'a'.repeat(43)},request:new Request('https://cookie.test/api/wishlist/recipes',{headers:{Authorization:'Bearer '+'a'.repeat(43)}})})).json()).defaults;
initialDb.close();
const settings={buffer:15,filling:18,loss:10};
test('70 shells yield 35 complete macarons; buffer and generous filling are separate',()=>{
 const r=calculate(recipes,{'macaron:brownie':35},settings);
 assert.equal(r.rows[0].count,41);
 assert.equal(r.batches.find(b=>b.id==='chocolate-shell').factor,2);
 assert.ok(Math.abs(r.batches.find(b=>b.id==='dark').quantity-811.8)<0.001);
});
test('shared milk ganache is combined; Chunky Monkey has a dark centre',()=>{
 const r=calculate(recipes,{'macaron:pecan-pie':10,'macaron:bounty':10,'macaron:chunky-monkey':10},{buffer:0,filling:20,loss:0});
 const milk=r.batches.filter(b=>b.id==='milk');assert.equal(milk.length,1);assert.equal(milk[0].quantity,280);assert.equal(milk[0].products.length,2);assert.equal(r.batches.find(b=>b.id==='dark').quantity,60);
 assert.ok(r.warnings.some(w=>w.includes('geschat')));
});
test('Milka maps to Surprise; whole trays round up and sugar/cream duplicate rows aggregate',()=>{
 assert.deepEqual(products['macaron:surprise'].parts,[['caramel-milk',.7],['spread',.3]]);
 const r=calculate(recipes,{'sweet:brownies':40,'sweet:pecan-pie':20},settings);
 assert.equal(r.batches.find(b=>b.id==='brownies').factor,3);assert.equal(r.batches.find(b=>b.id==='pecan-bars').factor,2);
 const milk=calculate(recipes,{'macaron:bounty':10},{buffer:0,filling:20,loss:0});
 assert.equal(milk.ingredients.find(i=>i.name==='volle room').quantity,64);
});
test('unknown product is explicit and edited measured filling yield changes scaling',()=>{
 const changed={...recipes,milk:{...recipes.milk,yield:400}};
 const r=calculate(changed,{'macaron:bounty':10,'macaron:oreo':10},{buffer:0,filling:20,loss:0});
 assert.equal(r.batches.find(b=>b.id==='milk').factor,.35);assert.ok(r.warnings.some(w=>w.includes('oreo')));
});
test('recipe workspace is private, durable across reads and guards concurrent edits',async()=>{
 const db=localDatabase(),handlerFn=await handler(),key='a'.repeat(43);
 const call=(method='GET',body,auth=true)=>handlerFn({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/recipes',{method,headers:{...(auth?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})});
 assert.equal((await call('GET',undefined,false)).status,401);
 assert.equal((await call('PUT',{revision:4,value:{}})).status,409);
 const initial=await(await call()).json();assert.deepEqual(initial.value,{});assert.equal(initial.revision,0);assert.equal(initial.defaults.shell.yield,70);
 const value={recipes:{},plans:{'first-round':{buffer:15,filling:18,loss:10,targets:{'macaron:surprise':35}}}};
 assert.equal((await call('PUT',{revision:0,value})).status,200);
 assert.equal((await call('PUT',{revision:0,value:{}})).status,409);
 assert.deepEqual((await(await call()).json()).value,value);
 assert.equal((await call('PUT',{revision:1,value})).status,200);
 assert.equal((await(await call()).json()).revision,2);
 assert.equal((await call('PUT',{revision:-1,value})).status,400);
 assert.equal((await call('PUT',{revision:2,value:{recipes:[],plans:{}}})).status,400);
 assert.equal((await call('PUT',{revision:2,value:{recipes:{},plans:{bad:{buffer:-1,filling:18,loss:10,targets:{}}}}})).status,400);
 assert.equal((await call('PUT',{revision:2,value:{recipes:{milk:recipes.milk},plans:{}}})).status,200);
 const publicSource=await import('node:fs/promises').then(fs=>fs.readFile(new URL('../site/recipe-data.js',import.meta.url),'utf8'));
 assert.ok(!publicSource.includes('140 g volle room'));db.close();
});

test('shell batches stay separate by flavour and PDF cards never scale a mixer batch above 70',()=>{
 const r=calculate(recipes,{'macaron:creme-brulee':36,'macaron:pecan-pie':36},{buffer:0,filling:18,loss:10});
 const shells=r.batches.filter(b=>b.id==='shell');assert.equal(shells.length,2);assert.ok(shells.every(b=>b.factor===2&&b.output===140));
 const cards=KMCRecipePDF.cards(recipes,r).filter(c=>c.kind==='shell');
 assert.ok(cards.every(c=>c.repeat===2&&c.output===70&&c.ingredients.find(i=>i.name==='eiwit').quantity===160));
 assert.equal(r.ingredients.find(i=>i.name==='eiwit').quantity,640);
});
test('pecan caramel includes 40 g chopped pecans and resolved attention points disappear',()=>{
 assert.equal(recipes.pecan.ingredients.find(i=>i.name==='pecannoten').quantity,40);
 assert.equal(recipes.pecan.yield,270);assert.match(recipes.pecan.notes,/gehakte/);
 const r=calculate(recipes,{'macaron:creme-brulee':35,'macaron:pecan-pie':35,'macaron:chunky-monkey':35},settings);
 assert.ok(!r.warnings.some(w=>w.includes('afwerking apart voorzien')||w.includes('Pecannoten toevoegen')||w.includes('Planning volgt de receptfoto')));
});
test('PDF preparations contain weighed totals and unknown coconut is explicitly a base recipe',()=>{
 const custom={...recipes,coconut:{...recipes.coconut,yield:0}};
 const r=calculate(custom,{'macaron:bounty':35},settings),cards=KMCRecipePDF.cards(custom,r);
 const milk=cards.find(c=>c.id==='milk');assert.equal(milk.repeat,1);assert.ok(milk.ingredients.find(i=>i.name==='melkchocolade').quantity>100);
 assert.equal(cards.find(c=>c.id==='coconut').unknown,true);
});

test('Nestle 305 ml tin is weighed as 397 g; coconut now scales instead of omitting shopping ingredients',()=>{
 assert.equal(recipes.coconut.ingredients.find(i=>i.name==='gecondenseerde melk').quantity,397);
 assert.equal(recipes.coconut.yield,997);
 const r=calculate(recipes,{'macaron:bounty':35},settings);
 assert.ok(r.ingredients.some(i=>i.name==='gecondenseerde melk'&&i.unit==='g'&&i.quantity>0));
 assert.ok(r.batches.find(b=>b.id==='coconut').factor>0);
});

test('compact bundle prints shared shell basis once, while retaining flavour batch counts',()=>{
 const result=calculate(recipes,{'macaron:creme-brulee':70,'macaron:pecan-pie':70,'macaron:brownie':70},settings);
 const original=KMCRecipePDF.cards(recipes,result),compact=KMCRecipePDF.consolidate(original);
 const shell=compact.find(c=>c.id==='shell');assert.equal(shell.repeat,6);assert.equal(shell.output,70);
 assert.equal(shell.ingredients.find(i=>i.name==='eiwit').quantity,160);
 assert.deepEqual(shell.allocations,[{product:'macaron:creme-brulee',repeat:3},{product:'macaron:pecan-pie',repeat:3}]);
 assert.equal(compact.filter(c=>c.kind==='shell').length,2);
 assert.equal(original.filter(c=>c.kind==='shell').length,3);
});

test('full trays finish every available shell pair with generous filling after buffer',()=>{
 const r=calculate(recipes,{'macaron:brownie':70},{...settings,fullTrays:true});
 const row=r.rows[0];assert.equal(row.buffered,81);assert.equal(row.count,105);assert.equal(row.upgraded,24);assert.equal(row.plateaus,3);
 const shell=r.batches.find(b=>b.id==='chocolate-shell');assert.equal(shell.output/2,row.count);
 assert.ok(Math.abs(r.batches.find(b=>b.id==='dark').quantity-105*18*1.1)<1e-8);
 const card=KMCRecipePDF.cards(recipes,r).find(c=>c.kind==='shell');assert.equal(card.repeat,3);assert.equal(card.output,70);assert.equal(card.ingredients[0].quantity,160);
});
test('rounding is independent per flavour and shared fillings combine the chosen finished counts',()=>{
 const r=calculate(recipes,{'macaron:pecan-pie':70,'macaron:bounty':70},{...settings,fullTrays:false,trayOverrides:{'macaron:pecan-pie':true}});
 assert.equal(r.rows.find(row=>row.id==='macaron:pecan-pie').count,105);assert.equal(r.rows.find(row=>row.id==='macaron:bounty').count,81);
 assert.ok(Math.abs(r.batches.find(b=>b.id==='milk').quantity-(105+81)*18*.7*1.1)<1e-8);
 assert.ok(Math.abs(r.batches.find(b=>b.id==='pecan').quantity-105*18*.3*1.1)<1e-8);
 const opposite=calculate(recipes,{'macaron:pecan-pie':70,'macaron:bounty':70},{...settings,fullTrays:true,trayOverrides:{'macaron:bounty':false}});
 assert.deepEqual(opposite.rows.map(row=>row.count),[105,81]);
});
test('tray rounding keeps exact tray multiples, zero targets, and sweets unchanged',()=>{
 const r=calculate(recipes,{'macaron:brownie':35,'macaron:tiramisu':0,'sweet:brownies':21},{...settings,buffer:0,fullTrays:true});
 assert.equal(r.rows.find(row=>row.id==='macaron:brownie').count,35);assert.ok(!r.rows.some(row=>row.id==='macaron:tiramisu'));
 assert.equal(r.rows.find(row=>row.id==='sweet:brownies').count,21);assert.equal(r.batches.find(b=>b.id==='brownies').factor,2);
});
test('per-flavour tray choices persist and malformed overrides are rejected',async()=>{
 const db=localDatabase(),fn=await handler(),key='a'.repeat(43);
 const call=(method='GET',body)=>fn({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/recipes',{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})});
 const plan={...settings,fullTrays:true,trayOverrides:{'macaron:bounty':false,'macaron:pecan-pie':true},targets:{'macaron:bounty':70,'macaron:pecan-pie':70}};
 const value={recipes:{},plans:{'first-round':plan}};
 assert.equal((await call('PUT',{revision:0,value})).status,200);assert.deepEqual((await(await call()).json()).value,value);
 for(const overrides of [[],{'macaron:bounty':'yes'},{'sweet:brownies':true},{unknown:true}]){
  assert.equal((await call('PUT',{revision:1,value:{recipes:{},plans:{'first-round':{...plan,trayOverrides:overrides}}}})).status,400);
 }
 assert.equal((await call('PUT',{revision:1,value:{recipes:{},plans:{'first-round':{...plan,fullTrays:'true'}}}})).status,400);db.close();
});
