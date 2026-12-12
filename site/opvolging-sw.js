// Push only. Do not cache private pages, credentials, API responses or orders.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  let payload;
  try {payload=event.data?.json();}catch {}
  event.waitUntil(self.registration.showNotification(payload?.title || 'Kiss My Cookie',{
    body:payload?.body || 'Er is een nieuwe voorbestelling binnengekomen.',
    icon:'/assets/kmc-app-20261212-192.png',
    tag:payload?.tag || 'kmc-preorders',renotify:true,
    data:{round:typeof payload?.round==='string'?payload.round:null}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(client=>new URL(client.url).origin===self.location.origin && /^\/opvolging(?:\.html)?$/.test(new URL(client.url).pathname));
    const round=event.notification.data?.round;
    if(existing){await existing.focus();existing.postMessage({type:'kmc:open-orders',round});return;}
    await self.clients.openWindow('/opvolging?view=orders'+(round?'&round='+encodeURIComponent(round):''));
  })());
});
