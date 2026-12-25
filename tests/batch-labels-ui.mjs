// Headless fallback when the internal browser cannot reach the local preview.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const pageSizes=pdf=>[...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(match=>({width:Number(match[1]),height:Number(match[2])}));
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
    try{await route.fulfill({contentType:types[extname(name)]||'application/octet-stream',headers:name==='/order-label.html'?{'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}:{},body:await readFile(resolve('site','.'+name))});}
    catch{await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  await page.goto('https://cookie.test/opvolging#key='+key);
  await page.locator('#admin-content').waitFor({state:'visible'});


  await page.locator('#nav-orders').click();
  assert.equal(await page.locator('[data-label-id]').count(),3);
  assert.equal(await page.locator('#print-selected-labels').isDisabled(),true);
  await page.locator('#select-labels').check();
  assert.equal(await page.locator('[data-label-id]:checked').count(),3);
  assert.match(await page.locator('#label-selection-count').textContent(),/3 van 3/);
  await page.locator('.order-overview').screenshot({path:'research/compact-label-controls-desktop.png'});
  await page.locator('#order-search').fill('sam');
  assert.match(await page.locator('#label-selection-count').textContent(),/1 van 1/);
  const open=async selector=>{const event=page.waitForEvent('popup');await page.locator(selector).click();const popup=await event;await popup.locator('#label h1').first().waitFor();return popup;};
  let popup=await open('#print-selected-labels');
  assert.deepEqual(await popup.locator('#label h1').allTextContents(),['Sam Test']);
  // Exercise print dialogs that use the general paper size rather than a named page.
  await popup.evaluate(()=>document.styleSheets[0].insertRule('.label{page:auto !important}',document.styleSheets[0].cssRules.length));
  const fallbackPdf=await popup.pdf({preferCSSPageSize:true});
  assert.equal(pageSizes(fallbackPdf).length,1);
  assert.ok(pageSizes(fallbackPdf)[0].height<63*72/25.4,'the general paper size also follows short content, without the old 63 mm fallback');
  await popup.close();
  await page.locator('#order-search').fill('');
  popup=await open('#print-all-labels');
  assert.equal(await popup.locator('.label').count(),3);
  assert.equal(await popup.locator('#confirm-print').isDisabled(),true);
  assert.equal((await db.prepare("SELECT orders_json FROM wishlist_rounds WHERE id='first-round'").first()).orders_json.includes('customerLabelPrintedAt'),false);
  const pdf=await popup.pdf({preferCSSPageSize:true,path:'research/batch-customer-labels.pdf'});
  assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,3,'exactly one PDF page per label, no trailing blank page');
  assert.equal(pageSizes(pdf).length,3);
  assert.ok(pageSizes(pdf).every(size=>Math.abs(size.width-62*72/25.4)<1 && size.height<63*72/25.4),'short labels use the 62 mm roll width without a 63 mm minimum length');
  await popup.evaluate(()=>{window.print=()=>{window.printCalls=(window.printCalls || 0)+1;};});
  await popup.locator('#print').click();
  assert.equal(await popup.evaluate(()=>window.printCalls),1);
  await popup.locator('#confirm-print').click();
  await popup.getByText('Afdrukstatus opgeslagen. Je kunt dit venster sluiten.').waitFor();
  await page.waitForFunction(()=>document.querySelectorAll('.order-label-status.is-printed').length===3);
  assert.equal(await page.getByRole('button',{name:'Klantlabel opnieuw afdrukken',exact:true}).count(),3);
  const persisted=JSON.parse((await db.prepare("SELECT orders_json FROM wishlist_rounds WHERE id='first-round'").first()).orders_json);
  assert.equal(persisted.filter(order=>order.customerLabelPrintedAt).length,3);
  assert.equal(persisted.find(order=>order.status==='cancelled').customerLabelPrintedAt,undefined);
  await popup.close();await page.reload();await page.locator('.order-label-status.is-printed').first().waitFor();
  assert.equal(await page.locator('.order-label-status.is-printed').count(),3);
  await page.locator('.order-overview').screenshot({path:'research/compact-label-controls-printed.png'});
  popup=await open('[data-stage=ready] .order-card .order-actions>button:first-child');
  assert.equal(await popup.locator('.label').count(),1);await popup.close();
  await page.setViewportSize({width:320,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'research/batch-labels-mobile.png',fullPage:true});
  for(const [language,label] of [['en','Print all'],['fr','Tout imprimer']]){
    await page.locator('[data-language='+language+']').click();
    assert.equal(await page.locator('#print-all-labels').textContent(),label);
    popup=await open('#print-all-labels');assert.equal(await popup.locator('.label').count(),3);
    assert.equal(await popup.locator('#confirm-print').isDisabled(),true);await popup.close();
  }
  const flavors=['speculaas','red-velvet','creme-brulee','hazelnoot','bounty','lion','pecan-pie','oreo','brownie','brownie-original','chunky-monkey','tiramisu','aardbei','citroen','pistache','dubai-pistache'];
  const longOrder={...orders[0],items:flavors.map(flavor=>({product:'macaron:'+flavor,quantity:3,unitCents:250}))};
  await db.prepare("UPDATE wishlist_rounds SET orders_json=? WHERE id='first-round'").bind(JSON.stringify([longOrder,orders[1]])).run();
  await page.reload();await page.locator('[data-label-id]').first().waitFor();
  popup=await open('#print-all-labels');
  assert.ok(await popup.locator('.label').count()>2,'macarons that need several boxes get a label per box');
  await popup.locator('#label-layout').selectOption('customer');
  await popup.waitForFunction(()=>[...document.querySelectorAll('.label')].every(label=>label.style.getPropertyValue('--label-length')));
  const longPdf=await popup.pdf({preferCSSPageSize:true,path:'research/batch-long-labels.pdf'});
  assert.equal((longPdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,2,'long label fits on one page without splitting or blank pages');
  assert.equal(await popup.locator('.label li').count(),17);
  const sizes=pageSizes(longPdf);
  assert.equal(sizes.length,2);
  assert.ok(sizes.every(size=>Math.abs(size.width-62*72/25.4)<1),'each page keeps the roll width even when its length is shorter than its width');
  assert.ok(Math.max(...sizes.map(size=>size.height))>Math.min(...sizes.map(size=>size.height))+50,'a short label in the same print job keeps its own shorter page length');
  await popup.emulateMedia({media:'print'});
  const margins=await popup.locator('.label').evaluateAll(labels=>labels.map(label=>{
    const bounds=label.getBoundingClientRect(),first=label.querySelector('.label-item-group li').getBoundingClientRect(),header=label.querySelector('header').getBoundingClientRect(),last=label.querySelector('.label-item-group:last-of-type li:last-child').getBoundingClientRect();
    return {top:first.top-bounds.top,bottom:bounds.bottom-header.bottom,order:header.top-last.bottom};
  }));
  assert.ok(margins.every(margin=>Math.abs(margin.top-4*96/25.4)<1 && margin.bottom>=4*96/25.4-1 && margin.bottom<4*96/25.4+3),'print content has only the intended 4 mm top and bottom padding');
  assert.ok(margins.every(margin=>margin.order>0),'items come before the name and logo');
  const repeatedPdf=await popup.pdf({preferCSSPageSize:true});
  assert.deepEqual(pageSizes(repeatedPdf),sizes,'reopening print does not grow the label lengths');
  await popup.close();
  assert.deepEqual(errors,[]);
  console.log('Batch selection, search scope, cancelled exclusions, one print call, 3 PDF pages, explicit confirmation, persisted status, reprint, NL/EN/FR and mobile verified.');
}finally{await browser.close();db.close();}
