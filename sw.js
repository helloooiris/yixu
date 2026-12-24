const version='1.18.0'
const files=['./','./app.js','./manifest.webmanifest','./icon.png','./rail.svg']
const cacheName='yixu-'+version
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))
 const script=await cache.match('./app.js')
 if(!(await script.text()).includes("['"+version+"',"))throw Error('Version mismatch')
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onmessage=e=>{if(e.data==='version')e.ports[0].postMessage(version)}
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method==='GET'&&url.origin===location.origin&&files.some(f=>new URL(f,location.href).pathname===url.pathname))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(url.pathname))||fetch(e.request)))
}
