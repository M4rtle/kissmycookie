import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

// Optional Workers regression: run with Miniflare on NODE_PATH. This uses the
// actual workerd crypto/fetch implementations, rather than Node's fetch mock.
const require=createRequire(import.meta.url);
let runtime;try{runtime=require('miniflare');}catch{}
test('Workers sends Web Push without unsupported redirect flags and never follows redirects',{skip:!runtime},async()=>{
  const {Miniflare,convertV4MiniflareOptions}=runtime;
  const source=readFileSync(new URL('../functions/api/wishlist/[[path]].js',import.meta.url),'utf8');
  const wrapper=`
    export default {async fetch(request){
      try {
        const row=await request.json();
        const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
        const config={public_key:b64url(await crypto.subtle.exportKey('raw',pair.publicKey)),private_jwk:JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey))};
        return Response.json({ok:await deliverPush({},config,row,'test')});
      }catch(error){return Response.json({error:error.name,message:error.message},{status:500});}
    }};`;
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const row={endpoint:'https://fcm.googleapis.com/fcm/send/runtime-regression',p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'),language:'nl'};
  for(const compatibilityDate of ['2022-01-01','2026-12-01']){
    const sent=[];let status=201;
    const options={modules:true,script:source+wrapper,compatibilityDate,outboundService:async request=>{
      sent.push({url:request.url,authorization:request.headers.get('Authorization'),length:(await request.arrayBuffer()).byteLength});
      return new Response(null,{status,headers:status===302?{Location:'https://example.com/never-follow'}:{}});
    }};
    const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
    try{
      const call=()=>mf.dispatchFetch('https://cookie.test/',{method:'POST',body:JSON.stringify(row)});
      let response=await call();assert.equal(response.status,200,await response.clone().text());assert.deepEqual(await response.json(),{ok:true});
      assert.equal(sent.length,1);assert.equal(sent[0].url,row.endpoint);assert.match(sent[0].authorization,/^vapid t=/);assert.ok(sent[0].length>100);
      status=302;response=await call();assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:false});
      assert.equal(sent.length,2,'redirect must not forward the VAPID token or body to another URL');
    }finally{await mf.dispose();}
  }
});
