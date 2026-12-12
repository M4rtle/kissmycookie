import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicKey,verify,hkdfSync,createDecipheriv} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(), key='a'.repeat(43), auth={Authorization:'Bearer '+key};
const decode=value=>Buffer.from(value,'base64url');
async function receiver(suffix='one',language='nl'){
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  return {pair,endpoint:'https://fcm.googleapis.com/fcm/send/'+suffix,language,keys:{
    p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),
    auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')
  }};
}
function fixture(){
  const db=localDatabase(),pending=[];
  const env={WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key};
  const call=(path,method='GET',body,headers=auth)=>onRequest({env,waitUntil:p=>pending.push(p),request:new Request('https://cookie.test/api/wishlist/'+path,{method,headers:{Origin:'https://cookie.test','Content-Type':'application/json',...headers},body:method!=='GET' && body?JSON.stringify(body):undefined})});
  const flush=()=>Promise.all(pending.splice(0));
  return {db,env,call,flush};
}
const subscribe=(call,r)=>call('push','POST',{action:'subscribe',endpoint:r.endpoint,keys:r.keys,language:r.language});
async function decryptAndVerify(r,options,publicKey){
  const match=options.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/);assert.ok(match);
  assert.equal(match[2],publicKey);
  const [header,claims,signature]=match[1].split('.');
  assert.equal(JSON.parse(decode(header)).alg,'ES256');
  const jwt=JSON.parse(decode(claims));assert.equal(jwt.aud,'https://fcm.googleapis.com');assert.equal(jwt.sub,'https://kissmycookie.be');
  assert.ok(jwt.exp>Date.now()/1000 && jwt.exp<Date.now()/1000+86400);
  const raw=decode(publicKey),jwk={kty:'EC',crv:'P-256',x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')};
  assert.ok(verify('sha256',Buffer.from(header+'.'+claims),{key:createPublicKey({key:jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'},decode(signature)));
  const body=Buffer.from(options.body),salt=body.subarray(0,16),recordSize=body.readUInt32BE(16),keyLength=body[20];
  assert.equal(recordSize,4096);assert.equal(keyLength,65);
  const sender=body.subarray(21,21+keyLength),cipher=body.subarray(21+keyLength);
  const remote=await crypto.subtle.importKey('raw',sender,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=Buffer.from(await crypto.subtle.deriveBits({name:'ECDH',public:remote},r.pair.privateKey,256));
  const ikm=hkdfSync('sha256',shared,decode(r.keys.auth),Buffer.concat([Buffer.from('WebPush: info\0'),decode(r.keys.p256dh),sender]),32);
  const cek=hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16),nonce=hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12);
  const decipher=createDecipheriv('aes-128-gcm',cek,nonce);decipher.setAuthTag(cipher.subarray(-16));
  const plain=Buffer.concat([decipher.update(cipher.subarray(0,-16)),decipher.final()]);assert.equal(plain.at(-1),2);
  assert.equal(options.headers['Content-Encoding'],'aes128gcm');assert.equal(options.redirect,'manual');
  return JSON.parse(plain.subarray(0,-1));
}

test('push registration is private, bounded to real push services, and independently removable per phone',async()=>{
  const {db,call}=fixture();
  for(const path of ['push','push/test'])for(const method of ['GET','POST'])assert.equal((await call(path,method,{},{})).status,401);
  const config=await (await call('push')).json();assert.deepEqual(Object.keys(config),['publicKey']);assert.equal(decode(config.publicKey).length,65);
  assert.equal((await (await call('push')).json()).publicKey,config.publicKey);
  const one=await receiver(),two=await receiver('two');
  for(const endpoint of ['http://fcm.googleapis.com/fcm/send/a','https://localhost/a','https://fcm.googleapis.com.evil.test/fcm/send/a','https://user:pass@fcm.googleapis.com/fcm/send/a','https://fcm.googleapis.com:444/fcm/send/a','https://fcm.googleapis.com/other','https://evil.test/a'])assert.equal((await subscribe(call,{...one,endpoint})).status,400,endpoint);
  assert.equal((await subscribe(call,{...one,keys:{p256dh:'invalid',auth:'invalid'}})).status,400);
  assert.equal((await subscribe(call,{...one,language:'xx'})).status,400);
  assert.equal((await call('push','POST',{action:'subscribe',...one},{...auth,Origin:'https://evil.test'})).status,403);
  assert.equal((await subscribe(call,one)).status,200);assert.equal((await subscribe(call,one)).status,200);assert.equal((await subscribe(call,two)).status,200);
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first()).count,2);
  const publicData=await (await call('selection','GET',undefined,{})).text();assert.ok(!publicData.includes(one.endpoint));assert.ok(!publicData.includes('private_jwk'));
  await call('push','POST',{action:'remove',endpoint:one.endpoint});
  assert.equal((await call('push/test','POST',{endpoint:one.endpoint})).status,404);
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first()).count,1);db.close();
});

test('test alerts and website orders send encrypted, verifiable push to both phones, once per submission',async t=>{
  const {db,call,flush}=fixture(),one=await receiver(),two=await receiver('two','fr');
  await subscribe(call,one);await subscribe(call,two);
  const {publicKey}=await (await call('push')).json(),sent=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{sent.push({url,options});return new Response(null,{status:201});});
  assert.equal((await call('push/test','POST',{endpoint:one.endpoint})).status,200);assert.equal(sent.length,1);
  const testAlert=await decryptAndVerify(one,sent[0].options,publicKey);assert.equal(testAlert.title,'Kiss My Cookie · Test');assert.match(testAlert.body,/werken/);
  await db.prepare("UPDATE wishlist_rounds SET start_date='2099-01-01',end_date='2099-01-07' WHERE id='first-round'").run();
  await db.prepare("INSERT INTO wishlist_selections(round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify(['macaron:speculaas'])).run();
  const body={id:crypto.randomUUID(),round:'first-round',selectionRevision:1,customer:'Privé klantnaam',website:'',boxes:[1,2].map(()=>({id:crypto.randomUUID(),items:[{product:'macaron:speculaas',quantity:6}]}))};
  assert.equal((await call('preorders','POST',body,{})).status,200);await flush();assert.equal(sent.length,3);
  for(const r of [one,two]){
    const alert=await decryptAndVerify(r,sent.slice(1).find(s=>s.url===r.endpoint).options,publicKey);
    assert.equal(alert.title,'Kiss My Cookie');assert.equal(alert.round,'first-round');assert.ok(!JSON.stringify(alert).includes(body.customer));
    assert.match(alert.body,r.language==='fr'?/précommande/:/voorbestelling/);
  }
  assert.equal((await call('preorders','POST',body,{})).status,200);await flush();assert.equal(sent.length,3);
  // Invalid requests do not create alerts.
  assert.equal((await call('preorders','POST',{...body,selectionRevision:99,id:crypto.randomUUID(),boxes:body.boxes.map(b=>({...b,id:crypto.randomUUID()}))},{})).status,409);await flush();assert.equal(sent.length,3);
  // Losing access to the management link also stops alerts to old devices.
  const newKey='b'.repeat(43); const oldOwner=await db.prepare('SELECT owner FROM push_subscriptions LIMIT 1').first();assert.ok(oldOwner.owner);
  const f=fixture();f.env.WISHLIST_ADMIN_KEY=newKey;assert.equal((await f.call('push')).status,401);f.db.close();
  db.close();
});

test('expired subscriptions are removed and failed delivery never loses a saved preorder',async t=>{
  const {db,call,flush,env}=fixture(),one=await receiver();await subscribe(call,one);
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:410}));
  assert.equal((await call('push/test','POST',{endpoint:one.endpoint})).status,502);
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first()).count,0);
  await subscribe(call,one);
  await db.prepare("UPDATE wishlist_rounds SET end_date='2099-01-07' WHERE id='first-round'").run();
  await db.prepare("INSERT INTO wishlist_selections(round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify(['macaron:speculaas'])).run();
  const body={id:crypto.randomUUID(),round:'first-round',selectionRevision:1,customer:'Klant',website:'',items:[{product:'macaron:speculaas',quantity:1}]};
  globalThis.fetch=async()=>{throw Error('Network unavailable');};
  assert.equal((await call('preorders','POST',body,{})).status,200);await flush();
  assert.equal((await (await call('admin')).json()).orders.length,1);
  let calls=0;globalThis.fetch=async()=>{calls++;return new Response(null,{status:201});};
  env.WISHLIST_ADMIN_KEY='b'.repeat(43);
  assert.equal((await call('preorders','POST',{...body,id:crypto.randomUUID()},{})).status,200);await flush();assert.equal(calls,0);
  db.close();
});

test('service worker shows generic alerts and opens the correct orders without storing private data',async()=>{
  const handlers={},shown=[],opened=[];
  const self={location:{origin:'https://cookie.test'},addEventListener:(name,fn)=>handlers[name]=fn,registration:{showNotification:async(...args)=>shown.push(args)},clients:{matchAll:async()=>[],openWindow:async url=>opened.push(url)}};
  vm.runInNewContext(readFileSync(new URL('../site/opvolging-sw.js',import.meta.url),'utf8'),{self,URL,encodeURIComponent});
  let pending;handlers.push({data:{json:()=>({title:'Kiss My Cookie',body:'Nieuwe voorbestelling',round:'first-round'})},waitUntil:p=>pending=p});await pending;
  assert.equal(shown[0][1].body,'Nieuwe voorbestelling');assert.equal(shown[0][1].data.round,'first-round');
  handlers.notificationclick({notification:{close(){},data:{round:'first-round'}},waitUntil:p=>pending=p});await pending;
  assert.equal(opened[0],'/opvolging?view=orders&round=first-round');
  let focused=false,message;
  self.clients.matchAll=async()=>[{url:'https://cookie.test/opvolging',focus:async()=>focused=true,postMessage:value=>message=value}];
  handlers.notificationclick({notification:{close(){},data:{round:'other'}},waitUntil:p=>pending=p});await pending;
  assert.ok(focused);assert.equal(message.type,'kmc:open-orders');assert.equal(message.round,'other');assert.equal(opened.length,1);
  assert.ok(!handlers.fetch);
});
