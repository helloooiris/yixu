const version='yixu-3',files=['./','./app.js','./manifest.webmanifest','./icon.png','./rail.svg']
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method==='GET'&&url.origin===location.origin&&files.some(f=>new URL(f,location.href).pathname===url.pathname))
 e.respondWith(caches.open(version).then(async c=>(await c.match(url.pathname))||fetch(e.request)))
}
