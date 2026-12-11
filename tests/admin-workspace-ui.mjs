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
  const tab=async id=>{await page.locator('#nav-'+id).click();await page.locator('#tab-'+id).waitFor({state:'visible'});};
  const saved=async()=>{await page.waitForFunction(()=>document.querySelector('#draft-bar').hidden && document.querySelector('#admin-content').getAttribute('aria-busy')==='false');};
  assert.equal(await page.locator('#results tr').count(),21);
  await page.locator('#product-search').fill('pecan');
  assert.equal(await page.locator('#results tr:visible').count(),2);
  await page.selectOption('#product-filter','sweet');
  assert.equal(await page.locator('#results tr:visible').count(),1);
  await page.getByRole('checkbox',{name:'In deze bakronde: Pecan pie (Cookies & sweets)',exact:true}).check();
  await page.locator('#product-search').fill('');await page.selectOption('#product-filter','all');
  await page.getByRole('checkbox',{name:'In deze bakronde: Speculaas (Macaron)',exact:true}).check();
  assert.equal(await page.locator('#selected-count').textContent(),'2');
  assert.equal(await page.locator('#draft-bar').isVisible(),true);
  await tab('stock');assert.equal(await page.locator('#stock-fields').evaluate(element=>element.disabled),true);
  await page.locator('#draft-edit').click();assert.equal(await page.locator('#tab-bake').isVisible(),true);
  await page.locator('#draft-save').click();await saved('selection');
  assert.equal(await page.locator('#draft-bar').isVisible(),false);
  await tab('stock');
  await page.getByRole('spinbutton',{name:'Aantal (optioneel): Speculaas (Macaron)',exact:true}).fill('12');
  await page.getByRole('checkbox',{name:'Gebakken en beschikbaar: Speculaas (Macaron)',exact:true}).check();
  await page.getByRole('checkbox',{name:'Gebakken en beschikbaar: Pecan pie (Cookies & sweets)',exact:true}).check();
  assert.equal(await page.locator('#stock-units').textContent(),'12');assert.equal(await page.locator('#stock-unknown').textContent(),'1');
  await page.locator('#draft-save').click();await saved('stock');
  await page.selectOption('#stock-filter','unknown');assert.equal(await page.locator('#stock-results .admin-stock-row:visible').count(),1);
  await page.selectOption('#stock-filter','all');
  await tab('orders');await page.locator('#new-order').click();
  await page.locator('#order-customer').fill('Nora Test');
  await page.getByRole('spinbutton',{name:'Aantal: Speculaas (Macaron)',exact:true}).fill('2');
  await page.getByRole('spinbutton',{name:'Stukprijs (€): Speculaas (Macaron)',exact:true}).fill('2.50');
  assert.equal(await page.getByRole('spinbutton',{name:'Aantal: Pecan pie (Cookies & sweets)',exact:true}).isDisabled(),true);
  await page.locator('#draft-save').click();
  await page.locator('.order-customer-group>h3').waitFor();
  assert.equal(await page.locator('#order-count').textContent(),'1');
  assert.match(await page.locator('#order-revenue').textContent(),/5,00/);
  assert.equal(await page.locator('#order-editor').getAttribute('open'),null);
  await page.getByRole('button',{name:'Aanpassen',exact:true}).click();
  await page.locator('#order-customer').fill('Nora Test aangepast');
  await page.getByRole('spinbutton',{name:'Aantal: Speculaas (Macaron)',exact:true}).fill('3');
  await page.locator('#draft-save').click();
  await page.waitForFunction(()=>document.querySelector('.order-customer-group>h3')?.textContent==='Nora Test aangepast');
  assert.match(await page.locator('#order-revenue').textContent(),/7,50/);
  await page.locator('#order-search').fill('niemand');assert.equal(await page.locator('#order-empty').isVisible(),true);
  await page.locator('#order-search').fill('');await page.selectOption('#order-filter','cancelled');assert.equal(await page.locator('#order-empty').isVisible(),true);await page.selectOption('#order-filter','all');
  await mkdir('research',{recursive:true});
  for(const id of ['bake','stock','orders','analytics']){
    await tab(id);if(id==='analytics')await page.locator('.analytics-stats').waitFor({state:'visible'});
    await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'research/workspace-'+id+'-desktop.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow '+id);
    await page.screenshot({path:'research/workspace-'+id+'-mobile.png',fullPage:true});
  }
  await tab('orders');await page.locator('#new-order').click();await page.locator('#order-customer').fill('Niet bewaren');
  await tab('analytics');assert.equal(await page.locator('#round-context').isVisible(),false);assert.equal(await page.locator('#draft-bar').isVisible(),true);
  await page.locator('#draft-discard').click();assert.equal(await page.locator('#draft-bar').isVisible(),false);
  await tab('orders');assert.equal(await page.locator('.order-card').count(),1);
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Order annuleren',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#order-count').textContent==='0');
  await tab('stock');assert.equal(await page.locator('#stock-units').textContent(),'12');
  await tab('bake');await page.locator('#round-settings>summary').click();
  await page.locator('#edit-round-name').fill('Niet bewaren');await page.locator('#draft-discard').click();assert.notEqual(await page.locator('#edit-round-name').inputValue(),'Niet bewaren');
  await page.locator('#planning-panel>summary').click();await page.locator('#round-name').fill('Voorjaar');await page.locator('#new-start').fill('2099-03-01');await page.locator('#new-end').fill('2099-03-07');await page.locator('#new-round').click();
  await page.waitForFunction(()=>document.querySelector('#edit-round-name').value==='Voorjaar');
  assert.equal(await page.locator('#selected-count').textContent(),'0');
  await page.selectOption('#round-select','first-round');await page.waitForFunction(()=>document.querySelector('#selected-count').textContent==='2');
  await page.setViewportSize({width:320,height:844});
  for(const language of ['en','fr','nl']){
    await page.locator('[data-language='+language+']').click();
    for(const id of ['bake','stock','orders','analytics','settings']){await tab(id);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),language+' '+id+' overflow');}
    await tab('bake');assert.equal(await page.locator('#product-search').getAttribute('placeholder'),{en:'Search products',fr:'Rechercher un produit',nl:'Zoek een product'}[language]);
  }
  await tab('analytics');await page.reload();await page.locator('.analytics-stats').waitFor({state:'visible'});assert.equal(await page.locator('#round-context').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Workspace verified: selection/search, stock/filtering, order create/edit/cancel and totals, persistent drafts, round planning, tabs, responsive 320/390/1440 layouts and NL/EN/FR.');
}finally{await browser.close();db.close();}
