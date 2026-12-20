const flavors=[
{id:'surprise',name:"The 'Milka'",category:'chocolate dessert',image:'photos/surprise.webp',tag:'Caramel, melkchocolade & speculooscrunch',description:'Caramel melkchocoladeganache met crunchy speculoospasta binnenin. Een zacht hart met een heerlijke crunch, tussen gemarmerde macaronschelpen.',shell:'#b8a0bd',filling:'#a46738',core:'#b87942',section:false,fillingImage:'milka.webp',layers:[['De vulling','Caramel melkchocoladeganache'],['De kern','Crunchy speculoospasta']]},
{id:'speculaas',name:'Speculaas',category:'classic',image:'1672670113055.jpg',tag:'Een kruidige klassieker',description:'Speculaas in twee texturen. Een zachte witte chocoladeganache met speculaas rondom een hart van speculaaspasta.',shell:'#e3d4b7',filling:'#b88d67',core:'#95603c',crumbs:'#b58a59',layers:[['De vulling','Witte chocoladeganache met speculaas'],['De kern','Speculaaspasta']]},
{id:'red-velvet',name:'Red Velvet',category:'dessert',image:'1672670113066.jpg',tag:'Zacht met karakter',description:'Een rode cacao-macaron met een zachte mascarponebotercrème.',shell:'#ad3444',filling:'#f3e7d4',layers:[['De vulling','Mascarponebotercrème']]},
{id:'creme-brulee',name:'Crème Brûlée',category:'dessert classic',image:'1672670113076.jpg',tag:'Vanille, karamel & gebrande suiker',description:'Alles wat je zo graag proeft in crème brûlée, gevangen in één macaron.',shell:'#e6bb74',filling:'#f7e7bf',core:'#b16a28',burnt:true,layers:[['De afwerking','Gebrand met vanillesuiker'],['De vulling','Franse vanillebotercrème'],['De kern','Karamel']]},
{id:'hazelnoot',name:'Salty Sweet Hazel',category:'chocolate',image:'1672670113086.jpg',fillingImage:'hazelnoot-v2.png',materialImage:'hazelnoot-v2.webp',tag:'Rond, zacht & nootachtig',description:'Groene schelpen met hazelnoot-melkchocoladeganache rondom een hart van salted caramel. Voor wie van een nootje houdt.',shell:'#a9bd90',filling:'#a16c4a',core:'#b16a28',crumbs:'#ae8049',layers:[['De vulling','Hazelnoot-melkchocoladeganache'],['De kern','Salted caramel']]},
{id:'bounty',name:"The 'Bounty'",category:'chocolate dessert',image:'bounty.png',tag:'Melkchocolade ontmoet kokos',description:'Zachte melkchocoladeganache rondom een kern van kokos.',shell:'#ddcab1',filling:'#98674d',core:'#f4e9d7',dipped:true,crumbs:'#f4e9d7',layers:[['De vulling','Melkchocoladeganache'],['De kern','Kokos']]},
{id:'lion',name:"The 'Lion'",category:'chocolate dessert',image:'lion.jpg',tag:'Melkchocolade, karamel & crunch',description:'Oranje schelpen met zachte melkchocoladeganache en een karamelkern. De bovenkant is gedipt in melkchocolade en besprenkeld met gepofte rijstkorrels.',shell:'#ed8c39',filling:'#bba083',core:'#b16f39',layers:[['De vulling','Melkchocoladeganache'],['De kern','Karamel'],['De afwerking','Bovenkant gedipt in melkchocolade met gepofte rijstkorrels']]},
{id:'oreo',name:"The 'Oreo'",category:'chocolate dessert',image:'oreo.jpg',tag:'Oreo, botercrème & chocolade',description:'Bruin-grijze schelpen met Oreo-botercrème. Afgewerkt met een chocoladetop en Oreo-crumble.',shell:'#9d928c',filling:'#e2d9c7',crumbs:'#302522',layers:[['De vulling','Oreo-botercrème'],['De afwerking','Chocoladetop met Oreo-crumble']]},
{id:'pecan-pie',name:'Pecan',category:'chocolate dessert',image:'photos/pecan-pie-isolated-v2.webp',ownPhotoContext:'Pecan',ownPhotoAlt:'Pecan-macaron met gekaramelliseerde pecannoot.',tag:'Melkchocolade, karamel & pecan',description:'Bleke schelpen met donkere melkchocoladeganache rondom een kern van karamel, samen gebrand met pecannoten. Bovenop ligt een halve pecannoot met een glad laagje gekaramelliseerde suiker.',shell:'#f1e5ce',filling:'#805039',core:'#713716',layers:[['De vulling','Melkchocoladeganache'],['De kern','Karamel, samen gebrand met pecannoten'],['De afwerking','Een halve pecannoot, gekaramelliseerd in suiker']]},
{id:'brownie',name:'Fondant',category:'chocolate dessert',image:'m4.jpeg',tag:'Pure chocoladeverleiding',description:'Fondantganache tussen twee macaronschelpen, gedipt in fondantchocolade.',shell:'#d98484',filling:'#6d4132',dipped:true,crumbs:'#63412c',layers:[['De ganache','Fondantganache'],['De afwerking','Gedipt in fondantchocolade']]},
{id:'brownie-original',name:'Brownie',category:'chocolate dessert',image:'brownie.png',tag:'De originele chocoladeverleiding',description:'Bruine schelpen met chocoladedrizzle, fondantganache en een kern van brownie. De originele, ongedipte uitvoering.',shell:'#b58872',filling:'#6d4132',core:'#4d3028',crumbs:'#63412c',layers:[['De vulling','Fondantganache'],['De kern','Brownie'],['De afwerking','Chocoladedrizzle op bruine schelpen']]},
{id:'chunky-monkey',name:'Chunky Monkey',category:'classic chocolate',image:'chunky-monkey.png',fillingImage:'chunky-monkey-v2.png',tag:'Banaan, chocolade & walnoot',description:'Witte chocoladeganache met banaan en stukjes walnoot rondom een kern van fondant chocoladeganache.',shell:'#dacb87',filling:'#eddaa1',core:'#4d3028',chunks:true,crumbs:'#a47a4b',layers:[['De vulling','Witte chocoladeganache met banaan'],['De kern','Fondant chocoladeganache'],['De extra bite','Stukjes walnoot']]},
{id:'tiramisu',name:'Tiramisu',category:'dessert',image:'tiramisu.png',tag:'Een Italiaanse knipoog',description:'Mascarpone met een kern van boudoir, gedrenkt in koffie.',shell:'#d8b88b',filling:'#f2e3c8',core:'#97704a',crumbs:'#754c36',layers:[['De vulling','Mascarpone'],['De kern','Boudoir in koffie gedrenkt']]},
{id:'aardbei',name:'Aardbei',category:'classic',image:'m5.jpeg',tag:'Een fruitig moment',description:'Een macaron met witte chocoladeganache met aardbei, gedipt in witte aardbeichocolade en afgewerkt met gevriesdroogde aardbeistukjes. Zacht en fruitig tot de laatste hap.',shell:'#e4a99b',filling:'#eed0bb',dipped:true,crumbs:'#c96866',layers:[['De vulling','Witte chocoladeganache met aardbei'],['De afwerking','Gedipt in witte aardbeichocolade met gevriesdroogde aardbeistukjes']]},
{id:'citroen',name:'Citroen',category:'',image:'citroen.jpg',tag:'Fris met witte chocolade',description:'Een zonnige macaron met witte chocoladeganache met citroen. Zacht, romig en fris.',shell:'#f3d65d',filling:'#f7e4a4',crumbs:'#eac332',layers:[['De vulling','Witte chocoladeganache met citroen'],['De afwerking','Witte drizzle en citroenzeste']]},
{id:'pistache',name:'Pistache',category:'classic',image:'m3.jpeg',tag:'Een verfijnde notensmaak',description:'Een macaron gevuld met witte chocoladeganache met pistache.',shell:'#c4d0ab',filling:'#e5dfbb',crumbs:'#af9d69',layers:[['De vulling','Witte chocoladeganache met pistache']]},
{id:'dubai-pistache',name:'Dubai Pistache',category:'chocolate dessert',image:'m2.jpeg',tag:'Fondant & Dubai pistache',description:'Fondantganache rondom een vulling van Dubai pistache. Dusted with gold, darling.',shell:'#bbcb9f',filling:'#704432',core:'#b3ad6b',gold:true,layers:[['De vulling','Fondantganache'],['De kern','Dubai pistache'],['De afwerking','Subtiele gouden glans']]}];
const favoriteIds=['creme-brulee','brownie-original','tiramisu'];
const t=(source,parameters)=>I18n.t(source,parameters);
const $=s=>document.querySelector(s);
const grid=$('#product-grid'),select=$('#flavor-select'),canvas=$('#macaron-canvas');
flavors.forEach((source,i)=>{const f=I18n.localizeFlavor(source);const card=document.createElement('button');card.className='product';card.type='button';card.dataset.category=f.category;card.dataset.flavor=f.id;card.setAttribute('aria-label',t('Ontdek {name}',{name:f.name}));card.innerHTML=`<div class="product-photo"><img src="assets/products/${f.productImage||f.id+'.webp'}" alt="${t('{name} macaron',{name:f.name})}" width="600" height="650" loading="lazy">${favoriteIds.includes(f.id)?'<span class="product-badge">'+t('EEN FAVORIET')+'</span>':''}</div><div class="product-caption"><h3>${f.name}</h3><p>${f.tag}</p></div>`;card.addEventListener('click',()=>{choose(f.id);$('#ontdek').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});$(f.secret?'#flavor-select':'#view-art').focus({preventScroll:true});});grid.append(card);select.add(new Option(f.name,f.id));});
$('[data-filter="all"] span').textContent=String(flavors.length).padStart(2,'0');
let viewer;
function sync(){if(!viewer)return;['#open-macaron','#rotate-left','#rotate-right','#tilt','#reset-view'].forEach(s=>$(s).disabled=!viewer.supported);$('#open-macaron').setAttribute('aria-pressed',String(viewer.open));$('#open-macaron').innerHTML=t(viewer.open?'Sluit de macaron <span>−</span>':'Ontdek de vulling <span>＋</span>');$('#tilt').value=Math.round(viewer.pitch*180/Math.PI);}
viewer=new MacaronViewer(canvas,sync);
const ownPhotoExtras={'surprise':'milka-filling','creme-brulee':'creme-brulee-filling','hazelnoot':'hazelnoot-filling','dubai-pistache':'dubai-pistache','chunky-monkey':'chunky-monkey'};
const ownPhotoOverrides={'pecan-pie':'pecan-pie-isolated-v2','citroen':'citroen-filled-v2','pistache':'pistache-round-v2','dubai-pistache':'dubai-pistache-closed','chunky-monkey':'chunky-monkey-closed'};
const ownPhotoLabel=document.createElement('span');ownPhotoLabel.className='own-photo-label';ownPhotoLabel.textContent=t('Macaron');ownPhotoLabel.hidden=true;
const ownPhotoExtra=document.createElement('figure');ownPhotoExtra.className='own-photo-extra';ownPhotoExtra.hidden=true;
const ownPhotoExtraImage=document.createElement('img');ownPhotoExtraImage.width=1200;ownPhotoExtraImage.height=1000;ownPhotoExtraImage.src='assets/photos/creme-brulee-filling.webp';
const ownPhotoExtraCaption=document.createElement('figcaption');ownPhotoExtraCaption.textContent=t('Vulling');ownPhotoExtra.append(ownPhotoExtraImage,ownPhotoExtraCaption);

$('.canvas-wrap').append(ownPhotoLabel,ownPhotoExtra);
const fillingLabel=document.createElement('span');fillingLabel.className='filling-label';fillingLabel.textContent=t('Zonder bovenste schelp');fillingLabel.hidden=true;
const cutFigure=document.createElement('figure');cutFigure.className='section-photo';cutFigure.hidden=true;
const cutImage=document.createElement('img');cutImage.width=900;cutImage.height=600;cutImage.src='assets/sections/creme-brulee.webp';cutImage.alt=t('Dwarsdoorsnede van {name}',{name:'Crème Brûlée'});
const cutCaption=document.createElement('figcaption');cutCaption.textContent=t('Dwarsdoorsnede');
cutFigure.append(cutImage,cutCaption);
$('.canvas-wrap').append(fillingLabel,cutFigure);
const modelShadow=document.createElement('div');modelShadow.className='model-shadow';modelShadow.setAttribute('aria-hidden','true');modelShadow.hidden=true;$('.canvas-wrap').prepend(modelShadow);

// Decorative lid; the real product and its name remain accessible throughout.
function makeCloche(parent){const lid=document.createElement('div');lid.className='milka-cloche';lid.setAttribute('aria-hidden','true');lid.innerHTML='<span class="milka-cloche-lid"></span>';parent.append(lid);return lid;}
const detailCloche=makeCloche($('.canvas-wrap'));detailCloche.hidden=true;
const revealReplay=document.createElement('button');revealReplay.type='button';revealReplay.className='milka-replay';revealReplay.textContent=t('Speel de onthulling opnieuw');revealReplay.hidden=true;$('.viewer-top').after(revealReplay);
function liftCloche(lid){
  lid.getAnimations().forEach(animation=>animation.cancel());
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){lid.hidden=true;return;}
  lid.hidden=false;
  const animation=lid.animate([{transform:'translateY(0)',opacity:1,offset:0},{transform:'translateY(-8%) rotate(-2deg)',opacity:1,offset:.25},{transform:'translateY(-112%) rotate(-7deg)',opacity:0,offset:1}],{duration:1600,delay:350,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'});
  animation.finished.then(()=>{lid.hidden=true;animation.cancel();}).catch(()=>{});
}
function playMilkaReveal(){if(select.value==='surprise'&&currentPhotoMode==='art')liftCloche(detailCloche);}
revealReplay.addEventListener('click',playMilkaReveal);
const milkaCard=grid.querySelector('[data-flavor="surprise"] .product-photo');
const cardCloche=makeCloche(milkaCard);cardCloche.hidden=true;
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();const image=milkaCard.querySelector('img');if(image.complete)liftCloche(cardCloche);else image.addEventListener('load',()=>liftCloche(cardCloche),{once:true});}},{threshold:.6});observer.observe(milkaCard);
}

let currentPhotoMode='art';
function photoMode(mode){
  currentPhotoMode=mode;
  const source=flavors.find(x=>x.id===select.value)||flavors.find(f=>f.id==='creme-brulee');
  const photo=source.secret||mode!==false,art=mode==='art',f=I18n.localizeFlavor(source);
  $('#ontdek .view-tabs').hidden=Boolean(source.secret);
  const filling=mode==='filling'&&Boolean(f.core||f.chunks);

  canvas.hidden=photo;
  $('.canvas-wrap').classList.toggle('filling-pair',filling&&source.section!==false);
  $('.canvas-wrap').classList.toggle('is-model',!photo);
  fillingLabel.hidden=!filling;cutFigure.hidden=!filling||source.section===false;modelShadow.hidden=photo;
  if(filling&&source.section!==false){cutImage.src='assets/sections/'+f.id+'.webp';cutImage.alt=t('{name} verticaal doorgesneden met beide schelpen, {layers}',{name:f.name,layers:source.layers.filter(x=>x[0]!=='De afwerking').map(x=>t(x[1])).join(t(' en '))});}

  if(viewer.fallback)viewer.fallback.hidden=photo||viewer.supported;
  $('#reference-photo').hidden=!photo;$('#model-controls').hidden=photo;$('#drag-hint').hidden=photo;
  $('#view-model').setAttribute('aria-pressed',String(!photo));
  $('#view-photo').setAttribute('aria-pressed',String(mode===true));
  $('#view-art').setAttribute('aria-pressed',String(art));
  $('#view-filling').setAttribute('aria-pressed',String(filling));
  const extra=mode===true&&ownPhotoExtras[f.id];
  $('.canvas-wrap').classList.toggle('own-photo-pair',Boolean(extra));ownPhotoExtra.hidden=!extra;ownPhotoLabel.hidden=!extra;
  if(extra){ownPhotoExtraImage.src='assets/photos/'+extra+'.webp';ownPhotoExtraImage.alt=t('Open product: {name} met zichtbare vulling',{name:f.name});}
  $('#reference-photo').src=source.secret?'assets/products/surprise-v2.png':filling?'assets/fillings/'+(f.fillingImage||f.id+'.png'):art?'assets/products/'+f.id+'.webp':'assets/photos/'+(ownPhotoOverrides[f.id]||f.id)+'.webp';
  $('#reference-photo').removeAttribute('data-i18n-alt');
  $('#reference-photo').alt=t(source.secret?'Surprise macaron onder een ondoorzichtige stolp':filling?'Voorstelling zonder bovenste schelp, met zichtbare vulling van {name}':art?'Voorstelling van {name}':'Product: {name}',{name:f.name});
  if(mode===true&&f.ownPhotoContext){$('#reference-photo').alt=f.ownPhotoAlt||f.ownPhotoContext;ownPhotoLabel.textContent=f.ownPhotoContext;ownPhotoLabel.hidden=false;}else ownPhotoLabel.textContent=t('Macaron');
  revealReplay.hidden=f.id!=='surprise'||!art;
  if(!art||f.id!=='surprise'){detailCloche.getAnimations().forEach(animation=>animation.cancel());detailCloche.hidden=true;}
  if(!photo)viewer.draw();
}
function renderFlavorDetails(source){const f=I18n.localizeFlavor(source);$('#flavor-name').textContent=f.name;$('#flavor-family').textContent=t(favoriteIds.includes(f.id)?'Onze dessertfavoriet':'Homemade macaron');$('#flavor-description').textContent=f.description;$('#viewer-index').textContent=`${String(flavors.indexOf(source)+1).padStart(2,'0')} / ${flavors.length}`;$('#filling-details').innerHTML=f.layers.map(([name,detail],i)=>`<div class="filling-row"><span class="layer-number">0${i+1}</span><div><strong>${name}</strong><p>${detail}</p></div></div>`).join('');canvas.setAttribute('aria-label',t('{name}, draaibaar 3D-model. Pijltjestoetsen draaien; Enter opent de macaron. Vulling: {layers}.',{name:f.name,layers:f.layers.map(x=>x[1]).join(', ')}));$('#view-filling').hidden=!(f.core||f.chunks);}
function choose(id){document.dispatchEvent(new CustomEvent('kmc:productview',{detail:'macaron:'+id}));const f=flavors.find(x=>x.id===id)||flavors.find(f=>f.id==='creme-brulee');select.value=f.id;renderFlavorDetails(f);if(!f.secret)viewer.setFlavor(f);photoMode('art');if(f.id==='surprise')playMilkaReveal();}
select.addEventListener('change',()=>choose(select.value));$('#view-model').addEventListener('click',()=>photoMode(false));$('#view-photo').addEventListener('click',()=>photoMode(true));$('#open-macaron').addEventListener('click',()=>viewer.toggle());$('#rotate-left').addEventListener('click',()=>viewer.rotate(-Math.PI/6));$('#rotate-right').addEventListener('click',()=>viewer.rotate(Math.PI/6));$('#reset-view').addEventListener('click',()=>viewer.reset());$('#tilt').addEventListener('input',e=>{viewer.pitch=Number(e.target.value)*Math.PI/180;viewer.draw();});
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(b=>{const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});let count=0;grid.querySelectorAll('.product').forEach(card=>{const visible=button.dataset.filter==='all'||(button.dataset.filter==='favorites'?favoriteIds.includes(card.dataset.flavor):card.dataset.category.split(' ').includes(button.dataset.filter));card.hidden=!visible;if(visible)count++;});$('#filter-status').textContent=t('{count} smaken zichtbaar',{count}); }));
const menu=$('.menu-toggle'),nav=$('#navigation');function closeMenu(){menu.setAttribute('aria-expanded','false');nav.classList.remove('open');}menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus();}});document.addEventListener('click',e=>{if(!e.target.closest('.header'))closeMenu();});
$('#year').textContent=new Date().getFullYear();choose('creme-brulee');

$('#view-art').addEventListener('click',()=>photoMode('art'));
$('#view-filling').addEventListener('click',()=>photoMode('filling'));

document.addEventListener('languagechange',()=>{
  $('[data-filter="all"] span').textContent=String(flavors.length).padStart(2,'0');
  flavors.forEach((source,index)=>{const f=I18n.localizeFlavor(source),card=grid.querySelector('[data-flavor="'+f.id+'"]');card.setAttribute('aria-label',t('Ontdek {name}',{name:f.name}));card.querySelector('img').alt=t('{name} macaron',{name:f.name});card.querySelector('h3').textContent=f.name;card.querySelector('.product-caption p').textContent=f.tag;const badge=card.querySelector('.product-badge');if(badge)badge.textContent=t('EEN FAVORIET');select.options[index].textContent=f.name;});
  ownPhotoExtraCaption.textContent=t('Vulling');fillingLabel.textContent=t('Zonder bovenste schelp');cutCaption.textContent=t('Dwarsdoorsnede');
  renderFlavorDetails(flavors.find(f=>f.id===select.value));photoMode(currentPhotoMode);sync();revealReplay.textContent=t('Speel de onthulling opnieuw');
  if(viewer.fallback)viewer.fallback.alt=t('Productvoorstelling. Draaien is niet beschikbaar in deze browser.');
  $('#filter-status').textContent=t('{count} smaken zichtbaar',{count:grid.querySelectorAll('.product:not([hidden])').length});
});

