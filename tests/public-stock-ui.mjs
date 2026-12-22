// Remaining stock is shown in the preorder form and the baking selection, never in the general collection.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true}),db=localDatabase(),onRequest=await handler(),errors=[];
const stock=[{product:'macaron:speculaas',quantity:15,available:true},{product:'macaron:aardbei',quantity:8,available:true},{product:'macaron:pistache',quantity:1,available:true},{product:'sweet:brownies',quantity:null,available:true}];
const orders=[{id:crypto.randomUUID(),status:'active',kind:'preorder',customer:'Testklant',items:[{product:'macaron:speculaas',quantity:5,unitCents:200}]}];
await db.prepare("UPDATE wishlist_rounds SET start_date='2026-01-01',end_date='2099-01-07',stock_json=?,orders_json=? WHERE id='first-round'").bind(JSON.stringify(stock),JSON.stringify(orders)).run();
await db.prepare("INSERT OR REPLACE INTO wishlist_selections (round_id,products_json,revision) VALUES ('first-round',?,1)").bind(JSON.stringify([...stock.map(i=>i.product),'macaron:citroen','macaron:tiramisu','macaron:oreo','macaron:lion','macaron:bounty'])).run();
try{
  await mkdir('research',{recursive:true});
  for(const width of [320,360,1440]){
    const context=await browser.newContext({locale:'nl-BE',viewport:{width,height:900}});
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.hostname!=='cookie.test')return route.abort();
      if(url.pathname.startsWith('/api/wishlist')){
        const response=await onRequest({request:new Request(req.url(),{method:req.method(),headers:{...req.headers(),origin:url.origin},body:req.postData()||undefined}),env:{WISHLIST_DB:db}});
        return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
      }
      const name=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname);
      try{await route.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'}[extname(name)]||'application/octet-stream',body:await readFile(resolve('site','.'+name))});}
      catch{await route.fulfill({status:404,body:''});}
    });
    const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
    for(const address of ['https://cookie.test/?bakronde=first-round','https://cookie.test/']){
    await page.goto(address);const shared=address.includes('bakronde');
    const line=id=>page.locator('#preorder-stock-'+id),tile=id=>page.locator('#selection-stock-'+id);
    await line('macaron-speculaas').waitFor();
    for(const [language,counted,last,unknown] of [['en','10 left in stock','Last one','Still in stock'],['fr','Encore 10 en stock','Dernière pièce','Encore en stock'],['nl','Nog 10 op voorraad','Laatste stuk','Nog op voorraad']]){
      await page.evaluate(value=>I18n.setLanguage(value),language);
      for(const show of [line,tile]){
        assert.equal(await show('macaron-speculaas').textContent(),counted);assert.equal(await show('macaron-pistache').textContent(),last);
        assert.equal(await show('sweet-brownies').textContent(),unknown);assert.equal(await show('macaron-pistache').isVisible(),true);
        assert.equal(await show('macaron-citroen').isVisible(),false,'products without stock show nothing');
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      // Counted, last pieces and uncounted all take one line inside their tile.
      const rows=await page.locator('#bakselectie .preorder-stock:visible').evaluateAll(nodes=>nodes.map(node=>({height:Math.round(node.getBoundingClientRect().height),fits:node.scrollWidth<=node.clientWidth})));
      assert.ok(rows.length===4 && rows.every(row=>row.fits && row.height===22),JSON.stringify([width,language,rows]));
    }
    assert.equal(await page.locator('#collectie').getByText(/voorraad|laatste stuk/i).count(),0,'cards show no stock');
    if(!shared)assert.equal(await page.locator('#product-grid .bake-ribbon:visible').count(),8,'every selected macaron keeps the same label');
    assert.equal(await line('macaron-citroen').isVisible(),false,'products without stock show nothing');
    const marked=target=>target.evaluate(node=>node.classList.contains('last-pieces'));
    assert.equal(await marked(line('macaron-speculaas')),false,'ten is not marked');assert.equal(await marked(line('macaron-pistache')),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('#bakselectie').screenshot({path:'research/public-stock-selection-'+(shared?'link-':'home-')+width+'.png'});
    await page.locator('#public-preorder').screenshot({path:'research/public-stock-form-'+width+'.png'});
    }
    if(width===1440){
      // An order immediately lowers what the next visitor sees.
      await page.locator('[name=firstName]').fill('Test');await page.locator('[name=lastName]').fill('Klant');
      await page.locator('input[data-product="macaron:speculaas"]').fill('3');await page.locator('#public-preorder button[type=submit]').click();
      await page.locator('#preorder-status[data-tone=success]').waitFor();
      await page.waitForFunction(()=>document.querySelector('#preorder-stock-macaron-speculaas').textContent==='Laatste 7 stuks');
      const line=id=>page.locator('#preorder-stock-'+id),tile=id=>page.locator('#selection-stock-'+id);
      for(const show of [line,tile]){assert.equal(await show('macaron-speculaas').textContent(),'Laatste 7 stuks');assert.ok(await show('macaron-speculaas').evaluate(node=>node.classList.contains('last-pieces')));}
      // During a stock sale the cards stay clean and the announcement still mentions the stock.
      await db.prepare("UPDATE wishlist_rounds SET status='stock' WHERE id='first-round'").run();await page.reload();
      await page.locator('#bake-round[data-state=stock]').waitFor();
      assert.equal(await page.locator('#public-preorder fieldset').isEnabled(),true);
      assert.equal(await page.locator('input[data-product="macaron:citroen"]').isDisabled(),true);
      assert.equal(await page.locator('#preorder-stock-macaron-citroen').textContent(),'Sold Out');
      assert.equal(await page.locator('#selection-stock-macaron-citroen').textContent(),'Sold Out');assert.equal(await page.locator('#collectie').getByText(/voorraad|laatste stuk/i).count(),0);
      assert.equal(await page.locator('.bake-round-selection a:visible').count(),0);await page.locator('#bake-round').getByText('Er is nog voorraad beschikbaar').waitFor();
    }
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Public stock: order form, baking selection and shared link, counts, last pieces, stock sale, update after ordering, NL/EN/FR and mobile verified.');
}finally{await browser.close();db.close();}
