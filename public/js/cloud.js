// Talks to the site's own server (server.js). On static hosting such as GitHub Pages there is no server:
// ready stays false, sign-in is hidden, and progress is kept on the device only.
const cloud={user:null,ready:false,rev:0,
 async call(method,path,body){let r;
  try{r=await fetch('api/'+path,{method,credentials:'same-origin',cache:'no-store',...(method=='GET'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})})})}
  catch{throw Object.assign(new Error('ما فيه اتصال بالنت. جربي بعد شوي.'),{code:'unavailable'})}
  const json=(r.headers.get('content-type')||'').includes('json'),d=json?await r.json():{};
  if(!json||!r.ok)throw Object.assign(new Error(d.error||'صار خطأ. جربي مرة ثانية.'),{status:r.status,code:r.status==401?'signed-out':r.status==409||r.status>=500||r.status==429?'unavailable':'refused'});
  return d},
 // Same small interface app.js syncs through: get, set, onSnapshot
 doc:{
  async get(){const d=await cloud.call('GET','state');cloud.rev=d.rev;return{exists:d.j!=null,data:()=>({j:d.j}),metadata:{fromCache:false,hasPendingWrites:false}}},
  // rev makes the server refuse a write made from an old copy; app.js then reads again and merges
  async set({j}){const d=await cloud.call('PUT','state',{j,rev:cloud.rev});cloud.rev=d.rev},
  onSnapshot(cb,err){const run=async()=>{if(!cloud.user)return;try{cb(await this.get())}catch(e){if(e.code!='unavailable')err(e)}};
   if(!this.on){this.on=1;document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()});addEventListener('online',run);setInterval(()=>{if(!document.hidden)run()},60000)}
   return run()}}};
