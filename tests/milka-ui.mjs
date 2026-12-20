// NODE_PATH must include the installed Playwright runtime.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../site/',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const context=await browser.newContext({locale:'nl-BE',viewport:{width:1440,height:1000}});
  await context.route('https://cookie.test/**',async route=>{
    const url=new URL(route.request().url());
    const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.svg':'image/svg+xml','.webm':'video/webm'};
    try {await route.fulfill({contentType:types[extname(path)]||'application/octet-stream',body:await readFile(path)});}
    catch {await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('https://cookie.test/');
  await page.selectOption('#flavor-select','surprise');
  assert.equal(await page.locator('#flavor-name').textContent(),"The 'Milka'");
  assert.match(await page.locator('#flavor-description').textContent(),/crunchy speculoospasta/);
  await page.locator('.milka-replay').scrollIntoViewIfNeeded();
  await page.locator('.milka-replay').click();
  assert(await page.locator('.canvas-wrap .milka-cloche').isVisible());
  await page.locator('.canvas-wrap .milka-cloche').waitFor({state:'hidden'});
  for(const mode of ['#view-art','#view-filling','#view-photo','#view-model']){
    await page.locator(mode).click();
    if(mode==='#view-model')await page.waitForFunction(()=>document.querySelector('#macaron-canvas').dataset.ready==='true');
    else await page.waitForFunction(()=>{const i=document.querySelector('#reference-photo');return i.complete&&i.naturalWidth>0;});
  }
  await page.locator('#open-macaron').click();
  assert.equal(await page.locator('#open-macaron').getAttribute('aria-pressed'),'true');
  await page.locator('#view-art').click();
  if(process.env.MILKA_SCREENSHOTS){
    await page.locator('#ontdek').screenshot({path:'research/milka-desktop.png'});
  }
  for(const language of ['en','fr','nl']){
    await page.locator('[data-language='+language+']').click();
    assert.equal(await page.locator('#flavor-name').textContent(),"The 'Milka'");
    assert.deepEqual(await page.evaluate(()=>[...I18n.untranslated]),[]);
  }
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('.milka-replay').click();
  await page.selectOption('#flavor-select','speculaas');
  assert(await page.locator('.canvas-wrap .milka-cloche').isHidden());
  assert.equal(await page.locator('#reference-photo').evaluate(image=>getComputedStyle(image).opacity),'1','Interrupting the reveal must restore the next product');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.selectOption('#flavor-select','surprise');
  assert(await page.locator('.canvas-wrap .milka-cloche').isHidden());
  if(process.env.MILKA_SCREENSHOTS)await page.locator('#ontdek').screenshot({path:'research/milka-mobile.png'});
  assert.equal(await page.locator('#product-grid [data-flavor=surprise] h3').textContent(),"The 'Milka'");
  // WhatsApp's crawler must find the product and preview without JavaScript.
  const shareHTML=await readFile(resolve(root,'milka.html'),'utf8');
  assert.match(shareHTML,/property="og:image" content="https:\/\/kissmycookie.be\/assets\/products\/milka-share.jpg"/);
  assert.match(shareHTML,/id="milka-preorder"[^>]+href="\/#voorbestellen"/);
  await page.goto('https://cookie.test/milka.html?bakronde=first-round');
  assert.equal(await page.locator('#milka-preorder').getAttribute('href'),'/?bakronde=first-round#voorbestellen');
  await page.waitForFunction(()=>{const i=document.querySelector('#milka-photo');return i.complete&&i.naturalWidth>0;});
  assert(await page.locator('#milka-lid').isHidden());
  for(const language of ['en','fr','nl']){
    await page.locator('[data-language='+language+']').click();
    assert.equal(await page.locator('html').getAttribute('lang'),language);
  }
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://cookie.test'});
  await page.locator('#milka-copy').click();
  await page.waitForFunction(()=>document.querySelector('#milka-copy-status').textContent.length>0);
  assert.match(await page.locator('#milka-copy-status').textContent(),/WhatsApp/);
  if(await page.locator('#milka-copy-fallback').isVisible())assert.equal(await page.locator('#milka-copy-fallback').inputValue(),'https://cookie.test/milka?bakronde=first-round');
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:1000});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Share page must fit at '+width);
    if(process.env.MILKA_SCREENSHOTS&&width!==320)await page.screenshot({path:'research/milka-share-'+width+'.png',fullPage:true});
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#milka-replay').click();
  assert(await page.locator('#milka-lid').isVisible());
  await page.waitForFunction(()=>document.querySelector('#milka-lid').getAnimations({subtree:true}).length>0);
  assert(await page.locator('#milka-lid img').evaluate(image=>image.complete&&image.naturalWidth>0));
  {
    const resting=await page.locator('#milka-photo').boundingBox();
    let firstLidTop;
    for(const frame of [0,900,1500,2400]){
      await page.evaluate(time=>{for(const element of [document.querySelector('#milka-lid'),document.querySelector('#milka-photo')])for(const animation of element.getAnimations({subtree:true})){animation.pause();animation.currentTime=time;}},frame);
      assert.equal(await page.locator('#milka-photo').evaluate(image=>getComputedStyle(image).opacity),'1','The macaron must stay opaque throughout the lift');
      assert.equal(await page.locator('#milka-lid img').evaluate(image=>getComputedStyle(image).opacity),'1','The cloche must stay opaque throughout the lift');
      assert.deepEqual(await page.locator('#milka-photo').boundingBox(),resting,'The product must stay in the same position');
      const top=(await page.locator('#milka-lid img').boundingBox()).y;
      if(frame===0)firstLidTop=top;else assert(top<firstLidTop,'The cloche must really move up');
      if(process.env.MILKA_SCREENSHOTS)await page.screenshot({path:'research/milka-physical-'+frame+'.png'});
    }
    await page.evaluate(()=>{for(const element of [document.querySelector('#milka-lid'),document.querySelector('#milka-photo')])for(const animation of element.getAnimations({subtree:true}))animation.play();});
  }
  await page.locator('#milka-lid').waitFor({state:'hidden'});
  if(process.env.MILKA_SCREENSHOTS){
    await page.setViewportSize({width:390,height:900});await page.locator('#milka-replay').click();
    await page.waitForFunction(()=>document.querySelector('#milka-lid').getAnimations({subtree:true}).length>0);
    await page.evaluate(()=>{for(const element of [document.querySelector('#milka-lid'),document.querySelector('#milka-photo')])for(const animation of element.getAnimations({subtree:true})){animation.pause();animation.currentTime=900;}});
    await page.screenshot({path:'research/milka-studio-mobile.png',fullPage:true});
  }
  await page.locator('#milka-replay').click();
  await page.emulateMedia({reducedMotion:'reduce'});
  assert(await page.locator('#milka-lid').isHidden());
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#milka-photo')).opacity==='1');
  assert.equal(await page.locator('#milka-photo').evaluate(image=>getComputedStyle(image).opacity),'1');
  assert.deepEqual(errors,[]);
  console.log('Milka passed: reveal/replay, view switching, product assets, 3D filling, NL/EN/FR, mobile layout, reduced motion and WhatsApp sharing page.');
} finally {await browser.close();}
