// Headless fallback: the internal browser cannot reach this Windows localhost.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[],sent=[];
const root=resolve('site'),types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  if(String(url).startsWith('https://fcm.googleapis.com/fcm/send/')){sent.push({url,options});return new Response(null,{status:201});}
  return realFetch(url,options);
};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
    if(url.pathname.startsWith('/api/wishlist')){
      const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{})});
      const response=await onRequest({request,env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    const name=url.pathname==='/opvolging'?'/opvolging.html':url.pathname;
    const path=resolve(root,'.'+name);if(!path.startsWith(root+sep))throw Error('path');
    const bytes=await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)] || 'application/octet-stream','Cache-Control':'no-store',...(name==='/opvolging.html'?{'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}:{})});res.end(bytes);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  async function phone(suffix){
    const context=await browser.newContext({locale:'nl-BE',viewport:{width:390,height:844},permissions:['notifications']});
    context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
    const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
    const keys={p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')};
    await context.addInitScript(({keys,endpoint})=>{
      let subscribed=false;
      function current(){return {endpoint,options:{},toJSON:()=>({endpoint,keys}),unsubscribe:async()=>{subscribed=false;return true;}};}
      PushManager.prototype.getSubscription=async()=>subscribed?current():null;
      PushManager.prototype.subscribe=async()=>{subscribed=true;return current();};
    },{keys,endpoint:'https://fcm.googleapis.com/fcm/send/'+suffix});
    const page=await context.newPage();
    await page.goto(base+'/opvolging?view=settings#key='+key);
    await page.locator('#admin-content').waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.querySelector('#push-enable').disabled);
    assert.equal(await page.locator('#push-status').textContent(),'Meldingen staan uit op dit toestel.');
    await page.locator('#push-enable').click();
    await page.waitForFunction(()=>document.querySelector('#push-status').textContent==='Meldingen staan aan op dit toestel.');
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),base+'/opvolging-sw.js');
    assert.equal(await page.locator('#push-enable').isVisible(),false);
    return {context,page};
  }
  const first=await phone('phone-one'),second=await phone('phone-two');
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first()).count,2);
  await first.page.locator('#push-test').click();
  await first.page.waitForFunction(()=>document.querySelector('#push-status').textContent.includes('Testmelding verstuurd'));
  assert.equal(sent.length,1);assert.ok(sent[0].url.endsWith('phone-one'));
  for(const [language,label] of [['en','Send test notification'],['fr','Envoyer une notification de test'],['nl','Testmelding sturen']]){
    await first.page.locator('[data-language='+language+']').click();
    assert.equal(await first.page.locator('#push-test').textContent(),label);
    await first.page.setViewportSize({width:320,height:844});
    assert.ok(await first.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),language+' mobile overflow');
  }
  await mkdir('research',{recursive:true});
  await first.page.screenshot({path:'research/push-settings-mobile.png',fullPage:true});
  await first.page.setViewportSize({width:1440,height:1000});
  await first.page.screenshot({path:'research/push-settings-desktop.png',fullPage:true});
  await first.page.locator('#push-disable').click();
  await first.page.waitForFunction(()=>document.querySelector('#push-status').textContent==='Meldingen staan uit op dit toestel.');
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').first()).count,1);
  assert.equal(await second.page.locator('#push-test').isVisible(),true);
  await second.page.locator('#push-test').click();
  await second.page.waitForFunction(()=>document.querySelector('#push-status').textContent.includes('Testmelding verstuurd'));
  assert.equal(sent.length,2);assert.ok(sent[1].url.endsWith('phone-two'));
  // Notification navigation uses the existing app and selects the target round.
  await second.page.locator('#nav-stock').click();
  await second.page.evaluate(()=>navigator.serviceWorker.controller.postMessage({}));
  await second.page.evaluate(()=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'kmc:open-orders',round:'first-round'}})));
  await second.page.locator('#tab-orders').waitFor({state:'visible'});
  const manifest=JSON.parse(await readFile('site/opvolging.webmanifest','utf8'));
  assert.equal(manifest.id,'/opvolging');assert.equal(manifest.short_name,'Kiss My Cookie');
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
  for(const icon of manifest.icons)assert.ok((await readFile(resolve('site','.'+icon.src))).length>1000);
  assert.deepEqual(errors,[]);
  console.log('Push UI verified: real service worker under production CSP; two independently subscribed phones; server test deliveries; per-phone removal; notification navigation; 320/390/1440 layouts; NL/EN/FR; branded manifest icons. Push subscriptions and external delivery were simulated.');
}finally{
  await browser.close();await new Promise(r=>server.close(r));db.close();globalThis.fetch=realFetch;
}
