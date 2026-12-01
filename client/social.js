/* ================= SOCIAL: usernames, reader pages, reviews, likes, follows ================= */
/* Privacy model (enforced by the database, mirrored here):
   - accounts start private; a private reader's diary and reviews are visible to accepted followers only,
     and their reviews never appear under a book (their stars still count in the average, anonymously)
   - review text is checked on the server before it is saved (abuse refused, spoilers hidden behind a tap)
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
const ADDP='<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>';
const PEOPLE='<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>';
const GLOBE='<svg viewBox="0 0 24 24" class="lock"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/></svg>';
const SPARK='<svg viewBox="0 0 24 24"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>';
const MAIL='<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const KEY='<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/></svg>';
const OUT='<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>';
const TRASH='<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

async function loadProfile(){if(!ACC||!SA())return;try{PROF=await SA().me();if(route.cur!=='u')render(true)}catch(e){}}
function avatarHTML(p,cls){const n=(p&&(p.display_name||p.username))||(ACC&&(ACC.name||ACC.email))||'?';
  if(p&&p.avatar_url)return `<img class="av ${cls||''}" src="${esc(p.avatar_url)}" alt="" referrerpolicy="no-referrer" loading="lazy">`;
  return `<span class="av ${cls||''}" style="background:${PAL[hash(String(p&&p.username||n))%PAL.length]}">${esc((n[0]||'?').toUpperCase())}</span>`}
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
    if(PROF&&PROF.username===u){set('ok','هذا يوزرك الحالي',true);return}
    const me=++seq;set('','نشيّك…',false);try{const ok=await SA().rpc('username_available',{u});if(me!==seq)return;ok?set('ok','✓ متاح','ok'):set('bad','مأخوذ أو محجوز، جرّب غيره',false)}catch(e){if(me===seq)set('bad','ما قدرنا نشيّك، جرّب بعد شوي',false)}};
  i.oninput=()=>{clearTimeout(t);t=setTimeout(check,350)};if(i.value)check();return()=>i.value.trim().toLowerCase()}
function usernameSheet(then,msg){openSheet(shHead('اختار يوزرك')+`<p class="sub" style="margin-top:0">باليوزر يلقاك أصحابك، ويطلع اسمك على ريفيوهاتك. تقدر تغيّره بعدين.</p>
  <form id="uf">${unField(PROF&&PROF.username||'')}${authMsg(msg)}<button class="btn acc wide" id="ub">احفظ</button></form>`);
  const get=wireUn();$('uf').onsubmit=async e=>{e.preventDefault();const u=get();if(!unOk(u))return;busyBtn('ub','نحفظ…');
    try{PROF=await SA().updateProfile({username:u});closeSheet();toast('صار يوزرك @'+u);render(true);then&&then()}
    catch(x){usernameSheet(then,/23505|duplicate/.test(x.code+x.message)?'هذا اليوزر أخذه أحد قبلك.':'ما قدرنا نحفظه. جرّب مرة ثانية.')}}}

/* ---------- avatar: square crop, 320px, jpeg ---------- */
function shrinkAvatar(file){return new Promise((ok,no)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const s=Math.min(img.naturalWidth,img.naturalHeight),c=document.createElement('canvas');c.width=c.height=320;
  c.getContext('2d').drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,320,320);URL.revokeObjectURL(url);c.toBlob(b=>b?ok(b):no(new Error('img')),'image/jpeg',.86)};img.onerror=()=>{URL.revokeObjectURL(url);no(new Error('img'))};img.src=url})}

/* ---------- edit my page: #edit (full page) ---------- */
function editProfileSheet(){location.hash='#edit'}
function editPage(msg){const v=$('view');
  if(!ACC){location.replace('#me');return}
  if(!PROF){v.innerHTML=`<section class="scr">${topbar({back:1,title:'عدّل الملف',noProf:1})}<div class="up-load"><i></i></div></section>`;loadProfile().then(()=>{if(route.cur==='edit'&&PROF)editPage()});return}
  if(!PROF.username){usernameSheet(()=>editPage());location.replace('#me');return}
  const p=PROF;let top4=[...(p.top4||[])].filter(id=>W[id]);let newAv=null,dropAv=false;
  const slot=i=>{const w=W[top4[i]];return `<button type="button" class="t4" data-slot="${i}">${w?face(w,edOf(w))+'<i class="t4x">×</i>':'<span class="t4e">+</span>'}</button>`};
  v.innerHTML=`<section class="scr ed">${topbar({back:1,title:'عدّل الملف',noProf:1})}<form id="pf" novalidate>
    <div class="ed-av"><label class="ed-pic"><span class="me-ring">${avatarHTML(p,'xl')}</span><i class="ed-cam">${CAM}</i><input type="file" id="avf" accept="image/*" hidden></label>
      <div class="ed-avb"><label for="avf" class="linkb">${p.avatar_url?'غيّر الصورة':'أضف صورة'}</label>${p.avatar_url?'<button type="button" class="linkb mut" id="avx">شيلها</button>':''}</div></div>
    <div class="grp-b fl">
      <label class="frow"><span>الاسم</span><input id="dn" maxlength="40" value="${esc(p.display_name||'')}" placeholder="اسمك اللي يطلع للناس"></label>
      <label class="frow"><span>اليوزر</span><div class="un-in" dir="ltr"><b>@</b><input id="un" dir="ltr" autocapitalize="none" autocomplete="username" spellcheck="false" maxlength="20" value="${esc(p.username)}"></div></label>
      <small class="un-m" id="unm"></small>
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
  $('avf').onchange=async()=>{const f=$('avf').files[0];if(!f)return;try{newAv=await shrinkAvatar(f);dropAv=false;pic().innerHTML=`<img class="av xl" src="${URL.createObjectURL(newAv)}" alt="">`}catch(e){toast('ما قدرنا نقرأ الصورة')}};
  const avx=$('avx');if(avx)avx.onclick=()=>{dropAv=true;newAv=null;pic().innerHTML=avatarHTML({...p,avatar_url:null},'xl');avx.remove()};
  const t4=$('t4'),drawT4=()=>{t4.innerHTML=[0,1,2,3].map(slot).join('')};
  const mine=Object.keys(S.lib).filter(id=>W[id]&&!W[id].custom).sort((a,b)=>(L(b).st==='read')-(L(a).st==='read'));
  const list=n=>{n=norm(n);const ws=(n.length<2?mine.map(id=>W[id]):catalog().filter(w=>!w.custom&&norm(Object.values(w.eds).map(x=>x.t).join(' ')+' '+aName(w,'ar')+' '+aName(w,'en')).includes(n))).filter(w=>!top4.includes(w.id)).slice(0,12);
    $('t4l').innerHTML=ws.map(w=>`<button type="button" class="lk-row" data-w="${w.id}"><span class="lk-cov">${face(w,edOf(w))}</span><span><b>${esc(edOf(w).t)}</b><small>${esc(aName(w,'ar'))}</small></span></button>`).join('')||'<p class="sub">اكتب اسم الكتاب.</p>'};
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
    catch(x){editPage(/23505|duplicate/.test((x.code||'')+x.message)?'هذا اليوزر أخذه أحد قبلك.':step==='photo'?'ما قدرنا نرفع الصورة. جرّب صورة ثانية أو مرة ثانية.':'ما قدرنا نحفظ. جرّب مرة ثانية.');return}
    if(PROF.display_name&&ACC){ACC.name=PROF.display_name;SA().updateName(PROF.display_name).catch(()=>{})}
    toast('حفظنا صفحتك');location.hash='#me'}}

/* ---------- shared bits of a reader page ---------- */
function t4HTML(p,t4){return `<div class="t4row show">${[0,1,2,3].map(i=>{const w=W[t4[i]];return w?`<a class="t4" href="#book-${w.id}">${face(w,edOf(w))}</a>`:p.me?`<a class="t4" href="#edit"><span class="t4e">+</span></a>`:'<span class="t4 none"></span>'}).join('')}</div>`}
function diaryHTML(diary,me){const months={};diary.forEach(r=>{const d=new Date(r.read_on||r.created_at),k=d.getFullYear()+'-'+d.getMonth();(months[k]=months[k]||{d,rows:[]}).rows.push(r)});
  return diary.length?Object.values(months).map(g=>`<div class="dy-m">${MON[g.d.getMonth()]} ${num(g.d.getFullYear())}</div>`+g.rows.map(r=>{const w=W[r.work_id];if(!w)return'';const ed=edOf(w);
      return `<a class="dy" href="#book-${w.id}"><span class="dy-d">${num(new Date(r.read_on||r.created_at).getDate())}</span><span class="dy-c">${face(w,ed)}</span><span class="dy-t"><b>${esc(ed.t)}</b>${r.rating?starsHTML(r.rating):''}${r.body?`<p class="${r.spoiler?'sp':''}">${r.spoiler?'فيه حرق للأحداث':esc(r.body.slice(0,220))}</p>`:''}${r.likes?`<small class="dy-l">${HEART}${num(r.likes)}</small>`:''}</span></a>`}).join('')).join('')
    :`<div class="empty sm"><b>${me?'يومياتك فاضية':'ما فيه شي للحين'}</b>${me?'<span>قيّم كتاب قرأته أو اكتب عنه ريفيو، ويطلع هنا.</span>':''}</div>`}

/* the hero's backdrop: the reader's own covers first, then the catalogue */
function myWall(){let imgs=[...new Set(Object.keys(S.lib).map(id=>W[id]).filter(w=>w&&!w.custom&&edOf(w).img).map(w=>edOf(w).img))];
  if(imgs.length<28){advWall();imgs=[...imgs,...(ADVW||[]).filter(u=>!imgs.includes(u))]}
  return `<div class="adv-wall me-wall" aria-hidden="true">${imgs.slice(0,35).map(u=>`<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">`).join('')}</div><div class="me-shade" aria-hidden="true"></div>`}

/* ---------- my page: #me ---------- */
async function mePage(){const v=$('view');const tb=topbar({title:'حسابي',noProf:1,extra:`<a class="tb-i" href="#settings" aria-label="الإعدادات">${GEAR}</a>`});
  if(!ACC){v.innerHTML=`<section class="scr me">${tb}<div class="me-hero guest">${myWall()}<div class="me-in"><span class="me-ring"><span class="av xl me-ghost">${ICO.user}</span></span>
      <h1>صفحتك في Bookly</h1><p class="me-bio">يومياتك، تقييماتك، أفضل ٤ كتب عندك، وأصحابك اللي يقرون. ومكتبتك محفوظة في أي جهاز.</p>
      <div class="me-cta"><button class="btn acc" id="meUp">سوِّ حساب</button><button class="btn glass" id="meIn">عندي حساب</button></div></div></div>
      <a class="row solo" href="#settings"><span class="row-i">${GEAR}</span><span class="row-t">الإعدادات<small>المظهر، لغة القراءة، وش يعجبك</small></span>${CHEV}</a></section>`;
    $('meUp').onclick=()=>accountSheet('signup');$('meIn').onclick=()=>accountSheet('signin');return}
  if(!PROF){v.innerHTML=`<section class="scr me">${tb}<div class="up-load"><i></i></div></section>`;try{PROF=await SA().me()}catch(e){}
    if(route.cur!=='me')return;if(!PROF){v.innerHTML=`<section class="scr me">${tb}<div class="empty"><b>ما قدرنا نجيب صفحتك</b><span>تأكد من الاتصال وجرّب مرة ثانية.</span><a href="#me" onclick="setTimeout(()=>render(),0)">جرّب مرة ثانية</a></div></section>`;return}}
  if(!PROF.username){v.innerHTML=`<section class="scr me">${tb}<div class="me-hero">${myWall()}<div class="me-in"><span class="me-ring">${avatarHTML(PROF,'xl')}</span>
      <h1>${esc(PROF.display_name||ACC.name||'قارئ Bookly')}</h1><p class="me-bio">اختار يوزر عشان تصير لك صفحة، وتكتب ريفيوهات، ويلقاك أصحابك.</p>
      <div class="me-cta"><button class="btn acc" id="meUn">اختار يوزرك</button></div></div></div></section>`;$('meUn').onclick=()=>usernameSheet(()=>mePage());return}
  const draw=(p,reqs,diary)=>{const c=p.counts||{},name=p.display_name||p.username,t4=(p.top4||[]).filter(id=>W[id]);
    v.innerHTML=`<section class="scr me">${tb}
    <div class="me-hero">${myWall()}<div class="me-in">
      <a class="me-ring" href="#edit" aria-label="غيّر الصورة">${avatarHTML(p,'xl')}<i class="ed-cam">${CAM}</i></a>
      <h1>${esc(name)}${p.is_private?LOCK:''}</h1><span class="me-un" dir="ltr">@${esc(p.username)}</span>
      ${p.bio?`<p class="me-bio">${esc(p.bio)}</p>`:`<a class="me-addbio" href="#edit">+ أضف نبذة عنك</a>`}
      <div class="me-st"><a href="#me" data-ul="diary"><b>${num(c.reviews||0)}</b><span>في يومياتك</span></a><button data-ul="followers"><b>${num(c.followers||0)}</b><span>متابِع</span></button><button data-ul="following"><b>${num(c.following||0)}</b><span>تتابع</span></button></div>
    </div></div>
    <div class="me-act"><a class="btn acc" href="#edit">عدّل الملف</a><button class="btn" id="meShare">${SHARE} شارك</button><button class="btn sq" id="meFind" aria-label="ابحث عن قرّاء">${ADDP}</button></div>
    ${reqs.length?`<div class="sec"><h2>طلبات المتابعة <span class="sec-n">${num(reqs.length)}</span></h2></div><div class="grp-b me-req">${reqs.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}">${avatarHTML(x)}<span><b>${esc(x.display_name||x.username||'قارئ')}</b><small dir="ltr">${x.username?'@'+esc(x.username):''}</small></span></a><span class="ul-act"><button class="btn sm acc" data-ok="${x.id}">وافق</button><button class="btn sm" data-no="${x.id}">لا</button></span></div>`).join('')}</div>`:''}
    <a class="me-pv" href="#settings">${p.is_private?LOCK+'<span>حسابك <b>خاص</b>: يومياتك يشوفها بس اللي توافق عليهم.</span>':GLOBE+'<span>حسابك <b>عام</b>: أي أحد يشوف يومياتك.</span>'}<em>غيّر</em></a>
    <div class="sec"><h2>أفضل ٤</h2></div>${t4HTML(p,t4)}
    <div class="sec" id="diary"><h2>يومياتي</h2></div>${diaryHTML(diary,true)}
    </section>`;
    v.querySelector('[data-ul=diary]').onclick=e=>{e.preventDefault();$('diary').scrollIntoView({behavior:'smooth'})};
    v.querySelectorAll('button[data-ul]').forEach(b=>b.onclick=()=>followListSheet(p,b.dataset.ul));
    $('meShare').onclick=()=>shareUrl(location.origin+'/#u-'+p.username,'صفحتي في Bookly');$('meFind').onclick=()=>findReadersSheet();
    v.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().acceptFollower(b.dataset.ok);toast('وافقت');mePage.at=0;mePage()}catch(e){b.disabled=false;toast('ما قدرنا')}});
    v.querySelectorAll('[data-no]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SA().removeFollower(b.dataset.no);mePage.at=0;mePage()}catch(e){b.disabled=false;toast('ما قدرنا')}})};
  /* paint at once from what we have, then fill in counts, requests and diary */
  const base={...PROF,me:true,can_view:true,counts:mePage.c||{}};draw(base,mePage.r||[],mePage.d||[]);
  if(mePage.at&&Date.now()-mePage.at<3000)return;mePage.at=Date.now();
  const [p,reqs,diary]=await Promise.all([SA().rpc('get_profile',{p_username:PROF.username}).catch(()=>null),SA().rpc('follow_requests').catch(()=>[]),SA().diary(PROF.id).catch(()=>[])]);
  if(route.cur!=='me')return;mePage.c=p&&p.counts;mePage.r=reqs||[];mePage.d=diary||[];draw({...base,...(p||{}),me:true},mePage.r,mePage.d);reqBadge(mePage.r.length)}
function reqBadge(n){const t=document.querySelector('.tabbar [data-v=me]');if(t)t.dataset.n=n?num(n):''}

/* ---------- settings: #settings ---------- */
function settingsPage(){const v=$('view'),t=theme(),A=SA(),p=PROF;
  const row=(id,ic,label,sub,val,cls)=>`<button class="row${cls?' '+cls:''}" id="${id}"><span class="row-i">${ic}</span><span class="row-t">${label}${sub?`<small>${sub}</small>`:''}</span>${val!=null?`<span class="row-v">${val}</span>`:''}${cls==='danger'?'':CHEV}</button>`;
  const likesN=S.likes.length;
  v.innerHTML=`<section class="scr st">${topbar({back:1,title:'الإعدادات',noProf:1})}
   ${ACC?`<a class="row prof" href="${p&&p.username?'#edit':'#me'}">${avatarHTML(p,'lg')}<span class="row-t"><b>${esc((p&&p.display_name)||ACC.name||'قارئ Bookly')}</b><small dir="ltr">${p&&p.username?'@'+esc(p.username):'اختار يوزرك'}</small></span><span class="row-v">عدّل</span>${CHEV}</a>`
     :`<div class="row prof"><span class="av lg me-ghost">${ICO.user}</span><span class="row-t"><b>ما سجّلت دخول</b><small>سجّل عشان تنحفظ مكتبتك وتصير لك صفحة</small></span><button class="btn sm acc" id="sIn">دخول</button></div>`}
   ${ACC&&p&&p.username?`<div class="grp-h">الخصوصية</div><div class="grp-b">
     <label class="row sw-row"><span class="row-i">${LOCK}</span><span class="row-t">حساب خاص<small id="pvn"></small></span><input type="checkbox" class="sw" id="swPriv" ${p.is_private?'checked':''}></label></div>
    <div class="grp-h">القرّاء</div><div class="grp-b">
     ${row('sReq',PEOPLE,'طلبات المتابعة','','<span class="req-n" id="reqN"></span>')}
     ${row('sFind',ADDP,'ابحث عن قرّاء')}
     ${row('sShare',SHARE,'شارك صفحتك','',`<bdi dir="ltr">@${esc(p.username)}</bdi>`)}</div>`:''}
   <div class="grp-h">العرض</div><div class="grp-b">
     <div class="row col"><span class="row-t">المظهر</span><div class="seg" role="group">${[['auto','تلقائي'],['light','فاتح'],['dark','داكن']].map(([k,l])=>`<button data-th="${k}" aria-pressed="${t===k}">${l}</button>`).join('')}</div></div>
     <div class="row col"><span class="row-t">لغة الكتب<small>أي الطبعات نوريك أول</small></span><div class="seg" role="group">${[['ar','عربي'],['en','English'],['both','الاثنين']].map(([k,l])=>`<button data-lang="${k}" aria-pressed="${S.lang===k}">${l}</button>`).join('')}</div></div></div>
   <div class="grp-h">الترشيحات</div><div class="grp-b">${row('sLikes',SPARK,'وش يعجبك','شريك القراءة والمختارات تتبعها',likesN?num(likesN)+' مختار':'ولا شي')}</div>
   ${ACC?`<div class="grp-h">الحساب</div><div class="grp-b">
     <div class="row"><span class="row-i">${MAIL}</span><span class="row-t">الإيميل</span><span class="row-v" dir="ltr">${esc(ACC.email)}</span></div>
     ${row('sPw',KEY,'غيّر كلمة المرور')}
     ${row('sOut',OUT,'تسجيل خروج','','','danger')}</div>`:''}
   <div class="grp-h">هذا الجهاز</div><div class="grp-b">${row('wipe',TRASH,'امسح بياناتي من هذا الجهاز',ACC?'حسابك وما فيه يبقى محفوظ':'مكتبتك وقوائمك تنمسح','','danger')}</div>
   <p class="st-foot">Bookly · نكتشف الكتب، ما نبيعها</p></section>`;
  const q=s=>v.querySelectorAll(s);
  q('[data-th]').forEach(b=>b.onclick=()=>{setTheme(b.dataset.th);q('[data-th]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  q('[data-lang]').forEach(b=>b.onclick=()=>{S.lang=b.dataset.lang;save();q('[data-lang]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  $('sLikes').onclick=()=>likesSheet();
  const wipe=$('wipe');wipe.onclick=()=>{if(wipe.dataset.armed){S={v:2,lang:S.lang,likes:[],lib:{},nope:[],seen:[],lists:[],goals:{},custom:{}};build();save();toast('بدأنا من جديد');location.hash='#home'}else{wipe.dataset.armed=1;wipe.querySelector('.row-t').firstChild.textContent='اضغط مرة ثانية للتأكيد'}};
  if(!ACC){$('sIn').onclick=()=>accountSheet('signin');return}
  $('sPw').onclick=()=>accountSheet('newpass');
  $('sOut').onclick=async()=>{await push();await A.signOut();toast('سجّلت خروج');location.hash='#home'};
  if(!p){loadProfile().then(()=>{if(route.cur==='settings'&&PROF)settingsPage()});return}
  if(!p.username)return;
  const pvn=on=>$('pvn').textContent=on?'يومياتك وريفيوهاتك يشوفها بس اللي توافق على متابعتهم، وتقييمك يدخل في متوسط الكتاب بدون اسمك.':'أي أحد يشوف صفحتك ويومياتك، والريفيو اللي تختار له «تحت الكتاب» يطلع لكل القرّاء.';pvn(p.is_private);
  const sw=$('swPriv');sw.onchange=async()=>{const on=sw.checked;pvn(on);sw.disabled=true;
    if(!on&&!confirm('تخلّي حسابك عام؟ أي أحد بيشوف يومياتك، وأي طلبات متابعة معلّقة تنقبل.')){sw.checked=true;pvn(true);sw.disabled=false;return}
    try{PROF=await SA().updateProfile({is_private:on});mePage.c=null;toast(on?'صار حسابك خاص':'صار حسابك عام')}catch(e){sw.checked=!on;pvn(!on);toast('ما قدرنا نغيّرها، جرّب مرة ثانية')}sw.disabled=false};
  $('sReq').onclick=()=>requestsSheet();$('sFind').onclick=()=>findReadersSheet();$('sShare').onclick=()=>shareUrl(location.origin+'/#u-'+p.username,'صفحتي في Bookly');
  A.rpc('follow_requests').then(r=>{const n=$('reqN');if(n)n.textContent=r&&r.length?num(r.length):'';reqBadge(r&&r.length)}).catch(()=>{})}
function likesSheet(){openSheet(shHead('وش يعجبك')+`<p class="sub" style="margin-top:0">اختار اللي يشدّك، ونرشّح لك على أساسه.</p><div class="chips">${[...MOODS,...CATS.map(c=>c[0])].map(x=>`<button class="chip" data-like="${x}" aria-pressed="${S.likes.includes(x)}">${CATBY[x]?CATBY[x][1]:x}</button>`).join('')}</div><button class="btn acc wide" data-close style="margin-top:16px">تم</button>`);
  $('sheetIn').querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>{const x=b.dataset.like;S.likes.includes(x)?S.likes=S.likes.filter(y=>y!==x):S.likes.push(x);save();b.setAttribute('aria-pressed',S.likes.includes(x));const rv=document.querySelector('#sLikes .row-v');if(rv)rv.textContent=S.likes.length?num(S.likes.length)+' مختار':'ولا شي'})}

/* ---------- reader page: #u-username ---------- */
async function userPage(u){const v=$('view');u=String(u||'').toLowerCase();
  v.innerHTML=`<section class="scr">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>'})}<div class="up-load"><i></i></div></section>`;
  if(!SA()){addEventListener('bookly-auth-ready',()=>{if(route.cur==='u')userPage(u)},{once:true});return}
  let p=null;try{p=await SA().rpc('get_profile',{p_username:u})}catch(e){}
  if(route.cur!=='u'||location.hash.toLowerCase()!=='#u-'+u)return;
  if(!p){v.innerHTML=`<section class="scr">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(u)+'</bdi>'})}<div class="empty"><b>ما لقينا هذا القارئ</b><span>يمكن غيّر يوزره.</span><a href="#home">الرئيسية</a></div></section>`;return}
  if(p.me&&PROF)PROF={...PROF,username:p.username,display_name:p.display_name,avatar_url:p.avatar_url,bio:p.bio,is_private:p.is_private,top4:p.top4};
  let diary=[];if(p.can_view){try{diary=await SA().diary(p.id)}catch(e){}}
  if(route.cur!=='u')return;
  const name=p.display_name||p.username,c=p.counts||{};
  const act=p.me?`<button class="btn" id="upEdit">عدّل صفحتي</button><button class="btn" id="upShare">شارك صفحتك</button>`
    :!ACC?`<button class="btn acc" id="upFollow">تابِع</button>`
    :p.follow==='accepted'?`<button class="btn" id="upFollow">تتابعه ✓</button>`:p.follow==='pending'?`<button class="btn" id="upFollow">أرسلت طلب</button>`
    :`<button class="btn acc" id="upFollow">${p.follows_me?'تابِعه بالمقابل':'تابِع'}</button>`;
  const t4=(p.top4||[]).filter(id=>W[id]);
  v.innerHTML=`<section class="scr up">${topbar({back:1,title:'<bdi dir="ltr">@'+esc(p.username)+'</bdi>'})}
   <div class="up-h">${avatarHTML(p,'xl')}<div class="up-n"><h1>${esc(name)}${p.is_private?LOCK:''}</h1><span dir="ltr">@${esc(p.username)}</span>${p.follows_me&&!p.me?'<em>يتابعك</em>':''}</div></div>
   ${p.bio?`<p class="up-bio">${esc(p.bio)}</p>`:''}
   <div class="up-st"><button data-ul="diary"><b>${num(c.reviews||0)}</b><span>في يومياته</span></button><button data-ul="followers"><b>${num(c.followers||0)}</b><span>متابِع</span></button><button data-ul="following"><b>${num(c.following||0)}</b><span>يتابع</span></button></div>
   <div class="up-act">${act}</div>
   ${p.me&&p.is_private?`<p class="up-note">${LOCK} حسابك خاص: يومياتك وريفيوهاتك يشوفها بس اللي توافق عليهم.</p>`:''}
   ${p.can_view?`
    ${t4.length||p.me?`<div class="sec"><h2>أفضل ٤</h2></div>${t4HTML(p,t4)}`:''}
    <div class="sec" id="diary"><h2>اليوميات</h2></div>
    ${diaryHTML(diary,p.me)}`
   :`<div class="up-lock">${LOCK}<b>هذا الحساب خاص</b><span>${p.follow==='pending'?'أرسلت طلب متابعة. إذا وافق تشوف يومياته وريفيوهاته.':'تابِعه، وإذا وافق تشوف يومياته وريفيوهاته.'}</span></div>`}
  </section>`;
  v.querySelectorAll('[data-ul]').forEach(b=>b.onclick=()=>{const k=b.dataset.ul;if(k==='diary'){const d=$('diary');d&&d.scrollIntoView({behavior:'smooth'});return}
    if(!p.can_view){toast('الحساب خاص');return}followListSheet(p,k)});
  if(p.me){$('upEdit').onclick=()=>{location.hash='#edit'};$('upShare').onclick=()=>shareUrl(location.origin+'/#u-'+p.username,'صفحتي في Bookly');
}
  const fb=$('upFollow');if(fb)fb.onclick=async()=>{if(!ACC){accountSheet('signin');return}if(!needUser(()=>userPage(u)))return;fb.disabled=true;
    try{if(p.follow){if(p.follow==='accepted'&&!confirm('تلغي متابعة @'+p.username+'؟')){fb.disabled=false;return}await SA().unfollow(p.id);toast(p.follow==='pending'?'سحبت الطلب':'ألغيت المتابعة')}
      else{const st=await SA().follow(p.id);toast(st==='pending'?'أرسلنا طلب المتابعة':'صرت تتابعه')}}catch(e){toast('ما قدرنا، جرّب مرة ثانية')}userPage(u)}}
function shareUrl(url,title){if(navigator.share)navigator.share({title,url}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(url);toast('نسخنا الرابط')}}

async function followListSheet(p,kind){openSheet(shHead(kind==='followers'?'المتابِعون':'يتابع')+'<div class="up-load"><i></i></div>');
  let list=[];try{list=await SA().rpc('follow_list',{p_username:p.username,p_kind:kind})}catch(e){}
  openSheet(shHead(kind==='followers'?'المتابِعون':'يتابع')+(list.length?list.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${esc(x.display_name||x.username)}</b><small dir="ltr">@${esc(x.username)}</small></span></a>${p.me&&kind==='followers'?`<button class="linkb" data-rm="${x.id}">شيله</button>`:''}</div>`).join(''):'<p class="sub">ما فيه أحد للحين.</p>'));
  $('sheetIn').querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{try{await SA().removeFollower(b.dataset.rm);b.closest('.ul-row').remove();toast('شلناه من متابعينك')}catch(e){toast('ما قدرنا')}})}

async function requestsSheet(){openSheet(shHead('طلبات المتابعة')+'<div class="up-load"><i></i></div>');let list=[];try{list=await SA().rpc('follow_requests')}catch(e){}
  openSheet(shHead('طلبات المتابعة')+(list.length?list.map(x=>`<div class="ul-row"><a href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${esc(x.display_name||x.username||'قارئ')}</b><small dir="ltr">${x.username?'@'+esc(x.username):''}</small></span></a><span class="ul-act"><button class="btn sm acc" data-ok="${x.id}">وافق</button><button class="btn sm" data-no="${x.id}">لا</button></span></div>`).join(''):'<p class="sub">ما عندك طلبات.</p>'));
  const q=s=>$('sheetIn').querySelectorAll(s);
  q('[data-ok]').forEach(b=>b.onclick=async()=>{try{await SA().acceptFollower(b.dataset.ok);b.closest('.ul-row').remove();toast('وافقت')}catch(e){toast('ما قدرنا')}});
  q('[data-no]').forEach(b=>b.onclick=async()=>{try{await SA().removeFollower(b.dataset.no);b.closest('.ul-row').remove()}catch(e){toast('ما قدرنا')}})}

function findReadersSheet(){openSheet(shHead('ابحث عن قرّاء')+`<input class="search" id="fq" dir="auto" placeholder="@يوزر أو اسم" style="margin:0 0 10px" autocomplete="off"><div id="fr"><p class="sub">اكتب حرفين على الأقل.</p></div>`);
  let t,seq=0;$('fq').oninput=e=>{clearTimeout(t);const q=e.target.value.trim();t=setTimeout(async()=>{const me=++seq;if(q.replace('@','').length<2){$('fr').innerHTML='<p class="sub">اكتب حرفين على الأقل.</p>';return}
    let r=[];try{r=await SA().rpc('search_users',{q})}catch(x){}if(me!==seq)return;
    $('fr').innerHTML=r.length?r.map(x=>`<a class="ul-row" href="#u-${esc(x.username)}" data-close>${avatarHTML(x)}<span><b>${esc(x.display_name||x.username)}${x.is_private?LOCK:''}</b><small dir="ltr">@${esc(x.username)}</small></span></a>`).join(''):'<p class="sub">ما لقينا أحد بهذا الاسم.</p>'},300)}}

/* ---------- reviews on the book page ---------- */
async function bookSocial(id){const box=$('rvBox');if(!box||!SA())return;
  let stats=null,mine=null;try{[stats,mine]=await Promise.all([SA().rpc('book_stats',{p_work:id}),ACC?SA().myReview(id):null])}catch(e){}
  if(!box.isConnected)return;const s=stats||{count:0,avg:null,hist:[0,0,0,0,0],reviews:0},mx=Math.max(1,...s.hist);
  box.innerHTML=`<div class="rs">${s.count?`<div class="rs-big"><b>${fmtR(Number(s.avg).toFixed(1))}</b>${starsHTML(s.avg)}<small>${num(s.count)} ${s.count===1?'تقييم':'تقييمات'}</small></div>
      <div class="rs-bars">${[5,4,3,2,1].map(k=>`<div><span>${num(k)}</span><i><em style="width:${s.hist[k-1]/mx*100}%"></em></i></div>`).join('')}</div>`
    :'<p class="sub" style="margin:0">ما أحد قيّمه للحين. كن أول واحد.</p>'}</div>
    ${mine?`<div class="rv-mine"><b>${mine.body?'ريفيوك':'تقييمك'}</b>${mine.rating?starsHTML(mine.rating):''}${mine.body?`<p>${esc(mine.body.slice(0,240))}${mine.body.length>240?'…':''}</p>`:''}<small>${mine.on_book&&!(PROF&&PROF.is_private)?'في صفحتك وتحت الكتاب':'في صفحتك بس'}</small></div>`:''}
    <button class="btn acc wide" id="wr">${mine?'عدّل ريفيوك':'قيّمه واكتب ريفيو'}</button>
    ${s.reviews?`<button class="btn wide" id="showRv" style="margin-top:8px">شوف الريفيوهات (${num(s.reviews)})</button><div id="rvList"></div>`:''}`;
  $('wr').onclick=()=>reviewSheet(id,null,mine);
  const sb=$('showRv');if(sb)sb.onclick=()=>{sb.remove();reviewList(id,0)}}
async function reviewList(id,off){const el=$('rvList');if(!el)return;el.insertAdjacentHTML('beforeend','<div class="up-load" id="rvLd"><i></i></div>');
  let list=[];try{list=await SA().rpc('book_reviews',{p_work:id,p_limit:15,p_offset:off})}catch(e){}$('rvLd')&&$('rvLd').remove();
  el.insertAdjacentHTML('beforeend',list.map(r=>`<article class="rvw" data-id="${r.id}">
    <header><a href="#u-${esc(r.username)}">${avatarHTML(r)}<span><b>${esc(r.display_name||r.username)}</b><small dir="ltr">@${esc(r.username)}</small></span></a>${r.rating?starsHTML(r.rating):''}</header>
    ${r.spoiler?`<button class="rvw-sp">فيه حرق للأحداث. اضغط عشان تقرأه</button><p class="rvw-b" hidden>${esc(r.body)}</p>`:`<p class="rvw-b">${esc(r.body)}</p>`}
    <footer><button class="rvw-like" aria-pressed="${!!r.liked}" ${r.mine?'disabled':''}>${HEART}<span>${r.likes?num(r.likes):''}</span></button><small>${dShort(r.read_on||r.created_at)}</small>${r.mine?'':`<button class="rvw-more" aria-label="بلّغ">${DOTS}</button>`}</footer></article>`).join(''));
  if(list.length===15)el.insertAdjacentHTML('beforeend',`<button class="btn wide" id="rvMore">المزيد</button>`);
  const more=$('rvMore');if(more)more.onclick=()=>{more.remove();reviewList(id,off+15)};
  if(!el.dataset.w){el.dataset.w=1;el.onclick=async e=>{const art=e.target.closest('.rvw');if(!art)return;const rid=art.dataset.id;
    if(e.target.closest('.rvw-sp')){const b=e.target.closest('.rvw-sp');b.nextElementSibling.hidden=false;b.remove();return}
    const lk=e.target.closest('.rvw-like');if(lk){if(!ACC){accountSheet('signin');return}if(!needUser())return;const on=lk.getAttribute('aria-pressed')!=='true',sp=lk.querySelector('span'),n=(+(sp.dataset.n||0))||parseInt(String(sp.textContent).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)))||0;
      lk.setAttribute('aria-pressed',on);const nn=Math.max(0,n+(on?1:-1));sp.dataset.n=nn;sp.textContent=nn?num(nn):'';try{await SA().like(rid,on)}catch(x){lk.setAttribute('aria-pressed',!on);sp.dataset.n=n;sp.textContent=n?num(n):'';toast('ما قدرنا')}return}
    if(e.target.closest('.rvw-more'))reportSheet(rid)}}}
function reportSheet(rid){if(!ACC){accountSheet('signin');return}
  openSheet(shHead('بلّغ عن الريفيو')+`<p class="sub" style="margin-top:0">إذا وصل ٣ بلاغات، نخفيه لين نراجعه.</p>${['كلام مسيء','سبام أو دعاية','حرق للأحداث بدون تنبيه','ما له علاقة بالكتاب'].map(x=>`<button class="opt" data-rs="${x}"><span><b>${x}</b></span></button>`).join('')}`);
  $('sheetIn').querySelectorAll('[data-rs]').forEach(b=>b.onclick=async()=>{try{await SA().report(rid,b.dataset.rs);closeSheet();toast('وصلنا بلاغك، شكرًا')}catch(e){toast('ما قدرنا')}})}

/* ---------- write / edit a review ---------- */
function reviewSheet(id,preRating,mine,msg,draft){if(!needUser(()=>reviewSheet(id,preRating,mine)))return;const w=W[id],ed=edOf(w),l=L(id),priv=PROF&&PROF.is_private;
  const d=draft||{rating:preRating??(mine&&mine.rating!=null?+mine.rating:(l.r||0)),body:mine?mine.body||'':(l.rev||''),spoiler:!!(mine&&mine.spoiler),onBook:mine?mine.on_book:true,date:(mine&&mine.read_on)||l.fin||today()};
  openSheet(shHead(mine?'عدّل ريفيوك':'قيّمه واكتب ريفيو')+`<div class="rvs-bk"><span class="lk-cov">${face(w,ed)}</span><span><b>${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small></span></div>
    <form id="rf"><div class="rvs-stars" id="rst" role="slider" aria-label="تقييمك" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${d.rating}">${[1,2,3,4,5].map(i=>`<button type="button" data-s="${i}">★</button>`).join('')}<span id="rsv"></span></div>
    <label class="field"><span>ريفيوك <small id="rvc"></small></span><textarea id="rb" rows="5" maxlength="4000" placeholder="وش رأيك في الكتاب؟ (اختياري)">${esc(d.body)}</textarea></label>
    <label class="chk"><input type="checkbox" id="rsp" ${d.spoiler?'checked':''}><span>فيه حرق للأحداث</span></label>
    <div class="set-h">وين ينشر</div>
    <div class="seg" role="group"><button type="button" data-ob="0" aria-pressed="${!d.onBook}">صفحتي بس</button><button type="button" data-ob="1" aria-pressed="${d.onBook}" ${priv?'disabled':''}>صفحتي وتحت الكتاب</button></div>
    <p class="sub">${priv?LOCK+' حسابك خاص: ريفيوك يشوفه متابعينك بس، وما يطلع تحت الكتاب. تقييمك يدخل في متوسط الكتاب بدون اسمك.':'تقييمك يدخل في متوسط الكتاب في الحالتين.'}</p>
    <label class="field"><span>قرأته في</span><input type="date" id="rdt" value="${esc(d.date)}" max="${today()}"></label>
    ${authMsg(msg)}<button class="btn acc wide" id="rsb">انشر</button>${mine?'<button type="button" class="btn ghost-danger wide" id="rdel" style="margin-top:8px">احذف من يومياتي</button>':''}</form>`);
  let rating=+d.rating||0,onBook=priv?false:d.onBook;
  const paint=()=>{$('rst').querySelectorAll('[data-s]').forEach(b=>{const i=+b.dataset.s;b.className=rating>=i?'on':rating>=i-.5?'half':''});$('rsv').textContent=rating?fmtR(rating)+' من ٥':'اضغط على النجوم';$('rst').setAttribute('aria-valuenow',rating)};paint();
  $('rst').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;const r=b.getBoundingClientRect(),i=+b.dataset.s,firstHalf=getComputedStyle(b).direction==='rtl'?e.clientX>r.left+r.width/2:e.clientX<r.left+r.width/2;
    const v=firstHalf?i-.5:i;rating=rating===v?0:v;paint()};
  $('rst').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rating=Math.max(0,Math.min(5,rating+(e.key==='ArrowLeft'?.5:-.5)));paint()}};
  const rb=$('rb'),rvc=()=>$('rvc').textContent=rb.value.length>3500?'('+num(4000-rb.value.length)+' باقي)':'';rb.oninput=rvc;rvc();
  $('sheetIn').querySelectorAll('[data-ob]').forEach(b=>b.onclick=()=>{if(b.disabled)return;onBook=b.dataset.ob==='1';$('sheetIn').querySelectorAll('[data-ob]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  const del=$('rdel');if(del)del.onclick=async()=>{if(!confirm('تحذف هذا من يومياتك؟'))return;try{await SA().deleteReview(mine.id);closeSheet();toast('حذفناه');bookPage(id)}catch(e){toast('ما قدرنا نحذفه')}};
  $('rf').onsubmit=async e=>{e.preventDefault();const body=rb.value.trim(),cur={rating,body,spoiler:$('rsp').checked,onBook,date:$('rdt').value||today()};
    if(!rating&&!body)return reviewSheet(id,null,mine,'حط تقييم أو اكتب شي.',cur);busyBtn('rsb',body?'نراجع وننشر…':'نحفظ…');
    try{const tk=await SA().token();const r=await fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},
        body:JSON.stringify({work_id:id,rating:rating||null,body,spoiler:cur.spoiler,on_book:onBook,read_on:cur.date})});
      const j=await r.json().catch(()=>({}));
      if(r.status===422)return reviewSheet(id,null,mine,'ما قدرنا ننشره: '+(j.reason||'فيه كلام مخالف')+'. عدّله وجرّب.',cur);
      if(r.status===409)return usernameSheet(()=>reviewSheet(id,null,mine,null,cur));
      if(r.status===429)return reviewSheet(id,null,mine,'كثرت المحاولات، جرّب بعد شوي.',cur);
      if(!r.ok)return reviewSheet(id,null,mine,'ما قدرنا ننشره الحين. جرّب بعد شوي.',cur);
      setL(id,{st:'read',r:rating?Math.max(1,Math.round(rating)):L(id).r,fin:cur.date,ed:L(id).ed||ed.lang,rev:null});
      closeSheet();toast(j.spoiler&&!cur.spoiler?'نشرناه، وحطّينا عليه تنبيه حرق':'نشرناه في يومياتك');bookPage(id)}
    catch(x){reviewSheet(id,null,mine,'ما قدرنا ننشره. تأكد من الاتصال.',cur)}}}
