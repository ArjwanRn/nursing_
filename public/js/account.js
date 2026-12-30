// Account page, backup file, and installing the site. Loaded last: it also starts the first draw.
const UK='arjwan-user',rmv=k=>{try{localStorage.removeItem(k)}catch{}};
let amsg=null,inst=null;
const acT=()=>cloud.user?bi('My account',`حسابي: ${esc(cloud.user)}`):cloud.ready?bi('Sign in to sync','سجلي دخولك وتقدمك يطلع على كل أجهزتك'):bi('Backup','نسخة احتياطية من تقدمك');
const wipe=()=>{const e=M0();for(const k of Object.keys(M))delete M[k];Object.assign(M,e);base=M0();cl=null};
const upA=()=>{const b=document.querySelector('.acb');if(b)b.innerHTML=acT();if(location.hash=='#account')account()};

// The device's progress joins the account's. If the device last belonged to someone else, theirs is cleared first.
function adopt(user){const p=ls(UK);if(p&&p!=user)wipe();if(p!=user){base=M0();cl=null;rmv(KB);ls(K,JSON.stringify(M))}
 cloud.user=user;cloud.ready=true;ls(UK,user);ref=cloud.doc;upA();return ref.onSnapshot(got,()=>{live=0;syt('dev')})}
async function boot(){try{const d=await cloud.call('GET','me');cloud.ready=true;if(d.user)await adopt(d.user);else upA()}
 catch(e){if(e.code=='unavailable'&&ls(UK))addEventListener('online',boot,{once:true})}}
// Waits until the account holds everything on the device
async function flush(){for(let i=0;i<20;i++){clearTimeout(pt);await push();if(live&&cl&&J(M)==J(cl))return true;await new Promise(r=>setTimeout(r,250))}return false}

function account(){if(location.hash!='#account')return;const u=cloud.user,old=ls(UK);
 app.innerHTML=head(u?bi('My account','حسابي'):bi('Account and backup','الحساب والنسخة الاحتياطية'))+(amsg?`<p id="am" role="status" class="${amsg[1]?'ok':'no'}">${esc(amsg[0])}</p>`:'')+
 (u?`<section class="acf"><h3>أهلاً ${esc(u)}</h3><p id="sy" role="status" style="margin:6px 0 0;text-align:right"></p><div class="rw"><button data-a="out">تسجيل الخروج</button></div></section>
 <section class="acf"><details><summary>تغيير كلمة المرور</summary><form data-f1="password"><label>الحالية<input name="pass" type="password" autocomplete="current-password" required></label><label>الجديدة (٨ خانات أو أكثر)<input name="next" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><div class="rw"><button class="go">حفظ</button></div></form></details></section>`
 :cloud.ready?`<section class="acf"><h3>حسابك</h3><p>${old?'انتهى دخولك. سجلي دخولك من جديد عشان ترجع المزامنة.':'تقدمك محفوظ على هذا الجهاز. الحساب يخليه يطلع لك على الجوال واللابتوب.'}</p>
 <form data-f1="sign"><label>اسم المستخدم<input name="user" dir="auto" autocomplete="username" autocapitalize="none" minlength="3" maxlength="24" required></label><label>كلمة المرور (٨ خانات أو أكثر)<input name="pass" type="password" autocomplete="current-password" minlength="8" maxlength="128" required></label><div class="rw"><button class="go" value="login">دخول</button><button value="register">حساب جديد</button></div></form><p style="margin-top:12px">احفظي كلمة المرور عندك: ما نطلب إيميل، فما تقدرين ترجعينها بنفسك إذا نسيتيها.</p></section>`:'')+
 `<section class="acf"><h3>نسخة احتياطية</h3><p>ملف صغير فيه كل تقدمك. تقدرين تفتحينه في جهاز ثاني ويندمج مع اللي فيه.</p><div class="rw"><button data-a="save">تنزيل النسخة</button><label class="fb">استرجاع نسخة<input type="file" accept=".json,application/json" data-in></label></div></section>`+
 (inst?`<section class="acf"><h3>ثبّتيه كتطبيق</h3><p>يطلع بأيقونة على جهازك ويفتح بدون نت.</p><div class="rw"><button class="go" data-a="inst">تثبيت</button></div></section>`:/iP(hone|ad)/.test(navigator.userAgent)&&!navigator.standalone?`<section class="acf"><h3>ثبّتيه كتطبيق</h3><p>من Safari: اضغطي زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».</p></section>`:'')+
 (u?`<section class="acf"><details><summary>حذف الحساب</summary><form data-f1="delete"><p>ينحذف حسابك وتقدمك من السيرفر ومن هذا الجهاز، وما يرجع.</p><label>كلمة المرور<input name="pass" type="password" autocomplete="current-password" required></label><div class="rw"><button class="bad">حذف نهائي</button></div></form></details></section>`:'');
 syt();amsg=null;
 app.querySelectorAll('form').forEach(f=>f.onsubmit=e=>{e.preventDefault();send(f,e.submitter)});
 app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>ACT[b.dataset.a](b));
 app.querySelector('[data-in]').onchange=e=>restore(e.target.files[0])}
const say=(t,ok)=>{amsg=[t,ok];account();scrollTo(0,0)};
const gone=()=>{live=0;ref=null;clearTimeout(pt);wipe();[K,KB,UK].forEach(rmv);cloud.user=null};

async function send(f,btn){const v=Object.fromEntries(new FormData(f)),B=f.querySelectorAll('button');B.forEach(b=>b.disabled=true);
 try{if(f.dataset.f1=='sign'){const d=await cloud.call('POST',btn?.value||'login',v);await adopt(d.user);say('تم. تقدمك الحين محفوظ في حسابك.',1)}
  else if(f.dataset.f1=='password'){await cloud.call('POST','password',v);say('تغيرت كلمة المرور، وتسجل الخروج من أجهزتك الثانية.',1)}
  else{await cloud.call('POST','delete',v);gone();say('انحذف حسابك.',1)}}
 catch(e){B.forEach(b=>b.disabled=false);let m=$('am');if(!m){m=document.createElement('p');m.id='am';m.setAttribute('role','alert');f.append(m)}m.className='no';m.textContent=e.message}}

const ACT={
 async out(b){b.disabled=true;if(!await flush()&&!confirm('آخر تغييراتك ما وصلت لحسابك. إذا طلعتي الحين بتضيع. تطلعين؟')){b.disabled=false;return}
  try{await cloud.call('POST','logout')}catch(e){return say(e.message)}gone();say('تم تسجيل الخروج، وانمسح تقدمك من هذا الجهاز بس.',1)},
 save(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'arjwan-lib',at:today(),data:M})],{type:'application/json'}));a.download=`arjwan-library-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},
 async inst(){inst.prompt();await inst.userChoice;inst=null;account()}};
// Only known fields of the expected type are taken; anything holding "<" is dropped, since saved values can end up in the page
async function restore(file){if(!file)return;const o=file.size<2e6?jp(await file.text()):null,d=o&&o.app=='arjwan-lib'&&o.data;if(!d||typeof d!='object')return say('هذا مو ملف نسخة احتياطية من المكتبة.');
 const Z=M0(),kind=v=>Array.isArray(v)?'a':v===null?'n':typeof v,n=M0();
 for(const k in Z)if(k in d&&!JSON.stringify(d[k]).includes('<')&&(kind(d[k])==kind(Z[k])||Z[k]===null&&kind(d[k])=='object'))n[k]=d[k];
 // Joins what is here: a finished item stays finished, and the file wins where both have an answer
 for(const k in n){const v=n[k];if(Array.isArray(v))v.forEach(x=>{if(!M[k].some(y=>J(y)==J(x)))M[k].push(x)});else if(v&&typeof v=='object'&&k!='x'&&k!='fc'){for(const i in v)if(v[i]||!M[k][i])M[k][i]=v[i]}else if(v)M[k]=v}
 save();say('رجع تقدمك من الملف.',1)}

V.account=account;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e;if(location.hash=='#account')account()});
// Saves the whole site for use without internet and says so under the home page
let ofs=0;
const ofl=()=>{const e=$('of');if(e){e.className=ofs==2?'ok':'';e.innerHTML=ofs==2?bi('✓ Works without internet','✓ الموقع يفتح بدون نت'):ofs==1?bi('Preparing to work without internet…','جاري التجهيز عشان يفتح بدون نت…'):''}};
const saveAll=async()=>{const s=(await navigator.serviceWorker.ready).active,ch=new MessageChannel();if(!ofs)ofs=1;ofl();ch.port1.onmessage=e=>{ofs=e.data?2:0;ofl();if(!e.data)addEventListener('online',saveAll,{once:true})};s.postMessage('save-all',[ch.port2])};
if('serviceWorker'in navigator&&location.protocol!='file:'){navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',saveAll);saveAll();navigator.storage?.persist?.().catch(()=>{})}
draw();boot();
