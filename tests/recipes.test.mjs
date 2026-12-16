import test from 'node:test';
import assert from 'node:assert/strict';
import '../site/recipe-data.js';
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
test('shared milk ganache is combined once across three flavours',()=>{
 const r=calculate(recipes,{'macaron:pecan-pie':10,'macaron:bounty':10,'macaron:chunky-monkey':10},{buffer:0,filling:20,loss:0});
 const milk=r.batches.filter(b=>b.id==='milk');assert.equal(milk.length,1);assert.equal(milk[0].quantity,340);assert.equal(milk[0].products.length,3);
 assert.ok(r.warnings.some(w=>w.includes('opbrengst onbekend')));
});
test('Milka maps to Surprise; whole trays round up and sugar/cream duplicate rows aggregate',()=>{
 assert.deepEqual(products['macaron:surprise'].parts,[['caramel-milk',.7],['spread',.3]]);
 const r=calculate(recipes,{'sweet:brownies':40,'sweet:pecan-pie':20},settings);
 assert.equal(r.batches.find(b=>b.id==='brownies').factor,3);assert.equal(r.batches.find(b=>b.id==='pecan-bars').factor,2);
 const milk=calculate(recipes,{'macaron:bounty':10},{buffer:0,filling:20,loss:0});
 assert.ok(Math.abs(milk.ingredients.find(i=>i.name==='volle room').quantity-205*140/449)<1e-8);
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
