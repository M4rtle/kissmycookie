import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={window:{}};vm.runInNewContext(readFileSync(new URL('../site/label-model.js',import.meta.url),'utf8'),context);
const model=context.window.KMCLabelModel;
const mixed={order:{customer:'Test',priceEstimate:true},items:[{product:'macaron:a',quantity:3,unitCents:250},{product:'macaron:b',quantity:2,unitCents:250},{product:'sweet:brownie',quantity:4,unitCents:350}]};
test('mixed customer labels show both category totals in each language',()=>{
  assert.equal(model.summary(mixed.items,'nl-BE'),'5 macarons + 4 sweets');
  assert.equal(model.summary(mixed.items,'en'),'5 macarons + 4 sweets');
  assert.equal(model.summary(mixed.items,'fr'),'5 macarons + 4 douceurs');
  assert.equal(model.summary([{product:'macaron:a',quantity:1}],'nl'),'1 macaron');
  assert.equal(model.summary([{product:'sweet:a',quantity:1}],'nl'),'1 sweet');
});
test('category labels partition every item once and omit empty categories',()=>{
  const separate=model.expand([mixed],'categories');
  assert.equal(separate.length,2);
  assert.equal(model.summary(separate[0].items,'nl'),'5 macarons');
  assert.equal(model.summary(separate[1].items,'nl'),'4 sweets');
  assert.ok(separate.every(label=>model.summary(label.orderItems,'nl')==='5 macarons + 4 sweets'),'each part knows the order total');
  assert.equal(model.expand([mixed],'both').length,3);
  assert.equal(model.expand([{...mixed,items:[mixed.items[2]]}],'categories').length,1);
  assert.equal(model.expand([{...mixed,internal:true}],'both').length,1);
  assert.equal(mixed.items.length,3,'selection does not mutate the source order');
});
test('every macaron box gets a label with all flavours, the order total and its part number',()=>{
  const item=(name,quantity)=>({product:'macaron:'+name,name,quantity,unitCents:250}),order=[item('a',12),item('b',8)];
  const labels=model.expand([{order:{},items:[...order,{product:'sweet:x',name:'x',quantity:2}],macaronBoxes:2}],'categories');
  assert.deepEqual(Array.from(labels,l=>l.items.map(i=>i.name).join()),['a,b','a,b','x']);
  assert.deepEqual(Array.from(labels,l=>model.partLabel(l,'nl')),['Deel 1 van 3','Deel 2 van 3','Deel 3 van 3']);
  assert.ok(labels.every(l=>model.summary(l.orderItems,'nl')==='20 macarons + 2 sweets'));
  const single=model.expand([{order:{},items:order,macaronBoxes:1}],'categories');
  assert.equal(single.length,1);assert.equal(model.partLabel(single[0],'nl'),'');
});
test('body text wraps long names without shrinking the requested font',()=>{
  const measure=text=>text.length*7;
  const short=model.bodyLayout('2 × Pecan',measure),long=model.bodyLayout('2 × Een bijzonder lange productnaam met extra beschrijving\r\n4 × Brownies',measure);
  assert.equal(short.lines,1);assert.ok(long.lines>2);assert.ok(long.heightRatio>short.heightRatio);
  assert.ok(long.text.split('\r\n').every(line=>measure(line)<=54*96/25.4*.92));
  const word='W'.repeat(100),wrapped=model.bodyLayout(word,measure);
  assert.equal(wrapped.text.replaceAll('\r\n',''),word,'long words are wrapped without losing characters');
  const indented=model.bodyLayout('\u2002\u20026 × Een lange smaaknaam met een extra beschrijving',measure);
  assert.ok(indented.text.split('\r\n').every(line=>line.startsWith('\u2002\u2002')),'wrapped item lines retain their indentation');
});
test('the separator fills one line without wrapping',()=>{
  const measure=text=>text.length*13.34;
  const result=model.bodyLayout(['1 van 3',model.rule,'6 × Pecan'].join('\r\n'),measure),lines=result.text.split('\r\n');
  assert.equal(result.lines,3);assert.match(lines[1],/^\u2014{10,}$/);
  assert.ok(measure(lines[1])<=54*96/25.4*.92 && measure(lines[1]+model.rule)>54*96/25.4*.92);
});
test('category headings replace repetitive suffixes while keeping meaningful name parentheses',()=>{
  const result=model.groups([{product:'macaron:a',quantity:2,name:'Pecan (Macaron)'},{product:'sweet:b',quantity:3,name:'Brownie (vegan) (Cookies & sweets)'}],'nl');
  assert.equal(result[0].title,'Macarons');assert.equal(result[0].items[0].name,'Pecan');
  assert.equal(result[1].title,'Sweets');assert.equal(result[1].items[0].name,'Brownie (vegan)');
});
test('identical customer and box numbering is shown only once',()=>{
  for(const customerOrderLabel of ['1 van 3 bestellingen','1 of 3 orders','1 sur 3 commandes'])assert.equal(model.showBox({customerOrderLabel,boxLabel:'Doosje 1 van 3',order:{box:{index:1,count:3}}}),false);
  assert.equal(model.showBox({customerOrderLabel:'2 van 4 bestellingen',boxLabel:'Doosje 1 van 3',order:{box:{index:1,count:3}}}),true);
  assert.equal(model.showBox({boxLabel:'Doosje 1 van 3',order:{box:{index:1,count:3}}}),true);
});
