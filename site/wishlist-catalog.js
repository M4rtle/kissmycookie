window.KMCWishlistProducts = [
  ['macaron:surprise',"The 'Milka'"],
  ['macaron:speculaas','Speculaas'],['macaron:red-velvet','Red Velvet'],
  ['macaron:creme-brulee','Crème Brûlée'],['macaron:hazelnoot','Salty Sweet Hazel'],
  ['macaron:bounty',"The 'Bounty'"],['macaron:lion',"The 'Lion'"],['macaron:oreo',"The 'Oreo'"],
  ['macaron:pecan-pie','Pecan'],['macaron:brownie','Fondant'],['macaron:brownie-original','Brownie'],
  ['macaron:chunky-monkey','Chunky Monkey'],['macaron:tiramisu','Tiramisu'],['macaron:aardbei','Aardbei'],
  ['macaron:citroen','Citroen'],['macaron:pistache','Pistache'],['macaron:dubai-pistache','Dubai Pistache'],
  ['sweet:brownies','Brownies'],['sweet:salted-brownie-cookie','Salted Brownie Cookie'],
  ['sweet:pecan-pie','Pecan pie'],['sweet:koekjes','Vanille- en chocoladekoekjes'],['sweet:cupcakes','Cupcakes']
];
// Remaining stock of one round, in the order form and the baking selection. An
// unknown count only says that the product is in stock; below ten it stands out.
window.KMCShowStock=(node,stock,product,stockSale=false)=>{
  const ready=Boolean(stock?.products.includes(product)),count=stock?.remaining?.[product],last=ready && count<10;
  node.classList.toggle('sold-out',stockSale && !ready);
  if(stockSale && !ready){node.hidden=false;node.classList.remove('last-pieces');const pill=document.createElement('span');pill.className='stock-pill stock-pill-sold-out';pill.textContent='Sold Out';node.replaceChildren(pill);return;}
  node.hidden=!ready;node.classList.toggle('last-pieces',last);
  if(!last){node.textContent=!ready?'':count===undefined?I18n.t('Nog op voorraad'):I18n.t('Nog {count} op voorraad',{count});return;}
  // One short pill, so it always fits on a single line.
  const pill=document.createElement('span');pill.className='stock-pill';pill.textContent=count===1?I18n.t('Laatste stuk'):I18n.t('Laatste {count} stuks',{count});
  node.replaceChildren(pill);
};
