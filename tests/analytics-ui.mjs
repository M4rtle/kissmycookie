// Headless fallback when the internal browser cannot reach the local preview.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[];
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
  const page=await context.newPage();
  await page.goto('https://cookie.test/',{referer:'https://www.google.be/'});
  await page.locator('#product-grid [data-flavor="speculaas"]').click();
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/wishlist/analytics')&&r.request().postData()?.includes('sweet:cupcakes')),page.locator('#sweets [data-sweet="cupcakes"]').click()]);
  const admin=await context.newPage();
  await admin.goto('https://cookie.test/opvolging#key='+key);
  await admin.locator('#admin-content').waitFor({state:'visible'});
  await admin.getByRole('button',{name:'Overzicht',exact:true}).click();
  // Visitor statistics are folded under the work overview until opened; the choice is remembered.
  assert.equal(await admin.locator('#visitor-panel').evaluate(node=>node.open),false);
  await admin.locator('#visitor-panel>summary').click();
  await admin.locator('#analytics-countries td').first().waitFor();
  assert.equal(await admin.locator('#analytics-visits').textContent(),'1');
  assert.equal(await admin.locator('#analytics-belgium').textContent(),'1');
  assert.equal(await admin.locator('#analytics-products-count').textContent(),'2');
  assert.match(await admin.locator('#analytics-locations').textContent(),/Gent/);
  assert.match(await admin.locator('#analytics-sources').textContent(),/google.be/);
  assert.match(await admin.locator('#analytics-products').textContent(),/Speculaas/);
  assert.equal(await admin.locator('#tab-bake').isVisible(),false);
  assert.equal(await admin.locator('#tab-planning').isVisible(),false);
  await admin.selectOption('#analytics-period','7');
  await admin.waitForFunction(()=>document.querySelectorAll('#analytics-daily tbody tr').length===7);
  await mkdir('research',{recursive:true});
  await admin.screenshot({path:'research/analytics-desktop.png',fullPage:true});
  await admin.setViewportSize({width:390,height:844});
  assert.ok(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await admin.screenshot({path:'research/analytics-mobile.png',fullPage:true});
  for(const [language,title] of [['en','Visitor dashboard'],['fr','Tableau des visites'],['nl','Bezoekersdashboard']]){
    await admin.locator('[data-language="'+language+'"]').click();
    assert.equal(await admin.locator('#tab-analytics h2').textContent(),title);
  }
  await db.prepare('DELETE FROM analytics_daily').run();
  await admin.locator('#analytics-refresh').click();
  await admin.waitForFunction(()=>document.querySelector('#analytics-visits').textContent==='0');
  assert.match(await admin.locator('#analytics-products').textContent(),/Nog geen metingen/);
  await admin.getByRole('button',{name:'Orders',exact:true}).click();
  assert.equal(await admin.locator('#tab-analytics').isVisible(),false);
  const privacy=await context.newPage();await privacy.goto('https://cookie.test/privacy.html');
  assert.match(await privacy.locator('main').textContent(),/Bezoekersstatistieken/);
  await privacy.locator('[data-language="fr"]').click();
  assert.match(await privacy.locator('main').textContent(),/Statistiques de visites/);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Dashboard: recorded visits/products, Belgian location, source, periods, tabs, NL/EN/FR, mobile layout and privacy verified.');
}finally{await browser.close();db.close();}
