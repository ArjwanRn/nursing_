// Offline support. Pages, code and data: newest from the network, saved copy when offline. Pictures and fonts: saved copy first.
const V='lib-2',CORE=['./','index.html','manifest.webmanifest','css/fonts.css','css/style.css','css/account.css','css/intro.css','data/settings.js','data/courses.js','data/questions.js','data/comparisons.js','data/notes.js','js/cloud.js','js/app.js','js/account.js','js/intro.js','lectures/patho-l5.html','icons/icon-192.png',
 ...['heart-beat','heart','assess3','assess1','pharma1','medsurg2','assess4','pharma3','medsurg3'].map(f=>`intro/${f}.webp`),
 ...['poppins-latin-500','poppins-latin-600','poppins-latin-700','poppins-latin-800','amiri-arabic-700','tajawal-arabic-400','tajawal-arabic-500','tajawal-arabic-700','tajawal-arabic-800','tajawal-latin-400','tajawal-latin-500','tajawal-latin-700','tajawal-latin-800'].map(f=>`fonts/${f}-normal.woff2`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('lib-')&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),base=new URL(self.registration.scope);
 if(r.method!='GET'||u.origin!=base.origin||!u.pathname.startsWith(base.pathname)||u.pathname.startsWith(base.pathname+'api/'))return;
 const keep=async res=>{if(res.ok&&res.status==200)(await caches.open(V)).put(r,res.clone());return res};
 e.respondWith(/\/(bg|fonts|icons|intro)\//.test(u.pathname)?caches.match(r).then(h=>h||fetch(r).then(keep)):fetch(r).then(keep).catch(async()=>await caches.match(r,{ignoreSearch:true})||(r.mode=='navigate'?caches.match('index.html'):Response.error())))});
