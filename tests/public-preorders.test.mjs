import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(), key='a'.repeat(43), auth={Authorization:'Bearer '+key};
async function fixture(){
  const db=localDatabase();
  await db.prepare("UPDATE wishlist_rounds SET start_date='2026-01-01',end_date='2199-12-31' WHERE id='first-round'").run();
  const call=(path,method='POST',body,headers={Origin:'https://cookie.test'})=>onRequest({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/'+path,{method,headers:{'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined})});
  await db.prepare("INSERT INTO wishlist_selections(round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify(['macaron:speculaas','macaron:surprise','macaron:pecan-pie','sweet:brownies','sweet:pecan-pie','sweet:cupcakes'])).run();
  const admin=async()=> (await call('admin','GET',undefined,auth)).json();
  const body={id:crypto.randomUUID(),round:'first-round',selectionRevision:1,customer:'Websiteklant',website:'',items:[{product:'macaron:speculaas',quantity:6},{product:'sweet:brownies',quantity:2},{product:'sweet:pecan-pie',quantity:1}]};
  return {db,call,admin,body};
}
test('public estimates use server prices and orders enter the private overview without stock changes',async()=>{
  const {db,call,admin,body}=await fixture();
  let r=await call('estimate','POST',body);assert.equal(r.status,200);assert.deepEqual(await r.json(),{complete:true,totalCents:2400});
  assert.deepEqual(await (await call('estimate','POST',{...body,items:[{product:'macaron:pecan-pie',quantity:1}]})).json(),{complete:true,totalCents:200});
  assert.deepEqual(await (await call('estimate','POST',{...body,items:[{product:'macaron:surprise',quantity:2}]})).json(),{complete:true,totalCents:400});
  const malicious={...body,kind:'stock',status:'cancelled',items:body.items.map(i=>({...i,unitCents:1}))};
  r=await call('preorders','POST',malicious);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
  const data=await admin(), order=data.orders[0];
  assert.equal(order.kind,'preorder');assert.equal(order.source,'website');assert.equal(order.status,'active');assert.equal(order.priceEstimate,true);assert.equal(order.pricingPending,false);
  assert.deepEqual(order.items.map(i=>i.unitCents),[200,400,400]);assert.deepEqual(data.stock.items,[]);
  assert.equal(order.items.reduce((s,i)=>s+i.quantity*i.unitCents,0),2400);
  assert.equal((await call('preorders','POST',body)).status,200);assert.equal((await admin()).orders.length,1);
  assert.equal((await call('preorders','POST',{...body,customer:'Andere naam'})).status,409);
  for(const path of ['selection','']){
    const response=await call(path,'GET');const text=await response.text();
    assert.ok(!text.includes('Websiteklant'));assert.ok(!text.includes('unitPrices'));assert.ok(!text.includes('unitCents'));assert.ok(!text.includes('submission'));
  }
  assert.equal((await call('preorders','GET')).status,404);assert.equal((await call('orders','GET')).status,401);db.close();
});
test('only the current published selection in an open round can be estimated or ordered',async()=>{
  const {db,call,admin,body}=await fixture();
  for(const change of [{selectionRevision:0},{round:'missing'},{items:[{product:'macaron:citroen',quantity:1}]}])for(const path of ['preorders','estimate'])assert.equal((await call(path,'POST',{...body,...change})).status,409);
  for(const status of ['stock','closed']){
    await db.prepare("UPDATE wishlist_rounds SET status=? WHERE id='first-round'").bind(status).run();
    for(const path of ['preorders','estimate'])assert.equal((await call(path,'POST',body)).status,409);
  }
  await db.prepare("UPDATE wishlist_rounds SET status='planned',end_date='2000-01-01' WHERE id='first-round'").run();
  assert.equal((await call('preorders','POST',body)).status,409);
  assert.equal((await admin()).orders.length,0);db.close();
});
test('validation, same origin, honeypot, rate limits and concurrent submissions protect the public endpoint',async()=>{
  const {db,call,admin,body}=await fixture();
  for(const headers of [{},{Origin:'https://evil.test'},{Origin:'https://cookie.test','Sec-Fetch-Site':'cross-site'}])assert.equal((await call('preorders','POST',body,headers)).status,403);
  for(const change of [{website:'spam'},{customer:''},{customer:'x'.repeat(101)},{items:[]},{items:[...body.items,...body.items]},{items:[{product:'bad',quantity:1}]},{items:[{product:'sweet:brownies',quantity:101}]},{items:[{product:'sweet:brownies',quantity:0.5}]},{items:body.items.map(i=>({...i,quantity:100})).concat({product:'macaron:pecan-pie',quantity:1})}])assert.equal((await call('preorders','POST',{...body,...change})).status,400);
  assert.equal((await call('preorders','POST',{...body,customer:'x'.repeat(5000)})).status,400);
  const submissions=Array.from({length:3},()=>({...body,id:crypto.randomUUID()}));
  const results=await Promise.all(submissions.map(b=>call('preorders','POST',b)));
  assert.deepEqual(results.map(r=>r.status),[200,200,200]);assert.equal((await admin()).orders.length,3);
  for(let n=3;n<20;n++)assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID()})).status,200);
  assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID()})).status,429);
  assert.equal((await call('preorders','POST',submissions[0])).status,200);assert.equal((await admin()).orders.length,20);db.close();
});
test('unknown prices are explicit and a baker can price, edit, convert and cancel a website order',async()=>{
  const {db,call,admin,body}=await fixture();
  const unknown={...body,items:[{product:'sweet:cupcakes',quantity:2}]};
  assert.deepEqual(await (await call('estimate','POST',unknown)).json(),{complete:false,totalCents:null});
  assert.equal((await call('preorders','POST',unknown)).status,200);
  let data=await admin();assert.equal(data.orders[0].pricingPending,true);
  const edit={id:body.id,round:body.round,revision:data.stock.revision,roundRevision:data.rounds.find(r=>r.id===body.round).revision,action:'save',kind:'preorder',customer:'Aangepast',items:[{product:'sweet:cupcakes',quantity:2,unitCents:300}]};
  assert.equal((await call('orders','PUT',edit,auth)).status,200);
  data=await admin();assert.equal(data.orders[0].pricingPending,false);assert.equal(data.orders[0].source,'website');assert.equal(data.orders[0].priceEstimate,undefined);
  // Original visitor retries remain harmless after a baker edits the order.
  assert.equal((await call('preorders','POST',unknown)).status,200);assert.equal((await admin()).orders[0].customer,'Aangepast');
  await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify([{product:'sweet:cupcakes',quantity:10,available:true}])).run();
  assert.equal((await call('orders','PUT',{...edit,kind:'stock',revision:2},auth)).status,200);
  assert.equal((await admin()).stock.items[0].quantity,8);
  assert.equal((await call('orders','PUT',{...edit,action:'cancel',revision:3},auth)).status,200);
  assert.equal((await admin()).stock.items[0].quantity,10);db.close();
});
test('one request can hold several boxes under one name, stored atomically as separate orders',async()=>{
  const {db,call,admin,body}=await fixture();
  const boxes=[{id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:6}]},{id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:6},{product:'sweet:brownies',quantity:2}]},{id:crypto.randomUUID(),items:[{product:'sweet:cupcakes',quantity:4}]}];
  const request={...body,items:undefined,boxes};
  assert.equal((await call('preorders','POST',request)).status,200);
  let orders=(await admin()).orders;
  assert.equal(orders.length,3);assert.deepEqual(orders.map(o=>o.customer),['Websiteklant','Websiteklant','Websiteklant']);
  assert.deepEqual(orders.map(o=>o.box),[{index:1,count:3},{index:2,count:3},{index:3,count:3}]);
  assert.ok(orders.every(o=>o.group===body.id && o.kind==='preorder' && o.source==='website'));
  assert.deepEqual(orders.map(o=>o.pricingPending),[false,false,true]);
  // A lost response can be retried; a different request reusing the box ids cannot.
  assert.equal((await call('preorders','POST',request)).status,200);assert.equal((await admin()).orders.length,3);
  assert.equal((await call('preorders','POST',{...request,customer:'Andere naam'})).status,409);
  // Editing one box in the admin keeps it linked to its siblings.
  let data=await admin();
  const edit={id:boxes[0].id,round:body.round,revision:data.stock.revision,roundRevision:data.rounds.find(r=>r.id===body.round).revision,action:'save',kind:'preorder',customer:'Websiteklant',items:[{product:'macaron:speculaas',quantity:12,unitCents:200}]};
  assert.equal((await call('orders','PUT',edit,auth)).status,200);
  orders=(await admin()).orders;assert.deepEqual(orders[0].box,{index:1,count:3});assert.equal(orders[0].group,body.id);
  // A multi-box request counts as one request for the rate limit.
  for(let n=1;n<20;n++)assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID()})).status,200);
  assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID()})).status,429);
  db.close();
});
test('multi-box requests are validated as a whole',async()=>{
  const {db,call,admin,body}=await fixture();
  const box=(items=[{product:'macaron:speculaas',quantity:1}])=>({id:crypto.randomUUID(),items});
  const same=box();
  for(const boxes of [[],Array.from({length:11},()=>box()),[same,same],[{...box(),id:body.id},box()],[box(),box([])],[box(),{id:'bad',items:[{product:'macaron:speculaas',quantity:1}]}],
    [box([{product:'macaron:speculaas',quantity:100}]),box([{product:'macaron:speculaas',quantity:100}]),box([{product:'macaron:speculaas',quantity:100}]),box()]])
    assert.equal((await call('preorders','POST',{...body,items:undefined,boxes})).status,400);
  assert.equal((await call('preorders','POST',{...body,items:undefined,boxes:[box(),box([{product:'macaron:citroen',quantity:1}])]})).status,409);
  assert.equal((await admin()).orders.length,0);
  // Estimates may aggregate one product across boxes up to the overall cap.
  assert.deepEqual(await (await call('estimate','POST',{...body,items:[{product:'macaron:speculaas',quantity:150}]})).json(),{complete:true,totalCents:30000});
  db.close();
});

for(const state of ['stock','ended'])test('remaining stock can be reserved after baking: '+state,async()=>{
  const {db,call,body,admin}=await fixture();
  await db.prepare("UPDATE wishlist_rounds SET status=?,end_date=?,stock_json=? WHERE id='first-round'").bind(state==='stock'?'stock':'planned',state==='ended'?'2000-01-01':'2199-12-31',JSON.stringify([{product:'macaron:speculaas',quantity:5,available:true},{product:'sweet:brownies',quantity:9,available:false},{product:'sweet:cupcakes',quantity:null,available:true}])).run();
  const request={...body,items:[{product:'macaron:speculaas',quantity:3}]};
  for(const path of ['estimate','preorders'])assert.equal((await call(path,'POST',request)).status,200);
  assert.equal((await call('preorders','POST',request)).status,200,'retry is idempotent');
  for(const path of ['estimate','preorders']){
    assert.equal((await call(path,'POST',{...request,id:crypto.randomUUID()})).status,409,'cannot reserve more than free stock');
    assert.equal((await call(path,'POST',{...request,id:crypto.randomUUID(),items:[{product:'sweet:brownies',quantity:1}]})).status,409,'hidden stock cannot be ordered');
  }
  const boxes=[{id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:2}]},{id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:1}]}];
  assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID(),items:undefined,boxes})).status,409,'stock limit applies across boxes');
  assert.equal((await call('preorders','POST',{...request,id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:2}]})).status,200);
  assert.equal((await call('preorders','POST',{...request,id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:1}]})).status,409,'sold out');
  assert.equal((await admin()).orders.length,2);db.close();
});
