import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(), key='a'.repeat(43), auth={Authorization:'Bearer '+key};
async function fixture(){
  const db=localDatabase();
  const call=(path,method='POST',body,headers={Origin:'https://cookie.test'})=>onRequest({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/'+path,{method,headers:{'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined})});
  await db.prepare("INSERT INTO wishlist_selections(round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify(['macaron:speculaas','macaron:pecan-pie','sweet:brownies','sweet:pecan-pie','sweet:cupcakes'])).run();
  const admin=async()=> (await call('admin','GET',undefined,auth)).json();
  const body={id:crypto.randomUUID(),round:'first-round',selectionRevision:1,customer:'Websiteklant',website:'',items:[{product:'macaron:speculaas',quantity:6},{product:'sweet:brownies',quantity:2},{product:'sweet:pecan-pie',quantity:1}]};
  return {db,call,admin,body};
}
test('public estimates use server prices and orders enter the private overview without stock changes',async()=>{
  const {db,call,admin,body}=await fixture();
  let r=await call('estimate','POST',body);assert.equal(r.status,200);assert.deepEqual(await r.json(),{complete:true,totalCents:2400});
  assert.deepEqual(await (await call('estimate','POST',{...body,items:[{product:'macaron:pecan-pie',quantity:1}]})).json(),{complete:true,totalCents:200});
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
