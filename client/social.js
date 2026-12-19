/* ================= SOCIAL: usernames, reader pages, reviews, likes, follows ================= */
/* Privacy model (enforced by the database, mirrored here):
   - accounts start private; a private reader's diary and reviews are visible to accepted followers only,
     and their reviews never appear under a book (their stars still count in the average, anonymously)
   - review text passes a free abuse filter on the server; the writer marks spoilers, which stay hidden behind a tap
   - three reports hide a review until it is checked */
let PROF=null;
const SA=()=>window.BooklyAuth;
const UN_RE=/^[a-z0-9_][a-z0-9_.]{2,19}$/;
const unOk=u=>UN_RE.test(u)&&!/\.\./.test(u)&&!/\.$/.test(u);
const LOCK='<svg viewBox="0 0 24 24" class="lock"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const HEART='<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z"/></svg>';
const DOTS='<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
const GEAR='<svg viewBox="0 0 24 24"><path d="M10.3 3.3a1.8 1.8 0 0 1 3.4 0l.3.9a1.8 1.8 0 0 0 2.5 1l.8-.4a1.8 1.8 0 0 1 2.4 2.4l-.4.8a1.8 1.8 0 0 0 1 2.5l.9.3a1.8 1.8 0 0 1 0 3.4l-.9.3a1.8 1.8 0 0 0-1 2.5l.4.8a1.8 1.8 0 0 1-2.4 2.4l-.8-.4a1.8 1.8 0 0 0-2.5 1l-.3.9a1.8 1.8 0 0 1-3.4 0l-.3-.9a1.8 1.8 0 0 0-2.5-1l-.8.4a1.8 1.8 0 0 1-2.4-2.4l.4-.8a1.8 1.8 0 0 0-1-2.5l-.9-.3a1.8 1.8 0 0 1 0-3.4l.9-.3a1.8 1.8 0 0 0 1-2.5l-.4-.8a1.8 1.8 0 0 1 2.4-2.4l.8.4a1.8 1.8 0 0 0 2.5-1z"/><circle cx="12" cy="12" r="3"/></svg>';
const CHEV='<svg class="chev" viewBox="0 0 24 24"><path d="m14 6-6 6 6 6"/></svg>';
const CAM='<svg viewBox="0 0 24 24"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const SHARE='<svg viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const BELL='<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>';
const ADDP='<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>';
const PEOPLE='<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>';
const SPARK='<svg viewBox="0 0 24 24"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>';
const MAIL='<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const KEY='<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/></svg>';
const OUT='<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>';
const BLOCKI='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg>';
const PLUSB='<svg viewBox="0 0 24 24"><path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M11.5 9v6M8.5 12h6"/></svg>';
const LISTI='<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>';
const TRASH='<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
const GLOBEI='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/></svg>';
const SHIELD='<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg>';
function rvParts(r,full){const cut=t=>{t=String(t);return esc(full||t.length<=200?t:t.slice(0,200)+'…')};
  return (r.body?`<p class="rv-p" dir="auto">${cut(r.body)}</p>`:'')+(r.liked?`<p class="rv-q"><b>عجبني</b> <bdi>${cut(r.liked)}</bdi></p>`:'')+(r.disliked?`<p class="rv-q"><b>ما عجبني</b> <bdi>${cut(r.disliked)}</bdi></p>`:'')+(r.for_whom?`<p class="rv-q"><b>أنصح فيه</b> <bdi>${cut(r.for_whom)}</bdi></p>`:'')}
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

/* callers that ask while a load is on its way share it (launch used to fetch the profile 3 times) */
function loadProfile(){if(!ACC||!SA())return Promise.resolve();return loadProfile.p||(loadProfile.p=loadProfile1().finally(()=>{loadProfile.p=null}))}
async function loadProfile1(){if(!ACC||!SA())return;loadMyCovers();try{const was=JSON.stringify(PROF);PROF=await SA().me();if(PROF){profCache.set(PROF);if(ACC)ACC.pl=true;rmFlush();setTimeout(reqSync,2500)}if(route.cur!=='u'&&JSON.stringify(PROF)!==was)render(true)}catch(e){}}
// Pro mark (spec 4E): one shared mark after a reader's name, wherever a name is shown. is_pro is set by an admin only.
const PRO='<svg viewBox="0 0 16 16" class="pro" role="img" aria-label="Pro"><circle cx="8" cy="8" r="8"/><path d="M4 3h8v10l-4-2.8L4 13z"/></svg>';
const BUGI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><circle cx="12" cy="16.8" r=".6" style="fill:currentColor"/></svg>';
const BOOKQ='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M12 7.5v6M9 10.5h6"/></svg>';
const HELPI='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" style="fill:currentColor"/></svg>';
const TOURI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
const PRO_I='<svg viewBox="0 0 16 16" class="pro-i" aria-hidden="true"><circle cx="8" cy="8" r="8"/><path d="M4 3h8v10l-4-2.8L4 13z"/></svg>';
const CHAT_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',PAL_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.4-1.3-1.7-1.3-3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>';
const BARS_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V5M19 20v-7"/></svg>',CARD_I='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6"/></svg>';
function proMark(x){return x&&x.is_pro?PRO:''}
function nameHTML(x,fb){return proMark(x)+'<bdi>'+esc((x&&(x.display_name||x.username))||fb||'')+'</bdi>'}
function avatarHTML(p,cls,eager){const n=(p&&(p.display_name||p.username))||(ACC&&(ACC.name||ACC.email))||'?';
  const pr=p&&p.is_pro?' pro-av':'';
  if(p&&p.avatar_url)return `<img class="av ${cls||''}${pr}" src="${esc(p.avatar_url)}" alt="" referrerpolicy="no-referrer" loading="${eager?'eager':'lazy'}" onerror="avErr(this)" data-n="${esc((n[0]||'?').toUpperCase())}">`;
  return `<span class="av ${cls||''}${pr}" style="background:${PAL[hash(String(p&&p.username||n))%PAL.length]}">${esc((n[0]||'?').toUpperCase())}</span>`}
window.avErr=function(i){const s=document.createElement('span');s.className=i.className;s.style.background='#5f5e5a';s.textContent=i.dataset.n||'?';i.replaceWith(s)};
function starsHTML(r,cls){const v=Math.max(0,Math.min(5,+r||0))/5*100;return `<span class="st5 ${cls||''}" style="--v:${v}%" aria-label="${num(+r||0)} من ٥">★★★★★</span>`}
function fmtR(r){return num(String(r).replace(/\.0$/,''))}
function dShort(d){const x=new Date(d);return isNaN(x)?'':num(x.getDate())+' '+MON[x.getMonth()]}

/* signed in, profile loaded, username chosen; otherwise walk the reader through it, then continue */
function needUser(then){if(!ACC){accountSheet('signin');return false}
  if(!PROF){loadProfile().then(()=>{if(PROF)needUser(then)});return false}
  if(!PROF.username){usernameSheet(then);return false}return true}

/* ---------- username ---------- */
function unField(val){return `<label class="field"><span>اليوزر</span><div class="un-in"><b>@</b><input id="un" dir="ltr" autocapitalize="none" autocomplete="username" spellcheck="false" maxlength="20" value="${esc(val||'')}" placeholder="reader_name"></div><small class="un-m" id="unm">حروف إنجليزية صغيرة وأرقام و _ و . (٣ إلى ٢٠)</small></label>`}
function wireUn(onState){const i=$('un'),m=$('unm');let t,seq=0;const set=(cls,txt,ok)=>{m.className='un-m '+cls;m.textContent=txt;onState&&onState(ok)};
  const check=async()=>{const u=i.value.trim().toLowerCase().replace(/^@/,'');if(i.value!==u)i.value=u;
    if(!u){set('','حروف إنجليزية صغيرة وأرقام و _ و . (٣ إلى ٢٠)',false);return}
    if(!unOk(u)){set('bad','لازم ٣ إلى ٢٠: حروف إنجليزية صغيرة أو أرقام أو _ أو .',false);return}
    if(PROF&&PROF.username===u){const lk=unLock(PROF);set('ok',lk?'هذا يوزرك الحالي. تقدر تغيّره بعد '+lk:'هذا يوزرك الحالي. تقدر تغيّره مرة كل شهر',true);return}
    const me=++seq;set('','نشيّك…',false);try{const ok=await SA().rpc('username_available',{u});if(me!==seq)return;ok?set('ok',PROF&&PROF.username?'✓ متاح. بعد ما تحفظه، ما تقدر تغيّره لين شهر':'✓ متاح','ok'):set('bad','مأخوذ أو محجوز، جرّب غيره',false)}catch(e){if(me===seq)set('bad','ما قدرنا نشيّك، جرّب بعد شوي',false)}};
  i.oninput=()=>{clearTimeout(t);t=setTimeout(check,350)};if(i.value)check();return()=>i.value.trim().toLowerCase()}
/* a username can change once every 30 days (the database enforces it); returns the next allowed date, or '' */
const arDate=d=>new Date(d+'T12:00:00').toLocaleDateString(UIL==='en'?'en-GB':'ar-SA-u-ca-gregory-nu-arab',{day:'numeric',month:'long'});
function unLock(p){const t=p&&p.username_changed_at&&new Date(p.username_changed_at).getTime();if(!t)return '';const n=t+30*864e5;return n>Date.now()?arDate(new Date(n).toISOString().slice(0,10)):''}
function usernameSheet(then,msg){openSheet(shHead('اختار يوزرك')+`<p class="sub" style="margin-top:0">باليوزر يلقاك أصحابك، ويطلع اسمك على ريفيوهاتك. تقدر تغيّره بعدين، مرة كل شهر.</p>
  <form id="uf">${unField(PROF&&PROF.username||'')}${authMsg(msg)}<button class="btn acc wide" id="ub">احفظ</button></form>`);
  const get=wireUn();$('uf').onsubmit=async e=>{e.preventDefault();const u=get();if(!unOk(u))return;busyBtn('ub','نحفظ…');
    try{PROF=await SA().updateProfile({username:u});closeSheet();toast('صار يوزرك @'+u);render(true);then&&then()}
    catch(x){usernameSheet(then,/23505|duplicate/.test(x.code+x.message)?'هذا اليوزر أخذه أحد قبلك.':'ما قدرنا نحفظه. جرّب مرة ثانية.')}}}

/* ---------- avatar: square crop, 512px, jpeg (it opens large in avatarView) ---------- */
const AV_PX=512;
async function shrinkAvatar(file){
  if(window.createImageBitmap){try{const bm=await createImageBitmap(file,{imageOrientation:'from-image'});const s=Math.min(bm.width,bm.height),c=document.createElement('canvas');c.width=c.height=AV_PX;
    c.getContext('2d').drawImage(bm,(bm.width-s)/2,(bm.height-s)/2,s,s,0,0,AV_PX,AV_PX);bm.close&&bm.close();const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));if(b)return b}catch(e){}}
  return shrinkAvatarImg(file)}
/* pick a photo (gallery or camera, the phone asks) and save it straight away, like Instagram */
function pickAvatar(after){const i=document.createElement('input');i.type='file';i.accept='image/*';i.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(i);
  i.onchange=async()=>{const f=i.files&&i.files[0];i.remove();if(!f)return;toast('نرفع صورتك…');let step='read';
    try{const b=await shrinkAvatar(f);step='upload';const url=await SA().uploadAvatar(b);step='save';PROF=await SA().updateProfile({avatar_url:url});if(PROF.username)delete UCACHE[PROF.username];toast('تحدّثت صورتك');after&&after()}
    catch(e){toast(step==='read'?'ما قدرنا نقرأ الصورة، جرّب صورة ثانية':step==='upload'?'ما قدرنا نرفع الصورة، تأكد من النت وجرّب مرة ثانية':'رفعنا الصورة بس ما قدرنا نحفظها، جرّب مرة ثانية')}};
  i.click()}
/* the profile photo opened large in a circle, its actions under it (like Instagram). Tap outside, Escape or leaving the page closes it. */
const LINK_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
function avatarView(p,own,after){if(!p||!p.username||document.querySelector('.avv'))return;
  const url=location.origin+'/#u-'+p.username,ov=document.createElement('div'),ap=document.querySelector('.app'),was=document.activeElement,b=(k,i,t)=>`<button type="button" data-avv="${k}"><i>${i}</i><span>${t}</span></button>`;
  ov.className='avv';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','صورة الحساب');
  ov.innerHTML=`<div class="avv-pic">${avatarHTML(p,'avv-i',1)}</div><div class="avv-act">${b('share',SHARE,'مشاركة')}${b('copy',LINK_I,'نسخ الرابط')}${own?b('edit',PEN_I,p.avatar_url?'غيّر الصورة':'أضف صورة'):''}</div>`;
  const key=e=>{if(e.key==='Escape')close()},close=()=>{if(ov._c)return;ov._c=1;removeEventListener('keydown',key);removeEventListener('hashchange',close);if(ap)ap.inert=false;ov.classList.remove('on');setTimeout(()=>ov.remove(),RMQ.matches?0:220);was&&was.focus&&was.focus({preventScroll:true})};
  ov.onclick=e=>{const k=(e.target.closest('[data-avv]')||{dataset:{}}).dataset.avv;
    if(k==='share')shareUrl(url,own?'صفحتي في Booksle':(p.display_name||p.username)+' في Booksle');
    else if(k==='copy')(navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>toast('نسخنا الرابط'),()=>toast('ما قدرنا ننسخ الرابط'));
    else{close();if(k==='edit')pickAvatar(after)}};
  document.body.appendChild(ov);if(ap)ap.inert=true;addEventListener('keydown',key);addEventListener('hashchange',close);ov.getBoundingClientRect();ov.classList.add('on');ov.querySelector('button').focus({preventScroll:true})}
function shrinkAvatarImg(file){return new Promise((ok,no)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const s=Math.min(img.naturalWidth,img.naturalHeight),c=document.createElement('canvas');c.width=c.height=AV_PX;
  c.getContext('2d').drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,AV_PX,AV_PX);URL.revokeObjectURL(url);c.toBlob(b=>b?ok(b):no(new Error('img')),'image/jpeg',.86)};img.onerror=()=>{URL.revokeObjectURL(url);no(new Error('img'))};img.src=url})}

/* ---------- edit my page: #edit (full page) ---------- */
function editProfileSheet(){location.hash='#edit'}
function editPage(msg){const v=$('view');
  if(!ACC){location.replace('#me');return}
  if(!PROF){v.innerHTML=`<section class="scr">${topbar({back:1,title:'عدّل الملف',noProf:1})}<div class="up-load"><i></i></div></section>`;loadProfile().then(()=>{if(route.cur==='edit'&&PROF)editPage()});return}
  if(!PROF.username){usernameSheet(()=>editPage());location.replace('#me');return}
  const p=PROF;let top4=top4Of(p,myShelves());/* same rule as the page: a book you no longer have as read isn't shown here either */let newAv=null,dropAv=false;
  const slot=i=>{const w=W[top4[i]];return `<button type="button" class="t4" data-slot="${i}">${w?face(w,edOf(w))+'<i class="t4x">×</i>':'<span class="t4e">+</span>'}</button>`};
  v.innerHTML=`<section class="scr ed">${topbar({back:1,title:'عدّل الملف',noProf:1})}<form id="pf" novalidate>
    <div class="ed-av"><label class="ed-pic"><span class="me-ring">${avatarHTML(p,'xl')}</span><i class="ed-cam">${CAM}</i><input type="file" id="avf" accept="image/*" hidden></label>
      <div class="ed-avb"><label for="avf" class="linkb">${p.avatar_url?'غيّر الصورة':'أضف صورة'}</label>${p.avatar_url?'<button type="button" class="linkb mut" id="avx">شيلها</button>':''}</div></div>
    <div class="grp-b fl">
      <label class="frow"><span>الاسم</span><input id="dn" maxlength="40" value="${esc(p.display_name||'')}" placeholder="اسمك اللي يطلع للناس"></label>
      <label class="frow"><span>اليوزر</span><div class="un-in" dir="ltr"><b>@</b><input id="un" dir="ltr" autocapitalize="none" autocomplete="username" spellcheck="false" maxlength="20" value="${esc(p.username)}"${unLock(p)?' readonly aria-readonly="true"':''}></div></label>
      <small class="un-m" id="unm">${unLock(p)?`تقدر تغيّر يوزرك مرة كل شهر. التغيير الجاي بعد ${unLock(p)}`:'تقدر تغيّر يوزرك مرة وحدة كل شهر'}</small>
      <label class="frow top"><span>النبذة</span><textarea id="bio" rows="3" maxlength="160" placeholder="وش تحب تقرأ؟ وش آخر كتاب علّق فيك؟">${esc(p.bio||'')}</textarea></label>
      <small class="frow-c" id="bic"></small>
    </div>
    <div class="grp-h">أفضل ٤ كتب عندك <small>اضغط على كتاب عشان تشيله</small></div>
    <div class="t4row" id="t4">${[0,1,2,3].map(slot).join('')}</div>
    <div id="t4p" hidden><input class="search" id="t4q" placeholder="ابحث بالعنوان أو الكاتب" style="margin:12px 0 6px"><div id="t4l"></div></div>
    ${authMsg(msg)}<div class="ed-save"><button class="btn acc wide" id="pb">احفظ التعديلات</button></div></form></section>`;
  const bio=$('bio'),bic=()=>$('bic').textContent=num(bio.value.length)+' / ١٦٠';bio.oninput=bic;bic();
  const getUn=wireUn();
  const pic=()=>v.querySelector('.ed-pic .me-ring');
  v.querySelectorAll('.ed-pic,[for="avf"]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();pickAvatar(()=>{if(route.cur==='edit'){pic().innerHTML=avatarHTML(PROF,'xl');p.avatar_url=PROF.avatar_url}})}));
  const avx=$('avx');if(avx)avx.onclick=()=>{dropAv=true;newAv=null;pic().innerHTML=avatarHTML({...p,avatar_url:null},'xl');avx.remove()};
  const t4=$('t4'),drawT4=()=>{t4.innerHTML=[0,1,2,3].map(slot).join('')};
  const mine=Object.keys(S.lib).filter(id=>W[id]&&!W[id].custom&&L(id).st==='read').sort((a,b)=>(L(b).fin||'').localeCompare(L(a).fin||''));
  const list=n=>{n=norm(n);const ws=mine.map(id=>W[id]).filter(w=>n.length<2||norm(Object.values(w.eds).map(x=>x.t).join(' ')+' '+aName(w,'ar')+' '+aName(w,'en')).includes(n)).filter(w=>!top4.includes(w.id)).slice(0,12);
    $('t4l').innerHTML=ws.map(w=>`<button type="button" class="lk-row" data-w="${w.id}"><span class="lk-cov">${face(w,edOf(w))}</span><span><b>${esc(edOf(w).t)}</b><small>${esc(aName(w,'ar'))}</small></span></button>`).join('')||`<p class="sub">${mine.length?'ما لقينا كتاب بهالاسم في «قرأتها».':'«أفضل ٤» تنختار من الكتب اللي قرأتها. علّم كتاب «قرأته» أول.'}</p>`};
  t4.onclick=e=>{const b=e.target.closest('[data-slot]');if(!b)return;const i=+b.dataset.slot;
    if(top4[i]){top4.splice(i,1);drawT4();return}
    const box=$('t4p');box.hidden=false;const q=$('t4q');q.value='';q.focus();list('')};
  $('t4q').oninput=e=>list(e.target.value.trim());
  $('t4l').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;top4=[...top4,b.dataset.w].slice(0,4);drawT4();$('t4p').hidden=true};
  $('pf').onsubmit=async e=>{e.preventDefault();const u=getUn();if(!unOk(u)){toast('اليوزر غير صالح');$('un').focus();return}busyBtn('pb','نحفظ…');
    let step='photo';
    try{const patch={display_name:$('dn').value.trim()||null,bio:bio.value.trim()||null,top4,username:u};
      if(newAv)patch.avatar_url=await SA().uploadAvatar(newAv);else if(dropAv)patch.avatar_url=null;
      step='save';PROF=await SA().updateProfile(patch)}
    catch(x){const cd=/username_cooldown:(\d{4}-\d\d-\d\d)/.exec(x.message||'');editPage(cd?'تقدر تغيّر يوزرك مرة كل شهر. التغيير الجاي بعد '+arDate(cd[1]):/23505|duplicate/.test((x.code||'')+x.message)?'هذا اليوزر أخذه أحد قبلك.':step==='photo'?'ما قدرنا نرفع الصورة. جرّب صورة ثانية أو مرة ثانية.':'ما قدرنا نحفظ. جرّب مرة ثانية.');return}
    if(PROF.display_name&&ACC){ACC.name=PROF.display_name;SA().updateName(PROF.display_name).catch(()=>{})}
    toast('حفظنا صفحتك');location.hash='#me'}}

/* ---------- shared bits of a reader page ---------- */
function t4HTML(p,t4){return `<div class="t4row show">${[0,1,2,3].map(i=>{const w=W[t4[i]];return w?myT4(p,w):p.me?`<a class="t4" href="#edit"><span class="t4e">+</span></a>`:'<span class="t4 none"></span>'}).join('')}</div>`}
/* ---------- «قرأتها» and «أبي أقرأها»: the reader's own library statuses (no separate list) ---------- */
const ST_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
const RB_I='<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1.5 1.5h11v13L7 10.8 1.5 14.5z"/></svg>';
const DICE='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/></svg>';
function myShelves(){const read=[],want=[];for(const[k,v]of Object.entries(S.lib)){if(!W[k]||W[k].custom)continue;if(v.st==='read')read.push({id:k,fin:v.fin||''});else if(v.st==='want')want.push({id:k,at:v.at||''})}
  read.sort((a,b)=>(b.fin||'').localeCompare(a.fin||''));want.sort((a,b)=>(b.at||'').localeCompare(a.at||''));return{read,want}}
function shelvesOf(p){if(p&&p.me)return myShelves();const s=(p&&p.shelves)||{};return{read:(s.read||[]).filter(x=>W[x.id]),want:(s.want||[]).filter(x=>W[x.id])}}
/* «أفضل ٤» only ever shows books the reader finished */
const top4Of=(p,sh)=>(p.top4||[]).filter(id=>W[id]&&sh.read.some(x=>x.id===id));
function shelfRow(p,list,kind){const n=list.length;
  if(!n)return `<p class="sh-empty">${p.me?(kind==='read'?'علّم الكتب اللي خلّصتها «قرأته» وتطلع هنا.':'اضغط الشريطة على أي كتاب، وتطلع هنا.'):'ما فيه كتب هنا للحين.'}</p>`;
  const show=n>4?list.slice(0,3):list;
  return `<div class="t4row">${show.map(x=>myT4(p,W[x.id],kind==='read'&&SH_ED)).join('')}${n>4?`<a class="t4 sh-more" href="#shelf-${kind}-${esc(p.username)}"><b dir="ltr">+${num(n-3)}</b><span>عرض الكل</span></a>`:''}</div>`}
function shelvesHTML(p,tab){const sh=shelvesOf(p),t4=top4Of(p,sh);
  const tb=(k,label,n,ico)=>`<button type="button" role="tab" class="sht sht-${k}" data-sht="${k}" aria-selected="${tab===k}">${ico}<span>${label}</span><small>${num(n)}</small></button>`;
  const panel=tab==='want'?shelfRow(p,sh.want,'want')
    :`${t4.length?`<div class="shs-h">أفضل ٤</div>${t4HTML(p,t4)}`:p.me&&sh.read.length?`<a class="t4-ask" href="#edit"><b>+</b>اختر أفضل ٤ كتب عندك</a>`:''}<div class="shs-h">كل اللي قرأتها${p.me&&sh.read.length?`<button type="button" class="shs-ed${SH_ED?' on':''}" data-shed aria-pressed="${SH_ED}">${SH_ED?'تمّ':PEN_I+'عدّل'}</button>`:''}</div>${shelfRow(p,sh.read,'read')}`;
  return `<div class="shtabs" role="tablist" aria-label="قوائم القارئ">${tb('read','قرأتها',sh.read.length,ST_I)}${tb('want','أبي أقرأها',sh.want.length,RB_I)}</div><div class="shpan" role="tabpanel">${panel}</div>`}
/* the chosen tab is remembered per reader while you browse */
const SHT={};const shTab=p=>SHT[p.username]||'read';
function wireShelves(box,p){const ed=box.querySelector('[data-shed]');if(ed)ed.onclick=()=>{SH_ED=!SH_ED;const host=box.querySelector('.shelves');host.innerHTML=shelvesHTML(p,shTab(p));wireShelves(box,p);const b=host.querySelector('[data-shed]');b&&b.focus()};
  box.querySelectorAll('[data-sht]').forEach(b=>b.onclick=()=>{SH_ED=false;SHT[p.username]=b.dataset.sht;const host=box.querySelector('.shelves');host.innerHTML=shelvesHTML(p,shTab(p));wireShelves(box,p);const t=host.querySelector('[aria-selected=true]');t&&t.focus()})}

/* the full list: #shelf-read-username / #shelf-want-username */
async function shelfPage(kind,u){const v=$('view');kind=kind==='want'?'want':'read';u=String(u||'').toLowerCase();
  const title=kind==='want'?'أبي أقرأها':'قرأتها';
  const me=!!(PROF&&PROF.username&&PROF.username===u);let p=me?{...PROF,me:true,can_view:true}:UCACHE[u];
  if(!me&&!(p&&p.shelves)){v.innerHTML=`<section class="scr shl">${topbar({back:1,title})}<div class="up-load"><i></i></div></section>`;
    if(!SA()){addEventListener('bookly-auth-ready',()=>{if(route.cur==='shelf')shelfPage(kind,u)},{once:true});return}
    const who=ACC&&ACC.id;try{p=await SA().rpc('profile_page',{p_username:u})}catch(e){p=null}if(route.cur!=='shelf'||(ACC&&ACC.id)!==who)return;if(p&&p.username)UCACHE[p.username]=p}
  if(!p||!p.can_view){v.innerHTML=`<section class="scr shl">${topbar({back:1,title})}<div class="up-lock">${LOCK}<b>${p?'هذا الحساب خاص':'ما لقينا هذا القارئ'}</b><span>${p?'تابِعه، وإذا وافق تشوف قوائمه.':''}</span></div></section>`;return}
  const all=shelvesOf(p)[kind],key=kind==='want'?'at':'fin',name=p.display_name||p.username;let sort='new',pick=null;
  const draw=()=>{let list=all.slice();
    if(sort==='new')list.sort((a,b)=>(b[key]||'').localeCompare(a[key]||''));
    else if(sort==='old')list.sort((a,b)=>(a[key]||'0').localeCompare(b[key]||'0'));
    else list.sort((a,b)=>aName(W[a.id],'ar').localeCompare(aName(W[b.id],'ar'),'ar'));
    const pw=pick&&W[pick];
    v.innerHTML=`<section class="scr shl">${topbar({back:1,title})}
      <div class="shl-sub">${me?'قائمتك':'قائمة '+esc(name)} · ${num(all.length)} كتاب</div>
      ${all.length?`<div class="shl-bar">${[['new','الأحدث'],['old','الأقدم'],['author','الكاتب']].map(([k,t])=>`<button type="button" class="chip" data-so="${k}" aria-pressed="${sort===k}">${t}</button>`).join('')}
        ${all.length>1?`<button type="button" class="shl-roll" id="shRoll">${DICE}اختر لي واحد</button>`:''}</div>`:''}
      ${pw?`<a class="shl-pick" role="status" href="#book-${pw.id}"><span class="shl-pc">${face(pw,edOf(pw))}</span><span><small>جرّب تبدأ بـ</small><b>${esc(edOf(pw).t)}</b></span></a>`:''}
      ${all.length?`<div class="shl-grid">${list.map(x=>{const w=W[x.id],ed=edOf(w),wb=me&&kind==='read'?'':wantBtn(w.id,'on-cov');
        return `<div class="shl-i${pick&&pick!==w.id?' dim':''}${pick===w.id?' hit':''}"${me?` data-lp="${w.id}"`:''}><a href="#book-${w.id}"><span class="shl-c">${face(w,ed)}</span><b>${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small></a>${wb}${me?bkoBtn(w.id,wb?' alt':''):''}</div>`}).join('')}</div>`
        :`<div class="empty sm"><b>القائمة فاضية</b>${me?`<span>${kind==='want'?'اضغط الشريطة على أي كتاب وينضاف هنا.':'علّم الكتب اللي خلّصتها «قرأته».'}</span>`:''}</div>`}
    </section>`;
    v.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{sort=b.dataset.so;draw()});
    const r=$('shRoll');if(r)r.onclick=()=>{let n=all[Math.floor(Math.random()*all.length)].id;if(n===pick&&all.length>1)n=all[(all.findIndex(x=>x.id===n)+1)%all.length].id;pick=n;draw();const h=v.querySelector('.shl-pick');h&&h.scrollIntoView({block:'nearest',behavior:'smooth'})}};
  draw()}

/* ---------- book options and «شيله من مكتبتي» (claude/spec-remove-book.md) ----------
   The library entry goes at once and syncs like any other change (with a «gone» mark so other devices drop it too).
   What lives on the server (your review, your «أفضل ٤») waits 5 seconds for «تراجع». That waiting part is also kept on
   the device, so it still happens on the next open if the app closes in those seconds. Reading sessions are never touched. */
let SH_ED=false;
const PEN_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const DOTS_I='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>';
const X_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const UNDO_I='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6 4 11l5 5"/><path d="M4 11h10a6 6 0 0 1 0 12h-2"/></svg>';
const bkoBtn=(id,cls)=>`<button type="button" class="bko${cls||''}" data-bko="${id}" aria-label="خيارات «${esc(edOf(W[id]).t)}»">${DOTS_I}</button>`;
/* a cover on a reader's shelf; on your own page it also gets «…», or ✕ in edit mode */
function myT4(p,w,edit){const t=esc(edOf(w).t),a=`<a class="t4" href="#book-${w.id}" aria-label="${t}">${face(w,edOf(w))}</a>`;
  if(!p.me)return a;
  return `<span class="t4w" data-lp="${w.id}">${a}${edit?`<button type="button" class="bkx" data-bkx="${w.id}" aria-label="شيل «${t}» من مكتبتي">${X_I}</button>`:bkoBtn(w.id)}</span>`}
const rmRefresh=()=>{if(!$('sheet').classList.contains('on'))render(true)};
/* your review of this book, if any: undefined = couldn't check (offline) */
const rvFetch=id=>!ACC||!SA()||!W[id]||W[id].custom?Promise.resolve(null):SA().myReview(id).then(r=>r||null,()=>undefined);

function bookOpts(id){const w=W[id];if(!w)return;const ov=document.querySelector('.shf-ov');if(ov){const d=ov.querySelector('.shf-dim');d&&d.click()}
  const ed=edOf(w),l=L(id),rvP=rvFetch(id),inT4=!!(PROF&&(PROF.top4||[]).includes(id)&&l.st==='read');
  const sub=[aName(w,'ar'),ST_L[l.st],l.r?'★ '+fmtR(l.r):''].filter(Boolean).join(' · ');
  openSheet(`<div class="bko-h"><span class="lk-cov bko-c">${face(w,ed)}</span><span class="bko-t"><b>${esc(ed.t)}</b><small>${esc(sub)}</small></span><button class="x" data-close aria-label="إغلاق">×</button></div>
    <div class="bko-l">غيّر حالة الكتاب</div>
    <div class="status" role="group" aria-label="حالة القراءة">${[['reading','أقرأه الحين'],['read','قرأته'],['want','أبي أقرأه']].map(([k,t])=>`<button type="button" data-ost="${k}" aria-pressed="${l.st===k}">${t}</button>`).join('')}</div>
    <div class="bko-sep"></div>
    ${inT4?`<button type="button" class="row" id="bkoT4"><span class="row-i">${ST_I}</span><span class="row-t">شيله من «أفضل ٤»<small>يبقى في مكتبتك</small></span></button>`:''}
    ${S.lib[id]?`<button type="button" class="row" id="bkoSp"><span class="row-i">${CAM}</span><span class="row-t">${l.sp?'غيّر صورة الكعب':'صوّر كعب الكتاب'}<small>${l.sp?'تطلع مكان الكعب الحالي على رفّك':'يطلع كعبه الحقيقي على رفّك'}</small></span></button>${l.sp&&ACC?(l.sp.sh?`<button type="button" class="row" id="bkoSpU"><span class="row-i">${X_I}</span><span class="row-t">اسحب مشاركة الكعب<small>شاركته مع القرّاء، وينشال من رفوفهم لو سحبته</small></span></button>`
      :`<button type="button" class="row" id="bkoSpS"><span class="row-i">${SHARE}</span><span class="row-t">شارك الكعب مع كل القرّاء<small>نراجعه أول، وبعدها يطلع على رفوف كل اللي عندهم الكتاب</small></span></button>`):''}${l.sp?`<button type="button" class="row" id="bkoSpX"><span class="row-i">${X_I}</span><span class="row-t">شيل صورة الكعب<small>${l.sp.sh?'يرجع الكعب المرسوم، وتنسحب مشاركته':'يرجع الكعب المرسوم'}</small></span></button>`:''}`:''}
    ${S.lib[id]?`<button type="button" class="row danger" id="bkoRm"><span class="row-i">${TRASH}</span><span class="row-t">شيله من مكتبتي<small>ينشال من كل الرفوف</small></span></button>`:''}`);
  $('sheetIn').querySelectorAll('[data-ost]').forEach(b=>b.onclick=()=>{const k=b.dataset.ost;closeSheet();if(L(id).st!==k){setSt(id,k);rmRefresh()}});
  const t4=$('bkoT4');if(t4)t4.onclick=async()=>{t4.disabled=true;try{PROF=await SA().updateProfile({top4:(PROF.top4||[]).filter(x=>x!==id)});profCache.set(PROF);closeSheet();toast('شلناه من «أفضل ٤»');rmRefresh()}catch(e){t4.disabled=false;toast('ما قدرنا نشيله. تأكد من النت وجرّب مرة ثانية.')}};
  const rm=$('bkoRm');if(rm)rm.onclick=()=>bookRemove(id,rvP,rm);
  const sp=$('bkoSp');if(sp)sp.onclick=()=>spineCam(id);const spx=$('bkoSpX');if(spx)spx.onclick=()=>spineDrop(id);
  const sps=$('bkoSpS');if(sps)sps.onclick=()=>spineShare(id,sps);const spu=$('bkoSpU');if(spu)spu.onclick=()=>spineUnshare(id,spu)}

/* from «…», the book page button or ✕ in edit mode: ask first only when there's a rating or a review to lose */
function bookRemove(id,rvP,btn){if(!W[id]||!S.lib[id])return;const s=ssGet();if(s&&s.w===id){toast('عندك جلسة شغّالة لهذا الكتاب. خلّصها أول');return}
  if(btn){if(btn.disabled)return;btn.disabled=true}
  (rvP||rvFetch(id)).then(rv=>{if(btn)btn.disabled=false;
    if(rv===undefined){toast('ما قدرنا نشيله. تأكد من النت وجرّب مرة ثانية.');return}
    if(rv||L(id).r)rmConfirm(id,rv);else{closeSheet();rmDo(id,null)}})}

function rmConfirm(id,rv){const w=W[id],ed=edOf(w),body=rv?rv.body||rv.liked||rv.disliked||rv.for_whom||'':'',r=rv&&rv.rating!=null?+rv.rating:L(id).r;
  openSheet(shHead(`تشيل «${esc(ed.t)}» من مكتبتك؟`)+`<p class="rmc-p">${body?'بينشال تقييمك ومراجعتك بعد.':'بينشال تقييمك بعد.'}</p>
    <div class="rmc-card"><span class="lk-cov rmc-c">${face(w,ed)}</span><span class="rmc-t">${r?starsHTML(r):''}${body?`<span class="rmc-q">${esc(body)}</span>`:''}</span></div>
    <button type="button" class="btn dng wide" id="rmAll">${TRASH}شيل الكل</button>
    ${rv?`<button type="button" class="btn wide rmc-k" id="rmKeep">${body?'خلّ المراجعة':'خلّ تقييمي'}</button><p class="rmc-n">${body?'يطلع من رفّك بس تبقى مراجعتك ونجومك ظاهرة في صفحة الكتاب وملفك.':'يطلع من رفّك بس يبقى تقييمك ظاهر في صفحة الكتاب وملفك.'}</p>`:''}
    <button type="button" class="btn ghost wide rmc-x" data-close>إلغاء</button>`);
  $('rmAll').onclick=()=>{closeSheet();rmDo(id,rv&&rv.id)};
  const k=$('rmKeep');if(k)k.onclick=()=>{closeSheet();rmDo(id,null)}}

/* the server part waiting for «تراجع», kept on the device: [{u,id,rv,t4,at}] */
const RM_LS='bookly-rm',RM={b:[],t:0,left:0,end:0};
const rmQ=()=>{try{const q=JSON.parse(localStorage.getItem(RM_LS)||'[]');return Array.isArray(q)?q:[]}catch(e){return []}};
const rmQSet=q=>{try{q.length?localStorage.setItem(RM_LS,JSON.stringify(q)):localStorage.removeItem(RM_LS)}catch(e){}};
const rmSame=(a,b)=>a.id===b.id&&a.at===b.at;
function rmDo(id,rv){const snap={...S.lib[id]},item={u:ACC?ACC.id:null,id,rv:rv||null,t4:!!(PROF&&(PROF.top4||[]).includes(id)),at:Date.now()};
  delete S.lib[id];(S.gone=S.gone||{})[id]=Date.now();save(id);
  if(ACC&&(item.rv||item.t4))rmQSet([...rmQ(),item]);
  RM.b.push({item,snap});rmToast();rmRefresh()}
function rmToast(){const n=RM.b.length,t=$('toast');clearTimeout(toast.h);clearTimeout(RM.t);
  t.innerHTML=`<span>${n===1?'شلناه':n===2?'شلنا كتابين':'شلنا '+num(n)+' كتب'}</span><button type="button" class="tu" id="rmU">${UNDO_I}تراجع</button><i class="tbar" aria-hidden="true"></i>`;
  t.setAttribute('role','status');t.classList.remove('hold');t.classList.add('act','rm','on');
  RM.end=Date.now()+5000;RM.t=setTimeout(rmCommit,5000);
  const u=$('rmU');u.onclick=rmUndo;
  u.onfocus=()=>{clearTimeout(RM.t);RM.left=Math.max(800,RM.end-Date.now());t.classList.add('hold')};
  u.onblur=()=>{if(!RM.b.length)return;RM.end=Date.now()+RM.left;RM.t=setTimeout(rmCommit,RM.left);t.classList.remove('hold')}}
const rmToastOff=()=>{const t=$('toast');if(t.classList.contains('rm'))t.classList.remove('rm','on','act','hold')};
function rmUndo(){clearTimeout(RM.t);const b=RM.b;RM.b=[];rmQSet(rmQ().filter(x=>!b.some(y=>rmSame(y.item,x))));
  b.forEach(({item,snap})=>{if(Object.keys(snap).length){S.lib[item.id]=snap;if(S.gone)delete S.gone[item.id];save(item.id)}});
  rmToastOff();toast(b.length===1?'رجّعناه':'رجّعناهم');rmRefresh()}
function rmCommit(){clearTimeout(RM.t);const b=RM.b;RM.b=[];rmToastOff();if(b.length)rmFlush(b.map(x=>x.item));
  b.forEach(({item,snap})=>{if(snap.sp&&ACC&&SA()&&!S.lib[item.id]){SA().removeSpine(item.id).catch(()=>{});if(snap.sp.sh)SA().unshareSpine(item.id).catch(()=>{})}})}   // its spine photo and any copy shared with readers, once «تراجع» has passed
/* runs the waiting server part: the given items now, or (on opening the app) anything left over from before */
async function rmFlush(only){if(!ACC||!SA())return;const me=ACC.id;
  const due=rmQ().filter(x=>x.u===me&&(only?only.some(y=>rmSame(x,y)):Date.now()-x.at>5000&&!RM.b.some(y=>rmSame(y.item,x))));
  for(const x of due){try{if(x.rv)await SA().deleteReview(x.rv);
      if(x.t4&&PROF&&(PROF.top4||[]).includes(x.id)&&!(S.lib[x.id]&&S.lib[x.id].st==='read')){PROF=await SA().updateProfile({top4:PROF.top4.filter(k=>k!==x.id)});profCache.set(PROF)}
      rmQSet(rmQ().filter(y=>!rmSame(x,y)))}
    catch(e){toast('ما قدرنا نشيل مراجعتك من الحساب. بنحاول مرة ثانية.');break}}
  if(due.some(x=>x.rv))rmRefresh()}

/* «…» and ✕ anywhere; a long press (450ms, still finger) on your own cover opens the same sheet */
document.addEventListener('click',e=>{const o=e.target.closest&&e.target.closest('[data-bko]'),x=!o&&e.target.closest&&e.target.closest('[data-bkx]');
  if(o){e.preventDefault();e.stopPropagation();bookOpts(o.dataset.bko)}else if(x){e.preventDefault();e.stopPropagation();bookRemove(x.dataset.bkx)}},true);
let LP=null;
document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('[data-lp]');if(!h||e.button>0||e.target.closest('button'))return;clearTimeout(LP&&LP.t);
  LP={h,x:e.clientX,y:e.clientY,t:setTimeout(()=>{LP.f=1;h.classList.add('lp');navigator.vibrate&&navigator.vibrate(10);bookOpts(h.dataset.lp);setTimeout(()=>h.classList.remove('lp'),400)},450)}},{passive:true});
document.addEventListener('pointermove',e=>{if(LP&&!LP.f&&Math.hypot(e.clientX-LP.x,e.clientY-LP.y)>8){clearTimeout(LP.t);LP=null}},{passive:true});
['pointerup','pointercancel'].forEach(k=>document.addEventListener(k,()=>{if(LP&&!LP.f){clearTimeout(LP.t);LP=null}},{passive:true}));
document.addEventListener('click',e=>{if(LP&&LP.f){if(e.target.closest&&e.target.closest('[data-lp]')===LP.h){e.preventDefault();e.stopPropagation()}LP=null}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('[data-lp],img.av'))e.preventDefault()});

/* all: the address of the reader's full list of written reviews (#reviews-username). With it the page shows two of
   them and a button to the rest; the books rated without a review stay as they were, all of them.
   only: 'rv' draws the written reviews alone (reviewsPage). */
function diaryHTML(diary,me,all,only){
  /* written reviews as quote cards, rating-only books as a cover shelf: each book shows once */
  const rows=diary.filter(r=>W[r.work_id]),wrote=r=>r.spoiler||r.body||r.liked||r.disliked||r.for_whom;
  const cards=rows.filter(wrote),shelf=rows.filter(r=>!wrote(r));
  if(!rows.length)return `<div class="empty sm"><b>${me?'يومياتك فاضية':'ما فيه شي للحين'}</b>${me?'<span>قيّم كتاب قرأته أو اكتب عنه ريفيو، ويطلع هنا.</span>':''}</div>`;
  const cardHTML=r=>{const w=W[r.work_id],ed=edOf(w),q=r.spoiler?'<p class="rq-sp">فيه حرق للأحداث، افتحه من صفحة الكتاب</p>':r.body?`<p class="rq-q" dir="auto">${esc(r.body)}</p>`+rvParts({liked:r.liked,disliked:r.disliked,for_whom:r.for_whom}):rvParts(r);
    /* your own review: the share button sits on the card. Someone else's: a row under the card, outside the link:
       the date, then «أبي أقرأه» | the heart and its count (claude/want-button.md) */
    if(!me){const wb=wantBtn(r.work_id,'rq-want',1),lk=r.id?`<button type="button" class="rq-lk" data-lk="${esc(r.id)}" aria-pressed="${!!r.liked_by_me}" aria-label="أعجبتني مراجعة ${esc(ed.t)}">${HEART}<span data-n="${r.likes||0}">${r.likes?num(r.likes):''}</span></button>`:'';
      return `<div class="rq-w ot"><a class="rq" href="#book-${w.id}"><span class="rq-c">${face(w,ed)}</span><span class="rq-t"><b dir="auto">${esc(ed.t)}</b>${r.rating?starsHTML(r.rating):''}${q}</span></a>
        <div class="rq-ft"><small>${dShort(r.read_on||r.created_at)}</small><span class="rq-acts">${wb}${wb&&lk?'<span class="rq-sep" aria-hidden="true"></span>':''}${lk}</span></div></div>`}
    const sh=canShare(r)?`<button type="button" class="rq-sh" data-sh="${esc(r.id)}" aria-label="شارك تقييمك لـ${esc(ed.t)}">${SHARE}<span>شارك</span></button>`:'';
    return `${sh?'<div class="rq-w">':''}<a class="rq" href="#book-${w.id}"><span class="rq-c">${face(w,ed)}</span><span class="rq-t"><b dir="auto">${esc(ed.t)}</b>${r.rating?starsHTML(r.rating):''}${q}<small class="rq-f"><span>${dShort(r.read_on||r.created_at)}</span>${r.likes?`<span class="rq-l">${HEART}${num(r.likes)}</span>`:''}${r.status==='pending'?'<span class="dy-pend">تنتظر المراجعة</span>':''}</small></span></a>${sh?sh+'</div>':''}`};
  const shelfHTML=r=>{const w=W[r.work_id],ed=edOf(w);return `<a class="rs" href="#book-${w.id}" aria-label="${esc(ed.t)}، ${num(r.rating||0)} من ٥"><span class="rs-c">${face(w,ed)}</span>${r.rating?`<span class="rs-b">★ ${fmtR(r.rating)}</span>`:''}</a>`};
  const cs=all?cards.slice(0,2):cards,ss=only==='rv'?[]:shelf;
  return (cs.length?`<div class="rq-list${all?' pv':''}">${cs.map(cardHTML).join('')}</div>`:'')+
    (cards.length>cs.length?`<a class="btn wide rq-all" href="${esc(all)}">عرض كل المراجعات <span>${num(cards.length)}</span></a>`:'')+
    (ss.length?`<div class="rs-h">${cards.length?'قيّمها بدون مراجعة':''}</div><div class="rs-grid">${ss.map(shelfHTML).join('')}</div>`:'')}

/* ---------- every review a reader wrote: #reviews-username ---------- */
async function reviewsPage(u){const v=$('view');u=String(u||'').toLowerCase();const me=!!(PROF&&PROF.username&&PROF.username===u),title=me?'مراجعاتي':'مراجعاته';
  const here=()=>route.cur==='reviews'&&location.hash.slice(9).toLowerCase()===encodeURIComponent(u).toLowerCase();
  let p=me?{...PROF,me:true,can_view:true}:UCACHE[u];
  if(!p||!p.diary)v.innerHTML=`<section class="scr rvs">${topbar({back:1,title})}<div class="up-load"><i></i></div></section>`;
  if(!SA()){addEventListener('bookly-auth-ready',()=>{if(here())reviewsPage(u)},{once:true});return}
  const who=ACC&&ACC.id;
  if(!p){try{p=await SA().rpc('profile_page',{p_username:u})}catch(e){p=null}if(!here()||(ACC&&ACC.id)!==who)return;if(p&&p.username)UCACHE[p.username]=p}
  if(!p||!p.can_view){v.innerHTML=`<section class="scr rvs">${topbar({back:1,title})}<div class="up-lock">${LOCK}<b>${p?'هذا الحساب خاص':'ما لقينا هذا القارئ'}</b><span>${p?'تابِعه، وإذا وافق تشوف مراجعاته.':''}</span></div></section>`;return}
  let diary=p.diary;if(!diary){try{diary=await SA().diary(p.id)}catch(e){diary=[]}if(!here()||(ACC&&ACC.id)!==who)return;if(!me)p.diary=diary}
  const rows=diary.filter(r=>W[r.work_id]),wr=rows.filter(r=>r.spoiler||r.body||r.liked||r.disliked||r.for_whom).length;
  v.innerHTML=`<section class="scr rvs">${topbar({back:1,title})}
    <p class="rvs-h"><a href="#u-${esc(p.username)}" dir="ltr">@${esc(p.username)}</a><span>${'المراجعات '+num(wr)}</span></p>${wr?diaryHTML(diary,me,'','rv'):`<div class="empty sm"><b>ما فيه مراجعات مكتوبة للحين</b></div>`}</section>`;
  if(me)v.querySelectorAll('[data-sh]').forEach(b=>b.onclick=()=>{const r=diary.find(x=>String(x.id)===b.dataset.sh);if(r)shareReview(r.work_id,r)})}

/* the hero's backdrop: the reader's own covers first, then the catalogue */
function myWall(){let imgs=[...new Set(Object.keys(S.lib).map(id=>W[id]).filter(w=>w&&!w.custom&&edOf(w).img).map(w=>edOf(w).img))];
  if(imgs.length<28){advWall();imgs=[...imgs,...(ADVW||[]).filter(u=>!imgs.includes(u))]}
  return wallHTML(imgs.slice(0,35),'me-shade',90,60,.42)}

/* ---------- my page: #me ---------- */
async function mePage(){const v=$('view');const tb=topbar({title:'حسابي',noProf:1,extra:(ACC?`<a class="tb-i tb-msg" href="#notifs" aria-label="التنبيهات">${BELL}<i data-ntn>${BADGE.nt?num(BADGE.nt):''}</i></a><a class="tb-i tb-msg" href="#inbox" aria-label="الرسائل">${MSG}<i data-dmn>${BADGE.dm?num(BADGE.dm):''}</i></a>`:'')+`<a class="tb-i" href="#settings" aria-label="الإعدادات">${GEAR}</a>`});
  if(!ACC){v.innerHTML=`<section class="scr me">${tb}<div class="me-hero guest">${myWall()}<div class="me-in"><span class="me-ring"><span class="av xl me-ghost">${ICO.user}</span></span>
      <h1>صفحتك في Booksle</h1><p class="me-bio">يومياتك، تقييماتك، أفضل ٤ كتب عندك، وأصحابك اللي يقرون. ومكتبتك محفوظة في أي جهاز.</p>
      <div class="me-cta"><button class="btn acc" id="meUp">سوِّ حساب</button><button class="btn glass" id="meIn">عندي حساب</button></div></div></div>
      <a class="row solo" href="#settings"><span class="row-i">${GEAR}</span><span class="row-t">الإعدادات<small>المظهر، لغة القراءة، وش يعجبك</small></span>${CHEV}</a></section>`;
    $('meUp').onclick=()=>accountSheet('signup');$('meIn').onclick=()=>accountSheet('signin');return}
  if(!PROF){v.innerHTML=`<section class="scr me">${tb}<div class="up-load"><i></i></div></section>`;try{PROF=await SA().me()}catch(e){}
    if(route.cur!=='me')return;if(!PROF){v.innerHTML=`<section class="scr me">${tb}<div class="empty"><b>ما قدرنا نجيب صفحتك</b><span>تأكد من الاتصال وجرّب مرة ثانية.</span><a href="#me" onclick="setTimeout(()=>render(),0)">جرّب مرة ثانية</a></div></section>`;return}}
  if(!PROF.username){v.innerHTML=`<section class="scr me">${tb}<div class="me-hero">${myWall()}<div class="me-in"><span class="me-ring">${avatarHTML(PROF,'xl')}</span>
      <h1>${proMark(PROF)}<bdi>${esc(PROF.display_name||ACC.name||'قارئ Booksle')}</bdi></h1><p class="me-bio">اختار يوزر عشان تصير لك صفحة، وتكتب ريفيوهات، ويلقاك أصحابك.</p>
      <div class="me-cta"><button class="btn acc" id="meUn">اختار يوزرك</button></div></div></div></section>`;$('meUn').onclick=()=>usernameSheet(()=>mePage());return}
  const draw=(p,reqs,diary)=>{const c=p.counts||{},name=p.display_name||p.username;
    v.innerHTML=`<section class="scr me">${tb}
    ${profHead(p,{own:1,av:`<button type="button" class="ph-avb" id="meAv" aria-label="صورة الحساب">${avatarHTML(p,'xl',1)}</button>`,act:`<a class="btn" href="#edit">عدّل الملف</a>`,tag:p.bio?'':`<a class="me-addbio" href="#edit">+ أضف نبذة عنك</a>`})}
    ${p.bio?`<p class="up-bio">${esc(p.bio)}</p>`:''}
    <div class="up-st"><button data-ul="diary"><b>${num(c.reviews||0)}</b> في يومياتك</button><button data-ul="followers"><b>${num(c.followers||0)}</b> متابِع</button><button data-ul="following"><b>${num(c.following||0)}</b> تتابع</button></div>
    <div class="me-act"><button class="btn acc" id="meRev">اكتب مراجعة</button><button class="btn sq" id="meShare" aria-label="شارك صفحتك">${SHARE}</button><button class="btn sq" id="meFind" aria-label="ابحث عن قرّاء">${ADDP}</button></div>
    ${reqs.length?`<div class="sec"><h2>طلبات المتابعة <span class="sec-n">${num(reqs.length)}</span></h2></div><div class="grp-b me-req">${reqs.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}">${avatarHTML(x)}<span><b>${nameHTML(x,'قارئ')}</b><small dir="ltr">${x.username?'@'+esc(x.username):''}</small></span></a><span class="ul-act"><button class="btn sm acc" data-ok="${x.id}">وافق</button><button class="btn sm" data-no="${x.id}">لا</button></span></div>`).join('')}</div>`:''}
    <div class="shelves">${shelvesHTML(p,shTab(p))}</div>
    <div class="sec" id="diary"><h2>يومياتي</h2><span class="sub">مراجعاتك وتقييماتك</span></div>${diaryHTML(diary,true,'#reviews-'+encodeURIComponent(p.username||''))}
    </section>`;
    v.querySelector('[data-ul=diary]').onclick=e=>{e.preventDefault();$('diary').scrollIntoView({behavior:'smooth'})};wireShelves(v,p);
    v.querySelectorAll('[data-sh]').forEach(b=>b.onclick=()=>{const r=(diary||[]).find(x=>String(x.id)===b.dataset.sh);if(r)shareReview(r.work_id,r)});
    v.querySelectorAll('button[data-ul]:not([data-ul=diary])').forEach(b=>b.onclick=()=>followListSheet(p,b.dataset.ul));coverWire(()=>mePage());
    $('meShare').onclick=()=>shareUrl(location.origin+'/#u-'+p.username,'صفحتي في Booksle');{const ma=$('meAv');if(ma)ma.onclick=()=>avatarView(p,1,()=>{if(route.cur==='me')mePage()})}$('meFind').onclick=()=>findReadersSheet();$('meRev').onclick=()=>bookPickSheet();
    v.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().acceptFollower(b.dataset.ok);toast('وافقت');mePage.at=0;mePage()}catch(e){b.disabled=false;toast('ما قدرنا')}});
    v.querySelectorAll('[data-no]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().removeFollower(b.dataset.no);mePage.at=0;mePage()}catch(e){b.disabled=false;toast('ما قدرنا')}})};
  /* paint at once from what we have, then fill in counts, requests and diary */
  const base={...PROF,me:true,can_view:true,counts:mePage.c||{}};draw(base,mePage.r||[],mePage.d||[]);
  if(mePage.at&&Date.now()-mePage.at<3000)return;mePage.at=Date.now();
  const [p,reqs]=await Promise.all([SA().rpc('profile_page',{p_username:PROF.username}).catch(()=>null),SA().rpc('follow_requests').catch(()=>[])]);
  const diary=p&&p.diary?p.diary:await SA().diary(PROF.id).catch(()=>[]);
  if(route.cur!=='me')return;mePage.c=p&&p.counts;mePage.r=reqs||[];mePage.d=diary||[];draw({...base,...(p||{}),me:true},mePage.r,mePage.d);refreshBadges()}
function paintBadges(){reqBadge(BADGE.req+BADGE.dm+(BADGE.nt||0));document.querySelectorAll('[data-dmn]').forEach(e=>e.textContent=BADGE.dm?num(BADGE.dm):'');document.querySelectorAll('[data-ntn]').forEach(e=>e.textContent=BADGE.nt?num(BADGE.nt):'')}
function reqBadge(n){const t=document.querySelector('.tabbar [data-v=me]');if(t)t.dataset.n=n?num(n):''}

/* each app language is named in itself (العربية, English), so a reader who can't read the current one can still switch back */
const ownName=l=>{try{return new Intl.DisplayNames([l],{type:'language'}).of(l)}catch(e){return l==='ar'?'العربية':'English'}};
/* the one address readers write to; every «help» row opens it with a subject and a footer (app version, account, language) */
const CONTACT='bookslee.sa@gmail.com';
const DOCI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>';
const mailto=k=>{const p=PROF,plat=/iPhone|iPad|iPod/.test(navigator.userAgent)?'iOS':/Android/.test(navigator.userAgent)?'Android':'Web';
  const foot=['','','— '+T('c.line'),'Booksle '+String((window.BOOKLY_V||{}).app||'').slice(0,6)+' · '+plat+' · '+UIL,(p&&p.username?'@'+p.username:ACC?ACC.email:T('c.guest'))].join('\n');
  return 'mailto:'+CONTACT+'?subject='+encodeURIComponent('Booksle · '+T(k))+'&body='+encodeURIComponent(foot)};
/* ---------- settings: #settings, #settings-lang, #settings-privacy, #settings-account, #settings-help ----------
   The main page holds settings only (navigation lives in «حسابي», the inbox and search). What changes often sits on top;
   what rarely changes sits in a sub-page. «حذف الحساب» stays one tap from here (Apple 5.1.1(v)) but apart from the rest. */
function settingsPage(sub){const v=$('view'),A=SA(),p=PROF;
  if(sub&&!['lang','privacy','account','pro','help','policy'].includes(sub)){location.replace('#settings');return}
  if((sub==='privacy'&&!(ACC&&p&&p.username))||(sub==='account'&&!ACC)){if(ACC&&!p&&sub==='privacy'){loadProfile().then(()=>{if(route.cur==='settings')settingsPage(sub)})}else location.replace('#settings');if(!(ACC&&!p))return}
  const row=(id,ic,label,sub,val,o)=>{o=o||{};return `<button class="row${o.danger?' danger':''}" id="${id}"><span class="row-i">${ic}</span><span class="row-t">${label}${sub?`<small>${sub}</small>`:''}</span>${val!=null&&val!==''?`<span class="row-v">${val}</span>`:''}${o.noChev?'':CHEV}</button>`};
  const seg=(label,sub,key,opts,cur)=>`<div class="row col"><span class="row-t">${label}${sub?`<small>${sub}</small>`:''}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([k,l])=>`<button data-${key}="${k}" aria-pressed="${cur===k}">${l}</button>`).join('')}</div></div>`;
  const grp=(h,body,hint,cls)=>`${h?`<div class="grp-h">${h}</div>`:''}<div class="grp-b${cls?' '+cls:''}">${body}</div>${hint?`<p class="grp-n">${hint}</p>`:''}`;
  const remOn=(()=>{try{return localStorage.getItem('bookly-remember')!=='0'}catch(e){return true}})();
  const wipeRow=()=>row('wipe',TRASH,T('wipe'),ACC?T('wipe.acc'):T('wipe.guest'),'',{danger:1,noChev:1});
  const title={lang:T('lang'),privacy:T('privacy'),account:T('signsec'),pro:'Booksle Pro',help:T('help'),policy:T('pol')}[sub]||T('set.title');
  const isPro=!!(ACC&&p&&p.is_pro);
  let body='';
  if(!sub){const likesN=S.likes.length;
    body=(ACC?`<a class="row prof" href="${p&&p.username?'#edit':'#me'}">${avatarHTML(p,'lg')}<span class="row-t"><b>${proMark(p)}<bdi>${esc((p&&p.display_name)||ACC.name||T('set.reader'))}</bdi></b><small dir="ltr">${p&&p.username?'@'+esc(p.username):T('set.pickUser')}</small></span><span class="row-v">${T('set.edit')}</span>${CHEV}</a>`
      :`<div class="row prof"><span class="av lg me-ghost">${ICO.user}</span><span class="row-t"><b>${T('set.guestT')}</b><small>${T('set.guestS')}</small></span><button class="btn sm acc" id="sIn">${T('set.signin')}</button></div>`)
     +grp('',row('sPro',PRO_I,'Booksle Pro',isPro?T('pro.row.on'):T('pro.row.sub'),isPro?T('pro.active'):T('pro.priceS')),'','pro-g')
     +grp(T('g.prefs'),seg(T('theme'),'','th',[['auto',T('th.auto')],['light',T('th.light')],['dark',T('th.dark')]],theme())
       +(ACC?`<label class="row sw-row"><span class="row-i">${BELL}</span><span class="row-t">${T('push')}<small id="pushN">${T('push.sub')}</small></span><input type="checkbox" class="sw" id="swPush" aria-label="${T('push')}"></label>`:'')
       +row('sLang',GLOBEI,T('lang'),T('lang.sub'),UIL==='en'?'English':'العربية')
       +row('sLikes',SPARK,T('interests'),T('interests.sub'),likesN?T('picked',num(likesN)):T('none'))
       +row('sImp',IMPI,T('imp'),T('imp.sub'))+(ACC?row('sTour',TOURI,T('tour.again'),T('tour.sub')):''))
     +(ACC?grp(T('g.privsec'),(p&&p.username?row('sPriv',SHIELD,T('privacy'),T('privacy.sub')):'')+row('sAcc',LOCK,T('signsec'),T('signsec.sub'))):'')
     +(ACC?grp('',row('sReqs',LISTI,T('reqs'),T('reqs.sub'),''),'','solo-g'):'')
     +grp('',row('sHelp',HELPI,T('help'),T('help.sub'))+row('sPol',DOCI,T('pol'),T('pol.sub')),'','solo-g')
     +(ACC?`<div id="admSlot"></div>`+grp('',row('sOut',OUT,T('logout'),'','',{noChev:1}),'','solo-g')
       +grp('',row('sDel',TRASH,T('del'),T('del.sub'),'',{danger:1}),T('del.hint'),'del'):grp(T('g.device'),wipeRow()));
  }else if(sub==='pro'){const ac=accent(),feat=[[PRO_I,'pro.f1'],[CHAT_I,'pro.f2'],[PAL_I,'pro.f3'],[BRUSH,'pro.f7'],[BOOKQ,'pro.f6'],[BARS_I,'pro.f4',1],[CARD_I,'pro.f5',1]];
    body=`<div class="st-sub"><div class="pro-hero">${PRO_I}<b>Booksle Pro</b><span>${isPro?T('pro.on'):T('pro.price')}</span></div>`
      +grp(T('pro.g.feat'),feat.map(([ic,k,soon])=>`<div class="row"><span class="row-i">${ic}</span><span class="row-t">${T(k)}<small>${T(k+'s')}</small></span>${soon?`<span class="soon">${T('soon')}</span>`:''}</div>`).join(''))
      +grp(T('pro.g.theme'),`<div class="row col"><span class="row-t">${T('pro.theme')}<small>${isPro?T('pro.theme.sub'):T('pro.theme.lock')}</small></span><div class="acc-sw" role="radiogroup" aria-label="${T('pro.theme')}">${ACCENTS.map(k=>`<button type="button" role="radio" class="acc-${k}" data-acc="${k}" aria-checked="${ac===k}" aria-label="${T('acc.'+k)}"${isPro?'':' disabled'}>${!isPro&&k!=='coral'?LOCK:''}</button>`).join('')}</div></div>`,isPro?'':T('pro.foot'))+`</div>`;
  }else if(sub==='help'){const mr=(k,ic)=>`<a class="row" href="${esc(mailto(k))}"><span class="row-i">${ic}</span><span class="row-t">${T(k)}<small>${T(k+'.sub')}</small></span>${CHEV}</a>`;
    body=`<div class="st-sub">`+grp(T('g.contact'),mr('c.bug',BUGI)+mr('c.idea',SPARK)+mr('c.acc',LOCK)+mr('c.other',MAIL),T('c.hint'))
      +grp('',`<div class="row"><span class="row-i">${MAIL}</span><span class="row-t">${T('c.mail')}<small dir="ltr">${CONTACT}</small></span><button type="button" class="btn sm" id="cCopy">${T('c.copy')}</button></div>`)
      +grp('',row('cReq',BOOKQ,T('c.req'),T('c.req.sub')))+`</div>`;
  }else if(sub==='policy'){
    /* privacy policy and terms in plain words: what is kept, who sees it, where it goes, how to delete it (AUDIT P0-4) */
    const sec=(h,ps)=>`<div class="grp-h">${h}</div><div class="grp-b pol">${ps.map(x=>`<p>${x}</p>`).join('')}</div>`;
    body=`<div class="st-sub"><p class="pol-in">توضّح هذه الصفحة ما يحفظه Booksle من بياناتك، وكيف تتحكم بها، وشروط استخدام المنصة.</p>`
      +sec('ما نحفظه',['الحساب: البريد الإلكتروني، واسم المستخدم، والاسم والصورة. كلمة المرور مشفّرة ولا يمكننا الاطلاع عليها.','القراءة: مكتبتك، وتقييماتك ومراجعاتك، وجلسات القراءة.','التواصل: من تتابعهم، وإعدادات الخصوصية، ومحادثاتك مع القرّاء.','الطلبات: الكتب التي تطلب إضافتها، وصورة الغلاف إن أرفقتها.','بدون حساب: تبقى مكتبتك على جهازك فقط.'])
      +sec('من يطّلع على بياناتك',['صفحتك ومراجعاتك متاحة للجميع، وإن جعلت حسابك خاصًا فلا يراها إلا من توافق عليهم.','الرسائل الخاصة بينك وبين من تراسله، وتُحفظ مشفّرة. لا نراجعها إلا عند ورود بلاغ إساءة.','جلسات القراءة وإحصاءاتها خاصة بك وحدك.'])
      +sec('الذكاء الاصطناعي',['عند محادثة شريك القراءة، تُرسل رسالتك وقائمة كتبك إلى مزوّد خدمة الذكاء الاصطناعي ليتمكن من الرد، دون اسمك أو بريدك الإلكتروني.','يُفحص نص المراجعة آليًا قبل النشر حفاظًا على سلامة المحتوى.'])
      +sec('كيف نحفظ بياناتك',['تُحفظ البيانات لدى مزوّدي خدمات الاستضافة وقواعد البيانات. لا نبيع بياناتك، ولا نعرض إعلانات، ولا نستخدم أدوات تتبّع.','نستخدم ملف تعريف ارتباط واحدًا لتذكّر تسجيل دخولك، وتخزين جهازك ليعمل Booksle بسرعة ودون اتصال.','عند تفعيل الإشعارات نحفظ معرّف جهازك، ويُحذف عند إيقافها أو تسجيل الخروج.'])
      +sec('تحكّمك في بياناتك',['يمكنك تعديل بياناتك وحذف أي مراجعة كتبتها.','يمكنك حذف حسابك نهائيًا من الإعدادات، ويُحذف معه كل ما يخصّك.',`أو راسلنا على <bdi dir="ltr">${CONTACT}</bdi> وسننفّذ طلبك.`])
      +sec('شروط الاستخدام',['عبّر عن رأيك بحرية مع احترام الآخرين: لا إساءة ولا كراهية ولا محتوى غير لائق ولا انتحال شخصية.','نحذف المحتوى المخالف، وقد نوقف الحساب الذي يكرر المخالفة. ويمكنك الإبلاغ عن أي مراجعة وحظر أي حساب.','ما تكتبه مسؤوليتك وحقوقه لك، وبنشره تأذن لنا بعرضه داخل Booksle.','Booksle منصة لاكتشاف الكتب ولا تبيعها. حقوق الأغلفة لأصحابها.','قد نحدّث هذه الصفحة، وسنبلّغك بأي تغيير مهم.'])
      +`<p class="grp-n">آخر تحديث: ديسمبر ٢٠٢٦</p></div>`;
  }else if(sub==='lang'){
    body=`<div class="st-sub">`+grp('',seg(T('applang'),T('applang.sub'),'ui',[['ar',ownName('ar')],['en',EN_READY?ownName('en'):`${ownName('en')} <span class="soon">${T('soon')}</span>`]],UIL),T('applang.hint'))
      +grp('',seg(T('booklang'),T('booklang.sub'),'lang',[['ar',T('bl.ar')],['en','English'],['both',T('bl.both')]],S.lang),T('booklang.hint'))+`</div>`;
  }else if(sub==='privacy'){const ev=[['everyone',T('everyone')],['nobody',T('nobody')]];
    body=`<div class="st-sub">`+grp(T('g.yours'),`<label class="row sw-row"><span class="row-i">${LOCK}</span><span class="row-t">${T('priv')}<small id="pvn"></small></span><input type="checkbox" class="sw" id="swPriv" aria-label="${T('priv')}" ${p.is_private?'checked':''}></label>`)
      +grp(T('g.lists'),[['followers_vis',T('fvis'),ev],['following_vis',T('fgvis'),ev]].map(([k,l,o])=>seg(l,'','pv-'+k,o,p[k]||'everyone')).join(''),T('lists.hint'))
      +grp(T('g.msgs'),seg(T('dmp'),'','pv-dm_policy',[['everyone',T('everyone')],['following',T('following')],['nobody',T('nobody')]],p.dm_policy||'everyone'))
      +grp(T('g.block'),row('sBlk',BLOCKI,T('blocked'),'','<span id="blkN"></span>'),T('block.hint'))+`</div>`;
  }else if(sub==='account'){
    body=`<div class="st-sub">`+grp(T('g.signin'),`<div class="row"><span class="row-i">${MAIL}</span><span class="row-t">${T('email')}</span><span class="row-v" dir="ltr">${esc(ACC.email)}</span></div>`
        +row('sPw',KEY,T('pw'))
        +`<label class="row sw-row"><span class="row-i">${KEY}</span><span class="row-t">${T('rem')}<small>${T('rem.sub')}</small></span><input type="checkbox" class="sw" id="swRem" aria-label="${T('rem')}" ${remOn?'checked':''}></label>`)
      +grp(T('g.device'),wipeRow())+`</div>`}
  v.innerHTML=`<section class="scr st">${topbar({back:1,title,noProf:1})}${body}${sub?'':`<p class="st-foot">${T('foot')}<br><button type="button" class="st-upd" id="sUpd">${T('upd')} · ${esc(String((window.BOOKLY_V||{}).app||'').slice(0,6))}</button></p>`}</section>`;
  const q=s=>v.querySelectorAll(s);
  /* shared: the device wipe (account page, or the main page for guests) */
  const su=$('sUpd');if(su)su.onclick=async()=>{su.disabled=true;su.textContent=T('upd.checking');await (window.BooksleCheckUpdate?window.BooksleCheckUpdate():0);setTimeout(()=>{su.disabled=false;su.textContent=T('upd.latest')},1500)};
  const wipe=$('wipe');if(wipe)wipe.onclick=()=>{if(wipe.dataset.armed){wipeDevice();location.hash='#home'}else{wipe.dataset.armed=1;wipe.querySelector('.row-t').firstChild.textContent=T('wipe.confirm')}};
  if(!sub){
    q('[data-th]').forEach(b=>b.onclick=()=>{setTheme(b.dataset.th);q('[data-th]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
    $('sPro').onclick=()=>{location.hash='#settings-pro'};$('sHelp').onclick=()=>{location.hash='#settings-help'};$('sPol').onclick=()=>{location.hash='#settings-policy'};$('sLang').onclick=()=>{location.hash='#settings-lang'};$('sLikes').onclick=()=>likesSheet();$('sImp').onclick=impStart;{const tb=$('sTour');if(tb)tb.onclick=()=>{location.hash='#home';setTimeout(tourStart,250)}}
    {const sw=$('swPush'),pn=$('pushN');if(sw&&A&&A.pushState){const say=st=>{sw.checked=st==='on';sw.disabled=st==='unsupported';pn.textContent=st==='need-install'?T('push.install'):st==='denied'?T('push.denied'):st==='unsupported'?T('push.unsup'):T('push.sub')};
      A.pushState().then(say);
      sw.onchange=async()=>{const on=sw.checked;sw.disabled=true;try{const st=on?await A.pushOn():await A.pushOff();say(st);if(on&&st==='on')toast(T('push.okT'));else if(on&&st==='need-install')toast(T('push.installT'))}catch(e){sw.checked=!on;toast(T('push.failT'))}sw.disabled=false}}}
    if(!ACC){$('sIn').onclick=()=>accountSheet('signin');return}
    const sp=$('sPriv');if(sp)sp.onclick=()=>{location.hash='#settings-privacy'};$('sAcc').onclick=()=>{location.hash='#settings-account'};
    $('sOut').onclick=async()=>{await push();await A.signOut();toast(T('loggedOut'));location.hash='#home'};
    $('sDel').onclick=()=>deleteAccountSheet();
    /* book requests live here, not on the profile: the count and how many still wait come in after the page paints */
    $('sReqs').onclick=()=>myRequestsSheet();
    SA().myRequests().then(l=>{const r=$('sReqs');if(!r||!l||!l.length||route.cur!=='settings')return;const open=l.filter(x=>!x.status||x.status==='pending').length;
      r.querySelector('small').textContent=open?T('reqs.open',num(open)):T('reqs.done');r.querySelector('.row-t').insertAdjacentHTML('afterend',`<span class="row-v">${num(l.length)}</span>`)}).catch(()=>{});
    if(A&&A.rpc)A.rpc('is_admin').then(ok=>{const s=$('admSlot');if(!ok||route.cur!=='settings'||!s)return;s.outerHTML=grp(`${T('g.admin')}`,`<a class="row" href="#admin"><span class="row-i">${GEAR}</span><span class="row-t">${T('admin.row')}<small>${T('admin.sub')}</small></span>${CHEV}</a>`)}).catch(()=>{});
    if(!p)loadProfile().then(()=>{if(route.cur==='settings'&&PROF&&!location.hash.includes('-'))settingsPage()});
    return}
  if(sub==='pro'&&ACC&&!p)loadProfile().then(()=>{if(route.cur==='settings'&&location.hash==='#settings-pro'&&PROF)settingsPage('pro')});
  if(sub==='pro'){q('[data-acc]').forEach(b=>b.onclick=()=>{if(!isPro)return;setAccent(b.dataset.acc);q('[data-acc]').forEach(x=>x.setAttribute('aria-checked',x===b))});return}
  if(sub==='help'){
    $('cCopy').onclick=async()=>{try{await navigator.clipboard.writeText(CONTACT);toast(T('c.copied'))}catch(e){location.href='mailto:'+CONTACT}};
    $('cReq').onclick=()=>requestSheet('');return}
  if(sub==='lang'){
    q('[data-ui]').forEach(b=>b.onclick=()=>{const l=b.dataset.ui;if(l===UIL)return;if(!EN_READY){toast(T('soonT'));return}q('[data-ui]').forEach(x=>x.setAttribute('aria-pressed',x===b));setUiLang(l)});
    q('[data-lang]').forEach(b=>b.onclick=()=>{S.lang=b.dataset.lang;save();q('[data-lang]').forEach(x=>x.setAttribute('aria-pressed',x===b))});return}
  if(sub==='account'){
    $('sPw').onclick=()=>accountSheet('newpass');
    $('swRem').onchange=e=>{A.setRemember&&A.setRemember(e.target.checked);toast(e.target.checked?T('rem.onT'):T('rem.offT'))};return}
  if(sub==='privacy'){
    const pvn=on=>$('pvn').textContent=on?T('priv.on'):T('priv.off');pvn(p.is_private);
    const sw=$('swPriv');sw.onchange=async()=>{const on=sw.checked;pvn(on);sw.disabled=true;
      if(!on&&!confirm(T('priv.confirm'))){sw.checked=true;pvn(true);sw.disabled=false;return}
      try{PROF=await SA().updateProfile({is_private:on});mePage.c=null;toast(on?T('priv.onT'):T('priv.offT'))}catch(e){sw.checked=!on;pvn(!on);toast(T('saveFail'))}sw.disabled=false};
    $('sBlk').onclick=()=>blocksSheet();
    SA().rpc('my_blocks').then(l=>{const n=$('blkN');if(n&&l&&l.length)n.textContent=num(l.length)}).catch(()=>{});
    v.querySelectorAll('.seg button').forEach(b=>{const a=[...b.attributes].find(x=>x.name.startsWith('data-pv-'));if(!a)return;const k=a.name.slice(8),val=a.value;
      b.onclick=async()=>{const grpB=v.querySelectorAll(`[data-pv-${k}]`),was=PROF[k];grpB.forEach(x=>x.setAttribute('aria-pressed',x===b));
        try{PROF=await SA().updateProfile({[k]:val});toast(T('saved'))}catch(e){grpB.forEach(x=>x.setAttribute('aria-pressed',x.getAttribute('data-pv-'+k)===(was||'everyone')));toast(T('saveFail'))}}})}}
function likesSheet(){openSheet(shHead(T('interests'))+`<p class="sub" style="margin-top:0">اختار اللي يشدّك، ونرشّح لك على أساسه.</p><div class="chips">${[...MOODS,...CATS.map(c=>c[0])].map(x=>`<button class="chip" data-like="${x}" aria-pressed="${S.likes.includes(x)}">${CATBY[x]?CATBY[x][1]:DL('mood',x)}</button>`).join('')}</div><button class="btn acc wide" data-close style="margin-top:16px">تم</button>`);
  $('sheetIn').querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>{const x=b.dataset.like;S.likes.includes(x)?S.likes=S.likes.filter(y=>y!==x):S.likes.push(x);save();b.setAttribute('aria-pressed',S.likes.includes(x));const rv=document.querySelector('#sLikes .row-v');if(rv)rv.textContent=S.likes.length?T('picked',num(S.likes.length)):T('none')})}

/* ---------- reader page: #u-username ---------- */
const UCACHE={};RESETS.push(()=>{for(const k in UCACHE)delete UCACHE[k];for(const k in SHT)delete SHT[k];mePage.c=mePage.r=mePage.d=null;mePage.at=0});function ucache(list){(list||[]).forEach(x=>{if(x&&x.username)UCACHE[x.username]=x})}
async function userPage(u){const v=$('view');u=String(u||'').toLowerCase();const k=UCACHE[u];
  v.innerHTML=`<section class="scr up">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>'})}${k?`<div class="up-h">${avatarHTML(k,'xl')}<div class="up-n"><h1>${nameHTML(k)}</h1><span dir="ltr">@${esc(k.username)}</span></div></div>`:''}<div class="up-load"><i></i></div></section>`;
  if(!SA()){addEventListener('bookly-auth-ready',()=>{if(route.cur==='u')userPage(u)},{once:true});return}
  const who=ACC&&ACC.id;let p=null;try{p=await SA().rpc('profile_page',{p_username:u})}catch(e){try{p=await SA().rpc('get_profile',{p_username:u})}catch(x){}}
  if(route.cur!=='u'||location.hash.toLowerCase()!=='#u-'+u||(ACC&&ACC.id)!==who)return;
  if(!p){v.innerHTML=`<section class="scr">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>'})}<div class="empty"><b>ما لقينا هذا القارئ</b><span>يمكن غيّر يوزره.</span><a href="#home">الرئيسية</a></div></section>`;return}
  if(p.me&&PROF)PROF={...PROF,username:p.username,display_name:p.display_name,avatar_url:p.avatar_url,bio:p.bio,is_private:p.is_private,is_pro:p.is_pro,top4:p.top4};
  let diary=p.diary||[];if(!p.diary&&p.can_view){try{diary=await SA().diary(p.id)}catch(e){}}
  if(route.cur!=='u')return;UCACHE[p.username]=p;
  const name=p.display_name||p.username,c=p.counts||{};
  const dm=!p.me&&ACC&&p.can_message==='ok'?`<a class="btn" href="#dm-${esc(p.username)}">${MSG} راسله</a>`:'',more=!p.me&&ACC?`<button class="btn sq" id="upMore" aria-label="خيارات">${DOTS}</button>`:'';
  const act=p.me?`<button class="btn" id="upEdit">عدّل صفحتي</button><button class="btn" id="upShare">شارك صفحتك</button>`
    :p.i_blocked?`<button class="btn" id="upUnblock">فك الحظر</button>`
    :!ACC?`<button class="btn acc" id="upFollow">تابِع</button>`
    :p.follow==='accepted'?`<button class="btn" id="upFollow">تتابعه ✓</button>`:p.follow==='pending'?`<button class="btn" id="upFollow">أرسلت طلب</button>`
    :`<button class="btn acc" id="upFollow">${p.follows_me?'تابِعه بالمقابل':'تابِع'}</button>`;
  v.innerHTML=`<section class="scr up">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(p.username)+'</bdi>'})}
   ${profHead(p,{own:p.me,tag:p.follows_me&&!p.me?'<em>يتابعك</em>':''})}
   ${p.bio?`<p class="up-bio">${esc(p.bio)}</p>`:''}
   <div class="up-st"><button data-ul="followers"><b>${c.followers==null?'—':num(c.followers)}</b> متابِع</button><button data-ul="following"><b>${c.following==null?'—':num(c.following)}</b> يتابع</button><button data-ul="diary"><b>${num(c.reviews||0)}</b> مراجعة</button></div>
   <div class="up-act">${act}${p.i_blocked?'':dm}${more}</div>
   ${p.i_blocked?`<p class="up-note">حظرت هذا الحساب: ما يقدر يتابعك ولا يراسلك.</p>`:''}
   ${p.me&&p.is_private?`<p class="up-note">${LOCK} حسابك خاص: يومياتك وريفيوهاتك يشوفها بس اللي توافق عليهم.</p>`:''}
   ${p.can_view?`
    <div class="shelves">${shelvesHTML(p,shTab(p))}</div>
    <div class="sec" id="diary"><h2>مراجعاته وتقييماته</h2></div>
    ${diaryHTML(diary,p.me,'#reviews-'+encodeURIComponent(p.username))}`
   :`<div class="up-lock">${LOCK}<b>هذا الحساب خاص</b><span>${p.follow==='pending'?'أرسلت طلب متابعة. إذا وافق تشوف يومياته وريفيوهاته.':'تابِعه، وإذا وافق تشوف يومياته وريفيوهاته.'}</span></div>`}
  </section>`;
  if(p.can_view)wireShelves(v,p);if(p.me)coverWire(()=>{delete UCACHE[u];userPage(u)});
  {const pa=v.querySelector('.ph-avb');if(pa)pa.onclick=()=>avatarView(p,p.me,()=>{delete UCACHE[u];if(route.cur==='u')userPage(u)})}
  v.querySelectorAll('[data-ul]').forEach(b=>b.onclick=()=>{const k=b.dataset.ul;if(k==='diary'){const d=$('diary');d&&d.scrollIntoView({behavior:'smooth'});return}
    if(!p.can_view){toast('الحساب خاص');return}if(p[k+'_hidden']){toast('صاحب الحساب مخفي القائمة');return}followListSheet(p,k)});
  const um=$('upMore');if(um)um.onclick=()=>userMenu(p.username,p.i_blocked,()=>{UCACHE&&delete UCACHE[u];userPage(u)},p.follows_me&&!p.i_blocked?p.id:null);
  const ub=$('upUnblock');if(ub)ub.onclick=()=>userMenu(p.username,true,()=>userPage(u));
  if(p.me){$('upEdit').onclick=()=>{location.hash='#edit'};$('upShare').onclick=()=>shareUrl(location.origin+'/#u-'+p.username,'صفحتي في Booksle');
}
  const fb=$('upFollow');if(fb)fb.onclick=async()=>{if(!ACC){accountSheet('signin');return}if(!needUser(()=>userPage(u)))return;fb.disabled=true;
    try{if(p.follow){if(p.follow==='accepted'&&!confirm('تلغي متابعة @'+p.username+'؟')){fb.disabled=false;return}await SA().unfollow(p.id);toast(p.follow==='pending'?'سحبت الطلب':'ألغيت المتابعة')}
      else{const st=await SA().follow(p.id);toast(st==='pending'?'أرسلنا طلب المتابعة':'صرت تتابعه')}}catch(e){toast('ما قدرنا، جرّب مرة ثانية')}userPage(u)}}
function shareUrl(url,title){if(navigator.share)navigator.share({title,url}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(url);toast('نسخنا الرابط')}}

async function followListSheet(p,kind){openSheet(shHead(kind==='followers'?'المتابِعون':'يتابع')+'<div class="up-load"><i></i></div>');
  let list=[];try{list=await SA().rpc('follow_list',{p_username:p.username,p_kind:kind})}catch(e){}ucache(list);
  openSheet(shHead(kind==='followers'?'المتابِعون':'يتابع')+(list.length?list.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${nameHTML(x)}</b><small dir="ltr">@${esc(x.username)}</small></span></a>${ACC&&!(PROF&&PROF.username===x.username)?`<a class="linkb" href="#dm-${esc(x.username)}" data-close>${MSG} راسله</a>`:''}</div>`).join(''):'<p class="sub">ما فيه أحد للحين.</p>'));
  $('sheetIn').querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{try{await SA().removeFollower(b.dataset.rm);b.closest('.ul-row').remove();toast('شلناه من متابعينك')}catch(e){toast('ما قدرنا')}})}

async function requestsSheet(){openSheet(shHead('طلبات المتابعة')+'<div class="up-load"><i></i></div>');let list=[];try{list=await SA().rpc('follow_requests')}catch(e){}
  openSheet(shHead('طلبات المتابعة')+(list.length?list.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${nameHTML(x,'قارئ')}</b><small dir="ltr">${x.username?'@'+esc(x.username):''}</small></span></a><span class="ul-act"><button class="btn sm acc" data-ok="${x.id}">وافق</button><button class="btn sm" data-no="${x.id}">لا</button></span></div>`).join(''):'<p class="sub">ما عندك طلبات.</p>'));
  const q=s=>$('sheetIn').querySelectorAll(s);
  q('[data-ok]').forEach(b=>b.onclick=async()=>{try{await SA().acceptFollower(b.dataset.ok);b.closest('.ul-row').remove();toast('وافقت')}catch(e){toast('ما قدرنا')}});
  q('[data-no]').forEach(b=>b.onclick=async()=>{try{await SA().removeFollower(b.dataset.no);b.closest('.ul-row').remove()}catch(e){toast('ما قدرنا')}})}

function findReadersSheet(){openSheet(shHead('ابحث عن قرّاء')+`<input class="search" id="fq" data-live dir="auto" placeholder="@يوزر أو اسم" style="margin:0 0 10px" autocomplete="off"><div id="fr"><p class="sub">اكتب حرفين على الأقل.</p></div>`);
  let t,seq=0;$('fq').oninput=e=>{clearTimeout(t);const q=e.target.value.trim();t=setTimeout(async()=>{const me=++seq;if(q.replace('@','').length<2){$('fr').innerHTML='<p class="sub">اكتب حرفين على الأقل.</p>';return}
    let r=[];try{r=await SA().rpc('search_users',{q})}catch(x){}if(me!==seq)return;ucache(r);
    $('fr').innerHTML=r.length?r.map(x=>`<a class="ul-row" href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${nameHTML(x)}${x.is_private?LOCK:''}</b><small dir="ltr">@${esc(x.username)}</small></span></a>`).join(''):'<p class="sub">ما لقينا أحد بهذا الاسم.</p>'},300)}}

/* ---------- send a book in a chat ---------- */
const BKTOK=/^\[\[book:([A-Za-z0-9_-]{1,64})\]\]$/;
function bookMsg(body){const m=BKTOK.exec(String(body||'').trim());if(!m)return '';const w=W[m[1]];
  if(!w)return `<p dir="auto">📚 كتاب</p>`;const ed=edOf(w);
  return `<a class="bk-msg" href="#book-${esc(m[1])}"><span class="bk-mc">${face(w,ed)}</span><span><b dir="auto">${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small><em>افتح الكتاب</em></span></a>`}
function msgPreview(body){const m=BKTOK.exec(String(body||'').trim());if(!m)return String(body||'');const w=W[m[1]];return '📚 '+(w?edOf(w).t:'كتاب')}
async function shareToChat(id){const w=W[id];if(!w)return;
  if(!ACC){toast('سجّل دخول عشان ترسل الكتاب لأصحابك',{h:'#me',t:'دخول'});return}
  if(!PROF){await loadProfile()}
  if(!PROF||!PROF.username){usernameSheet(()=>shareToChat(id));return}
  openSheet(shHead('أرسله لـ')+`<input class="search" id="scq" data-live dir="auto" placeholder="@يوزر أو اسم" style="margin:0 0 10px" autocomplete="off"><div class="sh-pick" id="scl"><div class="up-load"><i></i></div></div>`);
  const row=x=>`<button data-u="${esc(x.username)}">${avatarHTML(x)}<span><b>${nameHTML(x)}</b><small dir="ltr">@${esc(x.username)}</small></span></button>`;
  let recent=[];try{recent=await SA().rpc('dm_threads')}catch(e){}ucache(recent);
  const show=list=>{const el=$('scl');if(!el)return;el.innerHTML=list.length?list.map(row).join(''):'<p class="sub">ابحث بيوزر صاحبك.</p>';
    el.querySelectorAll('[data-u]').forEach(b=>b.onclick=async()=>{const u=b.dataset.u;b.disabled=true;
      try{await SA().rpc('send_message',{p_username:u,p_body:'[[book:'+id+']]'});closeSheet();toast('انرسل الكتاب',{h:'#dm-'+u,t:'افتح المحادثة'})}
      catch(e){b.disabled=false;const why=String(e&&e.message||'');toast(/blocked|not_allowed|policy|private|follow/.test(why)?'هذا القارئ ما يستقبل رسايل منك':'ما وصل، جرّب مرة ثانية')}})};
  show(recent);
  let t,seq=0;$('scq').oninput=e=>{clearTimeout(t);const q=e.target.value.trim();t=setTimeout(async()=>{const me=++seq;
    if(q.replace('@','').length<2){show(recent);return}let r=[];try{r=await SA().rpc('search_users',{q})}catch(x){}if(me!==seq)return;ucache(r);show(r.filter(x=>x.username&&x.username!==PROF.username))},300)}}

/* ---------- reviews on the book page ---------- */
async function bookSocial(id){const box=$('rvBox');if(!box||!SA())return;
  let stats=null,mine=null;try{[stats,mine]=await Promise.all([SA().rpc('book_stats',{p_work:id}),ACC?SA().myReview(id):null])}catch(e){}
  if(!box.isConnected)return;const s=stats&&Array.isArray(stats.hist)?stats:{count:0,avg:null,hist:[0,0,0,0,0],reviews:0},mx=Math.max(1,...s.hist);
  box.innerHTML=`<div class="rs">${s.count?`<div class="rs-big"><b>${fmtR(Number(s.avg).toFixed(1))}</b>${starsHTML(s.avg)}<small>${num(s.count)} ${s.count===1?'تقييم':'تقييمات'}</small></div>
      <div class="rs-bars">${[5,4,3,2,1].map(k=>`<div><span>${num(k)}</span><i><em style="width:${s.hist[k-1]/mx*100}%"></em></i></div>`).join('')}</div>`
    :'<p class="sub" style="margin:0">ما أحد قيّمه للحين. كن أول واحد.</p>'}</div>
    ${mine?`<div class="rv-mine${canShare(mine)?' can-sh':''}"><b>${mine.body||mine.liked||mine.disliked?'مراجعتك':'تقييمك'}</b>${mine.rating?starsHTML(mine.rating):''}${rvParts(mine)}<small>${mine.status==='pending'?'تنتظر المراجعة قبل ما تنزل':mine.status==='hidden'?'مخفية لين نراجع البلاغات':mine.on_book&&!(PROF&&PROF.is_private)?'في صفحتك وتحت الكتاب':'في صفحتك بس'}</small></div>`:''}
    ${canShare(mine)?`<div class="rv-acts"><button class="btn acc" id="rvSh">${SHARE}شارك تقييمك</button><button class="btn" id="wr">عدّل مراجعتك</button></div>`:`<button class="btn acc wide" id="wr">${mine?'عدّل مراجعتك':'قيّمه واكتب مراجعتك'}</button>`}
    ${s.reviews?`<button class="btn wide" id="showRv" style="margin-top:8px">شوف المراجعات (${num(s.reviews)})</button><div id="rvList"></div>`:''}`;
  $('wr').onclick=()=>reviewSheet(id,null,mine);
  /* tapping your own review (or «شارك») opens the share card */
  const mb=box.querySelector('.rv-mine.can-sh');if(mb)mb.onclick=()=>shareReview(id,mine);const shb=$('rvSh');if(shb)shb.onclick=()=>shareReview(id,mine);
  /* «شوف المراجعات» stays where it is: while they load it shows it's busy, then the list opens under it in one go
     (it used to vanish, a spinner came, then the list: the page grew twice). After that it hides and shows them. */
  const sb=$('showRv');if(sb)sb.onclick=async()=>{const l=$('rvList');if(!l)return;
    if(sb.dataset.open){const o=l.hidden;l.hidden=!o;sb.textContent=o?'اخفِ المراجعات':sb.dataset.lbl;return}
    if(sb.getAttribute('aria-busy'))return;sb.dataset.lbl=sb.textContent;sb.setAttribute('aria-busy','true');
    await reviewList(id,0);if(!sb.isConnected)return;sb.removeAttribute('aria-busy');sb.dataset.open=1;sb.textContent='اخفِ المراجعات'}}
async function reviewList(id,off){const el=$('rvList');if(!el)return;
  let list=[];try{list=await SA().rpc('book_reviews',{p_work:id,p_limit:15,p_offset:off})}catch(e){}if(!el.isConnected)return;{const m=$('rvMore');if(m)m.remove()}   // the old «المزيد» goes in the same frame the new reviews come
  el.insertAdjacentHTML('beforeend',list.map(r=>`<article class="rvw" data-id="${r.id}">
    <header><a href="#u-${esc(r.username)}">${avatarHTML(r)}<span><b>${nameHTML(r)}</b><small dir="ltr">@${esc(r.username)}</small></span></a>${r.rating?starsHTML(r.rating):''}</header>
    ${r.spoiler?`<button class="rvw-sp">فيه حرق للأحداث. اضغط عشان تقرأه</button><div class="rvw-b" hidden>${rvParts(r,1)}</div>`:`<div class="rvw-b">${rvParts(r,1)}</div>`}
    <footer><button class="rvw-like" aria-pressed="${!!r.liked_by_me}" ${r.mine?'disabled':''}>${HEART}<span>${r.likes?num(r.likes):''}</span></button><small>${dShort(r.read_on||r.created_at)}</small>${r.mine?'':`<button class="rvw-more" aria-label="بلّغ">${DOTS}</button>`}</footer></article>`).join(''));
  if(list.length===15)el.insertAdjacentHTML('beforeend',`<button class="btn wide" id="rvMore">المزيد</button>`);
  const more=$('rvMore');if(more)more.onclick=async()=>{if(more.getAttribute('aria-busy'))return;more.setAttribute('aria-busy','true');await reviewList(id,off+15);more.remove()};
  if(!el.dataset.w){el.dataset.w=1;el.onclick=async e=>{const art=e.target.closest('.rvw');if(!art)return;const rid=art.dataset.id;
    if(e.target.closest('.rvw-sp')){const b=e.target.closest('.rvw-sp');b.nextElementSibling.hidden=false;b.remove();return}
    const lk=e.target.closest('.rvw-like');if(lk){if(!ACC){accountSheet('signin');return}if(!needUser())return;const on=lk.getAttribute('aria-pressed')!=='true',sp=lk.querySelector('span'),n=(+(sp.dataset.n||0))||parseInt(String(sp.textContent).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)))||0;
      lk.setAttribute('aria-pressed',on);const nn=Math.max(0,n+(on?1:-1));sp.dataset.n=nn;sp.textContent=nn?num(nn):'';try{await SA().like(rid,on)}catch(x){lk.setAttribute('aria-pressed',!on);sp.dataset.n=n;sp.textContent=n?num(n):'';toast('ما قدرنا')}return}
    if(e.target.closest('.rvw-more'))reportSheet(rid)}}}
document.addEventListener('click',async e=>{const lk=e.target.closest&&e.target.closest('.rq-lk');if(!lk)return;e.preventDefault();e.stopPropagation();
  if(!ACC){accountSheet('signin');return}if(!needUser())return;const on=lk.getAttribute('aria-pressed')!=='true',sp=lk.querySelector('span'),n=+sp.dataset.n||0,nn=Math.max(0,n+(on?1:-1));
  const show=k=>{sp.dataset.n=k;sp.textContent=k?num(k):''};lk.setAttribute('aria-pressed',on);show(nn);if(on)popOnce(lk);
  try{await SA().like(lk.dataset.lk,on)}catch(x){lk.setAttribute('aria-pressed',!on);show(n);toast('ما قدرنا')}});
function reportSheet(rid){if(!ACC){accountSheet('signin');return}
  openSheet(shHead('بلّغ عن المراجعة')+`<p class="sub" style="margin-top:0">نراجع كل بلاغ، وإذا وصلت ٣ بلاغات نخفيها لين نراجعها.</p>${['كلام مسيء','سبام أو دعاية','حرق للأحداث','ما لها علاقة بالكتاب'].map(x=>`<button class="opt" data-rs="${x}"><span><b>${x}</b></span></button>`).join('')}`);
  $('sheetIn').querySelectorAll('[data-rs]').forEach(b=>b.onclick=async()=>{try{await SA().report(rid,b.dataset.rs);closeSheet();toast('وصلنا بلاغك، شكرًا')}catch(e){toast('ما قدرنا')}})}

/* ---------- share your review as a story picture (client/share.js, loaded on first use) ---------- */
const canShare=r=>!!(r&&r.rating&&r.status!=='pending'&&r.status!=='hidden');
function loadShare(){if(window.BooklyShare)return Promise.resolve();return loadShare.p||(loadShare.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/share'+(UIL==='en'?'.en':'')+'.js?v='+((window.BOOKLY_V||{})[UIL==='en'?'share.en':'share']||'1');s.async=true;s.onload=ok;s.onerror=()=>{loadShare.p=null;no()};document.head.appendChild(s)}))}
/* a cover a share picture can draw: ours are same-origin, anyone else's goes through /api/cover */
const shareCover=(id,ed)=>ed.img?(ed.img.startsWith('/')?ed.img:'/api/cover?id='+encodeURIComponent(id)+'&l='+ed.lang):null;
const daysAr=n=>EN?(n===1?'1 day':num(n)+' days'):n===1?'يوم واحد':n===2?'يومين':n<=10?num(n)+' أيام':num(n)+' يوم';
async function shareReview(id,mine){const w=W[id];if(!w||!canShare(mine))return;const ed=edOf(w),l=L(id),p=PROF||{};
  const fin=mine.read_on||l.fin||'',dt=s=>{const x=new Date(s);return s&&!isNaN(x)?x:null},f=dt(fin),st=dt(l.start);
  const dates=[];if(f&&st&&st<=f)dates.push({label:'بدأ',value:dShort(l.start)},{label:'خلّص',value:dShort(fin)},{label:'المدة',value:daysAr(Math.max(1,Math.round((f-st)/864e5)))});else if(f)dates.push({label:'خلّص',value:dShort(fin)});
  /* the ticket number: this book's place among the books you've finished, by finish date */
  const done=Object.entries(S.lib).filter(([k,v])=>v.st==='read'&&W[k]&&!W[k].custom).map(([k,v])=>[k,(k===id?fin:v.fin)||'9999']).sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);
  const ix=done.findIndex(x=>x[0]===id),no=ix>=0?ix+1:done.length+1;
  const sub=(w.s||[])[0],yr=typeof w.y==='number'?num(w.y):/^\d{3,4}$/.test(String(w.y||''))?num(+w.y):'';
  const name=p.display_name||'',un=p.username||'';
  const img=shareCover(id,ed);
  const data={slug:id,title:ed.t,author:aName(w,ed.lang==='en'?'en':'ar'),rating:+mine.rating||0,body:mine.spoiler?'':(mine.body||'').trim(),
    liked:(mine.liked||'').trim(),disliked:(mine.disliked||'').trim(),forWhom:(mine.for_whom||'').trim(),readOn:fin,
    dateLine:f?'خلّص الكتاب · '+MON[f.getMonth()]+' '+num(f.getFullYear()):'',dates,ticketNo:'تذكرة قراءة رقم '+num(no),
    kicker:[sub?sub.split(':').slice(1).join(':'):'',yr].filter(Boolean).join(' · '),
    name,username:un,avatar:p.avatar_url||null,initial:((name||un||'?')[0]||'?').toUpperCase(),cover:img,
    spoilerNote:mine.spoiler&&mine.body?'نص مراجعتك فيه حرق، فما حطيناه في الكرت.':''};
  try{await loadShare();await window.BooklyShare.open(data,{openSheet,shHead,toast,closeSheet})}catch(e){toast('ما قدرنا نفتح المشاركة، جرّب مرة ثانية')}}

/* ---------- write / edit a review: stars, then the reader's own experience, never the plot ---------- */
function reviewSheet(id,preRating,mine,msg,draft){if(!needUser(()=>reviewSheet(id,preRating,mine)))return;const w=W[id],ed=edOf(w),l=L(id),priv=PROF&&PROF.is_private;
  const d=draft||{rating:preRating??(mine&&mine.rating!=null?+mine.rating:(l.r||0)),body:mine?mine.body||'':(l.rev||''),liked:(mine&&mine.liked)||'',disliked:(mine&&mine.disliked)||'',forWhom:(mine&&mine.for_whom)||'',onBook:mine?mine.on_book:true,date:(mine&&mine.read_on)||l.fin||today(),spoiler:!!(mine&&mine.spoiler)};
  openSheet(shHead(mine?'عدّل مراجعتك':'قيّمه واكتب مراجعتك')+`<div class="rvs-bk"><span class="lk-cov">${face(w,ed)}</span><span><b>${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small></span></div>
    <form id="rf"><div class="rvs-stars" id="rst" role="slider" aria-label="تقييمك" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${d.rating}">${[1,2,3,4,5].map(i=>`<button type="button" data-s="${i}">★</button>`).join('')}<span id="rsv"></span></div>
    <p class="rvs-rule">${SPARK}<span>احكِ تجربتك براحتك. إذا تكشف أحداث أو النهاية، فعّل «فيها حرق» تحت.</span></p>
    <label class="field"><span>انطباعك بعد ما خلّصته</span><textarea id="rb" rows="4" maxlength="4000" placeholder="وش تركه فيك الكتاب؟ (اختياري)">${esc(d.body)}</textarea></label>
    <label class="field"><span>وش عجبك؟</span><textarea id="rl" rows="2" maxlength="1000" placeholder="اختياري">${esc(d.liked)}</textarea></label>
    <label class="field"><span>وش ما عجبك؟</span><textarea id="rd" rows="2" maxlength="1000" placeholder="اختياري">${esc(d.disliked)}</textarea></label>
    <label class="field"><span>لمين تنصح فيه؟</span><input id="rw" maxlength="300" value="${esc(d.forWhom)}" placeholder="مثلًا: لمن يحب الروايات السياسية (اختياري)"></label>
    <label class="row solo sw-row rvs-sp"><span class="row-t">فيها حرق<small>تنخفي مراجعتك، واللي يبي يقراها يضغط عليها</small></span><input type="checkbox" class="sw" id="rsp" aria-label="فيها حرق" ${d.spoiler?'checked':''}></label>
    <div class="set-h">وين تنشر</div>
    <div class="seg" role="group"><button type="button" data-ob="0" aria-pressed="${!d.onBook}">صفحتي بس</button><button type="button" data-ob="1" aria-pressed="${d.onBook}" ${priv?'disabled':''}>صفحتي وتحت الكتاب</button></div>
    <p class="sub">${priv?LOCK+' حسابك خاص: مراجعتك يشوفها متابعينك بس، وما تطلع تحت الكتاب. تقييمك يدخل في متوسط الكتاب بدون اسمك.':'تقييمك يدخل في متوسط الكتاب في الحالتين.'}</p>
    <label class="field"><span>قرأته في</span><input type="date" id="rdt" value="${esc(d.date)}" max="${today()}"></label>
    ${authMsg(msg)}
    <button class="btn acc wide" id="rsb">انشر</button>${mine?'<button type="button" class="btn ghost-danger wide" id="rdel" style="margin-top:8px">احذف من يومياتي</button>':''}</form>`);
  let rating=+d.rating||0,onBook=priv?false:d.onBook;
  const paint=()=>{$('rst').querySelectorAll('[data-s]').forEach(b=>{const i=+b.dataset.s;b.className=rating>=i?'on':rating>=i-.5?'half':''});$('rsv').textContent=rating?fmtR(rating)+' من ٥':'اضغط على النجوم';$('rst').setAttribute('aria-valuenow',rating)};paint();
  $('rst').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;const r=b.getBoundingClientRect(),i=+b.dataset.s,firstHalf=getComputedStyle(b).direction==='rtl'?e.clientX>r.left+r.width/2:e.clientX<r.left+r.width/2;
    const v=Math.max(1,firstHalf?i-.5:i);rating=rating===v?0:v;paint()};
  $('rst').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rating=Math.max(1,Math.min(5,(rating||1)+(e.key==='ArrowLeft'?.5:-.5)));paint()}};
  $('sheetIn').querySelectorAll('[data-ob]').forEach(b=>b.onclick=()=>{if(b.disabled)return;onBook=b.dataset.ob==='1';$('sheetIn').querySelectorAll('[data-ob]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  const del=$('rdel');if(del)del.onclick=async()=>{if(!confirm('تحذف هذا من يومياتك؟'))return;try{await SA().deleteReview(mine.id);closeSheet();toast('حذفناه');bookPage(id)}catch(e){toast('ما قدرنا نحذفه')}};
  const cur=()=>({rating,body:$('rb').value.trim(),liked:$('rl').value.trim(),disliked:$('rd').value.trim(),forWhom:$('rw').value.trim(),onBook,date:$('rdt').value||today(),spoiler:$('rsp').checked});
  const submit=async()=>{const c=cur();if(!rating)return reviewSheet(id,null,mine,'اختار عدد النجوم أول.',c);
    const words=c.body||c.liked||c.disliked||c.forWhom;busyBtn('rsb',words?'نراجع وننشر…':'نحفظ…');
    try{const tk=await SA().token();const r=await fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},
        body:JSON.stringify({work_id:id,rating,body:c.body,liked:c.liked,disliked:c.disliked,for_whom:c.forWhom,on_book:onBook,read_on:c.date,spoiler:c.spoiler})});
      const j=await r.json().catch(()=>({}));
      if(r.status===409)return usernameSheet(()=>reviewSheet(id,null,mine,null,c));
      if(r.status===429)return reviewSheet(id,null,mine,'كثرت المحاولات، جرّب بعد شوي.',c);
      if(!r.ok)return reviewSheet(id,null,mine,'ما قدرنا ننشرها الحين. جرّب بعد شوي.',c);
      setL(id,{st:'read',r:Math.max(1,Math.round(rating*2)/2),fin:c.date,ed:L(id).ed||ed.lang,rev:null});
      closeSheet();toast(j.pending?'وصلت مراجعتك، وبتنزل بعد ما نراجعها':'نشرناها في يومياتك');bookPage(id);
      if(!j.pending)setTimeout(()=>shareReview(id,{rating,body:c.body,liked:c.liked,disliked:c.disliked,for_whom:c.forWhom,read_on:c.date,spoiler:c.spoiler,status:'published'}),450)}
    catch(x){reviewSheet(id,null,mine,'ما قدرنا ننشرها. تأكد من الاتصال.',c)}};
  $('rf').onsubmit=e=>{e.preventDefault();submit()}}

/* ---------- add a review from anywhere: find the book first ---------- */
function bookPickSheet(){if(!ACC){accountSheet('signin');return}if(!needUser(()=>bookPickSheet()))return;
  openSheet(shHead('اكتب مراجعة')+`<p class="sub" style="margin-top:0">المراجعات تكون عن كتاب قرأته. دوّر عليه:</p><input class="search" id="bpq" dir="auto" placeholder="عنوان الكتاب أو الكاتب" autocomplete="off" style="margin:0 0 8px"><div id="bpl"></div>
    <button class="req-l" id="bpr">ما لقيت الكتاب؟ <b>اطلب نضيفه</b></button>`);
  const mine=Object.keys(S.lib).filter(id=>W[id]&&!W[id].custom&&L(id).st==='read');
  const list=q=>{const n=norm(q);const ws=(n.length<2?mine.map(id=>W[id]):catalog().filter(w=>!w.custom&&norm(Object.values(w.eds).map(x=>x.t).join(' ')+' '+aName(w,'ar')+' '+aName(w,'en')).includes(n))).slice(0,20);
    $('bpl').innerHTML=(n.length<2&&ws.length?'<div class="set-h" style="margin-top:4px">من اللي قرأتها</div>':'')+(ws.map(w=>`<button type="button" class="lk-row" data-w="${w.id}"><span class="lk-cov">${face(w,edOf(w))}</span><span><b>${esc(edOf(w).t)}</b><small>${esc(aName(w,'ar'))}</small></span></button>`).join('')||(n.length<2?'':'<p class="sub">ما لقيناه في Booksle.</p>'))};
  list('');$('bpq').oninput=e=>list(e.target.value.trim());
  $('bpl').onclick=e=>{const b=e.target.closest('[data-w]');if(b)reviewSheet(b.dataset.w)};
  $('bpr').onclick=()=>requestSheet($('bpq').value.trim())}

/* ---------- a cover for an edition the catalogue has none for ----------
   The reader photographs it (the same camera and cut as a requested book's cover); it shows for them at once and
   waits for an admin before it becomes the edition's cover for everyone. Only editions without a cover (cvSugHTML). */
async function loadMyCovers(){if(!ACC||!SA()||!SA().myCovers)return;const me=ACC.id;let rows;try{rows=await SA().myCovers()}catch(e){return}
  if(!ACC||ACC.id!==me)return;const was=JSON.stringify(MYCV);MYCV={};rows.forEach(r=>{MYCV[r.id+':'+r.l]={u:r.u,st:r.st}});cvSave();
  if(JSON.stringify(MYCV)!==was)rmRefresh()}
function coverSuggest(id,lang){const w=W[id];if(!w)return;
  if(!ACC||!SA()||!SA().suggestCover){toast('سجّل دخول عشان تضيف غلاف');accountSheet('signin');return}
  if(w.custom){if(!SA().uploadOwnCover){toast('ما قدرنا نحفظ الصورة. تأكد من النت وجرّب مرة ثانية.');return}
    const done=async img=>{const b=await shrinkCover(img);if(!b||b.size>2e6){toast('ما قدرنا نقرأ الصورة، جرّب ثانية');closeSheet();return}
      let u;try{u=await SA().uploadOwnCover(id,b)}catch(e){toast('ما قدرنا نحفظ الصورة. تأكد من النت وجرّب مرة ثانية.');closeSheet();return}
      if(S.custom[id]){S.custom[id].img=u;build();save()}closeSheet();toast('حطّينا الغلاف');rmRefresh()};
    const back=m=>{if(m){coverSuggest.noCam=1;toast(m)}closeSheet()};
    if(coverSuggest.noCam)ccPick(f=>coverCropSheet(f,done,back));else coverCam(done,back);return}
  const k=id+':'+lang,mine=myCv(id,lang);
  const shoot=()=>{
    const done=async img=>{const b=await shrinkCover(img);if(!b||b.size>2e6){toast('ما قدرنا نقرأ الصورة، جرّب ثانية');closeSheet();return}
      let u;try{u=await SA().suggestCover(id,lang,b)}catch(e){toast(/has_cover/.test(e&&e.message||'')?'هالنسخة صار لها غلاف':'ما قدرنا نحفظ الصورة. تأكد من النت وجرّب مرة ثانية.');closeSheet();rmRefresh();return}
      MYCV[k]={u,st:'pending'};cvSave();closeSheet();toast('حطّينا الغلاف لك، ووصلنا للمراجعة');rmRefresh()};
    /* the camera first; once it failed on this visit the button opens the photo library */
    const back=m=>{if(m){coverSuggest.noCam=1;toast(m)}closeSheet()};
    if(coverSuggest.noCam)ccPick(f=>coverCropSheet(f,done,back));else coverCam(done,back)};
  if(!mine)return shoot();
  openSheet(shHead('صورة الغلاف')+`<p class="sub">${mine.st==='approved'?'اعتمدناها، وصارت غلاف هالنسخة للكل.':mine.st==='rejected'?'ما اعتمدناها للكل، وتطلع لك أنت بس.':'تطلع لك أنت، ونعتمدها للكل بعد المراجعة.'}</p>
    <button class="btn acc wide" id="cvNew">${CAM}صوّر من جديد</button>${mine.st==='approved'?'':'<button class="btn wide ghost-danger" id="cvDel" style="margin-top:10px">شيل صورتي</button>'}`);
  $('cvNew').onclick=shoot;const d=$('cvDel');
  if(d)d.onclick=async()=>{d.disabled=true;try{await SA().unsuggestCover(id,lang)}catch(e){d.disabled=false;toast('ما قدرنا. تأكد من النت وجرّب مرة ثانية.');return}
    delete MYCV[k];cvSave();closeSheet();toast('شلنا صورتك');rmRefresh()}}

/* ---------- a book the reader added themselves also comes to us ----------
   It is theirs at once (S.custom), and a request goes out with it so we can review it. If we add it to the catalogue,
   their own copy becomes the catalogue's book: status, rating, notes, lists and their cover photo move over.
   Only books added through the forms are sent (ask), never a whole imported library; five requests a day, twenty for a Pro reader (the server's limit). */
let reqBusy=false;
async function reqMove(cid,w){const c=S.custom[cid],old=S.lib[cid]||{},lang=w.eds[c.lang]?c.lang:Object.keys(w.eds)[0],ed=w.eds[lang],cur=S.lib[w.id]||{};
  S.lib[w.id]={...old,...cur,ed:cur.ed||lang};if(S.gone)delete S.gone[w.id];
  S.lists.forEach(l=>{l.ws=[...new Set(l.ws.map(x=>x===cid?w.id:x))]});
  /* their own photo of the cover follows them, and goes to review as this edition's cover */
  const m=/\/cover-suggestions\/([\w-]+\/[\w-]+\.jpg)$/.exec(c.img||'');
  if(m&&!ed.img&&SA().suggestCoverPath){try{await SA().suggestCoverPath(w.id,lang,m[1]);MYCV[w.id+':'+lang]={u:c.img,st:'pending'};cvSave()}catch(e){}}
  delete S.custom[cid];delete S.lib[cid];(S.gone=S.gone||{})[cid]=Date.now();return w}
/* also when the reader comes back to the app, and right after an admin approves a request on this device */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reqSync()});
async function reqSync(){if(reqBusy||!ACC||!SA()||!PROF||!PROF.username||!SA().requestBook||!SA().myRequests)return;reqBusy=true;const me=ACC.id,same=()=>ACC&&ACC.id===me;
  try{let ch=false;
    for(const[id,c]of Object.entries(S.custom)){if(!c.ask||c.rq||c.pending||!S.lib[id])continue;
      let cover=null;if(/\/cover-suggestions\/[\w-]+\/own-[\w-]+\.jpg$/.test(c.img||'')){try{const r=await fetch(c.img);if(r.ok){const b=await r.blob();if(b.size<3e6)cover=b}}catch(e){}}
      let rid=null;try{rid=await SA().requestBook({title:c.t,author:c.a,isbn:c.isbn,note:'أضافه القارئ لمكتبته',cover})}catch(e){if(/too_many/.test(e&&e.message||''))break;continue}
      if(!same())return;if(S.custom[id]){delete S.custom[id].ask;if(rid)S.custom[id].rq=rid;ch=true}}
    const linked=Object.entries(S.custom).filter(([,c])=>c.rq&&!c.rj);let moved=null;
    if(linked.length){let list=null;try{list=await SA().myRequests()}catch(e){}if(!same())return;
      for(const[id,c]of list?linked:[]){const r=list.find(x=>x.id===c.rq);if(!r||!S.custom[id])continue;
        if(r.status==='rejected'){S.custom[id].rj=1;ch=true;continue}
        if(r.status!=='approved'||!r.work_id)continue;if(!(await catAdd(r.work_id))||!same()||!S.custom[id])continue;const w=W[r.work_id];   /* the book joined after this page loaded: take it in now */
        const here=location.hash==='#book-'+id;moved=await reqMove(id,w);ch=true;if(!same())return;if(here)location.hash='#book-'+w.id}}
    if(ch){build();save();rmRefresh()}
    if(moved)toast('«'+edOf(moved).t+'» انضاف لـBooksle، ونقلنا كتابك له')
  }finally{reqBusy=false}}

/* ---------- ask for a book that isn't in the catalogue (a person checks it before it goes in) ---------- */
/* request a book: title required; author, ISBN (typed or scanned), a cover photo and a note are optional */
async function shrinkCover(file){try{const bm=await createImageBitmap(file),k=Math.min(1,1200/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);
  c.getContext('2d').drawImage(bm,0,0,c.width,c.height);bm.close&&bm.close();return await new Promise(r=>c.toBlob(r,'image/jpeg',.85))}catch(e){return null}}
/* ---------- a photo of a book → the cover alone ----------
   The cover's corners are found off the page's main thread, in a module Web Worker (client/ccw.js: Scanic's neural
   and classic detectors; how and why are there). The camera (coverCam) shows the frame live and takes the picture
   when it holds still; a photo from the library goes straight to coverCropSheet. There the reader drags the corners
   if needed, the cover is flattened (perspective, Scanic's extractDocument, once), and coverResultSheet shows it with
   a light fix for light and sharpness (enhanceCover, on by default, can be turned off), then it goes through
   shrinkCover and up. Corners are in image pixels: left/top here are image coordinates, not page direction. */
let SCANIC=null;const scanic=()=>SCANIC||(SCANIC=import('/vendor/scanic-1.8.0/scanic.js').catch(e=>{SCANIC=null;throw e}));
const CC_K=['topLeft','topRight','bottomRight','bottomLeft'];
const ccMap=(c,f)=>Object.fromEntries(CC_K.map(k=>[k,f(c[k])]));
/* the finder: the worker, or (a browser that can't start it) the same module on the page */
let CCW=null,CCW_N=0;const CCW_P=new Map();
const ccUrl=()=>'/ccw.js?v='+((window.BOOKLY_V||{}).ccw||'1');
function ccWorker(){if(CCW!==null)return CCW;
  try{CCW=new Worker(ccUrl(),{type:'module'});
    CCW.onmessage=e=>{const p=CCW_P.get(e.data&&e.data.id);if(p){CCW_P.delete(e.data.id);p({corners:e.data.corners,dark:!!e.data.dark})}};
    CCW.onerror=()=>{CCW=false;const ps=[...CCW_P.values()];CCW_P.clear();ps.forEach(p=>p(null))}}
  catch(e){CCW=false}return CCW}
async function ccFind(src,live,spine,region){/* src: a canvas or the <video>; live frames are sent at 480px; spine: the full photo of a spine; region: corners the reader aimed at (the finder only moves them onto the nearest edges) */
  const w=src.videoWidth||src.width,h=src.videoHeight||src.height,k=live?Math.min(1,480/Math.max(w,h)):1;
  const bmp=await createImageBitmap(src,k<1?{resizeWidth:Math.round(w*k),resizeHeight:Math.round(h*k)}:{}).catch(()=>null);if(!bmp)return {corners:null,dark:false};
  const sx=bmp.width/w,back=r=>r&&r.corners?{corners:ccMap(r.corners,p=>({x:p.x/sx,y:p.y/sx})),dark:false}:{corners:null,dark:!!(r&&r.dark)};
  const wk=ccWorker();
  if(wk){const r=await new Promise(res=>{const id=++CCW_N;CCW_P.set(id,res);wk.postMessage({id,bmp,live,spine:!!spine,region:region||null},[bmp])});if(r)return back(r)}
  try{const m=await import(ccUrl());return back(region?{corners:m.refine(bmp,ccMap(region,p=>({x:p.x*sx,y:p.y*sx})))}:await m.find(bmp,live,!!spine))}catch(e){return {corners:null,dark:false}}finally{try{bmp.close()}catch(e){}}}
const ccPick=then=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(i);
  i.onchange=()=>{const f=i.files&&i.files[0];i.remove();if(f)then(f)};i.click()};

/* the live camera: the frame follows the cover; still for about a second (or the shutter) takes the picture */
/* opt.spine: a book's spine instead of its cover (spineCam): its own words, a tall frame to aim at, and only a long
   thin outline counts as found (a spine is 3 or more times longer than it is wide) */
const ccLong=q=>{const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),h=(d(q.topLeft,q.bottomLeft)+d(q.topRight,q.bottomRight))/2,w=(d(q.topLeft,q.topRight)+d(q.bottomLeft,q.bottomRight))/2;return Math.max(h,w)/Math.max(1,Math.min(h,w))};
const ccFit=(q,opt)=>q&&(!opt||!opt.spine||ccLong(q)>=3)?q:null;
/* is the found outline the book the reader aimed at? about the frame's size (a book held at a tilt fills less of it), around
   its middle, and a book's shape: width .5–.82 of its length and corners near square. In a dark photo the search can take
   only the bright part of a cover, or follow a shadow's line; those shapes are not a book's */
const ccArea=q=>Math.abs(CC_K.reduce((s,k,i)=>{const a=q[k],b=q[CC_K[(i+1)%4]];return s+a.x*b.y-b.x*a.y},0))/2;
const ccMid=q=>({x:CC_K.reduce((s,k)=>s+q[k].x,0)/4,y:CC_K.reduce((s,k)=>s+q[k].y,0)/4});
const ccBook=q=>{const P=CC_K.map(k=>q[k]),L=P.map((p,i)=>Math.hypot(P[(i+1)%4].x-p.x,P[(i+1)%4].y-p.y)),a=L[0]+L[2],b=L[1]+L[3],r=Math.min(a,b)/Math.max(a,b);
  return r>=.5&&r<=.82&&P.every((p,i)=>{const u=P[(i+3)%4],v=P[(i+1)%4],c=((u.x-p.x)*(v.x-p.x)+(u.y-p.y)*(v.y-p.y))/((L[(i+3)%4]||1)*(L[i]||1));return Math.abs(c)<=.407})};   /* cos 66° */
const ccAimed=(d,g)=>{if(!d||!g)return false;const A=ccArea(g),r=ccArea(d)/A,a=ccMid(d),b=ccMid(g);return r>=.45&&r<=1.2&&Math.hypot(a.x-b.x,a.y-b.y)<.25*Math.sqrt(A)&&ccBook(d)};
const CCT=opt=>opt&&opt.spine?{title:'صوّر كعب الكتاب',hint:'خلّ كعب الكتاب داخل الإطار، من أوله لآخره',found:'لقينا الكعب، ثبّت الجوال شوي',lost:'صوّر الكعب، وبعدها تضبط الحدود',pick:'اختر صورة الكعب من الصور.',edge:'حدود الكعب',corner:'زاوية الكعب',cut:'قص الكعب',cutting:'نقص الكعب…',sure:'تأكد إن الزوايا على حواف الكعب، وحرّكها لو تحتاج',look:'ندوّر على حواف الكعب…',none:'ما لقينا الحواف، حرّك الزوايا على حواف الكعب'}
  :{title:'صوّر غلاف الكتاب',hint:'ضع الغلاف داخل الإطار، على سطح لونه غير لون الغلاف',found:'لقينا الغلاف، ثبّت الجوال شوي',lost:'صوّر الغلاف، وبعدها تضبط الحدود',pick:'اختر صورة الغلاف من الصور.',edge:'حدود الغلاف',corner:'زاوية الغلاف',cut:'قص الغلاف',cutting:'نقص الغلاف…',sure:'تأكد إن الزوايا على حواف الغلاف، وحرّكها لو تحتاج',look:'ندوّر على حواف الغلاف…',none:'ما لقينا الحواف، حرّك الزوايا على حواف الغلاف'};
async function coverCam(done,back,opt){const T=CCT(opt);
  const gallery=()=>{stopScan();ccPick(f=>coverCropSheet(f,done,back,null,opt))};
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){back('المتصفح ما يدعم الكاميرا المباشرة. '+T.pick);return}
  stopScan();closeSheet();
  const o=document.createElement('div');o.className='scanx ccam';o.id='scanx';o.setAttribute('role','dialog');o.setAttribute('aria-label',T.title);
  o.innerHTML=`<video id="ccv" playsinline muted></video><div class="ccam-g${opt&&opt.spine?'':' cv'}" id="ccGd" aria-hidden="true"></div><svg class="ccam-f" id="ccF" aria-hidden="true"><path id="ccFp"/></svg>
   <div class="scanx-top"><button class="scanx-b" id="ccX" aria-label="إغلاق">×</button><span>${T.title}</span><button class="scanx-b" id="lt" hidden aria-label="الفلاش">⚡</button></div>
   <div class="scanx-bot"><p id="ccT">نفتح الكاميرا…</p><div class="ccam-acts"><button type="button" id="ccG">من الصور</button><button type="button" class="ccam-sh" id="ccShot" aria-label="صوّر"></button><span></span></div></div>`;
  document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('in'));
  const c=SC={stop:false},v=$('ccv'),st=$('ccT'),path=$('ccFp'),svg=$('ccF');
  $('ccX').onclick=()=>{stopScan();back()};$('ccG').onclick=gallery;
  try{c.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}})}
  catch(e){if(c.stop)return;stopScan();back(e&&e.name==='NotAllowedError'?'ما سمحت للكاميرا. من إعدادات Safari ← الكاميرا ← اسمح، أو اختر صورة من الصور.':'ما قدرنا نفتح الكاميرا. '+T.pick);return}
  if(c.stop){c.stream.getTracks().forEach(t=>t.stop());return}
  v.srcObject=c.stream;try{await v.play()}catch(e){}torch(c);
  try{const tr=c.stream.getVideoTracks()[0],cap=tr.getCapabilities?tr.getCapabilities():{};if(cap.focusMode&&cap.focusMode.includes('continuous'))await tr.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
  const hint0=T.hint;st.textContent=hint0;
  let cur=null,still=0,last=0,misses=0;
  /* video pixels → screen pixels (the video fills the screen like object-fit:cover) */
  const toScreen=q=>{const W=o.clientWidth,H=o.clientHeight,vw=v.videoWidth,vh=v.videoHeight,s=Math.max(W/vw,H/vh),ox=(W-vw*s)/2,oy=(H-vh*s)/2;return ccMap(q,p=>({x:p.x*s+ox,y:p.y*s+oy}))};
  const draw=()=>{if(!cur){path.setAttribute('d','');return}const P=toScreen(cur);svg.setAttribute('viewBox',`0 0 ${o.clientWidth} ${o.clientHeight}`);path.setAttribute('d','M'+CC_K.map(k=>P[k].x.toFixed(1)+' '+P[k].y.toFixed(1)).join('L')+'Z')};
  /* the aiming frame (spine) in video pixels: when no outline was found, the corners start on it */
  const guide=()=>{const g=$('ccGd');if(!g||!v.videoWidth)return null;const r=g.getBoundingClientRect(),b=o.getBoundingClientRect(),W0=o.clientWidth,H0=o.clientHeight,vw=v.videoWidth,vh=v.videoHeight,s=Math.max(W0/vw,H0/vh),ox=(W0-vw*s)/2,oy=(H0-vh*s)/2;
    const P=(x,y)=>({x:Math.min(vw,Math.max(0,(x-b.left-ox)/s)),y:Math.min(vh,Math.max(0,(y-b.top-oy)/s))});
    return {topLeft:P(r.left,r.top),topRight:P(r.right,r.top),bottomRight:P(r.right,r.bottom),bottomLeft:P(r.left,r.bottom)}};
  /* a cover: only an outline that sits in the frame counts, so a book beside it or the table's pattern can't take the frame */
  const near=q=>{if(!q||(opt&&opt.spine))return q;const g=guide();if(!g)return q;const dg=Math.hypot(v.videoWidth,v.videoHeight);return CC_K.every(k2=>Math.hypot(q[k2].x-g[k2].x,q[k2].y-g[k2].y)<dg*.045)?q:null};   /* a live outline counts only when it sits on the aiming frame; one that grabbed just part of the cover is ignored */
  const shoot=()=>{if(c.stop||!v.videoWidth)return;const g0=!cur&&guide();c.stop=true;const vw=v.videoWidth,vh=v.videoHeight,k=Math.min(1,2000/Math.max(vw,vh)),full=document.createElement('canvas');
    full.width=Math.round(vw*k);full.height=Math.round(vh*k);full.getContext('2d').drawImage(v,0,0,full.width,full.height);
    try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}const f0=cur||g0,init=f0&&ccMap(f0,p=>({x:p.x*k,y:p.y*k}));stopScan();coverCropSheet(full,done,back,init,opt,!cur&&!!g0)};
  $('ccShot').onclick=shoot;
  const loop=async()=>{if(c.stop)return;
    try{if(v.readyState>=2&&v.videoWidth){const vw=v.videoWidth,vh=v.videoHeight,r=await ccFind(v,true);if(c.stop)return;const q=near(ccFit(r.corners,opt));
      if(q){misses=0;const diag=Math.hypot(vw,vh),move=cur?Math.max(...CC_K.map(k2=>Math.hypot(q[k2].x-cur[k2].x,q[k2].y-cur[k2].y)))/diag:1;
        cur=cur?Object.fromEntries(CC_K.map(k2=>[k2,{x:cur[k2].x*.4+q[k2].x*.6,y:cur[k2].y*.4+q[k2].y*.6}])):q;   /* a little smoothing so the frame doesn't shake */
        still=move<.02?still+1:0;last=Date.now();
        o.classList.toggle('lock',still>=3);st.textContent=still>=3?'ثبّت الجوال…':T.found;
        if(still>=6){shoot();return}}
      else if(Date.now()-last>700){cur=null;still=0;o.classList.remove('lock');
        /* a dark room: say so (and point at the flash when the phone has one); nothing found for long: the shutter still works */
        st.textContent=r.dark?($('lt')&&!$('lt').hidden?'المكان معتم، شغّل الفلاش ⚡ أو قرّب من الإضاءة':'المكان معتم، قرّب من الإضاءة'):++misses>40?T.lost:hint0}
      draw()}}catch(e){}
    c.t=setTimeout(loop,120)};loop()}

/* the corners, dragged by hand; img is a photo (File/Blob) or the camera's canvas, init the corners in its pixels */
/* Finding a spine. The cover finder looks for a document-like shape and rarely takes a thin strip, so a spine gets
   its own: the region it should be in (the aiming frame, a bit wider, or the whole photo) is turned through small
   angles (±12°, and a quarter turn more for a book lying down); at each, edges running down the picture are added up
   column by column, and the angle whose two strongest edges around the middle stand out most wins: those are the
   spine's sides. Its top and bottom are then the strongest edges across, between those sides. Returns the corners in
   src pixels, or null when no clear pair of sides stands out. All on the page, ~360px tall work canvas, a few ms. */
function spineFind(src,region){const W0=src.width,H0=src.height;let R=region;
  if(R){const xs=CC_K.map(k=>R[k].x),ys=CC_K.map(k=>R[k].y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),dx=(x1-x0)*.35,dy=(y1-y0)*.06;
    R={x:Math.max(0,x0-dx),y:Math.max(0,y0-dy),w:Math.min(W0,x1+dx)-Math.max(0,x0-dx),h:Math.min(H0,y1+dy)-Math.max(0,y0-dy)}}
  else R={x:0,y:0,w:W0,h:H0};
  if(R.w<8||R.h<8)return null;
  let best=null;
  for(const t of region?[0]:[0,90]){const k=360/(t?R.w:R.h),w=Math.max(8,Math.round((t?R.h:R.w)*k)),h=360,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});
    for(let a=-12;a<=12;a+=1.5){const ang=(t+a)*Math.PI/180;
      /* the region, scaled by k and turned by ang about its middle (a spine tilted the other way now stands straight);
         where the turned photo doesn't reach, the canvas stays empty and no edge is counted there */
      x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);x.translate(w/2,h/2);x.rotate(ang);x.scale(k,k);x.drawImage(src,R.x,R.y,R.w,R.h,-R.w/2,-R.h/2,R.w,R.h);
      const d=x.getImageData(0,0,w,h).data,col=new Float32Array(w),cov=new Float32Array(w),cr=new Float32Array(w),cg=new Float32Array(w),cb=new Float32Array(w),cn=new Float32Array(w),y0=Math.round(h*.15),y1=Math.round(h*.85);
      for(let y=y0;y<y1;y++){const r=y*w*4;for(let i=1;i<w-1;i++){const p=r+i*4;if(d[p+3]<255)continue;cr[i]+=d[p];cg[i]+=d[p+1];cb[i]+=d[p+2];cn[i]++;
        if(d[p+7]<255||d[p-1]<255)continue;const g=Math.abs(d[p+4]-d[p-4])+Math.abs(d[p+5]-d[p-3])+Math.abs(d[p+6]-d[p-2]);col[i]+=g;if(g>60)cov[i]++}}
      const sm=new Float32Array(w);for(let i=2;i<w-2;i++)sm[i]=(col[i-2]+col[i-1]+col[i]+col[i+1]+col[i+2])/5;
      const med=Array.from(sm).sort((p,q)=>p-q)[Math.floor(w/2)]||1,mid=w/2,minW=Math.max(3,w*.03);
      /* colours by column, summed, so any band's average colour is two lookups */
      const P=[new Float64Array(w+1),new Float64Array(w+1),new Float64Array(w+1),new Float64Array(w+1)];
      for(let i=0;i<w;i++){P[0][i+1]=P[0][i]+cr[i];P[1][i+1]=P[1][i]+cg[i];P[2][i+1]=P[2][i]+cb[i];P[3][i+1]=P[3][i]+cn[i]}
      const avg=(i,j)=>{i=Math.max(0,i);j=Math.min(w,j);const n=P[3][j]-P[3][i];return n>0?[(P[0][j]-P[0][i])/n,(P[1][j]-P[1][i])/n,(P[2][j]-P[2][i])/n]:null};
      const dist=(u,v)=>u&&v?(Math.abs(u[0]-v[0])+Math.abs(u[1]-v[1])+Math.abs(u[2]-v[2]))/3:0;
      /* its sides: the band (two strong edges, at least 3% of the width apart) whose inside differs most in colour from
         just outside it on both sides; words printed on a spine are strong edges too, but a band ending at them has the
         spine's own colour right outside it. The band must cover the middle (where the reader aims; on a shelf the
         neighbours are spines too), and the closer its own middle is, the better. */
      const pk=[];for(let i=2;i<w-2;i++)if(sm[i]>=med*1.6&&sm[i]>=sm[i-1]&&sm[i]>=sm[i+1])pk.push(i);
      /* how much of its length each column is an edge: a book's side runs the whole way, printed words have gaps */
      const rows=Math.max(1,y1-y0),cv=new Float32Array(w);for(let i=1;i<w-1;i++)cv[i]=Math.max(cov[i-1],cov[i],cov[i+1])/rows;
      const fl=Math.max(4,Math.round(w*.04));let L=-1,Rr=-1,score=0;
      for(const i of pk)for(const j of pk){if(j-i<minW||j-i>w*.7||i>mid+w*.06||j<mid-w*.06)continue;   /* the spine aimed at covers the middle */
        const cin=avg(i+2,j-1),con=Math.min(dist(cin,avg(i-fl,i-1)),dist(cin,avg(j+2,j+fl)));
        let inner=0;for(let q=i+3;q<j-2;q++)inner=Math.max(inner,cv[q]);   /* another book's side inside: it's more than one book */
        const near=1-.5*Math.min(1,Math.abs((i+j)/2-mid)/mid),sc=(sm[i]+sm[j])/(2*med)*(cv[i]+cv[j])*(.25+con/40)*(1-.7*inner)*near;if(sc>score){score=sc;L=i;Rr=j}}
      if(L<0||score<1||(best&&score<=best.score))continue;
      /* its ends: the outermost strong edge across, between the sides, at each end (bands printed near a spine's ends
         are strong edges too, inside it); no clear end inside the aiming frame: the spine runs past it, keep the edge */
      const row=new Float32Array(h),i0=L+Math.round((Rr-L)*.15),i1=Rr-Math.round((Rr-L)*.15);
      for(let y=1;y<h-1;y++)for(let i=Math.max(0,i0);i<=Math.min(w-1,i1);i++){const p=(y*w+i)*4,u=p-w*4,v=p+w*4;if(d[u+3]<255||d[v+3]<255)continue;row[y]+=Math.abs(d[v]-d[u])+Math.abs(d[v+1]-d[u+1])+Math.abs(d[v+2]-d[u+2])}
      const rmed=Array.from(row).sort((p,q)=>p-q)[Math.floor(h/2)]||1;let tv=0,bv=0;for(let y=2;y<h*.4;y++)tv=Math.max(tv,row[y]);for(let y=Math.ceil(h*.6);y<h-2;y++)bv=Math.max(bv,row[y]);
      const clearT=tv>=rmed*2.5,clearB=bv>=rmed*2.5;if(!region&&!(clearT&&clearB))continue;   /* a whole photo: both ends must show */
      let T=0,B=h-1;if(clearT)for(let y=2;y<h*.4;y++)if(row[y]>=tv*.6){T=y;break}
      if(clearB)for(let y=h-3;y>=h*.6;y--)if(row[y]>=bv*.6){B=y;break}
      /* a spine is long and thin: two strong edges that make a wide box are something else (a quarter turn too many) */
      if(B-T<2.5*(Rr-L))continue;
      best={score,ang,k,w,h,L,R:Rr,T,B}}}
  if(!best)return null;
  /* back to src pixels: undo the turn about the middle, the scale, and the region's place */
  const {w,h,ang,k,L,T,B}=best,Rr=best.R;
  const back=(px,py)=>{const ux=px-w/2,uy=py-h/2,cs=Math.cos(-ang),sn=Math.sin(-ang),rx=(ux*cs-uy*sn)/k,ry=(ux*sn+uy*cs)/k;return {x:Math.min(W0,Math.max(0,R.x+R.w/2+rx)),y:Math.min(H0,Math.max(0,R.y+R.h/2+ry))}};
  return {topLeft:back(L,T),topRight:back(Rr,T),bottomRight:back(Rr,B),bottomLeft:back(L,B)}}
/* fromGuide: the corners came from the spine's aiming frame, not from a found outline: still look in the full picture */
async function coverCropSheet(img,done,back,init,opt,fromGuide){const T=CCT(opt),spine=!!(opt&&opt.spine);
  let src,k=1;try{const bm=await createImageBitmap(img,img instanceof Blob?{imageOrientation:'from-image'}:{});k=Math.min(1,1600/Math.max(bm.width,bm.height));
    src=document.createElement('canvas');src.width=Math.round(bm.width*k);src.height=Math.round(bm.height*k);src.getContext('2d').drawImage(bm,0,0,src.width,src.height);bm.close&&bm.close()}
  catch(e){toast('ما قدرنا نقرأ الصورة، جرّب ثانية');back();return}
  const w=src.width,h=src.height,inset=f=>({topLeft:{x:w*f,y:h*f},topRight:{x:w*(1-f),y:h*f},bottomRight:{x:w*(1-f),y:h*(1-f)},bottomLeft:{x:w*f,y:h*(1-f)}});
  /* a spine with nothing found yet: a thin strip down the middle (across, when the photo is wider than tall) */
  const strip=()=>w>=h?{topLeft:{x:w*.05,y:h*.4},topRight:{x:w*.95,y:h*.4},bottomRight:{x:w*.95,y:h*.6},bottomLeft:{x:w*.05,y:h*.6}}:{topLeft:{x:w*.4,y:h*.05},topRight:{x:w*.6,y:h*.05},bottomRight:{x:w*.6,y:h*.95},bottomLeft:{x:w*.4,y:h*.95}};
  const given=!!init&&!fromGuide;let q=init?ccMap(init,p=>({x:p.x*k,y:p.y*k})):spine?strip():inset(.1),touched=false;
  openSheet(shHead(T.edge)+`<p class="sub cc-s" id="ccS">${given?T.sure:T.look}</p>
    <div class="cc" id="cc" style="max-width:min(100%,calc(52dvh*${(w/h).toFixed(4)}))"><img src="${src.toDataURL('image/jpeg',.85)}" alt="صورة الكتاب" draggable="false">
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="cc-sh" id="ccSh"/><path class="cc-ln" id="ccLn"/></svg>
      <div class="cc-lp" id="ccLp" aria-hidden="true"><canvas width="224" height="224"></canvas></div>
      ${CC_K.map(k2=>`<button type="button" class="cc-h" data-k="${k2}" aria-label="${T.corner}"></button>`).join('')}</div>
    <button class="btn acc wide" id="ccOk" ${given?'':'disabled'}>${T.cut}</button>
    <div class="cc-alt">${spine?'':'<button type="button" class="req-l" id="ccAll">استخدم الصورة كاملة</button>'}<button type="button" class="req-l" id="ccBack">رجوع</button></div>`);
  const box=$('cc'),put=()=>{const P=CC_K.map(k2=>q[k2]),d='M'+P.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join('L')+'Z';
    $('ccLn').setAttribute('d',d);$('ccSh').setAttribute('d',`M0 0H${w}V${h}H0Z`+d);
    box.querySelectorAll('.cc-h').forEach(b=>{const p=q[b.dataset.k];b.style.left=p.x/w*100+'%';b.style.top=p.y/h*100+'%'})};
  put();
  /* the magnifier: while a corner is dragged, a round window above the finger shows that spot 3× larger (the finger
     hides the very edge being lined up, and on a phone the photo is small), with the frame's edges drawn over it */
  const lp=$('ccLp'),lx=lp.firstElementChild.getContext('2d'),LD=112,LZ=3;
  const lupe=(ev,key)=>{const r=box.getBoundingClientRect(),s=w/r.width,p=q[key],sw=LD/LZ*s,x0=p.x-sw/2,y0=p.y-sw/2,S=224/sw;
    lx.fillStyle='#000';lx.fillRect(0,0,224,224);lx.drawImage(src,x0,y0,sw,sw,0,0,224,224);
    lx.lineWidth=2.5;lx.lineJoin='round';lx.strokeStyle=getComputedStyle(lp).getPropertyValue('--acc').trim()||'#e8442a';lx.beginPath();
    CC_K.forEach((k2,i)=>{const X=(q[k2].x-x0)*S,Y=(q[k2].y-y0)*S;i?lx.lineTo(X,Y):lx.moveTo(X,Y)});lx.closePath();lx.stroke();
    lx.lineWidth=1.5;lx.strokeStyle='rgba(255,255,255,.95)';lx.beginPath();lx.moveTo(112,98);lx.lineTo(112,126);lx.moveTo(98,112);lx.lineTo(126,112);lx.stroke();
    /* above the finger; below it when that would run off the top of the screen; never past the screen's sides */
    const fx=ev.clientX-r.left,fy=ev.clientY-r.top,up=ev.clientY-92-LD/2>=64;
    lp.style.top=(up?fy-92-LD/2:fy+92-LD/2)+'px';lp.style.left=Math.min(Math.max(fx-LD/2,8-r.left),innerWidth-8-LD-r.left)+'px';lp.classList.add('on')};
  box.querySelectorAll('.cc-h').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('on');
    touched=true;lupe(e,b.dataset.k);const mv=ev=>{const r=box.getBoundingClientRect();q[b.dataset.k]={x:Math.min(w,Math.max(0,(ev.clientX-r.left)/r.width*w)),y:Math.min(h,Math.max(0,(ev.clientY-r.top)/r.height*h))};put();lupe(ev,b.dataset.k)};
    const up=()=>{b.classList.remove('on');lp.classList.remove('on');b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up)};
    b.addEventListener('pointermove',mv);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}});
  if($('ccAll'))$('ccAll').onclick=()=>img instanceof Blob?done(img):src.toBlob(b=>b&&done(b),'image/jpeg',.92);$('ccBack').onclick=()=>back();
  const ok=$('ccOk');
  ok.onclick=async()=>{busyBtn('ccOk',T.cutting);let out=null;
    try{const r=await (await scanic()).extractDocument(src,q,{output:'canvas'});out=r&&r.output}catch(e){}
    if(!out){/* no library (offline): the frame's bounding box, straight */const xs=CC_K.map(k2=>q[k2].x),ys=CC_K.map(k2=>q[k2].y),x0=Math.min(...xs),y0=Math.min(...ys);
      out=document.createElement('canvas');out.width=Math.max(1,Math.round(Math.max(...xs)-x0));out.height=Math.max(1,Math.round(Math.max(...ys)-y0));out.getContext('2d').drawImage(src,-x0,-y0)}
    const again=ccMap(q,p=>({x:p.x/k,y:p.y/k}));coverResultSheet(out,done,()=>coverCropSheet(img,done,back,again,opt),opt)};
  /* the full picture is looked at again, also after the camera: the live frame is small, so the full-size
     result replaces it (unless the reader already moved a corner) */
  let msg=given?'':fromGuide?T.sure:T.none;
  /* the whole picture is searched: that outline follows a book held at any tilt. A cover from the camera was aimed at,
     so the outline counts only when it is the book in the aiming frame (ccAimed); otherwise the frame's corners are
     moved onto the edges next to them, which only works when the book sits straight in the frame */
  const aim=!spine&&init?q:null;let d=ccFit((await ccFind(src,false,spine)).corners,opt);
  if(aim&&!ccAimed(d,aim))d=(await ccFind(src,false,false,aim)).corners;
  if(!d&&spine)try{d=spineFind(src,init?q:null)}catch(e){d=null}   /* a spine: our own finder, around the aiming frame when there is one */
  if(d&&!touched){q=d;msg=T.sure}
  if($('cc')!==box)return;   /* the reader left the sheet meanwhile */
  put();if(msg)$('ccS').textContent=msg;ok.disabled=false}

/* the flattened cover, with or without the fix; the choice is remembered on this device */
/* opt.spine: stood upright (a spine photographed lying down comes out wider than tall), «اقلبه» turns it round, at
   most 900px tall, and opt.note(width÷height) can add a line about how it matches the book */
const ccTurn=(c,deg)=>{const o=document.createElement('canvas'),q=deg%180!==0;o.width=q?c.height:c.width;o.height=q?c.width:c.height;const x=o.getContext('2d');x.translate(o.width/2,o.height/2);x.rotate(deg*Math.PI/180);x.drawImage(c,-c.width/2,-c.height/2);return o};
const ccFitH=(c,H)=>{if(c.height<=H)return c;const o=document.createElement('canvas');o.height=H;o.width=Math.max(1,Math.round(c.width*H/c.height));o.getContext('2d').drawImage(c,0,0,o.width,o.height);return o};
function coverResultSheet(out,done,edit,opt){const spine=!!(opt&&opt.spine);
  if(spine)out=ccFitH(out.width>out.height?ccTurn(out,90):out,900);
  let on=true;try{on=localStorage.getItem('bookly-cover-fix')!=='0'}catch(e){}
  let fixed=null,flip=false,flipped=null;const base=()=>flip?(flipped||(flipped=ccTurn(out,180))):out;
  const pic=()=>{const b=base();if(!on)return b;fixed=fixed&&fixed.src===b?fixed:{src:b,c:enhanceCover(b)};return fixed.c};
  const paint=()=>{$('crI').src=pic().toDataURL('image/jpeg',.9)};
  const note=spine&&opt.note?opt.note(out.width/out.height):'';
  openSheet(shHead(spine?'الكعب':'الغلاف')+`<p class="sub cc-s">${spine?'تأكد إن الكعب واضح وكامل، والكتابة مو مقلوبة.':'تأكد إن الغلاف واضح وكامل.'}</p>${note?`<p class="cr-n">${note}</p>`:''}
    <div class="cr${spine?' sp':''}"><img id="crI" alt="${spine?'الكعب بعد القص':'الغلاف بعد القص'}"></div>
    <label class="row solo sw-row cr-t"><span class="row-t">تحسين الإضاءة والوضوح<small>يوضّح الصورة ويعدّل الإضاءة بدون ما يغيّر ألوان الغلاف</small></span><input type="checkbox" class="sw" id="crT" aria-label="تحسين الإضاءة والوضوح" ${on?'checked':''}></label>
    ${spine&&opt.share?`<label class="row solo sw-row cr-t"><span class="row-t">شاركه مع كل القرّاء<small>نراجعه أول، وبعدها يطلع على رفوف كل اللي عندهم الكتاب. تقدر تسحبه متى ما بغيت.</small></span><input type="checkbox" class="sw" id="crSh" aria-label="شاركه مع كل القرّاء"></label>`:''}
    <button class="btn acc wide" id="crOk">${spine?'حطّه على رفّي':'استخدمه'}</button>
    <div class="cc-alt">${spine?'<button type="button" class="req-l" id="crF">اقلبه</button>':''}<button type="button" class="req-l" id="crE">عدّل الحدود</button></div>`);
  paint();if($('crF'))$('crF').onclick=()=>{flip=!flip;paint()};
  $('crT').onchange=e=>{on=e.target.checked;try{localStorage.setItem('bookly-cover-fix',on?'1':'0')}catch(x){}paint()};
  $('crE').onclick=edit;
  $('crOk').onclick=()=>{busyBtn('crOk',spine?'نحطّه على رفّك…':'نجهّز الغلاف…');pic().toBlob(b=>{if(b)done(b,{share:!!($('crSh')&&$('crSh').checked)});else{toast('ما قدرنا نجهّز الصورة، جرّب ثانية');edit()}},'image/jpeg',.92)}}

/* a light fix: white balance from the photo's own near-white, near-grey pixels (the paper, white print; at most
   ±10%, and none when there are too few of them: a mean-based balance turned white on green covers pink),
   levels stretched between the 0.5% and 99.5% of brightness (gain at most 1.6), a little light in dark photos,
   then a mild sharpen. Never stronger, so a cover's own colours stay its own. Returns a new canvas. */
function enhanceCover(c){
  const w=c.width,h=c.height,o=document.createElement('canvas');o.width=w;o.height=h;const x=o.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0);
  const im=x.getImageData(0,0,w,h),d=im.data,n=w*h,step=Math.max(1,Math.floor(n/200000));
  let m=0;const hist=new Uint32Array(256);
  for(let i=0;i<n;i+=step){const j=i*4;m++;hist[(d[j]*77+d[j+1]*150+d[j+2]*29)>>8]++}
  const pct=p=>{let t=0;const lim=m*p;for(let v=0;v<256;v++){t+=hist[v];if(t>=lim)return v}return 255};
  const bright=pct(.9);let wr=0,wg=0,wb=0,wn=0;
  for(let i=0;i<n;i+=step){const j=i*4,r=d[j],g=d[j+1],b=d[j+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);
    if((r*77+g*150+b*29)>>8>=bright&&mx-mn<mx*.22){wr+=r;wg+=g;wb+=b;wn++}}
  const clip=v=>Math.min(1.1,Math.max(.9,v));let gr=1,gg=1,gb=1;
  if(wn>m*.005){const avg=(wr+wg+wb)/3;gr=clip(avg/wr);gg=clip(avg/wg);gb=clip(avg/wb)}
  let lo=pct(.005),hi=pct(.995);if(hi-lo<40){lo=0;hi=255}
  const gain=Math.min(1.6,255/Math.max(1,hi-lo)),mean=(()=>{let t=0;for(let v=0;v<256;v++)t+=v*hist[v];return t/m})();
  const gam=mean<100?.85:mean<120?.92:1,lut=new Uint8ClampedArray(256);
  for(let v=0;v<256;v++)lut[v]=255*Math.pow(Math.min(1,Math.max(0,(v-lo)*gain/255)),gam);
  const R=new Uint8ClampedArray(256),G=new Uint8ClampedArray(256),B=new Uint8ClampedArray(256);
  for(let v=0;v<256;v++){R[v]=lut[Math.min(255,Math.round(v*gr))];G[v]=lut[Math.min(255,Math.round(v*gg))];B[v]=lut[Math.min(255,Math.round(v*gb))]}
  for(let j=0;j<d.length;j+=4){d[j]=R[d[j]];d[j+1]=G[d[j+1]];d[j+2]=B[d[j+2]]}
  /* sharpen: pixel + 0.45 × (pixel − its 3×3 average) */
  const s=new Uint8ClampedArray(d),a=.45,W4=w*4;
  for(let y=1;y<h-1;y++)for(let x0=1;x0<w-1;x0++){const j=y*W4+x0*4;
    for(let ch=0;ch<3;ch++){const q=j+ch,avg=(s[q-W4-4]+s[q-W4]+s[q-W4+4]+s[q-4]+s[q]+s[q+4]+s[q+W4-4]+s[q+W4]+s[q+W4+4])/9;d[q]=s[q]+a*(s[q]-avg)}}
  x.putImageData(im,0,0);return o}
/* ---------- a photo of a book's spine, for your own shelf ----------
   The cover's tools with opt.spine (aim frame, long thin outlines only, stood upright, «اقلبه»). Then it's checked
   against the book: from its page count, about how thick it should be next to its height (≈0.06 mm a page + 3 mm of
   board, on a ~220 mm tall book), and a spine far wider or thinner than that is pointed out before saving; the reader
   decides. Saved in the reader's own library (S.lib[id].sp: the photo's link and its width÷height), so it shows on
   their shelf only, at the book's real thickness. */
function spineNote(w,a){if(a>.55)return 'هذا يبان غلاف أكثر من كعب. الكعب هو الجزء الضيّق اللي يطلع لما الكتاب واقف على الرف.';
  const pg=+(edOf(w).pages||0);if(!pg)return '';const exp=(pg*.06+3)/220;
  if(a>exp*2.6)return `طالع أعرض من كعب كتاب ${num(pg)} صفحة. تأكد إنك قصّيت الكعب بس، بدون شي من الغلاف.`;
  if(a<exp/2.6)return `طالع أنحف من كعب كتاب ${num(pg)} صفحة. تأكد إن الكعب كامل بالعرض.`;return ''}
/* home=1 when started from the shelf itself: going back closes the camera instead of opening the book options */
function spineCam(id,home){const w=W[id];if(!w||!S.lib[id])return;
  if(!ACC||!SA()){closeSheet();toast('سجّل دخول عشان تحفظ صورة الكعب');accountSheet('signin');return}
  const back=msg=>{if(msg)toast(msg);home?closeSheet():bookOpts(id)};
  const done=async(blob,o)=>{let a=0;try{const bm=await createImageBitmap(blob);a=bm.width/bm.height;bm.close&&bm.close()}catch(e){}
    if(!(a>0&&a<1)){toast('ما قدرنا نقرأ الصورة، جرّب ثانية');return back()}
    a=Math.round(a*1000)/1000;const was=L(id).sp;let u;
    try{u=await SA().uploadSpine(id,blob)}catch(e){toast('ما قدرنا نحفظ الصورة. تأكد من النت وجرّب مرة ثانية.');const b=$('crOk');if(b){b.disabled=false;b.textContent='حطّه على رفّي'}return}
    /* a photo shared before stays shared (its own copy) unless this one replaces it */
    let sh=!!(was&&was.sh),msg='حطّينا الكعب على رفّك';
    if(o&&o.share){try{await SA().shareSpine(id,blob,a);sh=true;msg='حطّينا الكعب على رفّك، ووصلنا للمراجعة'}catch(e){msg='حطّينا الكعب على رفّك، بس ما قدرنا نرسله للمراجعة. جرّب من خيارات الكتاب.'}}
    setL(id,{sp:{u,a,...(sh?{sh:1}:{})}});closeSheet();toast(msg);rmRefresh()};
  coverCam(done,back,{spine:1,share:1,note:a=>spineNote(w,a)})}
/* share the spine already on your shelf with every reader, or take it back */
async function spineShare(id,row){const sp=L(id).sp;if(!sp||!ACC||!SA())return;row.disabled=true;
  try{const r=await fetch(sp.u);if(!r.ok)throw 0;await SA().shareSpine(id,await r.blob(),sp.a);setL(id,{sp:{...sp,sh:1}});closeSheet();toast('وصلنا كعبك للمراجعة. لو اعتمدناه يطلع على رفوف القرّاء')}
  catch(e){row.disabled=false;toast('ما قدرنا نرسله. تأكد من النت وجرّب مرة ثانية.')}}
async function spineUnshare(id,row){const sp=L(id).sp;if(row)row.disabled=true;
  try{await SA().unshareSpine(id);if(sp){const{sh,...rest}=sp;setL(id,{sp:rest})}closeSheet();toast('سحبنا مشاركة الكعب')}
  catch(e){if(row)row.disabled=false;toast('ما قدرنا نسحبها. تأكد من النت وجرّب مرة ثانية.')}}
/* removing your photo also takes back the copy you shared: the photo was yours to give, and to take back */
function spineDrop(id){const sp=L(id).sp;if(!sp)return;setL(id,{sp:null});closeSheet();toast('شلنا صورة الكعب');rmRefresh();if(ACC&&SA()){SA().removeSpine(id).catch(()=>{});if(sp.sh)SA().unshareSpine(id).catch(()=>{})}}
function requestSheet(title,msg,draft){if(!ACC){toast('سجّل دخول عشان تطلب كتاب');accountSheet('signin');return}if(!needUser(()=>requestSheet(title)))return;
  const d=draft||{title:title||'',author:'',isbn:'',note:'',cover:null};
  if(requestSheet.url){URL.revokeObjectURL(requestSheet.url);requestSheet.url=null}const cu=d.cover?(requestSheet.url=URL.createObjectURL(d.cover)):'';
  openSheet(shHead('اطلب إضافة كتاب')+`<p class="sub" style="margin-top:0">ينضاف لمكتبتك على طول. ونراجع بياناته، وإذا اعتمدناه يصير في Booksle للكل.</p>
    <form id="rqf"><label class="field"><span>اسم الكتاب</span><input id="rqt" maxlength="160" value="${esc(d.title)}" dir="auto" required></label>
    <label class="field"><span>الكاتب <small>اختياري</small></span><input id="rqa" maxlength="120" value="${esc(d.author)}" dir="auto"></label>
    <div class="rq-cv">${cu?`<img src="${cu}" alt="صورة الغلاف"><span><b>صورة الغلاف</b><small>تسرّع إضافته</small></span><button type="button" class="btn sm" id="rqcx">شيلها</button>`
      :`<span class="rq-cv-i">${CAM}</span><span><b>صورة الغلاف</b><small>صوّره أو اختاره من الصور، اختياري ويسرّع إضافته</small></span><button type="button" class="btn sm" id="rqc">أضف</button>`}</div>
    <label class="field"><span>ISBN <small>إن وجد</small></span><span class="rq-isbn"><input id="rqi" maxlength="20" value="${esc(d.isbn)}" dir="ltr" inputmode="numeric"><button type="button" class="btn sm" id="rqs" aria-label="امسح الباركود">${IC.scan}<span>امسح</span></button></span></label>
    <label class="field"><span>ملاحظة <small>الناشر، الطبعة، أي شي يساعدنا</small></span><textarea id="rqn" rows="2" maxlength="500">${esc(d.note)}</textarea></label>
    ${authMsg(msg)}<button class="btn acc wide" id="rqb">أرسل الطلب</button></form>
    <button class="req-l" id="rqm">طلباتي السابقة</button>`);
  const cur=()=>({title:$('rqt').value.trim(),author:$('rqa').value.trim(),isbn:$('rqi').value.trim(),note:$('rqn').value.trim(),cover:d.cover,_dup:d._dup});
  $('rqm').onclick=()=>myRequestsSheet();
  const rc=$('rqc');if(rc)rc.onclick=()=>{const c=cur();
    const done=async img=>{const b=await shrinkCover(img);if(!b){toast('ما قدرنا نقرأ الصورة، جرّب ثانية');requestSheet(null,null,c);return}requestSheet(null,null,{...c,cover:b})};
    const back=m=>{if(m)requestSheet.noCam=1;requestSheet(null,m||null,c)};
    /* the camera first; once it failed on this visit the button opens the photo library */
    if(requestSheet.noCam)ccPick(f=>coverCropSheet(f,done,back));else coverCam(done,back)};
  const rx=$('rqcx');if(rx)rx.onclick=()=>requestSheet(null,null,{...cur(),cover:null});
  $('rqs').onclick=()=>{const c=cur();SCAN_CB={hit:is=>requestSheet(null,null,{...c,isbn:is}),cancel:()=>requestSheet(null,null,c)};liveScan()};
  $('rqf').onsubmit=async e=>{e.preventDefault();const c=cur();
    if(c.title.length<2)return requestSheet(null,'اكتب اسم الكتاب.',c);
    const dup=catalog().find(w=>!w.custom&&Object.values(w.eds).some(x=>norm(x.t)===norm(c.title)));
    if(dup&&!c._dup)return requestSheet(null,'فيه كتاب بنفس الاسم في Booksle: «'+edOf(dup).t+'» لـ'+aName(dup,'ar')+'. إذا هو غيره اضغط أرسل مرة ثانية.',{...c,_dup:1});
    busyBtn('rqb',c.cover?'نرفع الصورة ونرسل…':'نرسل…');
    try{const rid=await SA().requestBook(c);
      /* the book is theirs right away, as a book they added themselves; reqSync swaps it for the catalogue's once we add it */
      const id='u'+Date.now().toString(36),lang=/[\u0600-\u06FF]/.test(c.title)?'ar':'en';let img='';
      if(c.cover&&SA().uploadOwnCover){try{img=await SA().uploadOwnCover(id,c.cover)}catch(e){}}
      S.custom[id]={t:c.title.slice(0,120),a:c.author.slice(0,80),isbn:c.isbn.replace(/\D/g,'').slice(0,13),lang,...(img?{img}:{}),...(rid?{rq:rid}:{})};build();setL(id,{st:'want',ed:lang});
      closeSheet();toast('أضفناه لمكتبتك، ووصلنا طلبك للمراجعة');location.hash='#book-'+id}
    catch(x){requestSheet(null,/too_many/.test(x.message)?'وصلت حد الطلبات اليوم، جرّب بكرة.':'ما قدرنا نرسله. جرّب مرة ثانية.',c)}}}
async function myRequestsSheet(){openSheet(shHead('طلباتي')+'<div class="up-load"><i></i></div>');let list=[];try{list=await SA().myRequests()}catch(e){}
  for(const x of list)if(x.status==='approved'&&x.work_id&&!W[x.work_id])await catAdd(x.work_id);   /* approved since this page loaded: it can be opened right away */
  const st={pending:['تنتظر المراجعة','p'],approved:['انضاف','a'],rejected:['ما انضاف','r']};
  openSheet(shHead('طلباتي')+(list.length?list.map(x=>`<div class="rq-row"><span><b>${esc(x.title)}</b><small>${esc(x.author||'')}</small>${x.admin_note?`<small class="rq-n">${esc(x.admin_note)}</small>`:''}</span>${x.status==='approved'&&x.work_id&&W[x.work_id]?`<a class="rq-s a" href="#book-${x.work_id}" data-close>افتحه</a>`:`<em class="rq-s ${st[x.status][1]}">${st[x.status][0]}</em>`}</div>`).join(''):'<p class="sub">ما طلبت كتب للحين.</p>')+'<button class="btn wide" data-req style="margin-top:14px">اطلب كتاب</button>')}

/* ---------- unread badges: follow requests + messages, on the «حسابي» tab ---------- */
let BADGE={req:0,dm:0,nt:0},badgeT=0;
/* One request for all three counts (badge_counts), shared by callers that ask at the same time and kept for 15 seconds,
   so moving between tabs doesn't ask again. force: after something that changes a count (read a chat, answered a
   request). Before the database has badge_counts, the three old calls are used. */
let badgeAt=0,badgeP=null;
function refreshBadges(force){if(!ACC||!SA()||!PROF||!PROF.username){reqBadge(0);return Promise.resolve()}
  if(!force&&Date.now()-badgeAt<15000){if(route.cur==='notifs')BADGE.nt=0;paintBadges();return Promise.resolve()}
  return badgeP||(badgeP=(async()=>{try{let c=null;try{c=await SA().rpc('badge_counts')}catch(e){}
      if(!c||typeof c!=='object'){const [r,d,n]=await Promise.all([SA().rpc('follow_requests').catch(()=>[]),SA().rpc('dm_unread').catch(()=>0),SA().rpc('notif_unread').catch(()=>0)]);c={req:(r||[]).length,dm:d,nt:n}}
      BADGE={req:+c.req||0,dm:+c.dm||0,nt:route.cur==='notifs'?0:+c.nt||0};badgeAt=Date.now();paintBadges()}catch(e){}})().finally(()=>{badgeP=null}))}
setInterval(()=>{if(document.visibilityState==='visible')refreshBadges(1)},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshBadges(1)});

/* ---------- messages: inbox (#inbox) and a conversation (#dm-username) ---------- */
const MSG='<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>';
function dmTime(t){const d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString(UIL==='en'?'en-US':'ar-SA',{hour:'numeric',minute:'2-digit'}):dShort(t)}
async function inboxPage(quiet){const v=$('view');if(!ACC){location.replace('#me');return}
  const tb=topbar({back:1,title:'الرسائل',noProf:1});if(!quiet){dmStop();v.innerHTML=`<section class="scr inb">${tb}<div class="up-load"><i></i></div></section>`}
  if(!PROF){await loadProfile();if(route.cur!=='inbox')return}
  if(!PROF||!PROF.username){v.innerHTML=`<section class="scr inb">${tb}<div class="empty"><b>اختار يوزر أول</b><span>عشان يقدر القرّاء يراسلونك.</span><button class="btn acc" id="ibu">اختار يوزرك</button></div></section>`;$('ibu').onclick=()=>usernameSheet(()=>inboxPage());return}
  let list=[],down=false;try{list=await SA().rpc('dm_threads',{},DM_MS)}catch(e){down=true}if(route.cur!=='inbox')return;
  if(down){if(!quiet){v.innerHTML=`<section class="scr inb">${tb}<div class="empty"><b>ما قدرنا نجيب رسائلك</b><span>تأكد من الاتصال وجرّب مرة ثانية.</span><button class="btn" id="ibTry">جرّب مرة ثانية</button></div></section>`;$('ibTry').onclick=()=>inboxPage()}return}
  ucache(list||(list=[]));
  v.innerHTML=`<section class="scr inb">${tb}
    ${list.length?`<div class="grp-b">${list.map(t=>`<a class="ib-row${t.unread?' new':''}" href="#dm-${esc(t.username)}">${avatarHTML(t)}<span class="ib-t"><b>${nameHTML(t)}</b><small>${t.from_me?'أنت: ':''}${esc(msgPreview(t.body).slice(0,80))}</small></span><span class="ib-m"><small>${dmTime(t.created_at)}</small>${t.unread?`<i>${num(t.unread)}</i>`:''}</span></a>`).join('')}</div>`
      :`<div class="empty"><b>ما عندك رسائل</b><span>راسل قارئ من صفحته عن كتاب قرأتوه، أو انتظر أحد يراسلك.</span><button class="btn" id="ibf">ابحث عن قرّاء</button></div>`}
    <a class="me-pv" href="#settings">${LOCK}<span>مين يقدر يراسلك؟ <b>${{everyone:'الكل',following:'اللي تتابعهم',nobody:'ولا أحد'}[PROF.dm_policy||'everyone']}</b></span><em>غيّر</em></a></section>`;
  const f=$('ibf');if(f)f.onclick=()=>findReadersSheet();refreshBadges(quiet);
  /* a message that arrives while the list is open shows at once */
  if(!dmOff)dmHear(()=>{if(route.cur==='inbox')inboxPage(1)})}
/* A chat request is given up after DM_MS (the page then offers to try again instead of loading for ever). New messages
   come at once over Realtime (dmListen); the slow poll stays as a net under it and takes away messages deleted by the
   other reader. dmStop ends both when the reader leaves the messages. */
const DM_MS=12000;let dmPoll=0,dmOff=null,dmSync=null;
function dmStop(){clearInterval(dmPoll);dmSync=null;if(dmOff){try{dmOff()}catch(e){}dmOff=null}}
function dmHear(fn){try{const sa=SA();if(sa&&sa.dmListen)dmOff=sa.dmListen(fn)}catch(e){}}
async function dmPage(u){const v=$('view');u=String(u||'').toLowerCase();if(!ACC){location.replace('#me');return}
  const here=()=>route.cur==='dm'&&location.hash.slice(4).toLowerCase()===encodeURIComponent(u).toLowerCase();
  dmStop();v.innerHTML=`<section class="scr dm">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>',noProf:1})}<div class="up-load"><i></i></div></section>`;
  let t=null,down=false;try{t=await SA().rpc('dm_thread',{p_username:u},DM_MS)}catch(e){down=true}
  if(!here())return;
  if(down){v.innerHTML=`<section class="scr dm">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>',noProf:1})}<div class="empty"><b>ما قدرنا نفتح المحادثة</b><span>تأكد من الاتصال وجرّب مرة ثانية.</span><button class="btn" id="dmTry">جرّب مرة ثانية</button></div></section>`;$('dmTry').onclick=()=>dmPage(u);return}
  if(!t){v.innerHTML=`<section class="scr dm">${topbar({back:1,title:'الرسائل',noProf:1})}<div class="empty"><b>ما نقدر نفتح هذي المحادثة</b><a href="#inbox">الرسائل</a></div></section>`;return}
  const o=t.user,why={blocked:t.i_blocked?'حظرت هذا الحساب. فك الحظر عشان تراسله.':'ما تقدر تراسل هذا الحساب.',closed:'هذا القارئ قفل الرسائل.',following_only:'هذا القارئ يستقبل رسائل من اللي يتابعهم بس.',no_username:'اختار يوزر عشان تراسل.'}[t.can];
  const MS=new Map(),oname=esc(o.display_name||o.username);
  /* the message a reply answers, above it; tapping it goes to that message */
  const quote=r=>r?`<button type="button" class="bb-q" data-to="${r.id}"><b>${r.mine?'أنت':oname}</b><span dir="auto">${esc(msgPreview(r.body).slice(0,140))}</span></button>`:'';
  const bubbles=ms=>ms.map(m=>{MS.set(+m.id,m);return `<div class="bb${m.mine?' me':''}" data-id="${m.id}">${quote(m.reply)}${bookMsg(m.body)||`<p dir="auto">${esc(m.body)}</p>`}<small>${dmTime(m.created_at)}</small></div>`}).join('');
  const EMPTY='<p class="sub dm-empty">ابدأ المحادثة عن كتاب. الرسائل نص بس.</p>';
  v.innerHTML=`<section class="scr dm">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(o.username)+'</bdi>',noProf:1,extra:`<button class="tb-i" id="dmMore" aria-label="خيارات">${DOTS}</button>`})}
    <a class="dm-who" href="#u-${esc(o.username)}">${avatarHTML(o)}<span><b>${nameHTML(o)}</b><small>شوف صفحته</small></span></a>
    <div class="dm-list" id="dml">${t.messages.length?bubbles(t.messages):EMPTY}</div>
    ${why?`<p class="dm-no">${why}</p>`:`<form class="composer dm-c" id="dmf"><div class="dm-re" id="dmRe" hidden><span><b></b><small dir="auto"></small></span><button type="button" id="dmReX" aria-label="إلغاء الرد">×</button></div><input id="dmi" dir="auto" maxlength="2000" placeholder="اكتب رسالة…" autocomplete="off" aria-label="رسالة"><button class="send" id="dms" aria-label="أرسل"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>`}</section>`;
  const list=$('dml'),toEnd=()=>{scrollTo(0,document.body.scrollHeight)};toEnd();
  /* like the reading partner's chat: tapping the field keeps it (and the newest message) right above the keyboard. The
     field is sticky at the page's end; when the keyboard comes up with the page not at its end, the phone leaves the
     field under the keyboard. Twice: the keyboard takes a moment to finish coming up. */
  {const di=$('dmi');if(di)di.onfocus=()=>{if(TOUCH.matches)[320,700].forEach(t=>setTimeout(()=>{if(document.activeElement===di)toEnd()},t))}}
  let last=t.messages.length?t.messages[t.messages.length-1].id:0;
  /* «احذف المحادثة» sits with the block option: it goes for this reader only */
  $('dmMore').onclick=()=>userMenu(o.username,t.i_blocked,()=>dmPage(u),0,list.querySelector('.bb')?{html:`<button class="opt danger" id="dmClr"><span><b>احذف المحادثة</b><small>تنحذف من عندك بس، وتبقى عند <bdi dir="ltr">@${esc(o.username)}</bdi></small></span></button>`,
    wire:()=>{$('dmClr').onclick=async()=>{if(!confirm('تحذف المحادثة كلها من عندك؟'))return;try{await SA().rpc('clear_thread',{p_username:o.username},DM_MS);closeSheet();toast('انحذفت المحادثة');location.replace('#inbox')}catch(e){toast('ما قدرنا نحذفها')}}}}:null);
  /* the reply being written: shown above the field until it is sent or closed */
  let re=null;const reBox=$('dmRe');
  const setRe=m=>{re=m;if(!reBox)return;reBox.hidden=!m;if(m){reBox.querySelector('b').innerHTML=m.mine?'ترد على رسالتك':'ترد على '+oname;reBox.querySelector('small').textContent=msgPreview(m.body).slice(0,140);$('dmi').focus()}};
  if(reBox)$('dmReX').onclick=()=>setRe(null);
  const jump=id=>{const b=list.querySelector(`.bb[data-id="${id}"]`);if(!b){toast('الرسالة الأصلية أقدم من المعروض هنا');return}b.scrollIntoView({block:'center',behavior:'smooth'});b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),1400)};
  /* tap a message: reply to it; report it if it is theirs (the admin page gets it with its text, the sender is not
     told), delete it if it is yours (it goes for both of you) */
  let swiped=0;
  list.onclick=e=>{if(Date.now()-swiped<450)return;const q=e.target.closest('.bb-q');if(q){jump(+q.dataset.to);return}
    const b=e.target.closest('.bb[data-id]');if(!b||b.classList.contains('sending'))return;const mine=b.classList.contains('me');if(!mine&&e.target.closest('a'))return;
    const id=+b.dataset.id,m=MS.get(id)||{id,mine,body:''},p=b.querySelector('p'),txt=p?p.textContent:'كتاب مرسل';
    openSheet(shHead(mine?'رسالتك':'رسالة من <bdi dir="ltr">@'+esc(o.username)+'</bdi>')+`<p class="dm-pv" dir="auto">${esc(txt.length>160?txt.slice(0,160)+'…':txt)}</p>`
      +(reBox?`<button class="opt" id="dmRp"><span><b>رد على الرسالة</b></span></button>`:'')
      +(mine?`<button class="opt danger" id="dmDel"><span><b>احذف الرسالة</b><small>تنحذف عندك وعند <bdi dir="ltr">@${esc(o.username)}</bdi></small></span></button>`
        :`<button class="opt danger" id="dmRep"><span><b>بلّغ عن الرسالة</b><small>توصل للإدارة مع نصها، وصاحبها ما يدري إنك بلّغت</small></span></button>`));
    const rp=$('dmRp');if(rp)rp.onclick=()=>{closeSheet();setRe(m)};
    if(mine)$('dmDel').onclick=async()=>{try{const ok=await SA().rpc('delete_message',{p_id:id},DM_MS);closeSheet();if(ok){b.remove();MS.delete(id);if(re&&re.id===id)setRe(null);if(!list.querySelector('.bb'))list.innerHTML=EMPTY;toast('انحذفت الرسالة')}else toast('ما قدرنا نحذفها')}catch(x){toast('ما قدرنا نحذفها')}};
    else $('dmRep').onclick=async()=>{try{const ok=await SA().rpc('report_message',{p_id:id},DM_MS);closeSheet();toast(ok?'وصلنا بلاغك، شكرًا':'ما قدرنا')}catch(x){closeSheet();toast((x.message||'').includes('slow_down')?'شوي شوي، جرّب بعد دقيقة':'ما قدرنا')}}};
  /* drag a message towards the middle to reply to it, as in other chat apps: theirs to the right, yours to the left.
     The same reply as «رد على الرسالة» in the sheet. The bubbles take up-and-down scrolling only (touch-action), so a
     sideways drag reaches here; one that turns into a scroll is dropped. */
  if(reBox){let sw=null;const GO=48,
    end=e=>{if(!sw)return;const{b,d,on}=sw;sw=null;if(!on)return;b.classList.remove('drag','go');b.style.transform='';swiped=Date.now();
      if(d>=GO&&e.type==='pointerup'){const m=MS.get(+b.dataset.id);if(m)setRe(m)}};
    list.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const b=e.target.closest('.bb[data-id]');sw=b&&!b.classList.contains('sending')?{b,x:e.clientX,y:e.clientY,dir:b.classList.contains('me')?-1:1,d:0,on:0}:null});
    list.addEventListener('pointermove',e=>{if(!sw)return;const dx=(e.clientX-sw.x)*sw.dir,dy=Math.abs(e.clientY-sw.y);
      if(!sw.on){if(dy>10&&dy>dx){sw=null;return}if(dx<10)return;sw.on=1;sw.b.classList.add('drag')}
      sw.d=Math.max(0,Math.min(72,dx));sw.b.style.transform=`translateX(${sw.d*sw.dir}px)`;sw.b.classList.toggle('go',sw.d>=GO)});
    list.addEventListener('pointerup',end);list.addEventListener('pointercancel',end)}
  /* bring the page in line with the server: add what is new, take away what was deleted. One at a time; a call that
     comes while one is running runs right after it, so a message that lands in between is not left for the poll. */
  let busy=false,again=false;
  const sync=async()=>{if(busy){again=true;return null}busy=true;let n=null;try{n=await SA().rpc('dm_thread',{p_username:u},DM_MS)}catch(e){}busy=false;
    if(n&&here()&&list.isConnected){
      const have=new Set(n.messages.map(m=>m.id)),lo=n.messages.length?n.messages[0].id:Infinity;list.querySelectorAll('.bb[data-id]').forEach(b=>{const id=+b.dataset.id;if((id>=lo||!n.messages.length)&&!have.has(id)){b.remove();MS.delete(id)}});
      const fresh=n.messages.filter(m=>m.id>last&&!list.querySelector(`[data-id="${m.id}"]`));if(fresh.length){const em=list.querySelector('.dm-empty');em&&em.remove();list.insertAdjacentHTML('beforeend',bubbles(fresh));last=fresh[fresh.length-1].id;toEnd()}}
    if(again){again=false;return sync()}return n};
  const f=$('dmf');if(f)f.onsubmit=async e=>{e.preventDefault();const i=$('dmi'),body=i.value.trim();if(!body)return;i.value='';const rp=re,was=last;setRe(null);
    const tmp=document.createElement('div');tmp.className='bb me sending';tmp.innerHTML=`${quote(rp)}<p dir="auto">${esc(body)}</p><small>…</small>`;const em=list.querySelector('.dm-empty');em&&em.remove();list.appendChild(tmp);toEnd();
    try{const m=await SA().rpc('send_message',rp?{p_username:o.username,p_body:body,p_reply:rp.id}:{p_username:o.username,p_body:body},DM_MS);if(list.querySelector(`[data-id="${m.id}"]`))tmp.remove();else tmp.outerHTML=bubbles([m]);last=Math.max(last,m.id)}
    catch(x){
      /* no answer in time: the message may have gone through all the same, so look before saying it didn't */
      if(x&&x.code==='timeout'){const n=await sync();if(n&&n.messages.some(m=>m.mine&&m.id>was&&m.body===body)){tmp.remove();return}}
      tmp.remove();if(!i.value){i.value=body;if(rp&&MS.has(rp.id))setRe(rp)}if(!list.querySelector('.bb'))list.innerHTML=EMPTY;
      const k=(x.message||'').match(/blocked|closed|following_only|slow_down|no_username/);toast(k?{blocked:'ما تقدر تراسله',closed:'قفل الرسائل',following_only:'يستقبل من اللي يتابعهم بس',slow_down:'شوي شوي، جرّب بعد دقيقة',no_username:'اختار يوزر أول'}[k[0]]:'ما وصلت، جرّب مرة ثانية')}};
  dmSync=sync;dmHear(m=>{if(m.sender===o.id)sync();else refreshBadges(1)});
  dmPoll=setInterval(()=>{if(!here()){if(route.cur!=='dm')dmStop();return}if(document.visibilityState==='visible')sync()},15000);
  refreshBadges(1)}
addEventListener('hashchange',()=>{const h=location.hash;if(!h.startsWith('#dm-')&&h!=='#inbox')dmStop()});
/* back on the app (from the background, or from a notification): don't wait for the poll */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&route.cur==='dm'&&dmSync)dmSync()});

/* ---------- block / unblock, from a profile or a conversation ---------- */
function userMenu(username,blocked,after,rmId,more){openSheet(shHead('<bdi dir="ltr">@'+esc(username)+'</bdi>')+(rmId?`<button class="opt" id="umR"><span><b>شيله من متابعيني</b><small>ما راح يوصله تنبيه. يقدر يتابعك مرة ثانية، وإذا حسابك خاص يحتاج موافقتك.</small></span></button>`:'')+`<button class="opt" id="umB"><span><b>${blocked?'فك الحظر':'احظر هذا الحساب'}</b><small>${blocked?'يقدر يتابعك ويراسلك مرة ثانية حسب إعداداتك.':'ما يقدر يتابعك ولا يراسلك ولا يلقى صفحتك، وتنشال المتابعة بينكم.'}</small></span></button>`+(more?more.html:''));if(more)more.wire();
  $('umB').onclick=async()=>{if(!blocked&&!confirm('تحظر @'+username+'؟'))return;try{await SA().rpc('block_user',{p_username:username,p_on:!blocked});closeSheet();toast(blocked?'فكّينا الحظر':'حظرناه');after&&after()}catch(e){toast('ما قدرنا')}};
  if(rmId)$('umR').onclick=async()=>{if(!confirm('تشيل @'+username+' من متابعينك؟'))return;try{await SA().removeFollower(rmId);closeSheet();toast('شلناه من متابعينك');after&&after()}catch(e){toast('ما قدرنا')}}}
async function blocksSheet(){openSheet(shHead('الحسابات المحظورة')+'<div class="up-load"><i></i></div>');let list=[];try{list=await SA().rpc('my_blocks')}catch(e){}
  openSheet(shHead('الحسابات المحظورة')+(list.length?list.map(x=>`<div class="ul-row"><span class="ul-a">${avatarHTML(x)}<span><b>${nameHTML(x)}</b><small dir="ltr">@${esc(x.username)}</small></span></span><button class="btn sm" data-ub="${esc(x.username)}">فك الحظر</button></div>`).join(''):'<p class="sub">ما حظرت أحد.</p>'));
  $('sheetIn').querySelectorAll('[data-ub]').forEach(b=>b.onclick=async()=>{try{await SA().rpc('block_user',{p_username:b.dataset.ub,p_on:false});b.closest('.ul-row').remove();toast('فكّينا الحظر')}catch(e){toast('ما قدرنا')}})}

/* ---------- delete account: explains what goes, asks the member to type their username, then deletes for good ---------- */
function deleteAccountSheet(){const u=(PROF&&PROF.username)||'';const word=u||'احذف';
  openSheet(shHead('حذف الحساب')+`<div class="del-acc"><p>لو حذفت حسابك ينحذف نهائيًا ومن غير رجعة:</p>
    <ul><li>ملفك وصورتك ويوزرك</li><li>مراجعاتك وتقييماتك ولايكاتك</li><li>متابعاتك ومتابعينك</li><li>رسايلك (عندك وعند اللي راسلتهم)</li><li>مكتبتك وقوائمك المحفوظة في الحساب</li><li>طلبات الكتب والحظر</li></ul>
    <label class="field"><span>اكتب <b dir="ltr">${esc(word)}</b> عشان نتأكد</span><input id="delW" autocomplete="off" autocapitalize="off" dir="auto"></label>
    <button class="btn wide danger" id="delGo" disabled>احذف حسابي نهائيًا</button></div>`);
  const i=$('delW'),g=$('delGo');i.oninput=()=>{g.disabled=i.value.trim().replace(/^@/,'').toLowerCase()!==word.toLowerCase()};
  g.onclick=async()=>{g.disabled=true;g.textContent='جاري الحذف…';
    try{await SA().deleteAccount();try{localStorage.removeItem('bookly-v2');localStorage.removeItem('bookly-auth')}catch(e){}
      closeSheet();toast('انحذف حسابك. نتمنى نشوفك مرة ثانية');setTimeout(()=>{location.hash='#home';location.reload()},900)}
    catch(e){g.disabled=false;g.textContent='احذف حسابي نهائيًا';toast('ما قدرنا نحذف الحساب، جرّب مرة ثانية')}}}

/* ---------- notifications (#notifs): new followers, likes on your reviews, follow requests, approved book requests ---------- */
function ago(t){const s=(Date.now()-new Date(t))/1e3;const u=EN?['now','m','h','d']:['الحين',' د',' س',' ي'];return s<60?u[0]:s<3600?num(Math.floor(s/60))+u[1]:s<86400?num(Math.floor(s/3600))+u[2]:s<604800?num(Math.floor(s/86400))+u[3]:dShort(t)}
function ntFollowBtn(x){return x.my_follow==='accepted'?`<button class="btn sm nt-b" data-nf="${x.user_id}" data-st="accepted">تتابعه</button>`:x.my_follow==='pending'?`<button class="btn sm nt-b" data-nf="${x.user_id}" data-st="pending">طلبت</button>`:`<button class="btn sm acc nt-b" data-nf="${x.user_id}" data-st="">${ADDP}تابِعه</button>`}
async function notifsPage(){const v=$('view');const tb=topbar({back:1,title:'التنبيهات',noProf:1});
  if(!ACC){v.innerHTML=`<section class="scr">${tb}<div class="empty"><b>سجّل دخولك</b><span>عشان تشوف مين تابعك وعجبته مراجعاتك.</span></div></section>`;return}
  v.innerHTML=`<section class="scr ntf">${tb}<div class="up-load"><i></i></div></section>`;
  if(!SA()){addEventListener('bookly-auth-ready',()=>{if(route.cur==='notifs')notifsPage()},{once:true});return}
  let list=[],reqs=[];try{[list,reqs]=await Promise.all([SA().rpc('my_notifications',{p_limit:60}),SA().rpc('follow_requests').catch(()=>[])])}catch(e){}
  if(route.cur!=='notifs')return;list=list||[];reqs=reqs||[];ucache(list);
  const who=x=>`<a class="nt-a" href="#u-${esc(x.username)}">${avatarHTML(x)}</a>`,nm=x=>`<a href="#u-${esc(x.username)}"><b>${nameHTML(x)}</b></a>`;
  /* an approved book request has no reader behind it: Booksle's own mark, the book, and a tap to the book (or, for a
     batch approved together, to «طلباتي») */
  const reqRow=x=>{const ws=x.items.map(i=>W[i.work_id]).filter(Boolean),one=x.items.length===1,w=ws[0],ed=w&&edOf(w);
    const txt=one?`<b>نبشرك 🎉</b> انقبل طلبك «${esc(ed?ed.t:x.items[0].title)}» وصار في Booksle`:EN?`<b>Good news 🎉</b> ${num(x.items.length)} of your book requests were approved and are now on Booksle`:`<b>نبشرك 🎉</b> انقبلت ${kutub(x.items.length)} من طلباتك، وصارت في Booksle`;
    const side=one&&w?`<a class="nt-c" href="#book-${w.id}">${face(w,ed)}</a>`:`<span class="nt-cs">${ws.slice(0,3).map(v=>face(v,edOf(v))).join('')}</span>`;
    return `<div class="nt-r nt-rq${x.new?' new':''}"${one?'':' data-myreq'}><span class="nt-a nt-bk">${BOOKQ}</span><p class="nt-t">${txt} <small>${ago(x.at)}</small></p>${side}</div>`};
  const row=x=>{const w=x.work_id&&W[x.work_id],ed=w&&edOf(w);
    const txt=x.kind==='like'?`${nm(x)} عجبته مراجعتك${w?` لـ «${esc(ed.t)}»`:''}`:`${nm(x)} بدأ يتابعك`;
    const side=x.kind==='like'&&x.my_follow==='accepted'&&w?`<a class="nt-c" href="#book-${w.id}">${face(w,ed)}</a>`:ntFollowBtn(x);
    return `<div class="nt-r${x.new?' new':''}">${who(x)}<p class="nt-t">${txt} <small>${ago(x.at)}</small></p>${side}</div>`};
  /* requests approved together (within two minutes) read as one line */
  const merged=[];for(const x of list){const p=merged[merged.length-1];
    if(x.kind==='request'&&p&&p.kind==='requests'&&Math.abs(new Date(p.at)-new Date(x.at))<12e4){p.items.push(x);p.new=p.new||x.new}
    else merged.push(x.kind==='request'?{kind:'requests',at:x.at,new:x.new,items:[x]}:x)}
  const any=x=>x.kind==='requests'?reqRow(x):row(x);
  const today=merged.filter(x=>Date.now()-new Date(x.at)<864e5),older=merged.filter(x=>Date.now()-new Date(x.at)>=864e5);
  v.innerHTML=`<section class="scr ntf">${tb}
    ${reqs.length?`<div class="sec"><h2>طلبات المتابعة <span class="sec-n">${num(reqs.length)}</span></h2></div><div class="grp-b">${reqs.map(x=>`<div class="nt-r">${who(x)}<p class="nt-t">${nm(x)} يبي يتابعك</p><span class="ul-act"><button class="btn sm acc" data-ok="${x.id}">وافق</button><button class="btn sm" data-no="${x.id}">لا</button></span></div>`).join('')}</div>`:''}
    ${today.length?`<div class="sec"><h2>اليوم</h2></div><div class="grp-b">${today.map(any).join('')}</div>`:''}
    ${older.length?`<div class="sec"><h2>قبل</h2></div><div class="grp-b">${older.map(any).join('')}</div>`:''}
    ${list.length||reqs.length?'':`<div class="empty"><b>ما فيه تنبيهات للحين</b><span>لما أحد يتابعك أو تعجبه مراجعتك، يطلع هنا.</span><a href="#me" id="ntFind">ادعُ أصدقاءك</a></div>`}
  </section>`;
  const nf=$('ntFind');if(nf)nf.onclick=e=>{e.preventDefault();findReadersSheet()};
  v.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().acceptFollower(b.dataset.ok);toast('وافقت');notifsPage();refreshBadges(1)}catch(e){b.disabled=false;toast('ما قدرنا')}});
  v.querySelectorAll('[data-no]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().removeFollower(b.dataset.no);b.closest('.nt-r').remove();refreshBadges(1)}catch(e){b.disabled=false;toast('ما قدرنا')}});
  const bindNF=b=>b.onclick=async()=>{if(!needUser(()=>notifsPage()))return;const id=b.dataset.nf,st=b.dataset.st;
    if(st&&!confirm(st==='pending'?'تلغي طلب المتابعة؟':'تلغي متابعته؟'))return;b.disabled=true;
    try{let ns='';if(st)await SA().unfollow(id);else ns=await SA().follow(id);mePage.at=0;
      v.querySelectorAll(`[data-nf="${id}"]`).forEach(x=>{x.insertAdjacentHTML('afterend',ntFollowBtn({user_id:id,my_follow:ns}));const n=x.nextElementSibling;x.remove();bindNF(n)});
      toast(ns==='pending'?'أرسلنا طلب المتابعة':ns?'صرت تتابعه':'ألغينا')}catch(e){b.disabled=false;toast('ما قدرنا')}};
  v.querySelectorAll('[data-nf]').forEach(bindNF);
  v.querySelectorAll('[data-myreq]').forEach(r=>r.onclick=()=>myRequestsSheet());
  if(list.some(x=>x.new)||BADGE.nt){try{await SA().rpc('notif_seen')}catch(e){}BADGE.nt=0;paintBadges()}}

/* ---------- admin (#admin): book requests and the review queue. The server checks is_admin on every call. ---------- */
/* AI usage per function (ai_usage_report, admins only): calls, tokens, cost from the model's real prices */
const FN_AR={advisor:'شريك القراءة',moderation:'فحص المراجعات',classify:'تصنيف الكتب',covercheck:'فحص الأغلفة',authors:'البحث عن الكتّاب',other:'غيره'};
/* The report keeps its place while it loads: the first time, a block as tall as the last report seen on this device
   (300px before any; the page used to grow ~300px when the numbers came); switching the period keeps the old numbers, dimmed, until the new ones arrive. */
async function aiReport(box,days){if(box.querySelector('.ai-tot'))box.setAttribute('aria-busy','true');else{let h=300;try{h=+localStorage.getItem('bookly-ai-h')||300}catch(e){}box.innerHTML=`<div class="ai-sk" aria-busy="true" style="min-height:${h}px"><div class="up-load"><i></i></div></div>`}
  let r=null;try{r=await SA().rpc('ai_usage_report',{p_days:days})}catch(e){}
  if(!box.isConnected)return;box.removeAttribute('aria-busy');if(!r){box.innerHTML='<p class="sub">ما قدرنا نجيب التقرير.</p>';return}
  const usd=n=>'US\x24'.slice(2)+(+n||0).toFixed((+n||0)<1?4:2),k=n=>num(Math.round((+n||0)/100)/10)+'K';
  box.innerHTML=`<div class="seg" role="group" style="margin:12px 0">${[1,7,30].map(d=>`<button data-ad="${d}" aria-pressed="${days===d}">${d===1?(EN?'Today':'اليوم'):EN?'Last '+num(d)+' days':'آخر '+num(d)+' يوم'}</button>`).join('')}</div>
    <div class="ai-tot"><div><b>${usd(r.total.cost)}</b><span>التكلفة</span></div><div><b>${num(r.total.calls||0)}</b><span>استدعاء</span></div></div>
    ${r.by_fn.length?`<div class="ai-tbl" role="table">${r.by_fn.map(x=>`<div class="ai-r" role="row"><b>${esc(FN_AR[x.fn]||x.fn)}<small>${esc(x.model)}${x.source==='import'?' · الاستيراد':''}</small></b>
      <span>${num(x.calls)} استدعاء${x.failed?` · <em>${num(x.failed)} فشل</em>`:''}</span>
      <span>دخل ${k(x.input)} (منها مخزّن ${k(x.cached)}) · خرج ${k(x.output)} (تفكير ${k(x.reasoning)})${x.web?' · بحث '+num(x.web):''}</span>
      <span><b>${x.cost==null?'—':usd(x.cost)}</b>${x.cost_per_call!=null?' · '+usd(x.cost_per_call)+' للاستدعاء':''}${x.avg_ms?' · '+num(Math.round(x.avg_ms/100)/10)+' ث':''}</span></div>`).join('')}</div>`:'<p class="sub">ما فيه استدعاءات في هالفترة.</p>'}`;
  try{localStorage.setItem('bookly-ai-h',String(box.offsetHeight))}catch(e){}
  box.querySelectorAll('[data-ad]').forEach(b=>b.onclick=()=>{aiReport.d=+b.dataset.ad;aiReport(box,aiReport.d)})}
async function adminPage(tab){const v=$('view');tab=tab||adminPage.tab||'req';adminPage.tab=tab;
  const tb=topbar({back:1,title:'الإدارة',noProf:1});v.innerHTML=`<section class="scr adm">${tb}<div class="up-load"><i></i></div></section>`;
  let q=null;try{q=await SA().rpc('admin_queue')}catch(e){}if(route.cur!=='admin')return;
  if(!q){v.innerHTML=`<section class="scr adm">${tb}<div class="empty"><b>هذي الصفحة للإدارة بس</b><a href="#home">الرئيسية</a></div></section>`;return}
  adminPage.q=q;
  v.innerHTML=`<section class="scr adm">${tb}<div class="seg seg-x" role="group" id="admT" style="margin-top:6px"></div><div id="admB"></div></section>`;
  /* six tabs do not fit one row on a phone: .seg-x lays them out three to a row, all in sight */
  $('admT').onclick=e=>{const b=e.target.closest('[data-at]');if(b&&b.dataset.at!==adminPage.tab){adminPage.tab=b.dataset.at;admDraw()}};
  admDraw()}
/* fresh counts after an action, drawn in place (the page stays where it is) */
async function admReload(){let q=null;try{q=await SA().rpc('admin_queue')}catch(e){}if(q&&route.cur==='admin'&&$('admB')){adminPage.q=q;admDraw()}}
/* Switching tabs used to rebuild the whole page and ask the server again: the page went blank for 0.2 s and jumped.
   The queue from opening the page is kept; a tab switch only redraws the tabs and the list under them. */
function admDraw(){const tab=adminPage.tab,q=adminPage.q,tt=$('admT'),v=$('admB');if(!q||!tt||!v)return;
  const rq=q.requests||[],rv=q.reviews||[],dm=q.messages||[],spq=q.spines||[],cvq=q.covers||[];
  const catOpts=CATS.map(([k,n,ss])=>`<optgroup label="${esc(n)}">${ss.map(x=>`<option value="${k}:${esc(SUB_AR[x]||x)}">${esc(x)}</option>`).join('')}</optgroup>`).join('');
  tt.innerHTML=`<button data-at="req" aria-pressed="${tab==='req'}">طلبات الكتب ${rq.length?'('+num(rq.length)+')':''}</button><button data-at="rv" aria-pressed="${tab==='rv'}">المراجعات ${rv.length?'('+num(rv.length)+')':''}</button><button data-at="dm" aria-pressed="${tab==='dm'}">الرسائل ${dm.length?'('+num(dm.length)+')':''}</button><button data-at="sp" aria-pressed="${tab==='sp'}">الكعوب ${spq.length?'('+num(spq.length)+')':''}</button><button data-at="cv" aria-pressed="${tab==='cv'}">الأغلفة ${cvq.length?'('+num(cvq.length)+')':''}</button><button data-at="ai" aria-pressed="${tab==='ai'}">استهلاك الذكاء</button>`;
  v.innerHTML=`${tab==='ai'?'<div id="aiRep"><div class="up-load"><i></i></div></div>':tab==='cv'?(cvq.length?cvq.map(x=>{const w=W[x.work_id];
      /* a cover a reader photographed for an edition that has none */
      return `<div class="adm-c" data-cv="${x.id}"><div class="adm-h"><b dir="auto">${esc(x.title||x.work_id)}</b><small>${w?esc(aName(w,x.lang))+' · ':''}${x.publisher?esc(x.publisher)+' · ':''}${x.lang==='en'?'النسخة الإنجليزية':'النسخة العربية'} · صوّره <bdi dir="ltr">@${esc(x.username)}</bdi> · ${dShort(x.created_at)}</small></div>
        <div class="adm-spc"><figure><a href="${esc(SA().coverSugUrl(x.path))}" target="_blank" rel="noopener"><img class="cv" src="${esc(SA().coverSugUrl(x.path))}" alt="الغلاف اللي صوّره القارئ" loading="lazy"></a><figcaption>الصورة</figcaption></figure></div>
        <p class="sub">تأكد إنه غلاف نفس الكتاب ونفس النسخة، وواضح ومقصوص صح. لو اعتمدته يصير غلاف النسخة للكل.</p>
        <div class="adm-b"><button class="btn acc sm" data-a="approve">اعتمده</button><button class="btn sm" data-a="reject">ارفضه</button>${w?`<a class="btn sm" href="#book-${esc(x.work_id)}">افتح الكتاب</a>`:''}</div></div>`}).join(''):'<div class="empty"><b>ما فيه أغلفة تنتظر</b></div>'):tab==='sp'?(spq.length?spq.map(x=>{const w=W[x.work_id],ed=w?edOf(w):null;
      /* a spine a reader shared: the new photo, the book's cover, and the spine readers see now if there is one */
      return `<div class="adm-c" data-sp="${x.id}"><div class="adm-h"><b>${ed?esc(ed.t):esc(x.work_id)}</b><small>${ed?esc(aName(w,ed.lang))+' · ':''}شاركه <bdi dir="ltr">@${esc(x.username)}</bdi> · ${dShort(x.created_at)}</small></div>
        <div class="adm-spc"><figure><img src="${esc(SA().spineUrl(x.path))}" alt="الكعب اللي شاركه القارئ" loading="lazy"><figcaption>الجديد</figcaption></figure>${ed&&ed.img?`<figure><img class="cv" src="${esc(ed.img)}" alt="غلاف الكتاب" loading="lazy"><figcaption>الغلاف</figcaption></figure>`:''}${x.current_path?`<figure><img src="${esc(SA().spineUrl(x.current_path))}" alt="الكعب الحالي" loading="lazy"><figcaption>الحالي</figcaption></figure>`:''}</div>
        <p class="sub">تأكد إنه كعب نفس الكتاب، وواضح وكامل، وما فيه شي ثاني غير الكعب.${x.current_path?' لو اعتمدته ياخذ مكان الكعب الحالي.':''}</p>
        <div class="adm-b"><button class="btn acc sm" data-a="approve">اعتمده</button><button class="btn sm" data-a="reject">ارفضه</button></div></div>`}).join(''):'<div class="empty"><b>ما فيه كعوب تنتظر</b></div>'):tab==='dm'?(dm.length?dm.map(m=>`<div class="adm-c" data-mr="${m.id}"><div class="adm-h"><b>رسالة من <bdi dir="ltr">@${esc(m.sender||'—')}</bdi></b><small>بلّغ عنها <bdi dir="ltr">@${esc(m.reporter||'—')}</bdi> · ${dShort(m.created_at)}${m.report_count>1?' · '+num(m.report_count)+' بلاغ':''}${m.still_there?'':' · صاحبها حذفها'}</small></div>
        <p class="dm-pv" dir="auto">${bookMsg(m.body)?'كتاب مرسل':esc(m.body)}</p>
        <div class="adm-b">${m.still_there?'<button class="btn sm ghost-danger" data-a="remove">احذف الرسالة</button>':''}<button class="btn sm" data-a="dismiss">سكّر البلاغ</button></div></div>`).join(''):'<div class="empty"><b>ما فيه بلاغات</b></div>'):tab==='req'?(rq.length?rq.map(r=>`<form class="adm-c" data-rq="${r.id}">
        ${r.cover_path&&SA().requestCoverUrl?`<a class="adm-cv" href="${esc(SA().requestCoverUrl(r.cover_path))}" target="_blank" rel="noopener"><img src="${esc(SA().requestCoverUrl(r.cover_path))}" alt="الغلاف اللي صوّره القارئ" loading="lazy"></a>`:''}<div class="adm-h"><b>${esc(r.title)}</b><small>${esc(r.author||'بدون كاتب')} · طلبه <bdi dir="ltr">@${esc(r.username)}</bdi> · ${dShort(r.created_at)}</small>${r.isbn?`<small dir="ltr">ISBN ${esc(r.isbn)}</small>`:''}${r.auto_note?`<small class="adm-why">${esc(r.auto_note)}</small>`:''}${r.note?`<p>${esc(r.note)}</p>`:''}</div>
        <p class="sub">تأكد من البيانات من مصدر موثوق قبل ما تعتمد.</p>
        <label class="field"><span>العنوان</span><input name="t" value="${esc(r.title)}" dir="auto" required></label>
        <div class="adm-2"><label class="field"><span>الكاتب بالعربي</span><input name="aa" value="${esc(r.author||'')}" required></label><label class="field"><span>بالإنجليزي</span><input name="ae" dir="ltr"></label></div>
        <label class="field"><span>التصنيف</span><select name="c" required><option value="">اختار…</option>${catOpts}</select></label>
        <div class="adm-2"><label class="field"><span>اللغة</span><select name="l"><option value="ar">عربي</option><option value="en">English</option></select></label><label class="field"><span>سنة النشر</span><input name="y" inputmode="numeric" maxlength="6"></label></div>
        <div class="adm-2"><label class="field"><span>الناشر</span><input name="p"></label><label class="field"><span>ISBN</span><input name="i" value="${esc(r.isbn||'')}" dir="ltr"></label></div>
        <div class="adm-2"><label class="field"><span>عدد الصفحات</span><input name="pg" inputmode="numeric" maxlength="5" dir="ltr"></label>${r.cover_path?`<label class="adm-ck"><input type="checkbox" name="ph" checked><span>استخدم صورة القارئ كغلاف</span></label>`:''}</div>
        <label class="field"><span>نبذة بدون حرق</span><textarea name="d" rows="3" maxlength="1200" placeholder="الموضوع، الفترة، الأسلوب، لمين يناسب"></textarea></label>
        <label class="field"><span>أو هو موجود أصلًا؟ اكتب رقم الكتاب في Booksle</span><input name="x" dir="ltr" placeholder="مثلًا shaqqa"></label>
        <div class="adm-b"><button class="btn acc" data-ok>اعتمد وأضفه</button><button type="button" class="btn" data-no>ارفض</button></div></form>`).join(''):'<div class="empty"><b>ما فيه طلبات</b></div>')
    :(rv.length?rv.map(r=>{const w=W[r.work_id];return `<div class="adm-c" data-rv="${r.id}"><div class="adm-h"><b>${w?esc(edOf(w).t):esc(r.work_id)}</b><small><bdi dir="ltr">@${esc(r.username)}</bdi> · ${{pending:'تنتظر',hidden:'مخفية',published:'منشورة'}[r.status]}${r.report_count?' · '+num(r.report_count)+' بلاغ':''}</small>${r.mod_note?`<small class="adm-why">${esc(r.mod_note)}</small>`:''}${(r.reports||[]).length?`<small class="adm-why">البلاغات: ${r.reports.map(esc).join('، ')}</small>`:''}</div>
        ${r.rating?starsHTML(r.rating):''}<div class="rvw-b">${rvParts(r,1)}</div>
        <div class="adm-b"><button class="btn acc sm" data-a="publish">انشرها</button><button class="btn sm" data-a="hide">أخفها</button><button class="btn sm ghost-danger" data-a="delete">احذفها</button></div></div>`}).join(''):'<div class="empty"><b>ما فيه شي ينتظرك</b></div>')}`;
  {const ar=$('aiRep');if(ar)aiReport(ar,aiReport.d||7)}
  v.querySelectorAll('[data-rq]').forEach(f=>{const id=f.dataset.rq,g=n=>f.elements[n].value.trim();
    f.onsubmit=async e=>{e.preventDefault();const ex=g('x');if(!ex&&(!g('t')||!g('aa')||!g('c'))){toast('العنوان والكاتب والتصنيف لازمة');return}
      try{const wid=await SA().rpc('admin_approve_request',{p_id:id,p_title:g('t'),p_author_ar:g('aa'),p_author_en:g('ae'),p_cat:g('c'),p_lang:g('l'),p_desc:g('d'),p_year:g('y'),p_publisher:g('p'),p_isbn:g('i'),p_existing_work:ex||null,p_pages:g('pg')||null,p_use_photo:!!(f.elements.ph&&f.elements.ph.checked)});
        toast('اعتمدناه ('+wid+'). يطلع في الفهرس خلال ٥ دقايق');admReload();setTimeout(reqSync,45000)}   /* the admin's own copy of the book, if this was theirs */catch(x){toast((x.message||'').includes('no_such_work')?'ما فيه كتاب بهذا الرقم':'ما قدرنا: '+(x.message||''))}};
    f.querySelector('[data-no]').onclick=async()=>{const note=prompt('سبب الرفض (يشوفه صاحب الطلب، اختياري)')||'';try{await SA().rpc('admin_reject_request',{p_id:id,p_note:note});toast('رفضناه');admReload()}catch(x){toast('ما قدرنا')}}});
  v.querySelectorAll('[data-mr]').forEach(c=>c.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;if(a==='remove'&&!confirm('تحذف الرسالة عند الطرفين؟'))return;
    try{await SA().rpc('admin_message_report',{p_id:+c.dataset.mr,p_action:a});toast(a==='remove'?'حذفناها':'سكّرنا البلاغ');c.remove()}catch(x){toast('ما قدرنا')}}));
  v.querySelectorAll('[data-cv]').forEach(c=>c.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;b.disabled=true;
    try{await SA().rpc('admin_cover',{p_id:c.dataset.cv,p_action:a});toast(a==='approve'?'اعتمدناه. صار غلاف النسخة':'رفضناه');q.covers=(q.covers||[]).filter(x=>x.id!==c.dataset.cv);admDraw()}catch(x){b.disabled=false;toast(/has_cover/.test(x&&x.message||'')?'النسخة صار لها غلاف من قبل':'ما قدرنا')}}));
  v.querySelectorAll('[data-sp]').forEach(c=>c.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;b.disabled=true;
    try{await SA().rpc('admin_spine',{p_id:c.dataset.sp,p_action:a});toast(a==='approve'?'اعتمدناه. يطلع على رفوف القرّاء':'رفضناه');q.spines=(q.spines||[]).filter(x=>x.id!==c.dataset.sp);admDraw()}catch(x){b.disabled=false;toast('ما قدرنا')}}));
  v.querySelectorAll('[data-rv]').forEach(c=>c.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;if(a==='delete'&&!confirm('تحذف المراجعة نهائيًا؟'))return;
    try{await SA().rpc('admin_review',{p_id:c.dataset.rv,p_action:a});toast({publish:'نشرناها',hide:'أخفيناها',delete:'حذفناها'}[a]);c.remove()}catch(x){toast('ما قدرنا')}}))}
