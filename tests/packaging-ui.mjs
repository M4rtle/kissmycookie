// One order in several boxes: suggestion, use, return, translations and mobile layout.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true}),db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[];
const order={id:crypto.randomUUID(),number:'1',customer:'Testklant',status:'active',kind:'preorder',items:[{product:'macaron:speculaas',quantity:20,unitCents:250},{product:'sweet:brownies',quantity:2,unitCents:300}]};
await db.prepare("UPDATE wishlist_rounds SET start_date='2099-01-01',end_date='2099-01-07',orders_json=? WHERE id='first-round'").bind(JSON.stringify([order])).run();
try{
  const context=await browser.newContext({locale:'nl-BE',viewport:{width:1440,height:1000}});
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.startsWith('/api/wishlist')){
      const response=await onRequest({request:new Request(req.url(),{method:req.method(),headers:req.headers(),body:req.postData()||undefined}),env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    const name=url.pathname==='/opvolging'?'/opvolging.html':url.pathname;
    try{await route.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png'}[extname(name)]||'application/octet-stream',body:await readFile(resolve('site','.'+name))});}
    catch{await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
  // The single 19x19x8 box is gone, so this order needs a combination.
  await onRequest({request:new Request('https://cookie.test/api/wishlist/admin',{headers:{Authorization:'Bearer '+key}}),env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
  const workspace=JSON.parse((await db.prepare('SELECT payload FROM packaging_workspace').first()).payload);workspace.items.find(box=>box.id==='19x19x8').quantity=0;
  await db.prepare('UPDATE packaging_workspace SET payload=?').bind(JSON.stringify(workspace)).run();
  await page.goto('https://cookie.test/opvolging#key='+key);await page.locator('#admin-content').waitFor({state:'visible'});
  // Without any count the measured capacities already give a suggestion.
  await page.locator('#nav-orders').click();
  assert.match(await page.locator('.order-packaging>.packaging-option').textContent(),/^15 × 15 × 5 cm \+ 19 × 19 × 5 cm · 20\/25 macarons · Voorraad onbekend$/);
  assert.equal(await page.getByRole('button',{name:'Dozen gebruiken'}).count(),0);await page.getByText('Vul bij Dozenvoorraad het aantal dozen in').waitFor();await page.getByText('Sweets: kies zelf een doos.').waitFor();
  await page.locator('.order-packaging').screenshot({path:'research/box-set-uncounted.png'});
  const openLabels=async()=>{const event=page.waitForEvent('popup');await page.locator('#print-all-labels').click();const popup=await event;await popup.locator('#label h1').first().waitFor();return popup;};
  const contents=async()=>{const popup=await openLabels(),result=await popup.locator('.label').evaluateAll(labels=>labels.map(label=>[...label.querySelectorAll('li,.quantity,.box')].map(node=>node.textContent)));await popup.locator('#label').screenshot({path:'research/label-per-box.png'});await popup.close();return result;};
  const perBox=[['20 × Speculaas','20 macarons + 2 sweets','Deel 1 van 3'],['20 × Speculaas','20 macarons + 2 sweets','Deel 2 van 3'],['2 × Brownies','20 macarons + 2 sweets','Deel 3 van 3']];
  assert.deepEqual(await contents(),perBox,'the suggested boxes each get a label with the order total');
  await page.locator('#nav-stock').click();await page.locator('#packaging-panel>summary').click();
  for(const [index,quantity,capacity] of [[0,1,9],[2,2,16]]){const inputs=page.locator('.packaging-row').nth(index).locator('input');await inputs.nth(0).fill(String(quantity));await inputs.nth(1).fill(String(capacity));}
  await page.locator('#draft-save').click();await page.waitForFunction(()=>document.querySelector('#draft-bar').hidden && document.querySelector('#admin-content').getAttribute('aria-busy')==='false');
  await page.locator('#nav-orders').click();
  const suggestion=page.locator('.order-packaging>.packaging-option');
  assert.match(await suggestion.textContent(),/^15 × 15 × 5 cm \+ 19 × 19 × 5 cm · 20\/25 macarons · Op voorraad/);
  await page.locator('.packaging-more>summary').click();
  assert.match(await page.locator('.packaging-more .packaging-option').filter({hasText:'2 × ('}).first().textContent(),/^2 × \(19 × 19 × 5 cm\) · 20\/32/);
  await mkdir('research',{recursive:true});await page.locator('.order-packaging').screenshot({path:'research/box-set-desktop.png'});
  await page.setViewportSize({width:360,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await suggestion.getByRole('button',{name:'Dozen gebruiken'}).click();
  await page.getByText('Gebruikte dozen: 15 × 15 × 5 cm + 19 × 19 × 5 cm').waitFor();
  assert.equal(await page.getByText('Controleer de verpakking opnieuw').count(),0);
  assert.deepEqual(await contents(),perBox,'booked boxes decide the labels');
  const stock=async()=>JSON.parse((await db.prepare('SELECT payload FROM packaging_workspace').first()).payload).items.map(box=>box.quantity);
  assert.deepEqual((await stock()).slice(0,3),[0,null,1]);
  await page.setViewportSize({width:1440,height:1000});
  for(const [language,text] of [['en','Boxes used'],['fr','Boîtes utilisées'],['nl','Gebruikte dozen']]){await page.locator('[data-language='+language+']').click();await page.getByText(text).waitFor();}
  await page.getByRole('button',{name:'Dozen terugzetten'}).click();await suggestion.waitFor();
  assert.deepEqual((await stock()).slice(0,3),[1,null,2]);assert.deepEqual(errors,[]);
  console.log('Box sets: suggestion, use, return, NL/EN/FR and mobile verified.');
}finally{await browser.close();db.close();}
