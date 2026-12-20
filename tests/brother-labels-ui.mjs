// Headless fallback: internal browser's localhost is a different environment.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),JSZip=require('jszip');
const browser=await chromium.launch({channel:'chrome',headless:true}),db=localDatabase(),onRequest=await handler(),key='a'.repeat(43),errors=[];
const order={id:crypto.randomUUID(),number:'TEST-1',customer:'Testklant',status:'active',kind:'preorder',items:[{product:'macaron:speculaas',quantity:3,unitCents:250},{product:'macaron:creme-brulee',quantity:2,unitCents:250},{product:'sweet:brownies',quantity:4,unitCents:350}]};
await db.prepare("UPDATE wishlist_rounds SET start_date='2099-01-01',end_date='2099-01-07',orders_json=? WHERE id='first-round'").bind(JSON.stringify([order])).run();
try{
  const context=await browser.newContext({locale:'nl-BE',viewport:{width:1280,height:1000}});
  context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.startsWith('/api/wishlist')){
      const request=new Request(req.url(),{method:req.method(),headers:req.headers(),body:req.postData()||undefined});
      const response=await onRequest({request,env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    const name=url.pathname==='/opvolging'?'/opvolging.html':url.pathname;
    try{await route.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'}[extname(name)]||'application/octet-stream',headers:name==='/order-label.html'?{'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}:{},body:await readFile(resolve('site','.'+name))});}
    catch{await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  await page.goto('https://cookie.test/opvolging#key='+key);await page.locator('#admin-content').waitFor({state:'visible'}).catch(async cause=>{console.log('Admin load failure:',errors,await page.locator('#admin-status').textContent());throw cause;});await page.locator('#nav-orders').click();
  const open=async()=>{const popupEvent=page.waitForEvent('popup');await page.locator('#print-all-labels').click();const popup=await popupEvent;await popup.locator('#label h1').first().waitFor();return popup;};
  let popup=await open();
  assert.deepEqual(await popup.locator('.quantity').allTextContents(),Array(2).fill('5 macarons + 4 sweets'),'a mixed order is split by default and each part shows the order total');
  await popup.locator('#label-layout').selectOption('customer');
  assert.equal(await popup.locator('.quantity').textContent(),'5 macarons + 4 sweets');
  await popup.locator('#brother-print').click();await popup.getByText(/Installeer eerst de Brother b-PAC/).waitFor();
  assert.equal(await popup.locator('#confirm-print').isDisabled(),true);
  await popup.locator('#label-layout').selectOption('both');
  assert.deepEqual(await popup.locator('.quantity').allTextContents(),Array(3).fill('5 macarons + 4 sweets'));
  assert.deepEqual(await popup.locator('.category').allTextContents(),['Macarons','Sweets']);
  assert.equal(await popup.locator('.label').first().locator('.item-category').count(),2);
  assert.equal(await popup.locator('.label').nth(1).locator('.item-category').count(),0,'a split label needs no category heading');
  assert.ok(!(await popup.locator('#label').textContent()).includes('(Macaron)'));
  assert.ok(!(await popup.locator('#label').textContent()).includes('(Cookies & sweets)'));
  assert.ok(!(await popup.locator('#label').textContent()).includes('€'),'customer and category labels contain no prices');
  assert.equal(await popup.locator('.label').nth(1).locator('li').count(),2);
  assert.equal(await popup.locator('.label').nth(2).locator('li').count(),1);
  const pdf=await popup.pdf({preferCSSPageSize:true});assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,3);
  // Simulate only the documented Brother event protocol; no physical printer.
  const simulate=async target=>target.evaluate(()=>{
    document.body.classList.add('bpac-extension-installed');
    window.nativeCalls=[];window.nativeLabels=[];window.nativeLayouts=[];window.nativeFailure='';window.nativeHold=false;window.nativeNoReply=false;window.nativeFailAt=0;window.nativeShrink=false;
    const start={0:[113,198],1:[320,150],2:[560,140],4:[113,340]};let fields={},boxes={},lastMethod,fontPoint=100;window.nativeBoxes=[];window.nativeStuck=false;
    document.addEventListener('bpac_send',event=>{
      const command=event.detail;lastMethod=command.method;window.nativeCalls.push(command);
      if(window.nativeNoReply)return;
      const reply={connect:true,ret:true};
      if(command.method===window.nativeFailure)reply.ret=false;
      if(command.method==='IDocument::PrintOut' && window.nativeFailAt===window.nativeLabels.length+1)reply.ret=false;
      if(command.method==='IDocument::Open'){fields={};boxes=Object.fromEntries(Object.entries(start).map(([p,[y,height]])=>[p,{y,height}]));fontPoint=100;}
      if(command.method==='IDocument::GetObject')reply.p=String({customer:0,quantity:1,body:2,separator:3,logo:4}[command.name]);
      if(command.method==='IDocument::GetObject' && command.name==='separator')reply.ret=false;
      if(command.method==='IObject::GetWidth')reply.width=1531;
      if(command.method==='IObject::SetY' && !window.nativeStuck)boxes[command.p].y=command.Y;
      if(command.method==='IObject::GetY')reply.Y=boxes[command.p].y;
      if(command.method==='IObject::SetHeight')boxes[command.p].height=command.height;
      if(command.method==='IObject::GetHeight')reply.height=boxes[command.p].height;
      if(command.method==='IObject::GetFontMaxPoint')reply.point=fontPoint;
      if(command.method==='IObject::SetFontMaxPoint')fontPoint=command.point;
      if(command.method==='IObject::SetText'){fields[command.p]=command.text;if(command.p===2 && window.nativeShrink)fontPoint=10;}
      if(command.method==='IObject::GetText')reply.text=fields[command.p];
      if(command.method==='IDocument::GetImageData')reply.image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
      if(command.method==='IDocument::GetLength')reply.length=200+(fields[2]||'').split('\r\n').length*40;
      if(command.method==='IDocument::PrintOut' && reply.ret){window.nativeLabels.push({...fields});window.nativeLayouts.push(boxes[2].height);window.nativeBoxes.push(structuredClone(boxes));}
      const respond=()=>{
        document.dispatchEvent(new CustomEvent(command.method,{detail:reply}));
        if(command.method==='IDocument::Close')setTimeout(()=>document.dispatchEvent(new CustomEvent(lastMethod,{detail:{connect:false,method:lastMethod}})),0);
      };
      if(window.nativeHold && command.method==='IDocument::GetLength'){window.nativeRelease=respond;return;}
      setTimeout(respond,0);
    });
  });
  await simulate(popup);
  await popup.locator('#brother-check').click();await popup.getByText(/Koppeling en sjabloon gevonden/).waitFor();
  await popup.waitForFunction(()=>document.querySelector('#native-preview-image').naturalWidth===1);
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),0,'checking never prints');
  await popup.evaluate(()=>{window.nativeFailure='IDocument::Open';});
  await popup.locator('#brother-print').click();await popup.getByText(/b-PAC kan het bestand niet openen/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),0);
  await popup.evaluate(()=>{window.nativeFailure='IDocument::GetObject';});
  await popup.locator('#brother-print').click();await popup.getByText(/tekstveld “customer” is niet gevonden/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),0,'invalid template fails before any output');
  await popup.evaluate(()=>{window.nativeFailure='';window.nativeCalls=[];});
  assert.equal((await db.prepare("SELECT orders_json FROM wishlist_rounds WHERE id='first-round'").first()).orders_json.includes('customerLabelPrintedAt'),false,'checks and failed attempts are never marked as printed');
  await popup.locator('#brother-print').click();await popup.getByText(/Alle labels zijn naar Brother verzonden/).waitFor();
  const printed=await popup.evaluate(()=>({calls:window.nativeCalls,labels:window.nativeLabels}));
  assert.equal(printed.labels.length,3);
  assert.deepEqual(printed.labels.map(label=>label[1]),['5 macarons + 4 sweets','5 macarons + 4 sweets\r\nDeel 1 van 2','5 macarons + 4 sweets\r\nDeel 2 van 2']);
  assert.ok(!printed.labels[2][2].includes('Macaron'));
  assert.ok(!printed.labels.some(label=>label[2].includes('€')));
  assert.ok(printed.labels.every(label=>/\r\n\u2014{10,}$/.test(label[2])),'every label prints the separator below its items');
  for(const [index,box] of (await popup.evaluate(()=>window.nativeBoxes)).entries()){
    const textEnd=box[2].y+printed.labels[index][2].split('\r\n').length*100*1.15;
    assert.equal(box[2].y,113,'items start at the top margin');
    assert.ok(box[0].y>=textEnd && box[4].y>=textEnd && box[0].y<textEnd+80,'name and logo follow directly below the items');
    assert.equal(box[1].y-box[0].y,207,'name and totals keep their distance');
  }
  assert.match(printed.labels[0][2],/Macarons\r\n\u2002\u2002/);assert.match(printed.labels[0][2],/Sweets\r\n\u2002\u2002/);
  assert.equal(printed.calls.filter(call=>call.method==='IDocument::Open').length,6,'every preflight and printed label uses a fresh template');
  assert.ok(printed.calls.filter(call=>call.method==='IDocument::StartPrint').every(call=>call.option===1),'auto cut requested for each label');
  assert.equal(printed.calls.filter(call=>call.method==='IDocument::PrintOut').length,3);
  assert.equal(printed.calls.filter(call=>call.method==='IObject::GetText').length,18,'all named fields are read back before print submission');
  assert.ok(printed.calls.filter(call=>call.method==='IDocument::GetObject').every(call=>['customer','quantity','body','logo'].includes(call.name)),'the drawn separator is never required');
  const heights=await popup.evaluate(()=>window.nativeLayouts);
  assert.ok(heights[0]>heights[1] && heights[0]>heights[2] && heights.every(height=>height>50),'the text box grows for each label while preserving readable font size: '+JSON.stringify(heights));
  assert.ok(printed.calls.filter(call=>call.method==='IObject::SetFontMaxPoint').every(call=>call.point===100),'font values retain their native template unit instead of assuming CSS points');
  assert.equal(await popup.locator('#brother-print').isDisabled(),true,'no accidental double submission');
  await popup.getByText('Afdrukstatus opgeslagen. Je kunt dit venster sluiten.').waitFor();
  assert.ok((await db.prepare("SELECT orders_json FROM wishlist_rounds WHERE id='first-round'").first()).orders_json.includes('customerLabelPrintedAt'));
  await mkdir('research',{recursive:true});await popup.screenshot({path:'research/brother-labels-desktop.png',fullPage:true});
  await popup.setViewportSize({width:360,height:800});assert.ok(await popup.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await popup.screenshot({path:'research/brother-labels-mobile.png',fullPage:true});await popup.close();
  // Separate windows cannot interleave calls on the shared native document.
  popup=await open();await simulate(popup);await popup.locator('#brother-settings>summary').click();await popup.evaluate(()=>{window.nativeHold=true;});
  await popup.locator('#brother-check').click();await popup.waitForFunction(()=>Boolean(window.nativeRelease));
  const second=await open();await simulate(second);await second.locator('#brother-settings>summary').click();await second.locator('#brother-check').click();await second.getByText(/Er is al een Brother-opdracht actief/).waitFor();
  assert.equal(await second.evaluate(()=>window.nativeCalls.length),0);
  await popup.evaluate(()=>{window.nativeHold=false;window.nativeRelease();});await popup.getByText(/Koppeling en sjabloon gevonden/).waitFor();
  await popup.close();await second.close();
  popup=await open();await simulate(popup);await popup.evaluate(()=>{window.nativeShrink=true;});
  await popup.locator('#brother-print').click();await popup.getByText(/b-PAC verkleint de artikeltekst nog/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),0,'font shrinkage fails preflight before sending paper');await popup.close();
  popup=await open();await simulate(popup);await popup.evaluate(()=>{window.nativeStuck=true;});
  await popup.locator('#brother-print').click();await popup.getByText(/kon niet op leesbare grootte/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),0,'an object that cannot move never prints overlapping text');await popup.close();
  popup=await open();await simulate(popup);await popup.locator('#label-layout').selectOption('both');
  await popup.evaluate(()=>{window.nativeFailAt=2;});await popup.locator('#brother-print').click();await popup.getByText(/De afdrukopdracht is onderbroken/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeLabels.length),1,'a partially failed batch stops without retries');
  assert.equal(await popup.locator('#confirm-print').isDisabled(),true);assert.equal(await popup.locator('#brother-print').isDisabled(),true);assert.equal(await popup.locator('#print-status').textContent(),'','a partial batch is never marked as printed');await popup.close();
  popup=await open();await simulate(popup);await popup.clock.install();await popup.evaluate(()=>{window.nativeNoReply=true;});
  await popup.locator('#brother-print').click();await popup.clock.fastForward(16000);await popup.getByText(/Geen tijdige reactie/).waitFor();
  const callsBefore=await popup.evaluate(()=>window.nativeCalls.length);
  await popup.locator('#brother-check').click();await popup.getByText(/Geen tijdige reactie/).waitFor();
  assert.equal(await popup.evaluate(()=>window.nativeCalls.length),callsBefore,'a timed-out connection cannot be reused until reload');await popup.close();
  for(const [language,summary,button] of [['en','5 macarons + 4 sweets','Print with Brother'],['fr','5 macarons + 4 douceurs','Imprimer avec Brother']]){
    await page.locator('[data-language='+language+']').click();popup=await open();await popup.locator('#label-layout').selectOption('customer');
    assert.equal(await popup.locator('.quantity').textContent(),summary);assert.equal(await popup.locator('#brother-print').textContent(),button);
    await popup.locator('#label-layout').selectOption('categories');assert.equal(await popup.locator('.label').count(),2);assert.ok(!(await popup.locator('#label').textContent()).includes('€'));await popup.close();
  }
  // Long Text + Auto Length template metadata and required field names.
  const zip=await JSZip.loadAsync(await readFile('site/brother/klantlabel.lbx')),xml=await zip.file('label.xml').async('string');
  for(const name of ['customer','quantity','body'])assert.ok(xml.includes('objectName="'+name+'"'));
  assert.match(xml,/orientation="portrait" autoLength="true"/);assert.ok(!xml.includes('objectName="separator"'),'the website supplies the separator, so the template must not add a second one');assert.ok(zip.file('Object1.bmp'));
  assert.deepEqual(errors,[]);
  console.log('Brother protocol simulation, missing extension/template, no-print check, per-label reopen/cut, automatic print status, batch lock, counts/splits without prices, PDF and mobile verified. Physical Brother compatibility remains a separate test.');
}finally{await browser.close();db.close();}
