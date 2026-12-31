// Offline support. Pages, code and data: newest from the network, saved copy when offline. Pictures and fonts: saved copy first.
const V='lib-12',CORE=['./','index.html','manifest.webmanifest','css/fonts.css','css/style.css','css/account.css','css/intro.css','data/settings.js','data/courses.js','data/questions.js','data/comparisons.js','data/notes.js','js/cloud.js','js/app.js','js/account.js','js/intro.js','lectures/patho-l5.html','lectures/adult-l1.html','lectures/adult-l3.html','lectures/adult-l4.html','lectures/adult-l5.html','icons/icon-192.png',
 ...['heart-beat','heart','assess3','assess1','pharma1','medsurg2','assess4','pharma3','medsurg3'].map(f=>`intro/${f}.webp`),
 ...['poppins-latin-500','poppins-latin-600','poppins-latin-700','poppins-latin-800','amiri-arabic-700','tajawal-arabic-400','tajawal-arabic-500','tajawal-arabic-700','tajawal-arabic-800','tajawal-latin-400','tajawal-latin-500','tajawal-latin-700','tajawal-latin-800'].map(f=>`fonts/${f}-normal.woff2`)];
// The moving course pictures are larger, so they are saved after the page is up, when it asks; it is told when everything is in
const PICS=['assess1','assess3','assess4','medsurg1','medsurg2','medsurg3','patho1','patho2','patho3','pharma1','pharma2','pharma3'].flatMap(n=>[`bg/${n}.webp`,`bg/${n}-s.webp`]);
self.addEventListener('message',e=>{if(e.data!='save-all')return;e.waitUntil((async()=>{let ok=true;try{const c=await caches.open(V);for(const u of PICS)if(!await c.match(u))await c.add(u);for(const u of CORE)if(!await c.match(u))await c.add(u)}catch{ok=false}e.ports[0].postMessage(ok)})())});
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('lib-')&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),base=new URL(self.registration.scope);
 if(r.method!='GET'||u.origin!=base.origin||!u.pathname.startsWith(base.pathname)||u.pathname.startsWith(base.pathname+'api/'))return;
 const keep=async res=>{if(res.ok&&res.status==200)(await caches.open(V)).put(r,res.clone());return res};
 e.respondWith(/\/(bg|fonts|icons|intro)\//.test(u.pathname)?caches.match(r).then(h=>h||fetch(r).then(keep)):fetch(r).then(keep).catch(async()=>await caches.match(r,{ignoreSearch:true})||(r.mode=='navigate'?caches.match('index.html'):Response.error())))});
