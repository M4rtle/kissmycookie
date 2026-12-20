// The periodic refresh must not grey out the page or overwrite what someone is doing.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true}),db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[];
const order=customer=>({id:crypto.randomUUID(),number:customer,customer,status:'active',kind:'preorder',items:[{product:'macaron:speculaas',quantity:4,unitCents:250}]});
const orders=[order('Eerste')],store=()=>db.prepare("UPDATE wishlist_rounds SET start_date='2099-01-01',end_date='2099-01-07',orders_json=?,stock_revision=stock_revision+1 WHERE id='first-round'").bind(JSON.stringify(orders)).run();
await store();
let hold=null,release=null;
try{
  const context=await browser.newContext({locale:'nl-BE',viewport:{width:1440,height:1000}});
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.startsWith('/api/wishlist')){
      const response=await onRequest({request:new Request(req.url(),{method:req.method(),headers:req.headers(),body:req.postData()||undefined}),env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
      const reply={status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())};
      // Hold the answer, so the page is observed while the refresh is under way.
      if(hold && req.method()==='GET' && url.pathname.endsWith('/admin')){const waiting=hold;hold=null;await waiting;}
      return route.fulfill(reply);
    }
    const name=url.pathname==='/opvolging'?'/opvolging.html':url.pathname;
    try{await route.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png'}[extname(name)]||'application/octet-stream',body:await readFile(resolve('site','.'+name))});}
    catch{await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto('https://cookie.test/opvolging#key='+key);await page.locator('#admin-content').waitFor({state:'visible'});
  await page.locator('#nav-orders').click();await page.locator('#order-list').getByText('Eerste',{exact:true}).first().waitFor();
  await page.waitForFunction(()=>document.querySelector('#admin-content').getAttribute('aria-busy')==='false');
  const refresh=async()=>{hold=new Promise(resolve=>{release=resolve;});const request=page.waitForRequest(r=>r.url().includes('/api/wishlist/admin'));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await request;};
  const finish=async()=>{const response=page.waitForResponse(r=>r.url().includes('/api/wishlist/admin'));release();await (await response).finished();await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,50)));};
  await page.evaluate(()=>{window.greyed=[];new MutationObserver(list=>{for(const {target,attributeName,oldValue} of list)if(attributeName==='disabled'?oldValue===null && target.disabled:target.getAttribute('aria-busy')==='true')window.greyed.push(target.id || target.textContent);}).observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['disabled','aria-busy']});});
  await refresh();
  assert.equal(await page.locator('#new-order').isEnabled(),true);assert.equal(await page.locator('#order-list button').first().isEnabled(),true);
  await finish();assert.deepEqual(await page.evaluate(()=>window.greyed),[],'an unchanged refresh never disables anything');
  // New orders still appear on their own.
  orders.push(order('Tweede'));await store();await refresh();await finish();await page.locator('#order-list').getByText('Tweede',{exact:true}).first().waitFor();
  assert.deepEqual(await page.evaluate(()=>window.greyed),[]);
  // Starting an edit during a refresh wins over the late answer.
  orders.push(order('Derde'));await store();await refresh();
  await page.locator('#new-order').click();await page.locator('#order-customer').fill('Mijn invoer');await finish();
  assert.equal(await page.locator('#order-customer').inputValue(),'Mijn invoer');assert.equal(await page.locator('#draft-bar').isVisible(),true);
  assert.equal(await page.locator('#order-list').getByText('Derde',{exact:true}).count(),0);
  await page.locator('#discard-order').click();await page.locator('#order-list').getByText('Derde',{exact:true}).first().waitFor();
  // A save during a refresh is not undone by the older answer.
  await refresh();await page.locator('.order-payment-toggle').first().click();await page.getByText('Betaalstatus opgeslagen.').waitFor();
  const paid=await page.locator('#order-list').innerText();await finish();
  assert.equal(await page.locator('#order-list').innerText(),paid);
  assert.deepEqual(errors,[]);
  console.log('Quiet refresh: no greying, new orders appear, edits and saves win over late answers.');
}finally{await browser.close();db.close();}
