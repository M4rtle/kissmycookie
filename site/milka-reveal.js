/* One studio-style reveal shared by the collection, viewer and sharing page. */
(() => {
  const states=new WeakMap(),active=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)');
  function cancel(lid){
    const state=states.get(lid);
    if(state){
      states.delete(lid);state.animations.forEach(animation=>animation.cancel());
      state.product.style.clipPath=state.clipPath;
    }
    active.delete(lid);lid.hidden=true;
  }
  function create(parent){
    const lid=document.createElement('div');lid.className='milka-cloche';lid.hidden=true;lid.setAttribute('aria-hidden','true');
    const image=document.createElement('img');image.className='milka-cloche-photo';image.src='/assets/products/patisserie-cloche.webp';image.alt='';image.width=1536;image.height=1024;image.decoding='async';
    lid.append(image);parent.append(lid);return lid;
  }
  async function play(lid,product){
    cancel(lid);
    if(motion.matches||!product)return;
    const dome=lid.querySelector('img');
    const state={product,clipPath:product.style.clipPath,animations:[]};states.set(lid,state);active.add(lid);
    product.style.clipPath='inset(100% 0 0)';lid.hidden=false;
    try {await Promise.all([dome.decode(),product.decode()]);}
    catch {if(states.get(lid)===state)cancel(lid);return;}
    if(states.get(lid)!==state)return;
    // Keep the product stationary and opaque. Its occlusion edge travels with
    // the photographed rim, so it is physically uncovered as the lid leaves.
    const domeBox=dome.getBoundingClientRect(),productBox=product.getBoundingClientRect();
    const photoHeight=Math.min(domeBox.width/dome.naturalWidth,domeBox.height/dome.naturalHeight)*dome.naturalHeight;
    const rim=domeBox.top+(domeBox.height-photoHeight)/2+photoHeight*.935+domeBox.height*.08;
    const start=(rim-productBox.top)/productBox.height*100;
    const end=start-domeBox.height/productBox.height*116;
    const timing={duration:2700,easing:'linear',fill:'both'};
    const hold={offset:.16,easing:'cubic-bezier(.45,0,.2,1)'};
    state.animations=[
      dome.animate([
        {transform:'translate3d(0,8%,0)',offset:0},
        {transform:'translate3d(0,8%,0)',...hold},
        {transform:'translate3d(0,-108%,0)',offset:1}
      ],timing),
      product.animate([
        {clipPath:`inset(${start}% 0 0)`,offset:0},
        {clipPath:`inset(${start}% 0 0)`,...hold},
        {clipPath:`inset(${end}% 0 0)`,offset:1}
      ],timing)
    ];
    Promise.all(state.animations.map(animation=>animation.finished)).then(()=>{if(states.get(lid)===state)cancel(lid);}).catch(()=>{});
  }
  motion.addEventListener('change',()=>{if(motion.matches)for(const lid of active)cancel(lid);});
  window.KMCMilkaReveal={create,play,cancel};
})();
