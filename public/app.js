{
const {AU,CATS,W:WL,FEATURED}=window.BOOKLY_DATA;
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AD=new Intl.NumberFormat('ar-SA',{useGrouping:false});
const num=n=>AD.format(n);
const rnd=(a,b)=>a+Math.random()*(b-a);
const OL={ar:'العربية',en:'الإنجليزية',fr:'الفرنسية',ru:'الروسية',es:'الإسبانية',pt:'البرتغالية',de:'الألمانية',no:'النرويجية',it:'الإيطالية',he:'العبرية',el:'اليونانية'};
const PAL=['#2f5d50','#7a2638','#2f6fa8','#8a5a1f','#5a3d6b','#3c4a5c','#c0662a','#4e7d3a','#54616e','#9c7a2a','#355c7d','#a8452f','#2e7d8c','#6b4a2b','#4a6b8a','#5f7a3a','#8a3b55','#1f6f5c','#5b1f2a','#24384a'];
const hash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const MOODS=['حزين','غامض','ملهم','عميق','خفيف','فلسفي'];
const CATBY=Object.fromEntries(CATS.map(c=>[c[0],c]));
const today=()=>new Date().toISOString().slice(0,10);
const ym=d=>d.slice(0,7);
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

/* ================= STATE ================= */
const LS='bookly-v2';
let S={v:2,lang:'both',likes:[],lib:{},nope:[],seen:[],lists:[],goals:{},custom:{}};
const clean=d=>{const o={v:2,lang:['ar','en','both'].includes(d.lang)?d.lang:'both',likes:Array.isArray(d.likes)?d.likes.filter(x=>typeof x==='string').slice(0,40):[],
  lib:{},nope:[],seen:[],lists:[],goals:{},custom:{}};
  if(d.custom&&typeof d.custom==='object')for(const[k,v]of Object.entries(d.custom).slice(0,200))if(/^u[a-z0-9]+$/.test(k)&&v&&v.t)o.custom[k]={t:String(v.t).slice(0,120),a:String(v.a||'').slice(0,80),isbn:String(v.isbn||'').replace(/\D/g,'').slice(0,13),lang:v.lang==='en'?'en':'ar'};
  if(d.lib&&typeof d.lib==='object')for(const[k,v]of Object.entries(d.lib))if(v&&typeof v==='object'){const e={};
    if(['read','reading','want'].includes(v.st))e.st=v.st;if(v.fav)e.fav=1;if(v.own)e.own=1;if(v.ed==='ar'||v.ed==='en')e.ed=v.ed;
    if(Number.isInteger(v.r)&&v.r>=1&&v.r<=5)e.r=v.r;if(v.rev)e.rev=String(v.rev).slice(0,4000);if(v.notes)e.notes=String(v.notes).slice(0,4000);
    if(/^\d{4}-\d{2}-\d{2}$/.test(v.fin||''))e.fin=v.fin;if(/^\d{4}-\d{2}-\d{2}$/.test(v.start||''))e.start=v.start;o.lib[k]=e}
  o.nope=(d.nope||[]).filter(x=>typeof x==='string');o.seen=(d.seen||[]).filter(x=>typeof x==='string').slice(-400);
  o.lists=(d.lists||[]).filter(l=>l&&l.id).slice(0,50).map(l=>({id:String(l.id),name:String(l.name||'قائمة').slice(0,60),ws:(l.ws||[]).filter(x=>typeof x==='string')}));
  if(d.goals)for(const[k,v]of Object.entries(d.goals))if(/^\d{4}-\d{2}$/.test(k)&&Number.isInteger(v))o.goals[k]=Math.max(1,Math.min(50,v));
  return o};
try{const r=localStorage.getItem(LS);if(r)S=clean(JSON.parse(r));else{const old=JSON.parse(localStorage.getItem('bookly-v1')||'null');
  if(old){S.lang=old.lang||'both';S.likes=old.likes||[];(old.read||[]).forEach(w=>S.lib[w]={st:'read'});(old.want||[]).forEach(id=>{const w=id.replace(/-en$/,'');S.lib[w]=S.lib[w]||{st:'want',ed:id.endsWith('-en')?'en':'ar'}});S.nope=old.nope||[]}}}catch(e){}
let ACC=null,busy=false,again=false,tm=null;
function save(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}if(ACC){clearTimeout(tm);tm=setTimeout(push,700)}}
async function push(){if(!ACC||!window.BooklyAuth)return;if(busy){again=true;return}busy=true;try{await window.BooklyAuth.save(JSON.parse(JSON.stringify(S)))}catch(e){toast('ما قدرنا نحفظ في حسابك، نحاول مرة ثانية')}busy=false;if(again){again=false;push()}}
function mergeState(d){const c=clean(d);c.lib={...S.lib,...c.lib};c.custom={...S.custom,...c.custom};c.nope=[...new Set([...c.nope,...S.nope])];c.seen=[...new Set([...c.seen,...S.seen])].slice(-400);
  c.lists=[...c.lists,...S.lists.filter(l=>!c.lists.some(x=>x.id===l.id))];c.goals={...S.goals,...c.goals};c.likes=[...new Set([...c.likes,...S.likes])];return c}
async function setAccount(u){const id=u&&u.id;if((ACC&&ACC.id)===id)return;
  if(!u){const was=!!ACC;ACC=null;if(was){S={v:2,lang:'both',likes:[],lib:{},nope:[],seen:[],lists:[],goals:{},custom:{}};try{localStorage.removeItem(LS)}catch(e){}build();render(true)}return}
  try{const d=await window.BooklyAuth.load();if(d&&d.v===2){S=mergeState(d);build()}}catch(e){toast('ما قدرنا نجيب مكتبتك من حسابك');return}
  ACC={id,email:u.email||''};save();render(true);note()}
function authBoot(){const A=window.BooklyAuth;if(!A)return;A.user().then(setAccount).catch(()=>{})}
addEventListener('bookly-auth-ready',authBoot);addEventListener('bookly-auth',e=>setAccount(e.detail&&e.detail.user));
const L=w=>S.lib[w]||{};
const setL=(w,patch)=>{const e={...L(w),...patch};Object.keys(e).forEach(k=>{if(e[k]===null||e[k]===undefined||e[k]===''||e[k]===0)delete e[k]});if(Object.keys(e).length)S.lib[w]=e;else delete S.lib[w];save()};

/* ================= CATALOGUE ================= */
let W={},WORKS=[];
function build(){W={};WORKS=[];
  WL.forEach(w=>{const o={...w,eds:{}};if(w.ar)o.eds.ar={...w.ar,lang:'ar',img:w.ar.img||null};if(w.en)o.eds.en={...w.en,lang:'en',img:w.en.img||null};W[w.id]=o;WORKS.push(o)});
  Object.entries(S.custom).forEach(([id,c])=>{const o={id,custom:1,aName:c.a,ak:null,s:[],m:[],th:[],y:null,ol:c.lang,dif:null,d:'كتاب أضفته بنفسك إلى مكتبتك.',eds:{}};
    o.eds[c.lang]={t:c.t,lang:c.lang,isbn:c.isbn||null,img:null};W[id]=o;WORKS.push(o)})}
build();
const catalog=()=>WORKS.filter(w=>!w.custom);
const isbn13=s=>{s=String(s||'').replace(/[^0-9Xx]/g,'');if(s.length===13)return s;if(s.length!==10)return null;const b='978'+s.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=(+b[i])*(i%2?3:1);return b+((10-t%10)%10)};
function edOf(w,force){const e=w.eds,pref=force||L(w.id).ed;if(pref&&e[pref])return e[pref];
  if(S.lang==='ar'&&e.ar)return e.ar;if(S.lang==='en'&&e.en)return e.en;if(e.ar&&e.ar.img)return e.ar;return e.ar||e.en}
const aKey=w=>w.ak;
function aName(w,lang){if(w.custom)return w.aName||'كاتب غير معروف';const a=AU[w.ak];if(lang==='en')return a[1]+(w.co?', '+w.co:'');return a[0]+(w.co?' وآخرون':'')}
const yTxt=w=>w.y==null?null:(typeof w.y==='number'?(w.yNote?w.yNote+' ':'')+num(w.y):w.y);
const catOf=w=>w.s.map(x=>x.split(':')[0]);
const subOf=w=>w.s.map(x=>x.split(':')[1]);
const gLabel=w=>w.custom?'كتاب مضاف':subOf(w)[0]||CATBY[catOf(w)[0]]?.[1]||'';
const lenOf=w=>{const p=w.eds.ar?.pages||w.eds.en?.pages;return p?(p<250?'قصير':p<=450?'متوسط':'طويل'):(w.len||'متوسط')};
const tags=w=>[...w.s,...w.s.map(x=>x.split(':')[0]),...w.m,...w.th,'@'+w.ak,lenOf(w)];
const col=w=>PAL[hash(w.id)%PAL.length];
const stars=r=>r?'★'.repeat(r)+'☆'.repeat(5-r):'';
function face(w,ed){ed=ed||edOf(w);if(ed.img)return `<div class="bk" style="background:${col(w)}"><img src="${ed.img}" alt="غلاف ${esc(ed.t)}" loading="lazy" decoding="async"></div>`;
  const c=col(w),c2=PAL[(hash(w.id)>>>3)%PAL.length];
  return `<div class="bk" ${ed.lang==='en'?'dir="ltr"':''} style="background:linear-gradient(160deg,${c},${c2})"><div class="r"></div><div class="t">${esc(ed.t)}</div><div class="a">${esc(aName(w,ed.lang))}</div></div>`}
const card=w=>{const ed=edOf(w),r=L(w.id).r;return `<a class="bc" href="#book-${w.id}">${face(w,ed)}<b ${ed.lang==='en'?'dir="ltr" style="text-align:right"':''}>${esc(ed.t)}</b><span>${esc(aName(w,'ar'))}</span>${r?`<span class="st">${stars(r)}</span>`:`<span>${esc(gLabel(w))}${w.y&&typeof w.y==='number'?' · '+num(w.y):''}</span>`}</a>`};
const wide=w=>{const ed=edOf(w);return `<a class="bw" href="#book-${w.id}" style="text-decoration:none;color:inherit">${face(w,ed)}<div><b ${ed.lang==='en'?'dir="ltr" style="text-align:right"':''}>${esc(ed.t)}</b><span>${esc(aName(w,'ar'))}</span><div class="meta"><i>${esc(gLabel(w))}</i>${typeof w.y==='number'?`<i>${num(w.y)}</i>`:''}${L(w.id).r?`<i style="color:var(--gold)">${stars(L(w.id).r)}</i>`:''}</div><p>${esc(w.d)}</p></div></a>`};
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2000)};
const IC={scan:'<svg viewBox="0 0 24 24"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
 heart:'<svg class="h" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
 shelf:'<svg viewBox="0 0 24 24"><path d="M5 4h4v16H5zM10 4h4v16h-4zM15 5l3.6-.9 3 15.5-3.7.9z"/></svg>',
 list:'<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>'};
const CATIC={pol:'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6',phil:'M12 2a7 7 0 0 0-4 12.7V18h8v-3.3A7 7 0 0 0 12 2zM9 22h6',psy:'M12 3a7 7 0 0 0-7 7c0 3 2 4 2 7v2h6v-2h3a2 2 0 0 0 2-2v-3l2-1-2-3a7 7 0 0 0-6-5z',ai:'M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3M6 6h12v12H6zM10 10h4v4h-4z',
 cs:'M8 8l-4 4 4 4M16 8l4 4-4 4M14 4l-4 16',algo:'M5 6h4v4H5zM15 14h4v4h-4zM7 10v4a2 2 0 0 0 2 2h6M17 14V8',math:'M4 6h16M4 12h7M15 10l4 4M19 10l-4 4M4 18h7',sci:'M9 3h6M10 3v6L4 20h16L14 9V3',hist:'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
 econ:'M4 20V10M10 20V4M16 20v-8M22 20H2',biz:'M3 7h18v13H3zM8 7V4h8v3M3 13h18',lit:'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM6 19h12v2',poet:'M20 4c-6 0-13 5-15 15l3-3c2 0 6-1 8-5l-3-1 4-1c1-2 3-4 3-5z',rel:'M12 3a9 9 0 1 0 7 15 7 7 0 1 1-7-15z',bio:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',fic:'M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z'};
const catIcon=k=>`<svg viewBox="0 0 24 24"><path d="${CATIC[k]}"/></svg>`;

/* ================= RECOMMENDER ================= */
const done=w=>{const l=L(w);return l.st==='read'||S.nope.includes(w)};
function profile(){const p={};const add=(w,v)=>{if(!W[w]||W[w].custom)return;tags(W[w]).forEach(t=>p[t]=(p[t]||0)+v)};
  for(const[w,l]of Object.entries(S.lib)){let v=l.st==='want'?1.5:l.st==='reading'?2:l.st==='read'?1:0;if(l.r)v+=(l.r-3)*.8;if(l.fav)v+=1.5;add(w,v)}
  S.nope.forEach(w=>add(w,-2));S.likes.forEach(t=>p[t]=(p[t]||0)+1.5);return p}
const score=(w,p)=>tags(w).reduce((a,t)=>a+(p[t]||0),0)/Math.sqrt(tags(w).length);
const sim=(a,b)=>{const A=new Set(tags(a)),B=tags(b);let i=0;B.forEach(t=>A.has(t)&&i++);return i/(A.size+B.length-i)};
const langOK=w=>S.lang==='both'||w.eds[S.lang];
function forYou(n){const p=profile();return catalog().filter(w=>!S.lib[w.id]?.st&&!S.nope.includes(w.id)&&langOK(w)).map(w=>[w,score(w,p)+Math.random()*.3]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}
function similar(w,n,ex){return catalog().filter(x=>x!==w&&!done(x.id)&&!(ex&&ex.has(x.id))).map(x=>[x,sim(w,x)+Math.random()*.02]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}
function related(ak){const mine=catalog().filter(w=>w.ak===ak),cs=new Set(mine.flatMap(catOf)),ss=new Set(mine.flatMap(w=>w.s));const sc={};
  catalog().forEach(w=>{if(w.ak===ak)return;let v=0;w.s.forEach(s=>{if(ss.has(s))v+=2});catOf(w).forEach(c=>{if(cs.has(c))v+=1});if(v)sc[w.ak]=(sc[w.ak]||0)+v});
  return Object.entries(sc).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0])}

/* ================= SHEET ================= */
let lastFocus=null;
function openSheet(html){stopScan();lastFocus=document.activeElement;$('sheetIn').innerHTML=html;$('sheet').scrollTop=0;$('scrim').classList.add('on');$('sheet').classList.add('on');setTimeout(()=>{const f=$('sheet').querySelector('input,button,a');f&&f.focus({preventScroll:true})},60)}
function closeSheet(){stopScan();if(!$('sheet').classList.contains('on'))return;$('scrim').classList.remove('on');$('sheet').classList.remove('on');lastFocus&&lastFocus.focus&&lastFocus.focus({preventScroll:true})}
$('scrim').onclick=closeSheet;$('sheet').addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const shHead=t=>`<div class="sh-h"><h3>${t}</h3><button class="x" data-close aria-label="إغلاق">×</button></div>`;

/* ================= HOME ================= */
function home(){const v=$('view');const p=profile(),hasP=Object.keys(p).length>0;
  const reading=catalog().concat(WORKS.filter(w=>w.custom)).filter(w=>L(w.id).st==='reading');
  const fy=forYou(10),recent=catalog().slice(-10).reverse(),feat=FEATURED.map(id=>W[id]).filter(Boolean);
  const rated=WORKS.filter(w=>L(w.id).r).sort((a,b)=>L(b.id).r-L(a.id).r).slice(0,10);
  const m=ym(today()),readM=Object.values(S.lib).filter(l=>l.st==='read'&&l.fin&&ym(l.fin)===m).length,goal=S.goals[m];
  v.innerHTML=`<section class="scr">
  <div class="hd"><a class="brand" href="#home"><i></i>Bookly</a><button class="ib" data-scan aria-label="امسح باركود كتاب">${IC.scan}امسح كتاب</button></div>
  <h1 class="title">وش تقرأ بعدين؟</h1>
  <a class="search big" href="#browse" id="hs" style="text-decoration:none"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>ابحث بالعنوان، الكاتب، الموضوع أو ISBN</a>
  <div class="adv"><h2>شريك القراءة</h2><p>قل له وش في بالك، يسألك كم سؤال لين يفهمك، وبعدها يجهّز لك ٣ كتب ملفوفة تكشفها في صفحة خاصة.</p>
   <div class="chips">${['أبي كتاب عن السياسة','أبي أقرأ شعر','مبتدئ في الذكاء الاصطناعي','رواية غامضة وقصيرة'].map(q=>`<button class="chip" data-ask="${esc(q)}">${q}</button>`).join('')}</div></div>
  ${reading.length?`<div class="sec"><h2>تقرأه الحين</h2><a href="#library">مكتبتي</a></div><div class="hrow">${reading.map(card).join('')}</div>`:''}
  ${goal?`<div class="sec"><h2>هدف ${MONTHS[+m.slice(5)-1]}</h2><a href="#library-lists">القوائم</a></div><div class="goal"><b>${num(readM)} من ${num(goal)} كتب</b><div class="bar"><i style="width:${Math.min(100,readM/goal*100)}%"></i></div></div>`:''}
  <div class="sec"><h2>مختارات Bookly</h2></div><div class="hrow">${feat.map(wide).join('')}</div>
  <div class="sec"><h2>${hasP?'لك، على ذوقك':'ابدأ من هنا'}</h2></div><div class="hrow">${fy.map(card).join('')}</div>
  <div class="sec"><h2>التصنيفات</h2><a href="#browse">الكل</a></div>
  <div class="tiles">${CATS.slice(0,8).map(([k,n],i)=>`<a class="tile" href="#cat-${k}" style="background:${PAL[i*3%PAL.length]}">${catIcon(k)}<span>${n}<small style="display:block">${num(catalog().filter(w=>catOf(w).includes(k)).length)} كتاب</small></span></a>`).join('')}</div>
  ${rated.length?`<div class="sec"><h2>الأعلى في تقييمك</h2></div><div class="hrow">${rated.map(card).join('')}</div>`:''}
  <div class="sec"><h2>أُضيفت حديثًا</h2></div><div class="hrow">${recent.map(card).join('')}</div>
  </section>`;
  v.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{location.hash='#advisor';setTimeout(()=>send(b.dataset.ask),50)})}

/* ================= BOOK PAGE ================= */
function bookPage(id,force){const w=W[id],v=$('view');if(!w){v.innerHTML='<section class="scr"><div class="empty"><b>ما لقينا الكتاب</b><a href="#browse">ارجع للتصفّح</a></div></section>';return}
  addSeen(id);const l=L(id),ed=edOf(w,force),other=Object.values(w.eds).filter(x=>x!==ed);
  const NA='<b class="na">غير متوفر بعد</b>';
  const F=[['اللغة',ed.lang==='en'?(w.ol==='en'?'الإنجليزية (الأصل)':'الإنجليزية، مترجم عن '+(OL[w.ol]||'')):(w.ol&&w.ol!=='ar'?'العربية، مترجم عن '+OL[w.ol]:'العربية')],
    ['الصفحات',ed.pages?num(ed.pages):null],['النشر',yTxt(w)],['الناشر',ed.pub],['الطبعة',ed.ed],['ISBN',ed.isbn?(isbn13(ed.isbn)||ed.isbn)+(ed.isbnNote?' ('+ed.isbnNote+')':''):null],
    ['المترجم',ed.tr],['الغلاف',ed.bind],['الصعوبة',w.dif],['البلد الأدبي',w.ak?AU[w.ak][2]:null]];
  const lists=S.lists.filter(x=>x.ws.includes(id));
  v.innerHTML=`<section class="scr"><div class="hd"><button class="back" onclick="history.length>1?history.back():location.hash='#home'">→ رجوع</button><button class="ib" data-scan aria-label="امسح باركود">${IC.scan}</button></div>
  <div class="bp"><div class="cov">${face(w,ed)}</div><div>
   <h1 ${ed.lang==='en'?'dir="ltr" style="text-align:right"':''}>${esc(ed.t)}</h1>
   <div class="au">${w.ak?`<a href="#author-${w.ak}">${esc(aName(w,'ar'))}</a>`:esc(aName(w))}${w.co?` <span dir="ltr">(+ ${esc(w.co)})</span>`:''}${yTxt(w)?' · '+esc(yTxt(w)):''}</div>
   <div class="badges">${w.s.map(s=>{const[c,sb]=s.split(':');return `<a class="bdg" href="#cat-${c}-${CATBY[c][2].indexOf(sb)}">${esc(sb)}</a>`}).join('')}${w.m.map(m=>`<span class="bdg">${esc(m)}</span>`).join('')}</div>
   ${other.length?`<div class="seg ed-switch" role="group" aria-label="النسخة">${Object.values(w.eds).map(x=>`<button data-ed="${x.lang}" aria-pressed="${x===ed}">${x.lang==='en'?'English':'العربية'}</button>`).join('')}</div>`:''}
   <div class="panel" style="margin-top:14px">
    <div class="status" role="group" aria-label="حالة القراءة">${[['want','أبي أقرأه'],['reading','أقرأه الحين'],['read','قرأته']].map(([k,t])=>`<button data-st="${k}" aria-pressed="${l.st===k}">${t}</button>`).join('')}</div>
    <div class="toggles"><button data-tg="fav" aria-pressed="${!!l.fav}">${IC.heart}مفضّل</button><button data-tg="own" aria-pressed="${!!l.own}">${IC.shelf}عندي نسخة ورقية</button></div>
    <div class="stars" role="group" aria-label="تقييمك">${[1,2,3,4,5].map(i=>`<button data-r="${i}" class="${l.r>=i?'on':''}" aria-label="${num(i)} من ٥">★</button>`).join('')}<span>${l.r?'تقييمك '+num(l.r)+' من ٥':'قيّمه'}</span></div>
    ${l.st==='read'?`<label class="field"><span>خلّصته في</span><input type="date" id="fin" value="${l.fin||''}" max="${today()}"></label>`:''}
    ${l.st==='reading'?`<label class="field"><span>بديت فيه</span><input type="date" id="start" value="${l.start||''}" max="${today()}"></label>`:''}
    <button class="btn sm" id="toList" style="width:100%;margin-top:10px">${IC.list}<span>${lists.length?'في '+lists.map(x=>esc(x.name)).join('، '):'أضفه لقائمة'}</span></button>
   </div>
   <p class="desc" style="margin-top:16px">${esc(w.d)}</p>
   <div class="facts" style="margin-top:16px">${F.map(([k,val])=>`<div><span>${k}</span>${val?`<b>${esc(val)}</b>`:NA}</div>`).join('')}</div>
   <div class="panel" style="margin-top:16px"><b>مراجعتك وملاحظاتك</b><span class="sub" style="display:block">خاصة فيك. المراجعات العامة تجي مع ملفات القرّاء.</span>
    <label class="field"><span>مراجعتك</span><textarea id="rev" rows="3" placeholder="وش رأيك في الكتاب؟">${esc(l.rev||'')}</textarea></label>
    <label class="field"><span>ملاحظات القراءة</span><textarea id="notes" rows="3" placeholder="اقتباس، فكرة، صفحة توقفت عندها…">${esc(l.notes||'')}</textarea></label></div>
   ${w.ak?`<div class="sec"><h2>عن الكاتب</h2></div><a class="arow" href="#author-${w.ak}"><span class="av" style="background:${PAL[hash(w.ak)%PAL.length]}">${esc(AU[w.ak][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[w.ak][0])}</b><small>${esc(AU[w.ak][3])}</small></span><span class="c">←</span></a>`:''}
   ${w.custom?'':`<div class="sec"><h2>كتب تشبهه</h2></div><div class="hrow">${similar(w,10).map(card).join('')}</div>`}
  </div></div></section>`;
  v.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{setL(id,{ed:b.dataset.ed});bookPage(id)});
  v.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{const st=b.dataset.st,cur=L(id).st;if(cur===st){setL(id,{st:null,fin:null,start:null});toast('شلنا الحالة')}else{
    const patch={st,ed:ed.lang};if(st==='read'){patch.fin=L(id).fin||today();patch.start=L(id).start||null}if(st==='reading')patch.start=L(id).start||today();if(st!=='read')patch.fin=null;setL(id,patch);
    toast(st==='read'?'مبروك، انضاف لقائمة «قرأته»':st==='reading'?'بالتوفيق في القراءة':'انضاف لـ«أبي أقرأه»')}bookPage(id,force)});
  v.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;setL(id,{[k]:L(id)[k]?null:1,ed:L(id).ed||ed.lang});b.setAttribute('aria-pressed',!!L(id)[k]);toast(L(id)[k]?(k==='fav'?'انضاف للمفضّلة':'انضاف لمكتبتك الورقية'):'تم')});
  v.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const r=+b.dataset.r;setL(id,{r:L(id).r===r?null:r});bookPage(id,force)});
  const fin=$('fin');if(fin)fin.onchange=()=>setL(id,{fin:fin.value||null});const st=$('start');if(st)st.onchange=()=>setL(id,{start:st.value||null});
  let t1;$('rev').oninput=e=>{clearTimeout(t1);t1=setTimeout(()=>setL(id,{rev:e.target.value}),400)};
  let t2;$('notes').oninput=e=>{clearTimeout(t2);t2=setTimeout(()=>setL(id,{notes:e.target.value}),400)};
  $('toList').onclick=()=>listSheet(id)}
function addSeen(id){if(!S.seen.includes(id)){S.seen.push(id);save()}}
function listSheet(id){const draw=()=>{openSheet(shHead('أضفه لقائمة')+
  (S.lists.length?S.lists.map(l=>`<button class="opt" data-l="${l.id}" aria-pressed="${l.ws.includes(id)}"><span class="ic">${IC.list}</span><span><b>${esc(l.name)}</b><small>${num(l.ws.length)} كتاب</small></span></button>`).join(''):'<p class="sub">ما عندك قوائم للحين.</p>')+
  `<form id="nl" style="display:flex;gap:8px;margin-top:10px"><input class="search" style="margin:0;height:48px" id="nln" maxlength="60" placeholder="اسم قائمة جديدة" aria-label="اسم قائمة جديدة"><button class="btn acc" style="flex:none">أنشئ</button></form>
  <div class="chips" style="margin-top:10px">${['قراءات هذا الشهر','قراءاتي الجاية','كتب أستكشفها'].filter(n=>!S.lists.some(l=>l.name===n)).map(n=>`<button class="chip" data-q="${n}">${n}</button>`).join('')}</div>`);
  $('sheetIn').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{if(!id)return;const l=S.lists.find(x=>x.id===b.dataset.l);l.ws.includes(id)?l.ws=l.ws.filter(x=>x!==id):l.ws.push(id);save();draw()});
  const mk=n=>{n=n.trim();if(!n)return;S.lists.push({id:'l'+Date.now().toString(36),name:n.slice(0,60),ws:id?[id]:[]});save();draw();toast('أُنشئت «'+n+'»')};
  $('nl').onsubmit=e=>{e.preventDefault();mk($('nln').value)};$('sheetIn').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>mk(b.dataset.q))};draw();
  const obs=new MutationObserver(()=>{if(!$('sheet').classList.contains('on')){obs.disconnect();render(true)}});obs.observe($('sheet'),{attributes:true})}

/* ================= AUTHOR ================= */
function authorPage(ak){const a=AU[ak],v=$('view');if(!a){v.innerHTML='<section class="scr"><div class="empty"><b>ما لقينا الكاتب</b></div></section>';return}
  const books=catalog().filter(w=>w.ak===ak).sort((x,y)=>(typeof x.y==='number'?x.y:0)-(typeof y.y==='number'?y.y:0));const rel=related(ak);
  v.innerHTML=`<section class="scr"><div class="hd"><button class="back" onclick="history.back()">→ رجوع</button></div>
  <div class="au-h"><span class="av" style="background:${PAL[hash(ak)%PAL.length]}">${esc(a[0].replace(/^ال/,'')[0])}</span><div><h1>${esc(a[0])}</h1><p><span dir="ltr">${esc(a[1])}</span> · ${esc(a[2])}</p></div></div>
  <p class="desc">${esc(a[3])}</p>
  <div class="stats" style="margin-top:14px"><div><b>${num(books.length)}</b><span>كتب في Bookly</span></div><div><b>${num(books.filter(w=>L(w.id).st==='read').length)}</b><span>قرأتها</span></div><div><b>${num(new Set(books.flatMap(catOf)).size)}</b><span>مجالات</span></div></div>
  <button class="btn acc" id="askA" style="width:100%;margin-top:14px">اسأل شريك القراءة عن كتب ${esc(a[0])}</button>
  <div class="sec"><h2>كتبه</h2></div><div class="grid">${books.map(w=>{const ed=edOf(w);return `<a class="bc" href="#book-${w.id}">${face(w,ed)}<b ${ed.lang==='en'?'dir="ltr" style="text-align:right"':''}>${esc(ed.t)}</b><span>${typeof w.y==='number'?num(w.y):esc(w.y||'')}</span></a>`}).join('')}</div>
  ${rel.length?`<div class="sec"><h2>كتّاب قريبين منه</h2></div>${rel.map(k=>`<a class="arow" href="#author-${k}"><span class="av" style="background:${PAL[hash(k)%PAL.length]}">${esc(AU[k][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[k][0])}</b><small><span dir="ltr">${esc(AU[k][1])}</span> · ${esc(AU[k][2])}</small></span><span class="c">←</span></a>`).join('')}`:''}</section>`;
  $('askA').onclick=()=>{location.hash='#advisor';setTimeout(()=>send('أبي أقرأ ل'+a[0]),50)}}

/* ================= BROWSE + SEARCH ================= */
let bq='';
function browse(){const v=$('view');
  v.innerHTML=`<section class="scr"><div class="hd"><h1 class="title">تصفّح</h1><button class="ib" data-scan>${IC.scan}امسح</button></div>
  <label class="search big"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" value="${esc(bq)}" placeholder="عنوان، كاتب، موضوع، تصنيف أو ISBN" aria-label="بحث" autocomplete="off"></label><div id="res"></div></section>`;
  const q=$('q');q.oninput=()=>{bq=q.value;results()};results();if(route.focusSearch){q.focus();route.focusSearch=false}}
function norm(s){return String(s).toLowerCase().replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')}
function results(){const r=$('res'),q=norm(bq.trim());
  if(!q){r.innerHTML=`<div class="sec" style="margin-top:8px"><h2>التصنيفات</h2></div><div class="tiles">${CATS.map(([k,n,subs],i)=>`<a class="tile" href="#cat-${k}" style="background:${PAL[i*3%PAL.length]}">${catIcon(k)}<span>${n}<small style="display:block">${subs.slice(0,3).join('، ')}</small></span></a>`).join('')}</div>
   <div class="sec"><h2>الكتّاب</h2></div>${Object.keys(AU).sort((a,b)=>catalog().filter(w=>w.ak===b).length-catalog().filter(w=>w.ak===a).length).map(authorRow).join('')}`;return}
  const dig=q.replace(/\D/g,''),is=dig.length>=10?isbn13(dig):null;
  const books=WORKS.filter(w=>{const hay=norm([...Object.values(w.eds).map(e=>e.t),aName(w,'ar'),aName(w,'en'),...w.th,...w.s.map(s=>s.split(':')[1]),...catOf(w).map(c=>CATBY[c][1])].join(' '));
    return hay.includes(q)||(is&&Object.values(w.eds).some(e=>e.isbn&&isbn13(e.isbn)===is))});
  const auth=Object.keys(AU).filter(k=>norm(AU[k][0]+' '+AU[k][1]).includes(q));
  const subs=CATS.flatMap(([k,n,ss])=>[...(norm(n).includes(q)?[[k,null,n]]:[]),...ss.map((s,i)=>[k,i,s]).filter(x=>norm(x[2]).includes(q))]);
  r.innerHTML=(auth.length?`<div class="sec"><h2>كتّاب</h2></div>${auth.map(authorRow).join('')}`:'')+
   (subs.length?`<div class="sec"><h2>تصنيفات</h2></div><div class="chips">${subs.map(([k,i,n])=>`<a class="chip" style="text-decoration:none;color:inherit" href="#cat-${k}${i!=null?'-'+i:''}">${esc(n)}</a>`).join('')}</div>`:'')+
   (books.length?`<div class="sec"><h2>كتب</h2><span class="sub">${num(books.length)}</span></div><div class="grid">${books.map(card).join('')}</div>`:'')+
   (!books.length&&!auth.length&&!subs.length?`<div class="empty"><b>ما لقينا شي</b>${is?'هذا الـ ISBN مو موجود في Bookly للحين. <button class="btn sm" data-scan style="margin-top:10px">أضفه لمكتبتك</button>':'جرّب كلمة أقصر، أو اسأل شريك القراءة.'}</div>`:'')}
const authorRow=k=>{const c=catalog().filter(w=>w.ak===k).length;return `<a class="arow" href="#author-${k}"><span class="av" style="background:${PAL[hash(k)%PAL.length]}">${esc(AU[k][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[k][0])}</b><small><span dir="ltr">${esc(AU[k][1])}</span> · ${esc(AU[k][2])}</small></span><span class="c">${num(c)}</span></a>`};
function catPage(k,si){const c=CATBY[k],v=$('view');if(!c){location.hash='#browse';return}
  const all=catalog().filter(w=>catOf(w).includes(k));const sub=si!=null?c[2][si]:null;const list=sub?all.filter(w=>w.s.includes(k+':'+sub)):all;
  v.innerHTML=`<section class="scr"><div class="hd"><a class="back" href="#browse">→ التصنيفات</a></div><h1 class="title">${esc(c[1])}</h1><p class="sub">${num(all.length)} كتاب في ${num(c[2].length)} تصنيفات فرعية</p>
  <div class="chips" style="margin:14px 0"><a class="chip" style="text-decoration:none;color:inherit" href="#cat-${k}" aria-pressed="${sub==null}">الكل <small>${num(all.length)}</small></a>${c[2].map((s,i)=>{const n=all.filter(w=>w.s.includes(k+':'+s)).length;return `<a class="chip" style="text-decoration:none;color:inherit" href="#cat-${k}-${i}" aria-pressed="${sub===s}">${esc(s)} <small>${num(n)}</small></a>`}).join('')}</div>
  <button class="btn acc" id="askC" style="width:100%">اسأل شريك القراءة عن ${esc(sub||c[1])}</button>
  ${list.length?`<div class="grid" style="margin-top:16px">${list.map(card).join('')}</div>`:`<div class="empty"><b>ما فيه كتب هنا للحين</b>نضيفها قريب. اسأل شريك القراءة عن الأقرب.</div>`}</section>`;
  $('askC').onclick=()=>{location.hash='#advisor';setTimeout(()=>send('أبي كتاب في '+(sub||c[1])),50)}}

/* ================= LIBRARY ================= */
let ltab='shelf',lfilter='read',statYear=new Date().getFullYear();
function library(tab){if(tab)ltab=tab;const v=$('view');const ent=Object.entries(S.lib).filter(([w])=>W[w]);
  const cnt=k=>ent.filter(([,l])=>k==='fav'?l.fav:k==='own'?l.own:l.st===k).length;
  const readN=cnt('read'),thisY=ent.filter(([,l])=>l.st==='read'&&l.fin&&l.fin.startsWith(String(new Date().getFullYear()))).length;
  v.innerHTML=`<section class="scr"><div class="hd"><h1 class="title">مكتبتي</h1><span style="display:flex;gap:8px"><button class="ib" id="accB" aria-label="حسابي">${ACC?`<span class="av">${esc((ACC.email[0]||'?').toUpperCase())}</span>`:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>دخول'}</button><button class="ib" id="setB" aria-label="الإعدادات"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg></button><button class="ib" data-scan>${IC.scan}امسح</button></span></div>
  ${!ACC&&window.BooklyAuth&&ent.length?`<button class="savebar" id="saveB"><b>مكتبتك محفوظة في هذا الجهاز بس</b><span>سجّل بإيميلك عشان ما تضيع، وتلقاها في أي جهاز ←</span></button>`:''}
  <div class="stats"><div><b>${num(readN)}</b><span>قرأتها</span></div><div><b>${num(thisY)}</b><span>هذي السنة</span></div><div><b>${num(cnt('own'))}</b><span>نسخ ورقية</span></div></div>
  <div class="seg" style="margin:16px 0" role="group">${[['shelf','الرف'],['lists','القوائم والأهداف'],['stats','الإحصائيات']].map(([k,t])=>`<button data-lt="${k}" aria-pressed="${ltab===k}">${t}</button>`).join('')}</div><div id="lb"></div></section>`;
  v.querySelector('.seg').onclick=e=>{const b=e.target.closest('[data-lt]');if(b){ltab=b.dataset.lt;history.replaceState(null,'','#library'+(ltab==='shelf'?'':'-'+ltab));library()}};
  $('setB').onclick=settings;$('accB').onclick=()=>accountSheet();const sb=$('saveB');if(sb)sb.onclick=()=>accountSheet();
  const lb=$('lb');
  if(ltab==='shelf'){const F=[['read','قرأتها'],['reading','أقرأها الحين'],['want','أبي أقرأها'],['fav','المفضّلة'],['own','مكتبتي الورقية']];
    const items=ent.filter(([,l])=>lfilter==='fav'?l.fav:lfilter==='own'?l.own:l.st===lfilter).map(([w])=>W[w]);
    lb.innerHTML=`<div class="chips">${F.map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${lfilter===k}">${t} <small>${num(cnt(k))}</small></button>`).join('')}</div>
    ${items.length?`<div class="grid" style="margin-top:16px">${items.map(card).join('')}</div>`:`<div class="empty"><b>الرف فاضي</b>${lfilter==='own'?'امسح باركود كتاب عندك، أو افتح أي كتاب واضغط «عندي نسخة ورقية».':'افتح أي كتاب واختر حالته، أو اسأل شريك القراءة.'}</div>`}`;
    lb.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{lfilter=b.dataset.f;library()})}
  if(ltab==='lists'){const m=ym(today()),goal=S.goals[m]||0,readM=ent.filter(([,l])=>l.st==='read'&&l.fin&&ym(l.fin)===m).map(([w])=>W[w]);
    lb.innerHTML=`<div class="goal"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><b>هدف ${MONTHS[+m.slice(5)-1]}</b><div class="sub">${goal?`قرأت ${num(readM.length)} من ${num(goal)}`:'حدد كم كتاب تبي تقرأ هالشهر'}</div></div>
     <div class="step"><button id="gm" aria-label="أقل">−</button><b style="min-width:2ch;text-align:center">${num(goal)}</b><button id="gp" aria-label="أكثر">+</button></div></div>
     ${goal?`<div class="bar"><i style="width:${Math.min(100,readM.length/goal*100)}%"></i></div>`:''}${readM.length?`<div class="mini" style="display:flex;gap:8px;margin-top:8px">${readM.map(w=>`<a href="#book-${w.id}" style="width:44px">${face(w)}</a>`).join('')}</div>`:''}</div>
    <div class="sec"><h2>قوائمك</h2><button id="newL">+ قائمة جديدة</button></div>
    ${S.lists.length?S.lists.map(l=>`<div class="list"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3>${esc(l.name)}</h3><span class="sub" style="margin:0">${num(l.ws.length)} كتاب</span></div>
      <div class="mini">${l.ws.filter(w=>W[w]).map(w=>`<a href="#book-${w}">${face(W[w])}</a>`).join('')||'<span class="sub">أضف كتبًا من صفحة أي كتاب أو من شريك القراءة.</span>'}</div>
      <div style="display:flex;gap:6px;margin-top:10px"><button class="btn sm" data-ren="${l.id}">إعادة تسمية</button><button class="btn sm" data-del="${l.id}">احذف</button></div></div>`).join(''):`<div class="empty"><b>ما عندك قوائم</b>مثل «قراءات هذا الشهر» أو «قراءاتي الجاية».</div>`}`;
    $('gm').onclick=()=>{S.goals[m]=Math.max(0,(S.goals[m]||0)-1);if(!S.goals[m])delete S.goals[m];save();library()};$('gp').onclick=()=>{S.goals[m]=Math.min(50,(S.goals[m]||0)+1);save();library()};
    $('newL').onclick=()=>listSheet(null);
    lb.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(b.dataset.armed){S.lists=S.lists.filter(x=>x.id!==b.dataset.del);save();library()}else{b.dataset.armed=1;b.textContent='متأكد؟ اضغط مرة ثانية'}});
    lb.querySelectorAll('[data-ren]').forEach(b=>b.onclick=()=>{const l=S.lists.find(x=>x.id===b.dataset.ren);openSheet(shHead('إعادة تسمية')+`<form id="rn"><input class="search" id="rnv" maxlength="60" value="${esc(l.name)}" aria-label="الاسم"><button class="btn acc" style="width:100%">احفظ</button></form>`);
      $('rn').onsubmit=e=>{e.preventDefault();const n=$('rnv').value.trim();if(n){l.name=n;save();closeSheet();library()}}})}
  if(ltab==='stats'){const reads=ent.filter(([,l])=>l.st==='read').map(([w,l])=>({w:W[w],l}));const dated=reads.filter(x=>x.l.fin);
    const years=[...new Set(dated.map(x=>+x.l.fin.slice(0,4)))].sort((a,b)=>b-a);if(!years.includes(statYear))statYear=years[0]||new Date().getFullYear();
    const inY=dated.filter(x=>+x.l.fin.slice(0,4)===statYear);const byM=Array.from({length:12},(_,i)=>inY.filter(x=>+x.l.fin.slice(5,7)===i+1).length);const mx=Math.max(1,...byM);
    const pages=reads.reduce((a,x)=>a+((x.w.eds[x.l.ed||'ar']||x.w.eds.ar||x.w.eds.en||{}).pages||0),0);const rs=reads.map(x=>x.l.r).filter(Boolean);
    const cc={};reads.forEach(x=>catOf(x.w).forEach(c=>cc[c]=(cc[c]||0)+1));const topC=Object.entries(cc).sort((a,b)=>b[1]-a[1]).slice(0,6);const cm=Math.max(1,...topC.map(x=>x[1]));
    lb.innerHTML=`<div class="stats"><div><b>${num(reads.length)}</b><span>كتب قرأتها</span></div><div><b>${pages?num(pages):'—'}</b><span>صفحات معروفة</span></div><div><b>${rs.length?num(Math.round(rs.reduce((a,b)=>a+b,0)/rs.length*10)/10):'—'}</b><span>متوسط تقييمك</span></div></div>
    <div class="sec"><h2>قراءاتك في ${num(statYear)}</h2>${years.length>1?`<select id="yr" class="ib" aria-label="السنة">${years.map(y=>`<option value="${y}" ${y===statYear?'selected':''}>${num(y)}</option>`).join('')}</select>`:''}</div>
    <div class="bars">${byM.map((n,i)=>`<div class="brow"><span>${MONTHS[i]}</span><span class="tr"><i style="width:${n/mx*100}%"></i></span><span>${n?num(n):''}</span></div>`).join('')}</div>
    ${topC.length?`<div class="sec"><h2>مجالاتك</h2></div><div class="bars">${topC.map(([c,n])=>`<div class="brow" style="grid-template-columns:9em minmax(0,1fr) 2em"><span>${CATBY[c][1]}</span><span class="tr"><i style="width:${n/cm*100}%;background:var(--acc)"></i></span><span>${num(n)}</span></div>`).join('')}</div>`:''}
    <div class="sec"><h2>سجل القراءة</h2></div><div class="hist">${histHTML(dated)}${reads.length>dated.length?`<h3>بدون تاريخ</h3>${reads.filter(x=>!x.l.fin).map(histRow).join('')}`:''}${!reads.length?'<div class="empty"><b>ما سجلت قراءات للحين</b>علّم أي كتاب «قرأته» ويطلع هنا بتاريخه.</div>':''}</div>`;
    const yr=$('yr');if(yr)yr.onchange=()=>{statYear=+yr.value;library()}}}
const histRow=x=>{const ed=edOf(x.w);return `<a class="hrowi" href="#book-${x.w.id}">${face(x.w,ed)}<span><b>${esc(ed.t)}</b><small>${esc(aName(x.w,'ar'))}${x.l.fin?' · '+num(+x.l.fin.slice(8))+' '+MONTHS[+x.l.fin.slice(5,7)-1]:''}</small></span><span class="st">${stars(x.l.r)}</span></a>`};
function histHTML(d){const g={};d.sort((a,b)=>b.l.fin.localeCompare(a.l.fin)).forEach(x=>{const k=x.l.fin.slice(0,7);(g[k]=g[k]||[]).push(x)});
  return Object.entries(g).map(([k,xs])=>`<h3>${MONTHS[+k.slice(5)-1]} ${num(+k.slice(0,4))} · ${num(xs.length)}</h3>${xs.map(histRow).join('')}`).join('')}
/* ================= ACCOUNT (email code) ================= */
function accountSheet(step,email,msg){const A=window.BooklyAuth;if(!A){toast('تسجيل الدخول غير متاح الحين');return}
  if(ACC){openSheet(shHead('حسابي')+`<div class="acc-card"><span class="av lg">${esc((ACC.email[0]||'?').toUpperCase())}</span><div><b dir="ltr">${esc(ACC.email)}</b><small>مكتبتك وقوائمك وتقييماتك محفوظة في حسابك، وتلقاها في أي جهاز تدخل منه.</small></div></div>
     <button class="btn" id="outB" style="width:100%;margin-top:16px">تسجيل خروج</button>`);
    $('outB').onclick=async()=>{await push();await A.signOut();closeSheet();toast('سجّلت خروج')};return}
  if(step!=='code'){openSheet(shHead('سجّل بإيميلك')+`<p class="sub" style="margin-top:0">نرسل لك رمز من ٦ أرقام. ما تحتاج كلمة مرور، ومكتبتك تنحفظ في حسابك.</p>
     <form id="ef"><label class="field"><span>الإيميل</span><input id="em" type="email" dir="ltr" autocomplete="email" inputmode="email" required value="${esc(email||'')}"></label>
     ${msg?`<p class="sub" style="color:var(--acc)">${esc(msg)}</p>`:''}<button class="btn acc" id="eb" style="width:100%;margin-top:14px">أرسل الرمز</button></form>`);
    $('ef').onsubmit=async e=>{e.preventDefault();const em=$('em').value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return;$('eb').disabled=true;$('eb').textContent='نرسل…';
      try{await A.sendCode(em);accountSheet('code',em)}catch(x){accountSheet('email',em,/rate|seconds/i.test(String(x&&x.message))?'طلبت رموز كثير، انتظر شوي وجرّب.':'ما قدرنا نرسل الرمز. تأكد من الإيميل وجرّب مرة ثانية.')}};return}
  openSheet(shHead('اكتب الرمز')+`<p class="sub" style="margin-top:0">أرسلنا رمز إلى <b dir="ltr">${esc(email)}</b>. إذا ما وصلك، شيّك على البريد المزعج. وتقدر بدال الرمز تضغط الرابط اللي في الإيميل.</p>
   <form id="cf2"><label class="field"><span>الرمز</span><input id="otp" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="10" required style="letter-spacing:.4em;text-align:center;font-size:22px"></label>
   ${msg?`<p class="sub" style="color:var(--acc)">${esc(msg)}</p>`:''}<button class="btn acc" id="vb" style="width:100%;margin-top:14px">ادخل</button></form>
   <button class="btn" id="bk" style="width:100%;margin-top:10px">غيّر الإيميل</button>`);
  $('bk').onclick=()=>accountSheet('email',email);
  $('cf2').onsubmit=async e=>{e.preventDefault();const t=$('otp').value.replace(/\D/g,'');if(t.length<6)return;$('vb').disabled=true;$('vb').textContent='نتأكد…';
    try{const u=await A.verify(email,t);await setAccount(u);closeSheet();toast('هلا! مكتبتك صارت محفوظة في حسابك')}catch(x){accountSheet('code',email,'الرمز غلط أو انتهى. جرّب مرة ثانية أو اطلب رمز جديد.')}}}
function settings(){openSheet(shHead('الإعدادات')+`<div class="sub" style="margin-bottom:8px">لغة القراءة</div><div class="seg" role="group">${[['ar','عربي'],['en','English'],['both','الاثنين']].map(([k,t])=>`<button data-lang="${k}" aria-pressed="${S.lang===k}">${t}</button>`).join('')}</div>
  <p class="sub">نختار لك نسخة الكتاب باللغة اللي تفضّلها، وشريك القراءة يرشّح على أساسها.</p>
  <div class="sub" style="margin:18px 0 8px">وش يعجبك (يحسّن الترشيحات)</div><div class="chips">${[...MOODS,...CATS.map(c=>c[0])].map(t=>`<button class="chip" data-like="${t}" aria-pressed="${S.likes.includes(t)}">${CATBY[t]?CATBY[t][1]:t}</button>`).join('')}</div>
  <button class="opt" id="wipe" style="margin-top:20px"><span class="ic"><svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></span><span><b>امسح بياناتي</b><small>يمسح المكتبة والقوائم والذوق</small></span></button>`);
  $('sheetIn').querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{S.lang=b.dataset.lang;save();render(true);settings()});
  $('sheetIn').querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>{const t=b.dataset.like;S.likes.includes(t)?S.likes=S.likes.filter(x=>x!==t):S.likes.push(t);save();b.setAttribute('aria-pressed',S.likes.includes(t))});
  $('wipe').onclick=e=>{const b=e.currentTarget;if(b.dataset.armed){S={v:2,lang:S.lang,likes:[],lib:{},nope:[],seen:[],lists:[],goals:{},custom:{}};build();save();closeSheet();render();toast('بدأنا من جديد')}else{b.dataset.armed=1;b.querySelector('small').textContent='اضغط مرة ثانية للتأكيد'}}}

/* ================= SCANNER ================= */
document.addEventListener('click',e=>{if(e.target.closest('[data-scan]')){e.preventDefault();scanSheet()}});
function scanSheet(msg){openSheet(shHead('أضف كتابًا عندك')+`<p class="sub" style="margin:0 0 14px">صوّر الباركود اللي ورا الكتاب، ونطلع لك بياناته.</p>
  <div class="acts5"><button class="btn acc" id="cam">${IC.scan}صوّر الباركود</button><button class="btn" id="pic">اختر صورة</button></div>
  ${msg?`<p class="sub" style="color:var(--acc);margin-top:12px">${esc(msg)}</p>`:''}
  <div class="sub" style="margin:18px 0 6px">أو اكتب الـ ISBN أو اسم الكتاب</div>
  <form id="mf" style="display:flex;gap:8px"><input class="search" style="margin:0;height:48px" id="mq" inputmode="search" placeholder="مثلًا 9789953361154 أو الأسطورة" aria-label="ISBN أو عنوان"><button class="btn pri" style="flex:none">ابحث</button></form><div id="mr" style="margin-top:12px"></div>`);
  $('cam').onclick=()=>liveScan();$('pic').onclick=()=>$('picIn').click();
  $('mf').onsubmit=e=>{e.preventDefault();manual($('mq').value)}}
function manual(q){const d=q.replace(/\D/g,'');if(d.length===10||d.length===13){lookup(d);return}const n=norm(q.trim());if(!n)return;
  const r=WORKS.filter(w=>norm(Object.values(w.eds).map(e=>e.t).join(' ')+' '+aName(w,'ar')+' '+aName(w,'en')).includes(n)).slice(0,8);
  $('mr').innerHTML=r.length?r.map(w=>{const ed=edOf(w);return `<button class="hrowi" style="width:100%;border:0;border-bottom:1px solid var(--line);background:none;text-align:start" data-pick="${w.id}">${face(w,ed)}<span><b>${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small></span><span>←</span></button>`}).join('')
   :`<div class="empty" style="padding:14px"><b>مو موجود في Bookly</b><button class="btn sm" id="addC" style="margin-top:8px">أضفه بنفسك</button></div>`;
  $('mr').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>found(W[b.dataset.pick]));const a=$('addC');if(a)a.onclick=()=>customForm('',q)}
/* ================= LIVE SCANNER (camera stream) ================= */
let SC=null;
function stopScan(){if(!SC)return;const c=SC;SC=null;c.stop=true;try{c.stream&&c.stream.getTracks().forEach(t=>t.stop())}catch(e){}clearTimeout(c.t)}
async function liveScan(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('camIn').click();return}
  openSheet(shHead('وجّه الكاميرا على الباركود')+`<div class="live"><video id="lv" playsinline muted></video><div class="live-frame"><i></i></div><button class="live-torch" id="lt" hidden aria-label="الفلاش">${'⚡'}</button></div>
   <p class="sub" id="ls" style="margin:12px 0 0;text-align:center">نجهّز الكاميرا…</p>
   <div class="acts5" style="margin-top:14px"><button class="btn" id="lp">صوّر بدالها</button><button class="btn" id="lm">اكتب الرقم</button></div>`);
  $('lp').onclick=()=>{stopScan();$('camIn').click()};$('lm').onclick=()=>scanSheet();
  const c=SC={stop:false};const v=$('lv'),st=$('ls');
  const hit=code=>{if(c.stop)return;const is=isbn13(code);if(!is||!/^97[89]/.test(is)){st.textContent='هذا مو باركود كتاب، جرّب الباركود اللي فيه ISBN.';return}
    c.stop=true;try{navigator.vibrate&&navigator.vibrate(40)}catch(e){}stopScan();lookup(is)};
  const fail=e=>{if(c.stop)return;stopScan();scanSheet(e&&e.name==='NotAllowedError'?'ما سمحت للكاميرا. فعّلها من إعدادات المتصفح، أو صوّر الباركود.':'ما قدرنا نفتح الكاميرا. صوّر الباركود بدالها.')};
  const cons={audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}};
  let det=null;if('BarcodeDetector'in window){try{const f=await BarcodeDetector.getSupportedFormats();if(f.includes('ean_13')){const bd=new BarcodeDetector({formats:['ean_13','ean_8','upc_a']});det=async v=>{const r=await bd.detect(v);return r&&r[0]?r[0].rawValue:null}}}catch(e){}}
  if(!det){try{await zx()}catch(e){fail(e);return}const H=new Map();H.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.EAN_8,ZXing.BarcodeFormat.UPC_A]);H.set(ZXing.DecodeHintType.TRY_HARDER,true);
    const mr=new ZXing.MultiFormatReader();mr.setHints(H);const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let flip=0;
    det=async v=>{const vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;flip^=1;
      // alternate: centre band (fast, matches the on-screen frame) and full frame (barcode held off-centre)
      const sw=flip?vw:Math.round(vw*.8),sh=flip?vh:Math.round(vh*.5),sx=(vw-sw)/2,sy=(vh-sh)/2,k=Math.min(1,960/sw);
      cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cx.drawImage(v,sx,sy,sw,sh,0,0,cv.width,cv.height);
      try{const bm=new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(cv)));return mr.decode(bm).getText()}catch(e){return null}finally{mr.reset()}}}
  if(c.stop)return;
  try{c.stream=await navigator.mediaDevices.getUserMedia(cons)}catch(e){fail(e);return}if(c.stop){stopScan();return}
  v.srcObject=c.stream;try{await v.play()}catch(e){}st.textContent='خلّ الباركود داخل الإطار.';torch(c);
  const loop=async()=>{if(c.stop)return;try{if(v.readyState>=2){const code=await det(v);if(code){hit(code);return}}}catch(e){}c.t=setTimeout(loop,140)};loop()}
function torch(c){try{const tr=c.stream&&c.stream.getVideoTracks()[0];const cap=tr&&tr.getCapabilities&&tr.getCapabilities();if(!cap||!cap.torch)return;const b=$('lt');if(!b)return;b.hidden=false;let on=false;
  b.onclick=async()=>{on=!on;try{await tr.applyConstraints({advanced:[{torch:on}]});b.classList.toggle('on',on)}catch(e){}}}catch(e){}}
async function decodeFile(f){if(!f)return;scanSheet('نقرأ الباركود…');try{let code=null;
  if('BarcodeDetector'in window){try{const bd=new BarcodeDetector({formats:['ean_13','ean_8','upc_a']});const bm=await createImageBitmap(f);const r=await bd.detect(bm);if(r[0])code=r[0].rawValue}catch(e){}}
  if(!code){await zx();const url=URL.createObjectURL(f);try{const rd=new ZXing.BrowserMultiFormatReader();const res=await rd.decodeFromImageUrl(url);code=res.getText()}catch(e){}URL.revokeObjectURL(url)}
  if(!code){scanSheet('ما قدرنا نقرأ الباركود. قرّب الكاميرا وخلّ الإضاءة واضحة، أو اكتب الرقم.');return}lookup(code)}catch(e){scanSheet('صار خطأ في قراءة الصورة. جرّب مرة ثانية أو اكتب الرقم.')}}
function zx(){return new Promise((ok,no)=>{if(window.ZXing)return ok();const s=document.createElement('script');s.src='/vendor/zxing-0.21.3.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
$('camIn').onchange=e=>{decodeFile(e.target.files[0]);e.target.value=''};$('picIn').onchange=e=>{decodeFile(e.target.files[0]);e.target.value=''};
function lookup(code){const is=isbn13(code);if(!is||!/^97[89]/.test(is)){scanSheet('هذا الباركود مو ISBN كتاب ('+code+').');return}
  for(const w of WORKS)for(const ed of Object.values(w.eds))if(ed.isbn&&isbn13(ed.isbn)===is){found(w,ed,is);return}
  openSheet(shHead('نبحث عن '+is)+'<p class="sub">لحظة…</p>');
  fetch('/api/isbn/'+is).then(r=>r.json()).then(j=>{if(j.work&&W[j.work]){found(W[j.work],W[j.work].eds[j.lang],is);return}const g=j.guess;customForm(is,g?g.title:'',g)}).catch(()=>customForm(is,''))}
function found(w,ed,is){ed=ed||edOf(w);openSheet(shHead(is?'لقيناه':'الكتاب')+`<div class="scan-res">${face(w,ed)}<div><b style="font-size:18px">${esc(ed.t)}</b><div class="sub">${esc(aName(w,'ar'))}${is?' · ISBN '+is:''}</div><a class="sub" href="#book-${w.id}" data-close>التفاصيل ←</a></div></div>${acts5(w.id)}`);wire5(w.id,ed.lang)}
const acts5=id=>{const l=L(id);return `<div class="acts5">${[['st','read','قرأته'],['st','reading','أقرأه الحين'],['st','want','أبي أقرأه'],['fav',1,'المفضّلة'],['own',1,'مكتبتي الورقية']].map(([k,v,t])=>{const on=k==='st'?l.st===v:!!l[k];return `<button class="btn ${on?'acc':''}" data-a5="${k}" data-v="${v}" aria-pressed="${on}">${on?'✓ ':''}${t}</button>`}).join('')}<button class="btn pri" data-close>تم</button></div>`};
function wire5(id,lang){$('sheetIn').querySelectorAll('[data-a5]').forEach(b=>b.onclick=()=>{const k=b.dataset.a5,v=b.dataset.v,l=L(id);
  if(k==='st'){const st=l.st===v?null:v;setL(id,{st,ed:l.ed||lang,fin:st==='read'?(l.fin||today()):null,start:st==='reading'?(l.start||today()):l.start})}else setL(id,{[k]:l[k]?null:1,ed:l.ed||lang});
  const box=b.closest('.acts5');box.outerHTML=acts5(id);wire5(id,lang);render(true)})}
function customForm(is,title,g){openSheet(shHead('مو موجود في Bookly للحين')+`<p class="sub" style="margin-top:0">${g?'لقينا بياناته الأساسية، راجعها وأضفه لمكتبتك. ':is?'ISBN '+is+' ما عندنا بياناته. أضفه بنفسك. ':''}نضيف بياناته الكاملة لما يدخل الفهرس.</p>
  <form id="cf"><label class="field"><span>العنوان</span><input id="ct" required maxlength="120" value="${esc(title)}"></label><label class="field"><span>الكاتب</span><input id="ca" maxlength="80" value="${esc(g&&g.author||'')}"></label>
  <label class="field"><span>اللغة</span><select id="cl"><option value="ar">العربية</option><option value="en"${g&&g.lang==='en'?' selected':''}>English</option></select></label><button class="btn acc" style="width:100%;margin-top:14px">أضفه</button></form>`);
  $('cf').onsubmit=e=>{e.preventDefault();const t=$('ct').value.trim();if(!t)return;const id='u'+Date.now().toString(36);S.custom[id]={t,a:$('ca').value.trim(),isbn:is||'',lang:$('cl').value};S.lib[id]={own:1,ed:$('cl').value};build();save();found(W[id],null,is);render(true)}}

/* ================= WRAPPING PAPER / TEAR ================= */
const PAPERS=[{k:'kraft',base:'#b4844f',acc:'#8a5f33',rib:'#efe3c9',back:'#efe5d3'},{k:'dots',base:'#1e4a3d',acc:'#d8b25c',rib:'#d8b25c',back:'#ece6d8'},{k:'stripes',base:'#7a2230',acc:'#ecd3b0',rib:'#f3e7d3',back:'#f1e9dc'},
 {k:'diamond',base:'#22304d',acc:'#c9a96e',rib:'#ff5a36',back:'#ebe5da'},{k:'kraft',base:'#a97945',acc:'#7d532a',rib:'#c23b2e',back:'#efe5d3'},{k:'dots',base:'#ff6f4d',acc:'#fff1e6',rib:'#fff1e6',back:'#f6efe6'},{k:'stripes',base:'#1f3b57',acc:'#9fc3e0',rib:'#f2c14e',back:'#eef0f2'}];
const CW=600,CH=900;
const noise=(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=24}x.putImageData(d,0,0);return c})();
function paint(ctx,P){ctx.save();ctx.fillStyle=P.base;ctx.fillRect(0,0,CW,CH);
  if(P.k==='kraft')for(let i=0;i<1500;i++){ctx.strokeStyle=Math.random()<.5?'rgba(70,40,15,.10)':'rgba(255,235,200,.08)';ctx.lineWidth=rnd(.6,1.6);const x=rnd(0,CW),y=rnd(0,CH),a=rnd(0,6.28),l=rnd(4,16);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke()}
  if(P.k==='dots'){ctx.fillStyle=P.acc;for(let y=20,r=0;y<CH+40;y+=56,r++)for(let x=(r%2?28:0);x<CW+40;x+=56){ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fill()}}
  if(P.k==='stripes'){ctx.translate(CW/2,CH/2);ctx.rotate(-.6);for(let x=-900;x<900;x+=70){ctx.fillStyle=P.acc;ctx.globalAlpha=.9;ctx.fillRect(x,-900,22,1800);ctx.globalAlpha=.45;ctx.fillRect(x+34,-900,4,1800)}ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1}
  if(P.k==='diamond'){ctx.strokeStyle=P.acc;ctx.lineWidth=2;ctx.globalAlpha=.7;for(let y=0;y<CH+60;y+=60)for(let x=0;x<CW+60;x+=60){ctx.beginPath();ctx.moveTo(x,y-14);ctx.lineTo(x+14,y);ctx.lineTo(x,y+14);ctx.lineTo(x-14,y);ctx.closePath();ctx.stroke()}ctx.globalAlpha=1}
  ctx.fillStyle=ctx.createPattern(noise,'repeat');ctx.fillRect(0,0,CW,CH);
  for(let i=0;i<4;i++){const x1=rnd(-50,CW+50),y1=rnd(0,CH*.2),x2=rnd(-50,CW+50),y2=rnd(CH*.8,CH);ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.strokeStyle='rgba(0,0,0,.15)';ctx.beginPath();ctx.moveTo(x1+3,y1);ctx.lineTo(x2+3,y2);ctx.stroke()}
  const g=ctx.createRadialGradient(170,140,40,300,450,820);g.addColorStop(0,'rgba(255,248,235,.22)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
  const vx=CW*.5,hy=CH*.36;ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=10;ctx.shadowOffsetY=3;
  if(P.k==='kraft'){ctx.strokeStyle=P.rib;ctx.lineWidth=7;[[vx,0,vx,CH],[0,hy,CW,hy]].forEach(([a,b,c,d])=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()});ctx.shadowBlur=0;ctx.setLineDash([5,6]);ctx.strokeStyle='rgba(90,60,30,.45)';[[vx,0,vx,CH],[0,hy,CW,hy]].forEach(([a,b,c,d])=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()});ctx.setLineDash([]);
    ctx.shadowBlur=8;ctx.strokeStyle=P.rib;ctx.lineWidth=6;[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*34,hy-6,34,18,s*-.5,0,7);ctx.stroke()});ctx.beginPath();ctx.moveTo(vx,hy);ctx.quadraticCurveTo(vx-30,hy+40,vx-48,hy+90);ctx.moveTo(vx,hy);ctx.quadraticCurveTo(vx+26,hy+46,vx+40,hy+96);ctx.stroke()}
  else{const rw=46;ctx.fillStyle=P.rib;ctx.fillRect(vx-rw/2,0,rw,CH);ctx.fillRect(0,hy-rw/2,CW,rw);ctx.shadowBlur=0;
    const sh=(x,y,w,h,v)=>{const q=v?ctx.createLinearGradient(x,0,x+w,0):ctx.createLinearGradient(0,y,0,y+h);q.addColorStop(0,'rgba(0,0,0,.25)');q.addColorStop(.25,'rgba(255,255,255,.18)');q.addColorStop(.6,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=q;ctx.fillRect(x,y,w,h)};sh(vx-rw/2,0,rw,CH,1);sh(0,hy-rw/2,CW,rw,0);
    ctx.shadowBlur=12;ctx.fillStyle=P.rib;[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*58,hy-8,62,32,s*-.45,0,7);ctx.fill()});ctx.shadowBlur=0;ctx.fillStyle='rgba(0,0,0,.22)';[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*52,hy-6,30,12,s*-.45,0,7);ctx.fill()});
    ctx.fillStyle=P.rib;ctx.beginPath();ctx.moveTo(vx-14,hy);ctx.lineTo(vx-60,hy+130);ctx.lineTo(vx-30,hy+120);ctx.lineTo(vx-6,hy+10);ctx.fill();ctx.beginPath();ctx.moveTo(vx+14,hy);ctx.lineTo(vx+58,hy+136);ctx.lineTo(vx+28,hy+124);ctx.lineTo(vx+6,hy+10);ctx.fill();ctx.shadowBlur=8;ctx.fillRect(vx-22,hy-24,44,44);ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.2)';ctx.fillRect(vx-16,hy-20,32,8)}
  ctx.shadowColor='transparent';ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=8;ctx.strokeRect(0,0,CW,CH);ctx.restore()}
function poly(ctx,x,y,r,j){ctx.beginPath();for(let i=0;i<16;i++){const a=i/16*6.283,rr=r*(1-j/2+Math.random()*j);i?ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):ctx.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath()}
const fx=$('fx'),fc=fx.getContext('2d');let parts=[],raf=0,dpr=1;
function sizeFx(){dpr=Math.min(2,devicePixelRatio||1);fx.width=innerWidth*dpr;fx.height=innerHeight*dpr}sizeFx();addEventListener('resize',sizeFx);
function scrap(x,y,P,big){const s=big?rnd(16,40):rnd(6,15),n=5+(Math.random()*3|0),pts=[];for(let i=0;i<n;i++){const a=i/n*6.283+rnd(-.3,.3);pts.push([Math.cos(a)*s*rnd(.5,1.1),Math.sin(a)*s*rnd(.5,1.1)])}
  parts.push({x,y,vx:rnd(-2.6,2.6),vy:big?rnd(-7,-2):rnd(-4,-1),r:rnd(0,6.28),vr:rnd(-.15,.15),ph:rnd(0,6.28),pts,col:Math.random()<.25?P.acc:P.base,edge:P.back,t:0});if(!raf)raf=requestAnimationFrame(step)}
function step(){fc.setTransform(dpr,0,0,dpr,0,0);fc.clearRect(0,0,innerWidth,innerHeight);parts=parts.filter(p=>p.y<innerHeight+60&&p.t<400);
  for(const p of parts){p.t++;p.vy=Math.min(p.vy+.22,4.2);p.vx*=.985;p.x+=p.vx+Math.sin(p.t*.09+p.ph)*.9;p.y+=p.vy;p.r+=p.vr;fc.save();fc.translate(p.x,p.y);fc.rotate(p.r);fc.scale(1,Math.cos(p.t*.12+p.ph));fc.beginPath();p.pts.forEach(([a,b],i)=>i?fc.lineTo(a,b):fc.moveTo(a,b));fc.closePath();fc.fillStyle=p.col;fc.fill();fc.lineWidth=1.6;fc.strokeStyle=p.edge;fc.stroke();fc.restore()}
  raf=parts.length?requestAnimationFrame(step):0;if(!raf)fc.clearRect(0,0,innerWidth,innerHeight)}
let ac=null,lastS=0,sound=true;try{sound=localStorage.getItem('bookly-snd')!=='0'}catch(e){}
function audio(){try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}}
function rip(len,loud){if(!sound||!ac)return;const now=performance.now();if(!loud&&now-lastS<55)return;lastS=now;
  try{const d=len||rnd(.05,.12),n=Math.floor(ac.sampleRate*d),buf=ac.createBuffer(1,n,ac.sampleRate),ch=buf.getChannelData(0);for(let i=0;i<n;i++)ch[i]=(Math.random()*2-1)*.6+(Math.random()<.04?rnd(-1,1)*2:0);
    const s=ac.createBufferSource();s.buffer=buf;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=rnd(1400,3600);bp.Q.value=.7;if(loud)bp.frequency.exponentialRampToValueAtTime(900,ac.currentTime+d);
    const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=500;const g=ac.createGain(),t=ac.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(loud?.55:rnd(.12,.28),t+.008);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(bp).connect(hp).connect(g).connect(ac.destination);s.start()}catch(e){}}

/* a deck = 3 wrapped recommendations inside the advisor chat */
function makeDeck(recs){const deck={recs:recs.map((r,i)=>({...r,P:PAPERS[(i+Math.floor(Math.random()*PAPERS.length))%PAPERS.length],open:false,touched:false})),focus:0};
  deck.recs.forEach(s=>{s.cv=document.createElement('canvas');s.cv.width=CW;s.cv.height=CH;s.cv.setAttribute('aria-label','ورق هدية، امسحه بإصبعك');s.ctx=s.cv.getContext('2d',{willReadFrequently:true});paint(s.ctx,s.P);wireTear(s,deck)});return deck}
function mountDeck(deck,host){deck.host=host;host.innerHTML=`<div class="deck"></div><div class="dots"></div>`;const dk=host.firstChild,dots=host.lastChild;
  deck.recs.forEach((s,i)=>{const w=W[s.id],ed=edOf(w);const sl=document.createElement('div');sl.className='slot';
    sl.innerHTML=`<div class="card">${face(w,ed)}</div><div class="why"></div>`;const c=sl.firstChild;
    if(!s.open){c.appendChild(s.cv);if(!s.touched&&i===0){const h=document.createElement('div');h.className='hint';h.textContent='امسح الورق بإصبعك';c.appendChild(h)}}
    dk.appendChild(sl);whyBox(s,sl.lastChild,deck,host)});
  const tilt=()=>{if(innerWidth>=900){[...dk.children].forEach(sl=>{sl.firstChild.style.transform='';sl.firstChild.style.opacity=''});return}const r=dk.getBoundingClientRect(),cx=r.left+r.width/2;let best=0,bd=1e9;
    [...dk.children].forEach((sl,i)=>{const b=sl.getBoundingClientRect(),d=(b.left+b.width/2-cx)/b.width;sl.firstChild.style.transform=`scale(${1-Math.min(Math.abs(d),1)*.12}) rotateY(${d*-8}deg)`;sl.firstChild.style.opacity=1-Math.min(Math.abs(d),1)*.35;if(Math.abs(d)<bd){bd=Math.abs(d);best=i}});
    deck.focus=best;dots.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',i===best))};
  dots.innerHTML=deck.recs.map((s,i)=>`<button data-i="${i}" aria-label="الكتاب ${num(i+1)}" class="${s.open?'open':''}"><span></span></button>`).join('');
  dots.onclick=e=>{const b=e.target.closest('[data-i]');if(b)dk.children[+b.dataset.i].scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'})};
  dk.addEventListener('scroll',()=>requestAnimationFrame(tilt),{passive:true});requestAnimationFrame(tilt);deck.redots=()=>dots.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('open',deck.recs[i].open))}
function whyBox(s,box,deck,host){const w=W[s.id],ed=edOf(w);if(!s.open){box.innerHTML=`<p style="text-align:center">كتاب ${num(deck.recs.indexOf(s)+1)} من ${num(deck.recs.length)} · <button class="lnk" style="border:0;background:none;color:var(--mut);text-decoration:underline;padding:0;min-height:0">مزّقه مرة وحدة</button></p>`;
    box.querySelector('button').onclick=()=>{audio();finishTear(s,deck)};return}
  const l=L(s.id);box.innerHTML=`<a href="#book-${s.id}" style="text-decoration:none;color:inherit"><b ${ed.lang==='en'?'dir="ltr" style="text-align:right"':''}>${esc(ed.t)}</b></a><span class="sub" style="margin:0">${esc(aName(w,'ar'))}</span><p>${esc(s.why||w.d)}</p>
   <div class="row"><button class="pri" data-w>أعتمده</button><button data-r>قرأته</button><button data-n>مو لي</button></div>`;
  box.querySelector('[data-w]').onclick=()=>{deck.onChoose&&deck.onChoose(s,box)};
  box.querySelector('[data-r]').onclick=()=>{setL(s.id,{st:'read',fin:L(s.id).fin||today(),ed:ed.lang});toast('علّمناه «قرأته»، وما بيتكرر عليك');whyBox(s,box,deck,host)};
  box.querySelector('[data-n]').onclick=()=>{if(!S.nope.includes(s.id))S.nope.push(s.id);save();toast('ما بنرشّحه لك مرة ثانية');box.querySelector('[data-n]').disabled=true}}
function wireTear(s,deck){const {cv,ctx}=s;let down=false,last=null,acc=0,chk=0;
  const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*CW/r.width,(e.clientY-r.top)*CH/r.height,e.clientX,e.clientY]};
  const tear=(x,y,cx,cy)=>{const R=34;ctx.globalCompositeOperation='source-atop';ctx.fillStyle=s.P.back;poly(ctx,x,y,R*1.2,.45);ctx.fill();ctx.fillStyle='rgba(0,0,0,.18)';poly(ctx,x+2,y+3,R*1.08,.4);ctx.fill();
    ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';poly(ctx,x,y,R,.55);ctx.fill();ctx.globalCompositeOperation='source-over';if(++acc%3===0)scrap(cx+rnd(-10,10),cy+rnd(-10,10),s.P,false);rip()};
  cv.addEventListener('pointerdown',e=>{if(s.open)return;const i=deck.recs.indexOf(s);if(innerWidth<900&&i!==deck.focus){deck.host.querySelector('.deck').children[i].scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});return}
    e.preventDefault();audio();down=true;s.touched=true;cv.setPointerCapture(e.pointerId);const h=cv.parentNode.querySelector('.hint');if(h)h.style.opacity=0;const p=pt(e);last=p;tear(...p)});
  cv.addEventListener('pointermove',e=>{if(!down)return;const p=pt(e),dx=p[0]-last[0],dy=p[1]-last[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/9)),sx=(p[2]-last[2])/n,sy=(p[3]-last[3])/n;for(let i=1;i<=n;i++)tear(last[0]+dx*i/n,last[1]+dy*i/n,last[2]+sx*i,last[3]+sy*i);last=p;if(++chk%14===0&&cleared(s)>.4)finishTear(s,deck)});
  const up=()=>{if(!down)return;down=false;if(!s.open&&cleared(s)>.4)finishTear(s,deck)};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
function cleared(s){const d=s.ctx.getImageData(0,0,CW,CH).data;let z=0,t=0;for(let y=4;y<CH;y+=16)for(let x=4;x<CW;x+=16){t++;if(d[(y*CW+x)*4+3]<20)z++}return z/t}
function finishTear(s,deck){const host=deck.host;if(s.open)return;s.open=true;addSeen(s.id);const r=s.cv.getBoundingClientRect(),d=s.ctx.getImageData(0,0,CW,CH).data;
  for(let y=30;y<CH;y+=75)for(let x=30;x<CW;x+=75)if(d[(y*CW+x)*4+3]>40)scrap(r.left+x*r.width/CW,r.top+y*r.height/CH,s.P,true);
  rip(.45,true);setTimeout(()=>rip(.3,true),120);try{navigator.vibrate&&navigator.vibrate(18)}catch(e){}
  s.cv.classList.add('gone');const card=s.cv.parentNode;setTimeout(()=>{s.cv.remove();const h=card&&card.querySelector('.hint');if(h)h.remove()},520);
  const i=deck.recs.indexOf(s),sl=host.querySelector('.deck').children[i];if(sl)whyBox(s,sl.lastChild,deck,host);deck.redots&&deck.redots();deck.onProgress&&deck.onProgress()}

/* ================= ADVISOR ================= */
let chat=[],busyAI=false,sampleFn=undefined,LS_={};
const START={role:'ai',text:'أهلًا! أنا شريك القراءة في Bookly. قل لي وش في بالك تقرأ، وأسألك كم سؤال لين أفهمك، وبعدها أجهّز لك ٣ كتب ملفوفة تكشفها في صفحة خاصة.',options:['أبي كتاب عن السياسة','أبي أقرأ شعر','أبي أتعلم الذكاء الاصطناعي','رواية تشدّني','فاجئني']};
function advisor(){const v=$('view');if(!chat.length)chat=[{...START}];
  v.innerHTML=`<section class="scr"><div class="chatwrap"><div class="hd"><h1 class="title">شريك القراءة</h1><button class="ib" id="newChat">محادثة جديدة</button></div>
  <div class="chat" id="chat"></div><form class="composer" id="cmp"><input id="cin" placeholder="مثلًا: أبي أفهم سياسة الخليج" aria-label="اكتب لشريك القراءة" autocomplete="off"><button aria-label="أرسل"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>
  <p class="ai-note" id="aiNote"></p></div></section>`;
  $('cmp').onsubmit=e=>{e.preventDefault();const t=$('cin').value.trim();if(t){$('cin').value='';send(t)}};
  $('newChat').onclick=()=>{chat=[{...START}];LS_={};drawChat()};drawChat();getSample()}
async function getSample(){if(sampleFn!==undefined){note();return}sampleFn=null;try{const r=await fetch('/api/advisor');const j=await r.json();sampleFn=j.ok?true:null}catch(e){sampleFn=null}note()}
function note(){const n=$('aiNote');if(!n)return;if(sampleFn&&ACC){n.textContent='يرشّح فقط من كتب موجودة في فهرس Bookly، وما يخترع عناوين.';return}
  if(sampleFn&&!ACC){n.innerHTML='تستخدم الحين النسخة المبسّطة. <button class="linkb" id="aiLogin">سجّل دخول</button> عشان يشتغل لك شريك القراءة الذكي.';$('aiLogin').onclick=()=>accountSheet();return}
  n.textContent='المستشار الذكي غير متاح الحين، فنستخدم مستشار Bookly المبسّط.'}
function drawChat(){const c=$('chat');if(!c)return;c.innerHTML='';
  chat.forEach((m,i)=>{const d=document.createElement('div');d.className='msg '+(m.role==='me'?'me':'ai')+(m.typing?' typing':'');d.textContent=m.text;c.appendChild(d);
    if(m.recs&&m.recs.length){const r=document.createElement('div');r.className='ready';const ch=m.chosen&&W[m.chosen];
      r.innerHTML=ch?`<div class="ready-ic done">✓</div><div><b>اخترت «${esc(edOf(ch).t)}»</b><span>من ${num(m.recs.length)} كتب جهّزتها لك</span></div><a class="btn sm" href="#book-${ch.id}">صفحته</a>`
       :`<div class="ready-ic"><svg viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="14" rx="1"/><path d="M12 7v14M4 12h16M12 7c-2-4-6-4-6-1s4 1 6 1c2 0 6 1 6-1s-4-3-6 1"/></svg></div><div><b>${num(m.recs.length)} كتب ملفوفة جاهزة لك</b><span>${esc(m.summary||'على حسب كلامك')}</span></div><button class="btn acc sm">افتح الكتب</button>`;
      if(!ch)r.querySelector('button').onclick=()=>openReveal(m);c.appendChild(r)}
    if(m.options&&m.options.length&&i===chat.length-1&&!busyAI){const o=document.createElement('div');o.className='opts';m.options.forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>send(t);o.appendChild(b)});c.appendChild(o)}});
  const last=c.lastElementChild;if(last)last.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function send(text){if(busyAI)return;if(route.cur!=='advisor'){location.hash='#advisor';await new Promise(r=>setTimeout(r,30))}if(!chat.length)chat=[{...START}];
  chat.push({role:'me',text});busyAI=true;chat.push({role:'ai',text:'يفكّر…',typing:true});drawChat();
  let reply=null;if(sampleFn===undefined)await getSample();
  if(sampleFn&&ACC){try{reply=await askAI()}catch(e){reply=null}}
  if(!reply)reply=localAI(text);
  chat.pop();busyAI=false;chat.push(reply);drawChat()}
async function askAI(){const read=Object.entries(S.lib).filter(([w,l])=>l.st==='read'&&W[w]).map(([w,l])=>w+(l.r?'('+l.r+'★)':''));
  const want=Object.entries(S.lib).filter(([,l])=>l.st==='want'||l.st==='reading').map(([w])=>w);const shown=chat.flatMap(m=>m.recs||[]).map(r=>r.id);
  const transcript=chat.filter(m=>!m.typing).map(m=>(m.role==='me'?'القارئ: ':'المستشار: ')+m.text+(m.recs?' [رشّحت: '+m.recs.map(r=>r.id).join(', ')+']':'')).join('\n');
  const tk=window.BooklyAuth&&await window.BooklyAuth.token();if(!tk)return null;
  const r=await fetch('/api/advisor',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({transcript,read,want,nope:S.nope,likes:S.likes,shown,lang:S.lang})});
  if(r.status===503){sampleFn=null;return null}if(r.status===429){const j=await r.json().catch(()=>({}));if(j.error==='daily_cap')toast('وصلت حدك اليومي من شريك القراءة الذكي، نكمل بالنسخة المبسّطة');return null}if(!r.ok)return null;const res=await r.json();const txt=(res&&res.text)||'';const a=txt.indexOf('{'),b=txt.lastIndexOf('}');if(a<0||b<a)return null;
  let j;try{j=JSON.parse(txt.slice(a,b+1))}catch(e){return null}
  const bad=new Set([...read.map(x=>x.replace(/\(.*$/,'')),...S.nope,...shown]);
  const recs=(Array.isArray(j.recs)?j.recs:[]).filter(r=>r&&W[r.id]&&!W[r.id].custom&&!bad.has(r.id)).slice(0,3).map(r=>({id:r.id,why:String(r.why||'').slice(0,240)}));
  const opts=(Array.isArray(j.options)?j.options:[]).map(x=>String(x).slice(0,60)).filter(Boolean).slice(0,6);
  return {role:'ai',text:String(j.say||'').slice(0,800)||(recs.length?'جهّزت لك كتبك. افتحها واكشفها بنفسك.':'وضّح لي أكثر؟'),options:recs.length?[]:opts,recs,summary:String(j.summary||'').slice(0,60)}}
/* local fallback advisor: keyword → category → sub → depth → 3 picks */
const KW={pol:['سياس','حكم','دول','علاقات','خليج','شرق اوسط','politic'],phil:['فلسف','وجود','philos'],psy:['نفس','سلوك','عادات','قرار','psych'],ai:['ذكاء','اصطناعي','تعلم الاله','تعلم الآلة','machine','ai ','deep','شبكات'],cs:['برمج','كود','software','code'],algo:['خوارزم','هياكل','algorithm'],math:['رياضي','math'],sci:['علوم','تقني','علم ','science'],hist:['تاريخ','history'],econ:['اقتصاد','economic'],biz:['اعمال','ريادة','شركة','ناشئ','business','startup'],lit:['روايه','رواية','ادب','قصص','novel'],poet:['شعر','قصيد','poem','poetry'],rel:['دين','تصوف','روحان','اسلام','ثقاف'],bio:['سيره','سيرة','حياة','biograph'],fic:['خيال','فانتاز','جريم','رعب','غموض','غامض','fantasy','crime','horror']};
function pickLocal(f){const p=profile();const ex=new Set(chat.flatMap(m=>m.recs||[]).map(r=>r.id));
  return catalog().filter(w=>!done(w.id)&&!ex.has(w.id)&&langOK(w)&&(!f.cat||catOf(w).includes(f.cat))&&(!f.sub||w.s.includes(f.cat+':'+f.sub)))
   .map(w=>{let s=score(w,p)+Math.random()*.5;if(f.depth==='light'&&(w.dif==='سهل'||w.m.includes('خفيف')))s+=2;if(f.depth==='deep'&&(w.dif!=='سهل'||w.m.includes('عميق')))s+=2;if(f.depth==='short'&&lenOf(w)==='قصير')s+=3;return[w,s]})
   .sort((a,b)=>b[1]-a[1]).slice(0,3).map(([w])=>({id:w.id,why:(f.sub?'من '+f.sub:CATBY[catOf(w)[0]]?.[1]||'')+(f.depth==='light'?'، وسهل تدخل فيه':f.depth==='deep'?'، ويعطيك عمق':f.depth==='short'?'، وقصير تخلصه بسرعة':'')+'. '+w.d}))}
function localAI(text){const t=norm(text),f=LS_;
  if(f.wait==='cat'&&f.map&&f.map[text]){f.cat=f.map[text];f.sub=null;f.depth=null}
  else if(f.wait==='sub'&&f.map&&text in f.map){f.sub=f.map[text]}
  else if(f.wait==='depth'&&f.map&&f.map[text]){f.depth=f.map[text]}
  else if(/فاجئ|اي شي|أي شي|surprise/.test(t)){f.cat=null;f.sub=null;f.depth='any'}
  else if(/ما ناسبتني|ما ناسبني|مو هذا/.test(t)){f.wait='fix';f.map={'أبي أخف':'light','أبي أعمق':'deep','أبي أقصر':'short'};return{role:'ai',text:'ولا يهمك. وش اللي ما ناسبك فيها؟',options:['أبي أخف','أبي أعمق','أبي أقصر','موضوع ثاني']}}
  else if(f.wait==='fix'&&f.map&&f.map[text]){f.depth=f.map[text];f.wait=null}
  else if(/شي ثاني|من جديد|موضوع ثاني/.test(t)){for(const k in f)delete f[k]}
  else if(/اقصر|أقصر/.test(t)){f.depth='short'}else if(/اعمق|أعمق/.test(t)){f.depth='deep'}else if(/غيره|غيرها/.test(t)){}
  else{let hit=null;for(const[k,ws]of Object.entries(KW))if(ws.some(x=>t.includes(norm(x)))){hit=k;break}
    for(const[k,,subs]of CATS)for(const s of subs)if(t.includes(norm(s))){hit=k;f.sub=s}
    const ak=Object.keys(AU).find(k=>t.includes(norm(AU[k][0]).replace(/^ال/,''))||t.includes(norm(AU[k][1])));
    if(ak){const r=catalog().filter(w=>w.ak===ak&&!done(w.id)).slice(0,3).map(w=>({id:w.id,why:'من كتب '+AU[ak][0]+'. '+w.d}));if(r.length)return{role:'ai',text:'جهّزت لك من كتب '+AU[ak][0]+' اللي ما قرأتها.',recs:r,summary:'كتب '+AU[ak][0]}}
    if(hit){f.cat=hit;if(!f.sub)f.sub=null;f.depth=null}else{f.cat=null}}
  if(!f.cat&&f.depth!=='any'){const cs=CATS.filter(c=>catalog().some(w=>catOf(w).includes(c[0])));f.wait='cat';f.map=Object.fromEntries(cs.map(c=>[c[1],c[0]]));return{role:'ai',text:'تمام. وش المجال اللي يشدّك؟',options:cs.slice(0,8).map(c=>c[1])}}
  if(f.cat&&f.sub===null&&f.wait!=='sub'){const subs=CATBY[f.cat][2].filter(s=>catalog().some(w=>w.s.includes(f.cat+':'+s)&&!done(w.id)));if(subs.length>1){f.wait='sub';f.map=Object.fromEntries([...subs.map(s=>[s,s]),['أي شي فيه','']]);return{role:'ai',text:'حلو، '+CATBY[f.cat][1]+'. أي زاوية فيه بالضبط؟',options:[...subs,'أي شي فيه']}}}
  if(!f.depth){f.wait='depth';f.map={'خفيف وسهل':'light','عميق ودسم':'deep','قصير':'short','ما يفرق':'any'};return{role:'ai',text:'وتبيه يكون كيف؟',options:Object.keys(f.map)}}
  f.wait=null;const recs=pickLocal({cat:f.cat,sub:f.sub||null,depth:f.depth});
  if(!recs.length)return{role:'ai',text:'ما بقى في الفهرس كتاب جديد يناسب هذا بالضبط. نجرّب مجال ثاني؟',options:['فاجئني','شي ثاني']};
  const dl={light:'خفيف وسهل',deep:'عميق',short:'قصير',any:''}[f.depth]||'';const summ=[f.sub||(f.cat?CATBY[f.cat][1]:'مفاجأة'),dl].filter(Boolean).join('، ');
  return{role:'ai',text:'تمام، فهمت عليك. جهّزت لك كتبك، افتحها واكشفها بنفسك.',recs,summary:summ}}

/* ================= REVEAL PAGE ================= */
let REV=null;
function openReveal(m){REV=m;if(!m.deck)m.deck=makeDeck(m.recs);location.hash='#reveal'}
function revealPage(){const v=$('view');const m=REV;if(!m||!m.deck){location.hash='#advisor';return}
  const deck=m.deck,n=deck.recs.length;
  if(m.chosen){const w=W[m.chosen],ed=edOf(w);
    v.innerHTML=`<section class="rv"><div class="rv-top"><a class="rv-x" href="#advisor" aria-label="رجوع لشريك القراءة">×</a><span>الكشف</span><span></span></div>
    <div class="rv-done"><div class="rv-cov">${face(w,ed)}</div><h1>اعتمدت «${esc(ed.t)}»</h1><p>انضاف لقائمة «أبي أقرأه» في مكتبتك. بالتوفيق في القراءة.</p>
    <div class="rv-acts"><a class="btn acc" href="#book-${w.id}">افتح صفحة الكتاب</a><a class="btn" href="#advisor">ارجع لشريك القراءة</a></div></div></section>`;return}
  v.innerHTML=`<section class="rv"><div class="rv-top"><a class="rv-x" href="#advisor" aria-label="رجوع لشريك القراءة">×</a><span>الكشف</span><span class="rv-n" id="rvn"></span></div>
   <div class="rv-h"><h1>جهّزت لك ${num(n)} ${n===1?'كتاب':'كتب'}</h1>${m.summary?`<span class="rv-sum">${esc(m.summary)}</span>`:''}<p>امسح الورق بإصبعك، واعتمد الكتاب اللي يشدّك.</p></div>
   <div id="rvDeck"></div>
   <div class="rv-foot"><button class="lnk" id="rvNo">مو هذا اللي أبيه</button><button class="lnk" id="rvSnd">${sound?'الصوت شغّال':'الصوت مطفي'}</button></div></section>`;
  const prog=()=>{const k=deck.recs.filter(x=>x.open).length;$('rvn')&&($('rvn').textContent=k<n?'كشفت '+num(k)+' من '+num(n):'كشفتها كلها')};
  deck.onProgress=prog;
  deck.onChoose=(s)=>{const ed=edOf(W[s.id]);setL(s.id,{st:L(s.id).st==='read'?'read':'want',ed:ed.lang});m.chosen=s.id;
    const card=$('rvDeck').querySelectorAll('.card')[deck.recs.indexOf(s)];if(card&&card.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){card.animate([{transform:'scale(1)'},{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:420}).onfinish=()=>revealPage()}else revealPage()};
  mountDeck(deck,$('rvDeck'));prog();
  $('rvSnd').onclick=e=>{sound=!sound;try{localStorage.setItem('bookly-snd',sound?'1':'0')}catch(x){}e.currentTarget.textContent=sound?'الصوت شغّال':'الصوت مطفي'};
  $('rvNo').onclick=()=>{const names=deck.recs.map(r=>edOf(W[r.id]).t).join('، ');location.hash='#advisor';setTimeout(()=>send('الكتب اللي جهّزتها ما ناسبتني: '+names),60)}}

/* ================= ROUTER ================= */
function route(keep){parts=[];const h=location.hash.slice(1)||'home';if(!keep)closeSheet();let v=h.split('-')[0];route.cur=v;document.body.classList.toggle('immersive',v==='reveal');
  document.querySelectorAll('.tabbar a[data-v]').forEach(a=>{const on=a.dataset.v===v||(v==='book'&&false)||(v==='author'&&a.dataset.v==='browse')||(v==='cat'&&a.dataset.v==='browse');on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  if(v==='home')home();else if(v==='advisor')advisor();else if(v==='browse')browse();else if(v==='library')library(h.split('-')[1]||'shelf');
  else if(v==='reveal')revealPage();else if(v==='book')bookPage(h.slice(5));else if(v==='author')authorPage(h.slice(7));else if(v==='cat'){const[,k,i]=h.split('-');catPage(k,i!=null?+i:null)}else{location.hash='#home';return}
  if(!keep)scrollTo(0,0)}
function render(keep){const y=scrollY;route(!!keep);if(keep)scrollTo(0,y)}
addEventListener('hashchange',()=>route());
route();
authBoot();


}
