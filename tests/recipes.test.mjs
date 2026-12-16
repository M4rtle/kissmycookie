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

test('bowl planning uses a 3 litre work zone in the 4.5 litre bowl and recipe-specific loads',()=>{
 assert.equal(KMCRecipes.mixer.bowlLiters,4.5);assert.equal(KMCRecipes.mixer.workingLiters,3);
 for(const id of ['shell','chocolate-shell','french','tiramisu','milk','dark','banana','caramel-milk','coconut','brownies','brownies-small','pecan-bars','pecan-bars-small']){
  const plan=KMCRecipes.planMixing(recipes[id]);assert.equal(plan.split,false,id);
  for(const part of plan.parts){assert.equal(part.status,'fits',id);assert.ok(part.estimatedLiters<=3,id);assert.ok(part.loadGrams<=part.limitGrams,id);}
 }
 assert.equal(KMCRecipes.planMixing(recipes.french).parts[0].limitGrams,1200);
 assert.equal(KMCRecipes.planMixing(recipes.milk).parts[0].limitGrams,2200);
 assert.ok(Math.abs(KMCRecipes.planMixing(recipes.coconut).parts[0].limitGrams-1200)<1e-6);
});
test('oversized shared ganache splits into equal weighed runs and shopping matches those exact runs',()=>{
 const result=calculate(recipes,{'macaron:pecan-pie':70,'macaron:bounty':70},{...settings,fullTrays:true});
 const batch=result.batches.find(b=>b.id==='milk'),part=batch.mixing.parts[0];assert.equal(part.runs,2);assert.ok(part.loadGrams<=2200);
 const card=KMCRecipePDF.cards(recipes,result).find(c=>c.id==='milk');assert.equal(card.repeat,2);assert.ok(card.output*card.repeat+1e-7>=batch.quantity);
 const totalWeighed=card.ingredients.reduce((sum,i)=>sum+i.quantity,0)*card.repeat;assert.ok(totalWeighed>=batch.quantity);
 const expectedMilk=card.ingredients.find(i=>i.name==='melkchocolade').quantity*card.repeat;
 assert.equal(result.ingredients.find(i=>i.name==='melkchocolade').quantity,expectedMilk);
});
test('airy cream splits earlier than ganache and base recipe PDFs use the same bowl assessment',()=>{
 const airy=KMCRecipes.planMixing(recipes.french,2);assert.equal(airy.parts[0].runs,2);assert.ok(airy.parts[0].estimatedLiters<=3);
 const edited={...recipes.french,ingredients:recipes.french.ingredients.map(i=>({...i,quantity:i.quantity*2}))};
 const card=KMCRecipePDF.baseCard(edited);assert.equal(card.repeat,2);assert.equal(card.mixing.parts[0].runs,2);assert.ok(card.mixing.parts[0].loadGrams<=1200);
 const edge=KMCRecipes.planMixing(recipes.french,1200/715);assert.ok(edge.parts[0].loadGrams<=1200);
});
test('pecan pie bottom and filling are checked separately and ingredient stages survive deletion',()=>{
 const recipe=recipes['pecan-bars'],plan=KMCRecipes.planMixing(recipe);
 assert.equal(plan.parts.length,2);assert.ok(plan.parts.reduce((sum,p)=>sum+p.loadGrams,0)>2200);assert.ok(plan.parts.every(p=>p.runs===1));
 assert.equal(plan.parts[0].ingredients.length,4);assert.equal(plan.parts[1].ingredients.length,8);
 const changed={...recipe,ingredients:recipe.ingredients.filter(i=>!(i.stage==='bodem'&&i.name==='zout'))};
 const parts=KMCRecipes.planMixing(changed).parts;assert.equal(parts[0].ingredients.length,3);assert.equal(parts[1].ingredients.length,8);
 const big={...recipe,ingredients:recipe.ingredients.map(i=>({...i,quantity:i.quantity*3}))};
 const oversized=KMCRecipes.planMixing(big);assert.equal(oversized.parts[0].runs,2);assert.equal(oversized.parts[1].runs,3);
});
test('caramel and ready-made spread never claim mixer capacity and unknown units remain unresolved',()=>{
 assert.equal(KMCRecipes.planMixing(recipes.salted,10).parts[0].method,'pan');assert.equal(KMCRecipes.planMixing(recipes.pecan).parts[0].status,'not-applicable');
 assert.equal(KMCRecipes.planMixing(recipes.spread,10).parts[0].method,'ready');
 const odd={...recipes.milk,ingredients:[...recipes.milk.ingredients,{name:'aardbei',quantity:1,unit:'stuk'}]};
 const plan=KMCRecipes.planMixing(odd);assert.equal(plan.unknown,true);assert.equal(plan.parts[0].status,'unknown');assert.equal(plan.parts[0].estimatedLiters,null);
});

test('banana ganache includes the provisional 75 g walnuts in bowl load and shopping',()=>{
 assert.equal(recipes.banana.ingredients.find(i=>i.name==='walnoten').quantity,75);assert.equal(recipes.banana.yield,524);
 const mixing=KMCRecipes.planMixing(recipes.banana);assert.equal(mixing.missingExtras,false);assert.equal(mixing.parts[0].loadGrams,524);
 const result=calculate(recipes,{'macaron:chunky-monkey':70},settings);assert.ok(result.ingredients.some(i=>i.name==='walnoten'&&i.quantity>0));
});
test('stored legacy banana recipes gain walnuts and pecan pie gains persistent recipe stages',async()=>{
 const db=localDatabase(),fn=await handler(),key='a'.repeat(43);
 const call=(method='GET',body)=>fn({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/recipes',{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})});
 const banana={...recipes.banana,yield:449,ingredients:recipes.banana.ingredients.filter(i=>i.name!=='walnoten'),notes:'Getoaste gehakte walnoten: hoeveelheid ontbreekt op foto; apart aanvullen.'};
 const bars={...recipes['pecan-bars'],ingredients:recipes['pecan-bars'].ingredients.map(({stage,...i})=>i)};
 assert.equal((await call('PUT',{revision:0,value:{recipes:{banana,'pecan-bars':bars},plans:{}}})).status,200);
 const saved=(await(await call()).json()).value;
 assert.equal(saved.recipes.banana.yield,524);assert.equal(saved.recipes.banana.ingredients.at(-1).quantity,75);
 assert.equal(saved.recipes['pecan-bars'].ingredients[0].stage,'bodem');assert.equal(saved.recipes['pecan-bars'].ingredients[4].stage,'vulling');
 const invalid={...bars,ingredients:bars.ingredients.map(i=>({...i,stage:'unknown'}))};
 assert.equal((await call('PUT',{revision:1,value:{recipes:{'pecan-bars':invalid},plans:{}}})).status,400);db.close();
});
