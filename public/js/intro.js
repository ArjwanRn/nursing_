// Opening screen. Shows once each time the site is opened (not on reload or when moving between pages); a tap skips it.
{const el=document.getElementById('intro'),end=()=>el.remove(),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let seen=false;try{seen=sessionStorage.getItem('arjwan-intro');sessionStorage.setItem('arjwan-intro','1')}catch{}
if(seen)end();else{
 el.onclick=end;
 // Pictures load while the screen is black; on a slow connection it starts anyway so nobody waits
 const load=u=>{const i=new Image();i.src=u;return(i.decode?i.decode():Promise.resolve()).catch(()=>{})},H='intro/'+(calm?'heart.webp':'heart-beat.webp'),ks=calm?[]:[...el.querySelectorAll('.k')];
 let on=0;const go=()=>{if(on++)return;el.querySelector('.h').src=H;el.classList.add('on');setTimeout(end,calm?2200:5500)};
 Promise.all([load(H),...ks.map(k=>{k.src='intro/'+k.dataset.s+'.webp';return load(k.src)})]).then(go);setTimeout(go,2500)}}
