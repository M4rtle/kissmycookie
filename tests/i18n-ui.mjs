// Run with Playwright available in NODE_PATH. Uses local files and an in-memory API.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../site/',import.meta.url));
const db=localDatabase(),onRequest=await handler();
await db.prepare("UPDATE wishlist_rounds SET name='Volgende bakronde',start_date='2099-12-15',end_date='2099-12-21' WHERE id='first-round'").run();
await db.prepare('INSERT OR REPLACE INTO wishlist_selections(round_id,products_json,revision) VALUES (?,?,1)').bind('first-round',JSON.stringify(['macaron:aardbei','sweet:koekjes'])).run();
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
try {
  const context=await browser.newContext({locale:'nl-BE'});
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname.startsWith('/api/wishlist')){
      const response=await onRequest({env:{WISHLIST_DB:db},request:new Request(request.url(),{method:request.method(),headers:request.headers(),body:request.postData()||undefined})});
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.svg':'image/svg+xml','.webm':'video/webm'};
    try {await route.fulfill({contentType:types[extname(path)]||'application/octet-stream',body:await readFile(path)});}
    catch {await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('https://cookie.test/');
  await page.waitForFunction(()=>window.KMCBakeSelection?.available);
  await page.locator('[data-language=en]').click();
  assert.equal(await page.locator('#bake-round-title').textContent(),'Next baking round');
  assert.equal(await page.locator('[data-filter=all] span').textContent(),'17');
  for(const id of await page.locator('#flavor-select option').evaluateAll(options=>options.map(o=>o.value))){
    await page.selectOption('#flavor-select',id);
    for(const mode of ['#view-art','#view-filling','#view-photo'])if(await page.locator(mode).isVisible())await page.locator(mode).click();
  }
  for(const id of await page.locator('#sweet-select option').evaluateAll(options=>options.map(o=>o.value))){
    await page.selectOption('#sweet-select',id);
    for(const mode of ['#sweet-view-close','#sweet-view-own','#sweet-view-packaged','#sweet-view-context'])if(await page.locator(mode).isVisible())await page.locator(mode).click();
  }
  await page.locator('#product-grid .wishlist-button').first().click();
  await page.waitForFunction(()=>document.querySelector('.wishlist-status').textContent.includes('Thank you'));
  await page.locator('[data-language=nl]').click();
  assert.equal(await page.locator('.wishlist-status').textContent(),'Je voorkeur is doorgegeven. Dank je!');
  await page.locator('[data-language=en]').click();
  await page.locator('#preorder-lines input').first().fill('2');
  await page.getByRole('button',{name:'Add a box',exact:true}).click();
  assert.equal(await page.locator('#preorder-boxes').getByRole('button',{name:'Box 2',exact:true}).count(),1);
  assert.deepEqual(await page.evaluate(()=>[...I18n.untranslated]),[],'All product copy must have translations');
  for(const [status,start,end,expected] of [
    ['baking','2020-01-01','2099-12-21','The baking round is underway!'],
    ['stock','2020-01-01','2020-01-07','Stock still available']
  ]){
    await db.prepare('UPDATE wishlist_rounds SET status=?,start_date=?,end_date=? WHERE id=?').bind(status,start,end,'first-round').run();
    if(status==='stock')await db.prepare('UPDATE wishlist_rounds SET stock_json=? WHERE id=?').bind(JSON.stringify([{product:'macaron:aardbei',available:true,quantity:5}]),'first-round').run();
    await page.reload();
    await page.waitForFunction(()=>window.KMCBakeSelection?.available);
    assert.equal(await page.locator('.bake-round-status').textContent(),expected);
  }
  await db.prepare("UPDATE wishlist_rounds SET status='planned',start_date='2099-12-15',end_date='2099-12-21' WHERE id='first-round'").run();
  await page.goto('https://cookie.test/?bakronde=first-round');
  await page.locator('.shared-round-dates').waitFor();
  assert.match(await page.locator('.shared-round-dates').textContent(),/^Next baking round/);
  for(const language of ['fr','nl','en']){
    await page.locator('[data-language='+language+']').click();
    assert.equal(await page.locator('html').getAttribute('lang'),language);
  }
  await page.goto('https://cookie.test/privacy.html');
  assert.equal(await page.locator('[data-i18n=analyticsCopy31]').textContent(),'Visitor statistics');
  assert.match(await page.locator('[data-i18n=analyticsCopy32]').textContent(),/^We count visits/);
  assert.equal(await page.locator('meta[property="og:image:alt"]').getAttribute('content'),'The Kiss My Cookie logo');
  assert.deepEqual(errors,[]);
  console.log('Public language sweep passed: products, views, baking round, wishlist, preorder, shared selection and privacy.');
} finally {await browser.close();db.close();}
