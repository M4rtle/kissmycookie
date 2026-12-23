import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(),key='a'.repeat(43),auth={Authorization:'Bearer '+key};
async function fixture(){
  const db=localDatabase();
  const call=(path,method='GET',body,headers=auth)=>onRequest({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key},request:new Request('https://cookie.test/api/wishlist/'+path,{method,headers:{...headers,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})});
  await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify([{product:'macaron:speculaas',quantity:10,available:true}])).run();
  const admin=async()=> (await call('admin')).json();
  const body={id:crypto.randomUUID(),round:'first-round',revision:0,roundRevision:0,action:'save',customer:'Testklant',items:[{product:'macaron:speculaas',quantity:4,unitCents:250}]};
  return {db,call,admin,body};
}

test('payment status is private, revision protected and independent of stock and order processing',async()=>{
  const {db,call,admin,body}=await fixture();
  await call('orders','PUT',{...body,kind:'preorder'});
  const payment={round:body.round,id:body.id,revision:1,roundRevision:0,action:'payment',paid:true};
  assert.equal((await call('orders','PUT',payment,{})).status,401);
  for(const paid of ['true',1,null])assert.equal((await call('orders','PUT',{...payment,paid})).status,400);
  assert.equal((await call('orders','PUT',{...payment,id:crypto.randomUUID()})).status,400);
  assert.equal((await call('orders','PUT',{...payment,roundRevision:99})).status,409);
  assert.equal((await call('orders','PUT',payment)).status,200);
  let data=await admin();assert.equal(data.orders[0].paid,true);assert.equal(data.stock.items[0].quantity,10);
  assert.equal((await call('orders','PUT',{...payment,paid:false})).status,409);
  assert.equal((await call('orders','PUT',{...body,kind:'preorder',revision:2,customer:'Edited'})).status,200);
  assert.equal((await admin()).orders[0].paid,true);
  assert.equal((await call('orders','PUT',{...payment,revision:3,action:'complete'})).status,200);
  data=await admin();assert.equal(data.orders[0].paid,true);assert.equal(data.stock.items[0].quantity,6);
  assert.equal((await call('orders','PUT',{...payment,revision:4,paid:false})).status,200);
  data=await admin();assert.equal(data.orders[0].paid,false);assert.equal(data.stock.items[0].quantity,6);
  assert.ok(!JSON.stringify(await (await call('selection')).json()).includes('"paid"'));
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  assert.equal((await call('orders','PUT',{...payment,revision:5})).status,409);
  await db.prepare("UPDATE wishlist_rounds SET status='planned' WHERE id='first-round'").run();
  await call('orders','PUT',{...body,revision:5,action:'cancel'});
  assert.equal((await call('orders','PUT',{...payment,revision:6})).status,400);
  db.close();
});
test('customer payment updates matching active orders atomically across stages without changing stock',async()=>{
  const {db,call,admin,body}=await fixture();
  try{
    const orders=['Joke Tanghe',' ＪＯＫＥ　ＴＡＮＧＨＥ ','jo\u200bke tanghe','Sam Test','Joke Tanghe'].map((customer,i)=>({
      ...body,id:crypto.randomUUID(),customer,status:i===4?'cancelled':'active',kind:i===1?'stock':'preorder',paid:i===1
    }));
    await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(orders)).run();
    const payment={round:body.round,id:orders[0].id,revision:0,roundRevision:0,action:'customer-payment',paid:true};
    assert.equal((await call('orders','PUT',payment,{})).status,401);
    assert.equal((await call('orders','PUT',{...payment,paid:'true'})).status,400);
    assert.equal((await call('orders','PUT',{...payment,id:orders[4].id})).status,400);
    assert.equal((await call('orders','PUT',{...payment,roundRevision:99})).status,409);
    assert.equal((await call('orders','PUT',payment)).status,200);
    let data=await admin();
    assert.deepEqual(data.orders.map(o=>o.paid),[true,true,true,false,false]);
    assert.equal(data.stock.revision,1);assert.equal(data.stock.items[0].quantity,10);
    assert.equal((await call('orders','PUT',{...payment,paid:false})).status,409);
    assert.deepEqual((await admin()).orders.map(o=>o.paid),[true,true,true,false,false]);
    assert.equal((await call('orders','PUT',{...payment,revision:1,paid:false})).status,200);
    data=await admin();assert.ok(data.orders.every(o=>o.paid===false));
    await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
    assert.equal((await call('orders','PUT',{...payment,revision:2})).status,409);
  }finally{db.close();}
});

test('create, retry, edit and cancellation update private orders and stock together',async()=>{
  const {db,call,admin,body}=await fixture();
  assert.equal((await call('orders','PUT',body,{})).status,401);
  assert.equal((await call('orders','PUT',body,{...auth,Origin:'https://evil.test'})).status,403);
  assert.equal((await call('orders','PUT',body)).status,200);
  assert.equal((await call('orders','PUT',body)).status,200);
  let data=await admin();assert.equal(data.stock.items[0].quantity,6);assert.equal(data.orders.length,1);
  const edit={...body,revision:1,items:[{...body.items[0],quantity:10}]};
  assert.equal((await call('orders','PUT',edit)).status,200);
  data=await admin();assert.equal(data.stock.items[0].quantity,0);assert.equal(data.stock.items[0].available,false);
  const publicData=await (await call('selection')).json();assert.ok(!JSON.stringify(publicData).includes('Testklant'));assert.equal(publicData.stock.length,0);
  assert.equal((await call('orders','PUT',{...edit,action:'cancel',revision:2})).status,200);
  assert.equal((await call('orders','PUT',{...edit,action:'cancel',revision:2})).status,200);
  data=await admin();assert.equal(data.stock.items[0].quantity,10);assert.equal(data.stock.items[0].available,true);assert.equal(data.orders[0].status,'cancelled');db.close();
});
test('insufficient, invalid, unknown, stale and concurrent orders cannot alter stock',async()=>{
  const {db,call,admin,body}=await fixture();
  for(const items of [[{...body.items[0],quantity:11}],[{...body.items[0],quantity:-1}],[{...body.items[0],unitCents:1.5}],[...body.items,...body.items],[{...body.items[0],product:'bad'}]]){
    assert.equal((await call('orders','PUT',{...body,items})).status,400);
    assert.equal((await admin()).stock.items[0].quantity,10);
  }
  assert.equal((await call('orders','PUT',{...body,roundRevision:99})).status,409);
  const results=await Promise.all([call('orders','PUT',body),call('orders','PUT',{...body,id:crypto.randomUUID()})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await admin()).stock.items[0].quantity,6);
  await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify([{product:'macaron:speculaas',quantity:null,available:true}])).run();
  assert.equal((await call('orders','PUT',{...body,id:crypto.randomUUID(),revision:1})).status,400);
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  assert.equal((await call('orders','PUT',{...body,action:'cancel',revision:1})).status,409);db.close();
});

test('preorders without stock can be created, retried, edited and cancelled without publishing availability',async()=>{
  const {db,call,admin,body}=await fixture();
  await db.prepare("UPDATE wishlist_rounds SET stock_json='[]' WHERE id='first-round'").run();
  const preorder={...body,kind:'preorder'};
  assert.equal((await call('orders','PUT',preorder)).status,200);
  assert.equal((await call('orders','PUT',preorder)).status,200);
  let data=await admin();assert.equal(data.orders.length,1);assert.equal(data.orders[0].kind,'preorder');assert.deepEqual(data.stock.items,[]);
  const edit={...preorder,revision:1,items:[{...body.items[0],quantity:25}]};
  assert.equal((await call('orders','PUT',edit)).status,200);
  assert.equal((await admin()).orders[0].items[0].quantity,25);
  assert.equal((await call('orders','PUT',{...edit,revision:2,action:'cancel'})).status,200);
  assert.equal((await call('orders','PUT',{...edit,revision:2,action:'cancel'})).status,200);
  data=await admin();assert.deepEqual(data.stock.items,[]);assert.equal(data.orders[0].status,'cancelled');
  const publicData=await (await call('selection')).json();assert.equal(publicData.stock.length,0);assert.ok(!JSON.stringify(publicData).includes('Testklant'));
  db.close();
});

test('public remaining count excludes open preorders and hides fully reserved products',async()=>{
  const {db,call,admin}=await fixture();
  const order=(kind,quantity,status='active')=>({id:crypto.randomUUID(),customer:'Testklant',kind,status,items:[{product:'macaron:speculaas',quantity,unitCents:200}]});
  const stock=async orders=>{await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(orders)).run();return (await (await call('selection')).json()).stock;};
  assert.equal((await stock([order('preorder',3),order('preorder',4,'cancelled'),order('stock',5)]))[0].remaining['macaron:speculaas'],7);
  assert.deepEqual(await stock([order('preorder',10)]),[]);
  assert.equal((await admin()).stock.items[0].quantity,10,'the private count is unchanged');db.close();
});
test('conversion deducts stock exactly once and failed conversion preserves the preorder',async()=>{
  const {db,call,admin,body}=await fixture();
  const preorder={...body,kind:'preorder'};
  assert.equal((await call('orders','PUT',preorder)).status,200);
  const tooLarge={...preorder,kind:'stock',revision:1,items:[{...body.items[0],quantity:11}]};
  assert.equal((await call('orders','PUT',tooLarge)).status,400);
  let data=await admin();assert.equal(data.orders[0].kind,'preorder');assert.equal(data.stock.items[0].quantity,10);assert.equal(data.stock.revision,1);
  // An old preorder retry must never swallow a conversion to stock.
  assert.equal((await call('orders','PUT',{...body,kind:'stock'})).status,409);
  const convert={...body,kind:'stock',revision:1};
  assert.equal((await call('orders','PUT',convert)).status,200);
  assert.equal((await call('orders','PUT',convert)).status,200);
  data=await admin();assert.equal(data.orders[0].kind,'stock');assert.equal(data.stock.items[0].quantity,6);
  assert.equal((await call('orders','PUT',{...preorder,revision:2})).status,200);
  data=await admin();assert.equal(data.orders[0].kind,'preorder');assert.equal(data.stock.items[0].quantity,10);
  assert.equal((await call('orders','PUT',{...preorder,revision:3,action:'cancel'})).status,200);
  assert.equal((await admin()).stock.items[0].quantity,10);db.close();
});

test('preorders validate input, revisions, authentication and closed rounds',async()=>{
  const {db,call,admin,body}=await fixture();
  const preorder={...body,kind:'preorder'};
  assert.equal((await call('orders','PUT',preorder,{})).status,401);
  for(const change of [{kind:'invalid'},{items:[]},{customer:''},{items:[{...body.items[0],quantity:-1}]},{items:[{...body.items[0],product:'bad'}]}]){
    assert.equal((await call('orders','PUT',{...preorder,...change})).status,400);
  }
  const results=await Promise.all([call('orders','PUT',preorder),call('orders','PUT',{...preorder,id:crypto.randomUUID()})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await admin()).stock.items[0].quantity,10);
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  assert.equal((await call('orders','PUT',{...preorder,id:crypto.randomUUID(),revision:1})).status,409);db.close();
});

test('marking a preorder ready deducts persisted quantities once and preserves pricing and customer metadata',async()=>{
  const {db,call,admin,body}=await fixture();
  await call('orders','PUT',{...body,kind:'preorder'});
  const orders=(await admin()).orders;
  Object.assign(orders[0],{source:'website',submission:'original',group:'group',box:{index:1,count:2},priceEstimate:true,pricingPending:true});
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(orders)).run();
  const ready={round:body.round,id:body.id,revision:1,roundRevision:0,action:'complete',items:[{...body.items[0],quantity:1}],customer:'Ignored'};
  assert.equal((await call('orders','PUT',ready,{})).status,401);
  assert.equal((await call('orders','PUT',{...ready,revision:99})).status,409);
  assert.equal((await call('orders','PUT',ready)).status,200);
  assert.equal((await call('orders','PUT',ready)).status,200);
  let data=await admin();
  assert.equal(data.stock.items[0].quantity,6);assert.equal(data.stock.revision,2);
  const completed=data.orders[0];assert.equal(completed.kind,'stock');assert.ok(completed.completedAt);
  for(const [key,value] of Object.entries(orders[0]))if(!['kind','updatedAt'].includes(key))assert.deepEqual(completed[key],value);
  assert.equal((await call('orders','PUT',{...ready,action:'cancel',revision:2})).status,200);
  assert.equal((await call('orders','PUT',{...ready,revision:3})).status,409);
  data=await admin();assert.equal(data.stock.items[0].quantity,10);db.close();
});

test('ready action leaves preorders and stock untouched on missing or insufficient stock and concurrent completion',async()=>{
  const {db,call,admin,body}=await fixture();
  await call('orders','PUT',{...body,kind:'preorder',items:[{...body.items[0],quantity:10}]});
  const ready={round:body.round,id:body.id,revision:1,roundRevision:0,action:'complete'};
  assert.equal((await call('orders','PUT',{...ready,id:crypto.randomUUID()})).status,400);
  for(const stock of [[],[{product:body.items[0].product,quantity:null,available:true}],[{product:body.items[0].product,quantity:9,available:true}]]){
    await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify(stock)).run();
    assert.equal((await call('orders','PUT',ready)).status,400);
    const data=await admin();assert.deepEqual(data.stock.items,stock);assert.equal(data.stock.revision,1);assert.equal(data.orders[0].kind,'preorder');assert.equal(data.orders[0].completedAt,undefined);
  }
  await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify([{product:body.items[0].product,quantity:10,available:true}])).run();
  const results=await Promise.all([call('orders','PUT',ready),call('orders','PUT',ready)]);
  assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
  const data=await admin();assert.equal(data.stock.items[0].quantity,0);assert.equal(data.stock.items[0].available,false);assert.equal(data.stock.revision,2);
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  assert.equal((await call('orders','PUT',ready)).status,409);db.close();
});


test('batch print status is private, atomic, versioned and does not change stock',async()=>{
  const {db,call,admin,body}=await fixture();
  await call('orders','PUT',{...body,kind:'preorder'});
  let data=await admin();
  const labels=[{id:body.id,updatedAt:data.orders[0].updatedAt}];
  const mark={round:body.round,labels};
  assert.equal((await call('orders','POST',mark,{})).status,401);
  assert.equal((await call('orders','POST',mark,{...auth,Origin:'https://evil.test'})).status,403);
  for(const invalid of [[],[...labels,...labels],[null],[{}]])assert.equal((await call('orders','POST',{...mark,labels:invalid})).status,400);
  assert.equal((await call('orders','POST',{...mark,labels:[...labels,{id:crypto.randomUUID()}]})).status,409);
  assert.equal((await admin()).orders[0].customerLabelPrintedAt,undefined);
  assert.equal((await call('orders','POST',mark)).status,200);
  data=await admin();const printedAt=data.orders[0].customerLabelPrintedAt;
  assert.ok(printedAt);assert.equal(data.stock.items[0].quantity,10);
  assert.equal((await call('orders','POST',mark)).status,200,'safe retry and reprint');
  data=await admin();
  assert.equal((await call('orders','PUT',{...body,kind:'preorder',revision:data.stock.revision})).status,200);
  data=await admin();assert.ok(data.orders[0].customerLabelPrintedAt,'unchanged label keeps status');
  assert.equal((await call('orders','PUT',{...body,kind:'preorder',customer:'Andere Klant',revision:data.stock.revision})).status,200);
  data=await admin();assert.equal(data.orders[0].customerLabelPrintedAt,undefined,'edited label needs printing');
  assert.equal((await call('orders','POST',mark)).status,409,'old preview cannot mark updated order');
  const latest={round:body.round,labels:[{id:body.id,updatedAt:data.orders[0].updatedAt}]};
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  assert.equal((await call('orders','POST',latest)).status,200,'closed rounds still allow printing');
  const publicData=JSON.stringify(await (await call('selection')).json());
  assert.ok(!publicData.includes('customerLabelPrintedAt'));assert.ok(!publicData.includes('Andere Klant'));
  await db.prepare("UPDATE wishlist_rounds SET status='planned' WHERE id='first-round'").run();
  data=await admin();await call('orders','PUT',{...body,action:'cancel',revision:data.stock.revision});
  assert.equal((await call('orders','POST',latest)).status,409,'cancelled labels cannot be marked');
  assert.equal((await admin()).stock.items[0].quantity,10);db.close();
});

test('pending reservations protect stock until processing and cancellation releases them',async()=>{
  const {db,call,admin,body}=await fixture();
  const save=async payload=>(await call('orders','PUT',payload)).status;
  assert.equal(await save({...body,kind:'preorder'}),200);
  assert.equal((await admin()).stock.items[0].quantity,10);
  assert.equal(await save({...body,id:crypto.randomUUID(),revision:1,items:[{...body.items[0],quantity:7}]}),400);
  assert.equal(await save({...body,id:crypto.randomUUID(),revision:1,items:[{...body.items[0],quantity:6}]}),200);
  assert.equal((await admin()).stock.items[0].quantity,4);
  assert.equal(await save({...body,action:'complete',revision:2}),200);
  assert.equal((await admin()).stock.items[0].quantity,0);
  assert.equal(await save({...body,action:'complete',revision:2}),200);
  assert.equal((await admin()).stock.items[0].quantity,0);
  assert.equal(await save({...body,action:'cancel',revision:3}),200);
  assert.equal((await admin()).stock.items[0].quantity,4);
  db.close();
});
