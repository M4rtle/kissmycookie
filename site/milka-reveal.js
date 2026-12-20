/* One studio-style reveal shared by the collection, viewer and sharing page. */
(() => {
  const states=new WeakMap(),active=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)');
  function cancel(lid){
    const state=states.get(lid);
    if(state){
      states.delete(lid);state.animations.forEach(animation=>animation.cancel());
      state.product.style.opacity=state.opacity;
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
    const state={product,opacity:product.style.opacity,animations:[]};states.set(lid,state);active.add(lid);
    product.style.opacity='0';lid.hidden=false;
    try {await Promise.all([dome.decode(),product.decode()]);}
    catch {if(states.get(lid)===state)cancel(lid);return;}
    if(states.get(lid)!==state)return;
    const timing={duration:2300,easing:'linear',fill:'both'};
    state.animations=[
      lid.animate([
        {transform:'translate3d(0,0,0)',opacity:1,offset:0},
        {transform:'translate3d(0,0,0)',opacity:1,offset:.17,easing:'cubic-bezier(.4,0,.2,1)'},
        {transform:'translate3d(0,-11%,0)',opacity:1,offset:.42,easing:'cubic-bezier(.3,0,.2,1)'},
        {transform:'translate3d(0,-25%,0)',opacity:0,offset:.76},
        {transform:'translate3d(0,-28%,0)',opacity:0,offset:1}
      ],timing),
      product.animate([
        {opacity:0,offset:0},{opacity:0,offset:.48,easing:'cubic-bezier(.2,0,.2,1)'},
        {opacity:1,offset:.82},{opacity:1,offset:1}
      ],timing)
    ];
    Promise.all(state.animations.map(animation=>animation.finished)).then(()=>{if(states.get(lid)===state)cancel(lid);}).catch(()=>{});
  }
  motion.addEventListener('change',()=>{if(motion.matches)for(const lid of active)cancel(lid);});
  window.KMCMilkaReveal={create,play,cancel};
})();
