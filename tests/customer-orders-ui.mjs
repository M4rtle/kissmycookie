// Headless fallback when the internal browser cannot reach the local preview.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[];
await db.prepare("UPDATE wishlist_rounds SET start_date='2099-01-01',end_date='2099-01-07' WHERE id='first-round'").run();

const customers=['Joke Tanghe','Sam Test',' joke   TANGHE ','Joke Tanghe'];
const orders=customers.map((customer,i)=>({id:crypto.randomUUID(),number:String(i+1),customer,status:i===3?'cancelled':'active',kind:i===2?'stock':'preorder',items:[{product:'macaron:speculaas',quantity:2,unitCents:250}],...(i===2?{box:{index:1,count:2}}:{})}));
await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(orders)).run();
try{
  const context=await browser.newContext({locale:'nl-BE',viewport:{width:1440,height:1000}});
  context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.startsWith('/api/wishlist')){
      const request=new Request(req.url(),{method:req.method(),headers:req.headers(),body:req.postData()||undefined});
      Object.defineProperty(request,'cf',{value:{country:'BE',city:'Gent',region:'East Flanders'}});
      const response=await onRequest({request,env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    const name=url.pathname==='/'?'/index.html':url.pathname==='/opvolging'?'/opvolging.html':url.pathname;
    const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.webm':'video/webm'};
    try{await route.fulfill({contentType:types[extname(name)]||'application/octet-stream',body:await readFile(resolve('site','.'+name))});}
    catch{await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  await page.goto('https://cookie.test/opvolging#key='+key);
  await page.locator('#admin-content').waitFor({state:'visible'});

  await page.locator('#nav-orders').click();
  assert.deepEqual(await page.locator('[data-stage=pending] .order-customer-group>h4>.order-customer-name').allTextContents(),['Joke Tanghe','Sam Test']);
  assert.deepEqual(await page.locator('[data-stage=ready] .order-customer-group>h4>.order-customer-name').allTextContents(),['Joke Tanghe']);
  assert.equal(await page.locator('.order-stage[data-stage=pending] .count-badge').textContent(),'2');
  assert.equal(await page.locator('.order-stage[data-stage=ready] .count-badge').textContent(),'1');
  assert.equal(await page.locator('.order-stage[data-stage=cancelled] .count-badge').textContent(),'1');
  assert.equal(await page.locator('.order-customer-total').count(),3);
  // Every customer line shows its payment status, also with a single order.
  assert.equal(await page.locator('.order-customer-payment').count(),await page.locator('.order-stage:not([data-stage=cancelled]) .order-customer-group').count());
  for(const stage of ['pending','ready']){
    const total=page.locator(`[data-stage=${stage}] .order-customer-total`).first();
    assert.match(await total.textContent(),/Totaal.*10,00/);
    assert.equal(await total.locator('span:not(.order-total-word)').count(),0);
  }
  assert.equal(await page.locator('[data-stage=cancelled] .order-customer-total').count(),0);
  await page.locator('#collapse-customers').click();
  assert.equal(await page.locator('.order-card:visible').count(),0);
  assert.equal(await page.locator('.order-customer-total:visible').count(),3);
  // Opening one block leaves the same customer's other blocks folded.
  await page.locator('[data-action=collapse]').first().click();
  assert.equal(await page.locator('.order-card:visible').count(),1);
  assert.equal(await page.locator('[data-stage=pending] .order-card:visible').count(),1);
  await page.locator('[data-stage=ready] [data-action=collapse]').click();
  assert.equal(await page.locator('.order-card:visible').count(),2);
  assert.equal(await page.locator('[data-stage=cancelled] .order-card:visible').count(),0);
  await page.locator('[data-stage=pending] [data-action=collapse]').first().click();
  assert.equal(await page.locator('[data-stage=ready] .order-card:visible').count(),1);
  await page.locator('#expand-customers').click();
  await page.selectOption('#order-filter','preorder');
  await page.locator('[data-action=customer-payment]').first().click();
  await page.waitForFunction(()=>document.querySelectorAll('[data-action=payment][aria-pressed=true]').length===2);
  await page.selectOption('#order-filter','all');
  assert.equal(await page.locator('[data-action=customer-payment][aria-pressed=true]').count(),2);
  await page.locator('[data-action=customer-payment]').first().click();
  await page.waitForFunction(()=>!document.querySelector('[data-action=payment][aria-pressed=true]'));
  const payment=()=>page.locator(`[data-id="${orders[0].id}"] [data-action=payment]`);
  assert.equal(await payment().textContent(),'Nog te betalen');
  await payment().click();
  await page.waitForFunction(()=>document.querySelector('[data-action=payment][aria-pressed=true]'));
  assert.equal(await payment().textContent(),'Betaald');
  await page.reload();await payment().waitFor();
  assert.equal(await payment().getAttribute('aria-pressed'),'true');
  await mkdir('research',{recursive:true});
  await page.screenshot({path:'research/orders-payment-desktop.png',fullPage:true});
  await page.selectOption('#order-filter','paid');
  assert.equal(await page.locator('.order-card:visible').count(),1);
  await page.selectOption('#order-filter','unpaid');
  assert.equal(await page.locator('.order-card:visible').count(),2);
  await page.selectOption('#order-filter','all');
  for(const [language,label] of [['en','Paid'],['fr','Payée'],['nl','Betaald']]){
    await page.locator('[data-language='+language+']').click();
    assert.equal(await payment().textContent(),label);
  }
  await payment().click();
  await page.waitForFunction(()=>!document.querySelector('[data-action=payment][aria-pressed=true]'));
  await mkdir('research',{recursive:true});
  await page.screenshot({path:'research/orders-overview-desktop.png',fullPage:true});
  assert.equal(await page.locator('.order-card h3').count(),0);
  assert.equal(await page.locator('.order-customer-group').first().locator('.order-card').count(),1);
  await page.locator('#order-search').fill('joke tanghe');
  assert.equal(await page.locator('.order-customer-group:visible').count(),3);
  assert.equal(await page.locator('.order-card:visible').count(),3);
  await page.locator('#order-search').fill('');
  assert.deepEqual(await page.locator('.order-position').allTextContents(),['1 van 2 bestellingen','2 van 2 bestellingen']);
  await page.locator('#order-search').fill('3');
  assert.deepEqual(await page.locator('.order-card:visible .order-position').allTextContents(),['2 van 2 bestellingen']);
  assert.match(await page.locator('.order-customer-total:visible').textContent(),/10,00/);
  await page.locator('#order-search').fill('');
  await page.selectOption('#order-filter','cancelled');
  assert.equal(await page.locator('.order-customer-group:visible').count(),1);
  assert.equal(await page.locator('.order-card:visible').count(),1);
  await page.selectOption('#order-filter','stock');
  assert.deepEqual(await page.locator('.order-card:visible .order-position').allTextContents(),['2 van 2 bestellingen']);
  await page.selectOption('#order-filter','all');
  for(const [language,label] of [['nl','2 van 2 bestellingen'],['en','2 of 2 orders'],['fr','2 sur 2 commandes']]){
    await page.locator('[data-language='+language+']').click();
    const card=page.locator('[data-stage=ready] .order-card').first();
    assert.equal(await card.locator('.order-position').textContent(),label);
    for(const buttonIndex of [0,1]){
      const popupPromise=page.waitForEvent('popup');
      // Customer label stays visible; the internal label sits under Meer.
      if(buttonIndex)await card.locator('.order-more summary').click();
      await card.locator(buttonIndex?'.order-more-menu button':'.order-actions>button').first().click();
      const popup=await popupPromise;await popup.locator('#label .order-position').waitFor();
      assert.equal(await popup.locator('#label .order-position').textContent(),label);
      assert.equal(await popup.locator('#label h1').textContent(),'Joke Tanghe');
      assert.match(await popup.locator('#label .box').textContent(),/1.*2/);
      assert.equal(await popup.locator('#label .total').count(),buttonIndex);
      await popup.close();
    }
  }
  const downloadPromise=page.waitForEvent('download');
  await page.locator('[data-stage=ready] .order-card').first().locator('.order-more summary').click();
  await page.locator('[data-stage=ready] .order-card').first().locator('.order-more-menu button').nth(1).click();
  const download=await downloadPromise;
  const csv=await readFile(await download.path(),'utf8');
  assert.match(csv,/2 sur 2 commandes/);assert.match(csv,/Joke Tanghe/);assert.ok(!csv.includes('TANGHE'));
  await page.setViewportSize({width:320,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mkdir('research',{recursive:true});
  await page.screenshot({path:'research/customer-orders-mobile.png',fullPage:true});
  orders[0].status='cancelled';
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(orders)).run();
  await page.reload();await page.locator('.order-card').first().waitFor();
  assert.deepEqual(await page.locator('.order-position').allTextContents(),[]);
  assert.equal(await page.locator('.order-customer-total').count(),2);
  await db.prepare("UPDATE wishlist_rounds SET stock_json=? WHERE id='first-round'").bind(JSON.stringify([{product:'macaron:speculaas',quantity:10,available:true}])).run();
  await page.locator('[data-language=nl]').click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-stage=pending] button[data-action=complete]').click();
  await page.waitForFunction(()=>document.querySelector('.order-stage[data-stage=pending] .count-badge').textContent==='0');
  assert.equal(await page.locator('.order-stage[data-stage=ready] .count-badge').textContent(),'2');
  assert.equal(await page.locator('[data-stage=pending] .order-stage-empty').evaluate(node=>!node.hidden),true);
  // On a phone the empty stage gives way to the stage that has orders.
  if(page.viewportSize().width<760)assert.equal(await page.locator('#order-stage-switch [data-stage=ready]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.order-ready').textContent(),'Order klaar');
  assert.equal(JSON.parse((await db.prepare("SELECT stock_json FROM wishlist_rounds WHERE id='first-round'").first()).stock_json)[0].quantity,8);
  await page.locator('#order-search').fill('onbestaande klant');
  assert.equal(await page.locator('#order-empty').isVisible(),true);
  assert.equal(await page.locator('.order-card:visible').count(),0);
  await page.locator('#order-search').fill('');
  await page.screenshot({path:'research/orders-overview-ready-mobile.png',fullPage:true});
  const variants=['  élISE   d’HAENE  ',"ANNE-MARIE O'NEILL",' jo\u200bke  TANGHE ','zoe\u0308 VAN DEN BERG','ＪＯＫＥ　ＴＡＮＧＨＥ'];
  const variantsOrders=variants.map((customer,i)=>({...orders[0],id:crypto.randomUUID(),customer,status:'active',kind:'preorder',number:String(i+1)}));
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(variantsOrders)).run();
  await page.reload();await page.locator('[data-stage=pending] .order-card').first().waitFor();
  assert.deepEqual(await page.locator('[data-stage=pending] .order-customer-group>h4>.order-customer-name').allTextContents(),['Joke Tanghe','Zoë Van Den Berg',"Anne-Marie O'Neill",'Élise D’Haene']);
  assert.equal(await page.locator('[data-stage=pending] .order-customer-group').first().locator('.order-card').count(),2);
  assert.match(await page.locator('.order-customer-total').first().textContent(),/10,00/);
  variantsOrders[2].pricingPending=true;
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(variantsOrders)).run();
  await page.reload();await page.locator('.order-customer-total').first().waitFor();
  assert.match(await page.locator('.order-customer-total').first().textContent(),/5,00\*/);
  assert.match(await page.locator('.order-customer-total').first().getAttribute('title'),/Onvolledig totaal/);
  variantsOrders[2].pricingPending=false;variantsOrders[2].priceEstimate=true;
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify(variantsOrders)).run();
  await page.reload();await page.locator('.order-customer-total').first().waitFor();
  assert.match(await page.locator('.order-customer-total').first().textContent(),/10,00/);
  assert.match(await page.locator('.order-customer-total').first().getAttribute('title'),/Inclusief prijsinschattingen/);
  await page.locator('[data-stage=pending] .order-card').first().locator('.order-more summary').click();await page.locator('[data-stage=pending] .order-card').first().getByRole('button',{name:'Aanpassen',exact:true}).click();
  assert.equal(await page.locator('#order-customer').inputValue(),'Joke Tanghe');
  assert.ok(await page.locator('[data-action=payment]').first().isDisabled());
  await page.locator('#discard-order').click();
  await page.waitForFunction(()=>!document.querySelector('[data-action=payment]').disabled);
  await db.prepare("UPDATE wishlist_rounds SET status='closed' WHERE id='first-round'").run();
  await page.reload();await page.locator('[data-action=payment]').first().waitFor();
  assert.ok(await page.locator('[data-action=payment]').first().isDisabled());
  assert.deepEqual(errors,[]);
  console.log('Payment persistence, paid/unpaid filters, NL/EN/FR, draft/closed locks, customer grouping, labels and mobile layout verified.');
}finally{await browser.close();db.close();}
