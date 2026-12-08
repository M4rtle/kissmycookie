import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {localDatabase,handler} from './d1-local.mjs';
const onRequest=await handler(), key='a'.repeat(43);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'}).format(new Date());
function fixture(){
  const db=localDatabase();
  const call=(method,body,options={})=>{
    const request=new Request('https://cookie.test/api/wishlist/analytics'+(options.query||''),{
      method,headers:{Origin:'https://cookie.test',Authorization:'Bearer '+key,...options.headers},
      body:body===undefined?undefined:JSON.stringify(body)});
    Object.defineProperty(request,'cf',{value:options.cf||{country:'BE',city:'Gent',region:'East Flanders'}});
    return onRequest({request,env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:key}});
  };
  return {db,call};
}
test('aggregates repeat views, strips referring URL details and stores no visitor data',async()=>{
  const {db,call}=fixture();
  try{
    const body={target:'page:home',source:'https://google.be/search?q=private'};
    assert.equal((await call('POST',body)).status,200);
    assert.equal((await call('POST',body)).status,200);
    assert.equal((await call('POST',{target:'macaron:speculaas',source:'https://cookie.test/private?key=secret'})).status,200);
    const result=await (await call('GET')).json();
    assert.equal(result.rows.length,2);
    const home=result.rows.find(r=>r.target==='page:home');
    assert.equal(home.views,2);assert.equal(home.source,'google.be');assert.equal(home.city,'Gent');assert.equal(home.day,today());
    assert.equal(result.rows.find(r=>r.target.startsWith('macaron:')).source,'');
    assert.deepEqual(Object.keys(home).sort(),['day','target','source','country','region','city','views'].sort());
    assert.ok(!JSON.stringify(result).includes('private'));
    await call('POST',{target:'page:home'},{cf:{country:'FR',city:'Paris',region:'Paris'}});
    const french=(await (await call('GET')).json()).rows.find(r=>r.country==='FR');
    assert.equal(french.city,'');assert.equal(french.region,'');
  }finally{db.close();}
});
test('only administrators can read, public writes are bounded, same-origin and validate targets',async()=>{
  const {db,call}=fixture();
  try{
    assert.equal((await call('GET',undefined,{headers:{Authorization:''}})).status,401);
    assert.equal((await call('POST',{target:'page:home'},{headers:{Origin:'https://evil.test'}})).status,403);
    assert.equal((await call('POST',{target:'page:home'},{headers:{Origin:''}})).status,403);
    assert.equal((await call('POST',{target:'customer:someone'})).status,400);
    assert.equal((await call('POST',{target:'page:home',source:'x'.repeat(2000)})).status,400);
    assert.equal((await call('GET',undefined,{query:'?days=999'})).status,400);
    await call('POST',{target:'page:home'},{headers:{'User-Agent':'Googlebot'}});
    assert.equal((await (await call('GET')).json()).rows.length,0);
    await call('POST',{target:'page:home'},{cf:{}});
    const row=(await (await call('GET')).json()).rows[0];assert.equal(row.country,'');assert.equal(row.city,'');
  }finally{db.close();}
});
test('period filtering and cleanup exclude old totals',async()=>{
  const {db,call}=fixture();
  try{
    await db.prepare("INSERT INTO analytics_daily VALUES ('2001-01-01','page:home','','BE','','',15)").run();
    assert.equal((await (await call('GET')).json()).rows.length,0);
    await call('POST',{target:'page:home'});
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM analytics_daily').first()).n,1);
    for(const days of [7,30,90])assert.equal((await (await call('GET',undefined,{query:'?days='+days})).json()).rows.length,1);
  }finally{db.close();}
});
test('existing deployments bootstrap the new table without a separate migration',async()=>{
  for (const firstMethod of ['GET','POST']) {
    const {db,call}=fixture();
    try{
      await db.prepare('DROP TABLE analytics_daily').run();
      assert.equal((await call(firstMethod,firstMethod==='POST'?{target:'page:home'}:undefined)).status,200);
      assert.equal((await call('POST',{target:'macaron:speculaas'})).status,200);
      const rows=(await (await call('GET')).json()).rows;
      assert.ok(rows.some(row=>row.target==='macaron:speculaas'));
      assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM wishlist_rounds WHERE id='first-round'").first()).n,1);
    } finally {db.close();}
  }
});
test('client counts views once per page without storage, sanitizes source and skips hidden/admin pages',()=>{
  const source=readFileSync(new URL('../site/analytics.js',import.meta.url),'utf8');
  function page(pathname,hidden=false){
    const sent=[],listeners={},document={hidden,referrer:'https://google.be/search?q=private',addEventListener:(name,fn)=>listeners[name]=fn,querySelectorAll:()=>[]};
    const context={location:{pathname},document,window:{},URL,Set,fetch:(url,options)=>{sent.push({url,...options,body:JSON.parse(options.body)});return Promise.resolve();}};
    runInNewContext(source,context);return {sent,listeners,document};
  }
  const home=page('/');assert.equal(home.sent.length,1);assert.equal(home.sent[0].body.source,'https://google.be');
  home.listeners['kmc:productview']({detail:'macaron:speculaas'});home.listeners['kmc:productview']({detail:'macaron:speculaas'});
  assert.equal(home.sent.length,2);assert.equal(home.sent[1].credentials,'omit');
  assert.equal(page('/opvolging').sent.length,0);
  const hidden=page('/',true);assert.equal(hidden.sent.length,0);hidden.document.hidden=false;hidden.listeners.visibilitychange();assert.equal(hidden.sent.length,1);
});
