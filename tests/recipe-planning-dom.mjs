import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {localDatabase,handler} from './d1-local.mjs';
const require=createRequire(import.meta.url),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="tab-recipes"></div><div id="tab-production"></div>',{runScripts:'outside-only',url:'https://cookie.test/opvolging'}),w=dom.window;
w.structuredClone=structuredClone;w.I18n={t:(s,params={})=>Object.entries(params).reduce((text,[key,value])=>text.replaceAll('{'+key+'}',String(value)),s)};
const db=localDatabase(),fn=await handler();
w.KMCRecipeRequest=async(path,options={})=>{const response=await fn({env:{WISHLIST_DB:db,WISHLIST_ADMIN_KEY:'a'.repeat(43)},request:new Request('https://cookie.test/api/wishlist/'+path,{method:options.method || 'GET',headers:{Authorization:'Bearer '+'a'.repeat(43),'Content-Type':'application/json'},body:options.body})});assert.equal(response.status,200);return response.json();};
for(const file of ['wishlist-catalog.js','recipe-data.js','recipe-pdf.js','recipes-admin.js'])w.eval(await readFile(new URL('../site/'+file,import.meta.url),'utf8'));
const downloads=[];w.KMCRecipePDF.download=async(payload,filename)=>downloads.push({payload,filename});
const data={selected:'first-round',rounds:[{id:'first-round',name:'Test ronde'}],selection:{products:['macaron:pecan-pie','macaron:bounty']},orders:[]};
await w.KMCProduction.update(data);
const buttons=(root,text)=>[...root.querySelectorAll('button')].filter(b=>b.textContent===text);
const production=()=>w.document.querySelector('#tab-production');
const change=(input,value)=>{input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}));};
const tick=(product,checked)=>{const checkbox=w.document.querySelector('.recipe-target[data-product="'+product+'"] input[type="checkbox"]');assert.ok(checkbox);checkbox.checked=checked;checkbox.dispatchEvent(new w.Event('change',{bubbles:true}));};
const pause=()=>new Promise(r=>setTimeout(r,5));
buttons(production(),'Aantallen van receptfoto gebruiken')[0].click();
assert.equal(buttons(production(),'PDF downloaden').length,1);assert.equal(buttons(w.document.querySelector('#tab-recipes'),'PDF downloaden').length,1);
assert.equal(production().querySelectorAll('.recipe-preparation button').length,0);
assert.equal(production().querySelectorAll('#production-result details:not([open])').length,3);
tick('macaron:pecan-pie',true);
buttons(production(),'PDF downloaden')[0].click();await pause();
let payload=downloads.at(-1).payload;
assert.equal(payload.result.rows.find(r=>r.id==='macaron:pecan-pie').count,105);assert.equal(payload.result.rows.find(r=>r.id==='macaron:bounty').count,81);
assert.ok(Math.abs(payload.result.batches.find(b=>b.id==='milk').quantity-186*18*.7*1.1)<1e-8);
// Document choice survives recalculating the plan.
change(w.document.querySelector('#production-document'),'shopping');
tick('macaron:tiramisu',true);
assert.equal(w.document.querySelector('#production-document').value,'shopping');buttons(production(),'PDF downloaden')[0].click();await pause();assert.equal(downloads.at(-1).filename,'ingredientenlijst.pdf');
const prep=[...w.document.querySelector('#production-document').options].find(o=>o.value.startsWith('prep:shell|macaron:pecan-pie'));
change(w.document.querySelector('#production-document'),prep.value);buttons(production(),'PDF downloaden')[0].click();await pause();assert.equal(downloads.at(-1).payload.cards[0].ingredients.find(i=>i.name==='eiwit').quantity,160);
// Bulk setting and individual exceptions both work.
change(w.document.querySelector('#production-full-trays'),'full');tick('macaron:bounty',false);
change(w.document.querySelector('#production-document'),'bundle');buttons(production(),'PDF downloaden')[0].click();await pause();payload=downloads.at(-1).payload;
assert.equal(payload.result.rows.find(r=>r.id==='macaron:bounty').count,81);assert.equal(payload.result.rows.find(r=>r.id==='macaron:pecan-pie').count,105);
// Reading a section remains open while changing a production quantity.
let section=w.document.querySelector('details[data-section="preparations"]');section.open=true;tick('macaron:surprise',false);assert.equal(w.document.querySelector('details[data-section="preparations"]').open,true);
buttons(production(),'Recepten en planning opslaan')[0].click();await pause();const saved=await w.KMCRecipeRequest('recipes');assert.equal(saved.value.plans['first-round'].trayOverrides['macaron:bounty'],false);assert.equal(saved.value.plans['first-round'].fullTrays,true);
// Base recipes use the same single-control approach.
change(w.document.querySelector('#base-recipe-document'),'milk');buttons(w.document.querySelector('#tab-recipes'),'PDF downloaden')[0].click();await pause();assert.equal(downloads.at(-1).payload.cards[0].base,true);assert.equal(downloads.at(-1).filename,'basisrecept-milk.pdf');
// Every base recipe has a live bowl assessment and staged recipes can be edited without losing stage assignment.
assert.ok(w.document.querySelectorAll('[data-recipe-mixer]').length>=14);
const milkRecipe=w.document.querySelector('[data-recipe-mixer="milk"]').closest('.admin-panel');
const milkAmount=milkRecipe.querySelector('.recipe-ingredient-row input[type="number"]');change(milkAmount,'3000');
assert.match(w.document.querySelector('[data-recipe-mixer="milk"]').textContent,/2 mixerbeurt/);
const stageRecipe=w.document.querySelector('[data-recipe-mixer="pecan-bars"]').closest('.admin-panel');
assert.equal(stageRecipe.querySelectorAll('.has-stage').length,12);
change(w.document.querySelector('#base-recipe-document'),'milk');buttons(w.document.querySelector('#tab-recipes'),'PDF downloaden')[0].click();await pause();
assert.ok(downloads.at(-1).payload.cards[0].mixing.parts[0].loadGrams<=2200);assert.equal(downloads.at(-1).payload.cards[0].repeat,2);
console.log('PASS: independent flavour upgrades, bulk choices with exceptions, shared fillings, one PDF control per tab, every document option, expanded sections and server persistence');
db.close();dom.window.close();
