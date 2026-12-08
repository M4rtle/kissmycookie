/* Aggregate counters only. No cookies, storage, identifiers or fingerprints. */
(() => {
  'use strict';
  if (!['/','/index.html','/privacy','/privacy.html'].includes(location.pathname)) return;
  const seen = new Set();
  let source = '';
  try { source = new URL(document.referrer).origin; } catch {}
  function record(target) {
    if (document.hidden || seen.has(target)) return;
    seen.add(target);
    fetch('/api/wishlist/analytics', {method:'POST',credentials:'omit',keepalive:true,
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({target,source})}).catch(() => {});
  }
  const page = location.pathname.includes('privacy') ? 'page:privacy' : 'page:home';
  record(page);
  document.addEventListener('visibilitychange',()=>record(page));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        record('section:'+entry.target.id);
        observer.unobserve(entry.target);
      }
    }, {threshold:0,rootMargin:'-20% 0px -20% 0px'});
    document.querySelectorAll('main section[id]').forEach(section=>observer.observe(section));
  }
  document.addEventListener('kmc:productview',event=>record(event.detail));
})();
