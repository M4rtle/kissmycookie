import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(),key='a'.repeat(43),auth={Authorization:'Bearer '+key};
async function fixture(){
  const db=localDatabase();
  const call=(path,body,headers=auth)=>onRequest({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/'+path,{method:body?'PUT':'GET',headers:{...headers,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})});
  const admin=async()=> (await call('admin')).json();
  const initial=await admin(),items=initial.packaging.items.map((b,i)=>({...b,quantity:i===0?2:0,macarons:i===0?9:null}));
  assert.equal((await call('packaging',{action:'save',revision:0,items})).status,200);
  const id=crypto.randomUUID();
  assert.equal((await call('orders',{id,round:'first-round',revision:0,roundRevision:0,action:'save',kind:'preorder',customer:'Box test',items:[{product:'macaron:speculaas',quantity:9,unitCents:200}]})).status,200);
  const use={action:'use',revision:1,round:'first-round',order:id,box:items[0].id};
  return {db,call,admin,items,use};
}
test('box stock is global, private, validated and revision protected',async()=>{
  const {db,call,admin,items}=await fixture();
  const body={action:'save',revision:1,items};
  assert.equal((await call('packaging',body,{})).status,401);
  assert.equal((await call('packaging',body,{...auth,Origin:'https://evil.test'})).status,403);
  for(const quantity of [-1,1.5,100001,'2'])assert.equal((await call('packaging',{...body,items:items.map((b,i)=>i===0?{...b,quantity}:b)})).status,400);
  assert.equal((await call('packaging',{...body,items:[...items.slice(1),items[1]]})).status,400);
  assert.equal((await call('packaging',{...body,revision:0})).status,409);
  const publicData=await (await call('selection')).json();assert.ok(!JSON.stringify(publicData).includes('packaging'));
  await db.prepare("INSERT INTO wishlist_rounds (id,name,status) VALUES ('other','Other','planned')").run();
  assert.deepEqual((await (await call('admin?round=other')).json()).packaging,(await admin()).packaging);db.close();
});
test('using and returning a box change stock exactly once; cancelling requires an explicit reusable return',async()=>{
  const {db,call,admin,use}=await fixture();
  assert.equal((await call('packaging',use)).status,200);
  assert.equal((await call('packaging',use)).status,200);
  let data=await admin();assert.equal(data.packaging.items[0].quantity,1);assert.equal(data.packaging.usage.length,1);
  assert.equal((await call('orders',{action:'cancel',round:use.round,id:use.order,revision:1,roundRevision:0})).status,200);
  assert.equal((await admin()).packaging.items[0].quantity,1);
  const back={...use,action:'return',revision:2};
  assert.equal((await call('packaging',back)).status,200);assert.equal((await call('packaging',back)).status,200);
  data=await admin();assert.equal(data.packaging.items[0].quantity,2);assert.equal(data.packaging.usage.length,0);db.close();
});
test('unknown, insufficient, incompatible and concurrently consumed boxes cannot be used',async()=>{
  const {db,call,admin,use,items}=await fixture();
  for(const change of [{quantity:0},{quantity:null},{macarons:null},{macarons:8}]){
    let data=await admin();
    assert.equal((await call('packaging',{action:'save',revision:data.packaging.revision,items:items.map((b,i)=>i===0?{...b,...change}:b)})).status,200);
    data=await admin();assert.equal((await call('packaging',{...use,revision:data.packaging.revision})).status,400);
    assert.equal((await admin()).packaging.usage.length,0);
  }
  let data=await admin();await call('packaging',{action:'save',revision:data.packaging.revision,items});
  data=await admin();const results=await Promise.all([call('packaging',{...use,revision:data.packaging.revision}),call('packaging',{...use,revision:data.packaging.revision})]);
  assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
  assert.equal((await admin()).packaging.items[0].quantity,1);
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  data=await admin();assert.equal((await call('packaging',{...use,action:'return',revision:data.packaging.revision})).status,409);db.close();
});
test('an order can use several boxes as one set and return them together',async()=>{
  const {db,call,admin,items}=await fixture(),order=crypto.randomUUID();
  const stocked=items.map((b,i)=>({...b,quantity:i<2?1:0,macarons:[9,16][i] ?? null})),[small,large]=stocked.map(b=>b.id);
  assert.equal((await call('packaging',{action:'save',revision:1,items:stocked})).status,200);
  assert.equal((await call('orders',{id:order,round:'first-round',revision:1,roundRevision:0,action:'save',kind:'preorder',customer:'Two boxes',items:[{product:'macaron:speculaas',quantity:20,unitCents:200}]})).status,200);
  const use={action:'use',revision:2,round:'first-round',order,boxes:[large,small]};
  for(const boxes of [[],[large],[large,'nope'],Array(11).fill(small)])assert.equal((await call('packaging',{...use,boxes})).status,400);
  assert.equal((await call('packaging',{...use,boxes:[large,large]})).status,400,'one box in stock cannot be used twice');
  assert.deepEqual((await admin()).packaging.items.map(b=>b.quantity).slice(0,2),[1,1],'a refused set changes nothing');
  assert.equal((await call('packaging',use)).status,200);assert.equal((await call('packaging',{...use,boxes:[small,large]})).status,200);
  let data=await admin();assert.deepEqual(data.packaging.items.map(b=>b.quantity).slice(0,2),[0,0]);assert.equal(data.packaging.usage.length,2);
  assert.equal((await call('packaging',{action:'return',revision:3,round:'first-round',order})).status,200);
  data=await admin();assert.deepEqual(data.packaging.items.map(b=>b.quantity).slice(0,2),[1,1]);assert.equal(data.packaging.usage.length,0);db.close();
});
test('measured capacities fill blanks once and never override later edits',async()=>{
  const {db,call,admin,items}=await fixture();
  await db.prepare('UPDATE packaging_workspace SET payload=?').bind(JSON.stringify({items:items.map((b,i)=>({...b,macarons:i===0?8:null})),usage:[]})).run();
  let data=await admin();assert.deepEqual(data.packaging.items.map(b=>b.macarons),[8,18,16,32,null,null,null]);
  assert.equal((await call('packaging',{action:'save',revision:data.packaging.revision,items:data.packaging.items.map(b=>({...b,macarons:null}))})).status,200);
  data=await admin();assert.ok(data.packaging.items.every(b=>b.macarons===null));db.close();
});

test('the 19x19x8 box is added once to an existing stock without touching counts or usage',async()=>{
  const {db,call,admin,items}=await fixture();
  const before=items.filter(b=>b.id!=='19x19x8').map((b,i)=>({...b,quantity:i+3})),usage=[{round:'first-round',order:'x',box:'15x15x5',at:'2026-12-20'}];
  await db.prepare('UPDATE packaging_workspace SET payload=?').bind(JSON.stringify({items:before,usage,measured:true})).run();
  const revision=(await db.prepare('SELECT revision FROM packaging_workspace').first()).revision;
  let data=await admin();
  assert.deepEqual(data.packaging.items.map(b=>b.id),['15x15x5','15x15x8','19x19x5','19x19x8','21x21x5','21x21x8','21x21x10']);
  assert.deepEqual(data.packaging.items.find(b=>b.id==='19x19x8'),{id:'19x19x8',quantity:1,macarons:32});
  assert.deepEqual(data.packaging.items.filter(b=>b.id!=='19x19x8'),before);assert.deepEqual(data.packaging.usage,usage);assert.equal(data.packaging.revision,revision+1);
  assert.equal((await call('packaging',{action:'save',revision,items:before})).status,409,'an older open page cannot remove the box');
  const used=data.packaging.items.map(b=>b.id==='19x19x8'?{...b,quantity:0}:b);
  assert.equal((await call('packaging',{action:'save',revision:revision+1,items:used})).status,200);
  data=await admin();assert.deepEqual(data.packaging.items,used,'later edits win');assert.equal(data.packaging.revision,revision+2);db.close();
});
