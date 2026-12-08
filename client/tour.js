/* ---------- First-run tour (design spec §4G, option ب «علامة الكتاب») ----------
   welcome → 5 steps over the real app → «خلّنا نعرف ذوقك» → home.
   Once per account: profiles.tour_seen (new profiles start false), set through tour_done() when the reader
   finishes, skips to the end or picks «أتعرّف عليه بنفسي». Settings → «اعرض الجولة مرة ثانية» replays it.
   The spotlight is one element whose box-shadow dims everything else; it is measured from the real tab or box
   every time it is drawn, so it follows resizes, rotation and the desktop top bar. */
const TOUR={on:false,step:0,rates:{},sel:0,books:[],nav:0};
const TOUR_BOOK=['shaqqa','the-little-prince','the-old-man-and-the-sea','the-shadow-of-the-wind','jane-eyre'];
const TOUR_RATE=['shaqqa','the-little-prince','the-old-man-and-the-sea','animal-farm','the-shadow-of-the-wind','jane-eyre','nights','little-women','les-miserables','cities-of-salt','pollyanna','asfouriya'];
const TI={
  partner:'<path d="M7.3 3h9.4a2.3 2.3 0 0 1 2.3 2.3v10.9a2.3 2.3 0 0 1-2.3 2.3H7.3A2.3 2.3 0 0 1 5 16.2V5.3A2.3 2.3 0 0 1 7.3 3z"/><path d="M15.8 3v15.5"/><path d="M8.5 13c1.1 1.3 2.7 1.3 3.8 0"/>',
  browse:'<circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/>',
  star:'<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  friends:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  timer:'<path d="M12 8v5l3 2M9 2h6"/><circle cx="12" cy="13" r="8"/>'};
const TSTEPS=[
  {tab:'advisor',ic:'partner',t:'شريك القراءة',p:'قل له وش في بالك أو وش مزاجك الحين. يسألك كم سؤال، وبعدها يحط لك ٣ كتب ملفوفة على رف، وتقشّرها بنفسك.'},
  {tab:'browse',ic:'browse',t:'دوّر على أي كتاب',p:'بالعنوان أو الكاتب أو الموضوع أو ISBN. وإذا الكتاب في يدك، صوّر الباركود ويطلع لك على طول.'},
  {book:1,ic:'star',t:'قيّمه واكتب رأيك',p:'من صفحة أي كتاب: حط نجومك، واكتب مراجعتك، وشارك تقييمك ككرت في الستوري.'},
  {tab:'me',ic:'friends',t:'أصحابك يقرون معك',p:'تابع أصحابك وشوف وش يقرون ووش قيّموا، وراسلهم وتناقشوا عن الكتب.'},
  {tab:'library',ic:'timer',t:'مكتبتك وجلساتك',p:'ابدأ جلسة قراءة بمؤقت، وتابع إحصائياتك للأسبوع والشهر، ورفّك مرتّب بالشهور اللي قرأت فيها.'}];
const TSTAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>';
const tCov=id=>{const w=W[id];return w&&edOf(w).img};

/* new account, own profile loaded, on home, nothing else open */
function tourMaybe(){if(TOUR.on||!ACC||!PROF||PROF.id!==ACC.id||!PROF.username||PROF.tour_seen!==false||route.cur!=='home'||$('sheet').classList.contains('on'))return;
  setTimeout(()=>{if(!TOUR.on&&route.cur==='home'&&PROF&&PROF.tour_seen===false&&!$('sheet').classList.contains('on'))tourStart()},600)}
function tourStart(){if(TOUR.on)return;closeSheet();TOUR.on=true;TOUR.step=0;TOUR.nav=0;TOUR.rates={};TOUR.sel=0;TOUR.tries=0;tourRate.f=0;
  TOUR.books=TOUR_RATE.filter(id=>tCov(id)&&!L(id).r).slice(0,6);
  const el=document.createElement('div');el.id='tour';el.className='tour';document.body.appendChild(el);
  {const ap=document.querySelector('.app');if(ap)ap.inert=true}
  addEventListener('resize',tourPaint);addEventListener('keydown',tourKey,true);addEventListener('hashchange',tourHash);
  if(location.hash&&location.hash!=='#home'){TOUR.nav=1;location.hash='#home'}tourPaint()}
/* the tour is done for this account (finished, skipped to the end, or «أتعرّف عليه بنفسي») */
function tourMark(){if(PROF&&PROF.tour_seen===false){PROF.tour_seen=true;try{SA().rpc('tour_done').catch(()=>{})}catch(e){}}}
function tourEnd(){tourMark();TOUR.on=false;$('tour')?.remove();{const ap=document.querySelector('.app');if(ap)ap.inert=false}
  removeEventListener('resize',tourPaint);removeEventListener('keydown',tourKey,true);removeEventListener('hashchange',tourHash);
  TOUR.nav=0;if(route.cur!=='home')location.hash='#home'}
function tourKey(e){if(e.key!=='Escape')return;e.preventDefault();e.stopPropagation();TOUR.step>=1&&TOUR.step<=5?tourGo(6):tourEnd()}
/* back / a link outside the tour = «تخطّي» */
function tourHash(){if(TOUR.nav){TOUR.nav=0;setTimeout(tourPaint,60);return}if(TOUR.step>=1&&TOUR.step<=5)tourGo(6);else if(TOUR.step===0)tourEnd()}
function tourGo(n){const wasBook=TOUR.step===3;TOUR.step=n;
  if(n===3){const id=TOUR_BOOK.find(x=>W[x])||Object.keys(W)[0];TOUR.nav=1;location.hash='#book-'+id;return}
  if(wasBook&&route.cur!=='home'){if(location.hash!=='#home'){TOUR.nav=1;location.hash='#home'}else setTimeout(tourPaint,60);return}
  tourPaint()}
function tourPaint(){const el=$('tour');if(!el)return;const s=TOUR.step;
  if(s===0)return tourWelcome(el);if(s===6)return tourRate(el);
  if(s===3&&route.cur!=='book')return;
  const st=TSTEPS[s-1],box=tourTarget(st);if(!box){if(++TOUR.tries<40)setTimeout(tourPaint,120);else tourGo(s<5?s+1:6);return}TOUR.tries=0;
  el.innerHTML=`<div class="tour-spot" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;border-radius:${box.r}px"></div><div class="tour-thread" id="tThr" aria-hidden="true"></div><i class="tour-dot" id="tDot" aria-hidden="true"></i>
   <section class="tour-card" id="tCard" role="dialog" aria-modal="true" aria-labelledby="tTitle" tabindex="-1">
    <span class="tour-rib" aria-hidden="true">${num(s)}</span>
    <div class="tour-hd"><span class="tour-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${TI[st.ic]}</svg></span><h2 id="tTitle">${st.t}</h2><span class="tour-n" aria-hidden="true">من ٥</span></div>
    <span class="sr" aria-live="polite">الخطوة ${num(s)} من ٥</span>
    <p>${st.p}</p>
    <div class="tour-ft"><div class="tour-sp" aria-hidden="true">${[20,16,22,18,14].map((h,i)=>`<i style="height:${h}px" class="${i+1<s?'d':i+1===s?'c':''}"></i>`).join('')}</div><span style="flex:1"></span>
     <button type="button" class="tour-skip" id="tSkip">تخطّي</button><button type="button" class="tour-next" id="tNext">${s===5?'آخر خطوة':'التالي'}</button></div></section>`;
  const c=$('tCard'),vw=innerWidth,vh=innerHeight,cx=box.x+box.w/2,below=box.y+box.h/2<vh/2;
  if(vw>=900){c.style.width='400px';c.style.left=Math.max(16,Math.min(vw-416,cx-200))+'px';c.style.right='auto'}
  if(s===3||below)c.style.top=(box.y+box.h+(s===3?40:64))+'px';else c.style.bottom=(vh>=700?124:Math.max(16,vh-box.y+40))+'px';
  const r=c.getBoundingClientRect(),thr=$('tThr'),dot=$('tDot'),tx=Math.max(r.left+28,Math.min(r.right-28,cx));
  const a=(s===3||below)?box.y+box.h+12:r.bottom,b=(s===3||below)?r.top:box.y-12;
  Object.assign(thr.style,{left:(tx-1)+'px',top:Math.min(a,b)+'px',height:Math.max(0,Math.abs(b-a))+'px'});
  Object.assign(dot.style,{left:(tx-5)+'px',top:((s===3||below)?box.y+box.h+7:box.y-17)+'px'});
  $('tNext').onclick=()=>tourGo(s+1);$('tSkip').onclick=()=>tourGo(6);c.focus({preventScroll:true})}
/* the real element: a tab (66×60 around it on phones), or the status box with the stars on a book page */
function tourTarget(st){if(st.tab){const a=document.querySelector(`.tabbar a[data-v="${st.tab}"]`);if(!a)return null;const r=a.getBoundingClientRect();if(!r.width)return null;
    if(innerWidth<900){const cx=r.left+r.width/2,cy=r.top+Math.min(r.height,70)/2;return {x:cx-33,y:cy-30,w:66,h:60,r:16}}
    return {x:r.left-6,y:r.top+6,w:r.width+12,h:r.height-12,r:16}}
  const s1=document.querySelector('#view .panel .status'),s2=document.querySelector('#view .panel .stars');if(!s1||!s2)return null;
  if(!tourTarget.scrolled){tourTarget.scrolled=1;const top=s1.getBoundingClientRect().top+scrollY-(innerWidth<900?110:140);scrollTo(0,Math.max(0,top));setTimeout(()=>{tourTarget.scrolled=0},400)}
  const a=s1.getBoundingClientRect(),b=s2.getBoundingClientRect();const x=Math.min(a.left,b.left)-6,y=a.top-6;
  return {x,y,w:Math.max(a.right,b.right)+6-x,h:b.bottom+6-y,r:22}}
function tourWelcome(el){const nm=(PROF&&(PROF.display_name||PROF.username))||'';const cv=TOUR.books.slice(0,4).map(id=>`<span class="tour-cv">${face(W[id],edOf(W[id]))}</span>`).join('');
  el.innerHTML=`<div class="tour-dim"></div><section class="tour-hi" id="tCard" role="dialog" aria-modal="true" aria-labelledby="tTitle" tabindex="-1">
   <div class="tour-shelf" aria-hidden="true">${cv}</div>
   <h2 id="tTitle">هلا ${esc(nm)}، حيّاك في Booksle</h2><p>مكتبتك وتقييماتك وأصحابك اللي يقرون، في مكان واحد. خلّنا نوريك وين كل شي في ٣٠ ثانية.</p>
   <button type="button" class="btn pri" id="tNext">ورّني</button><button type="button" class="tour-skip wide" id="tSkip">أتعرّف عليه بنفسي</button></section>`;
  $('tNext').onclick=()=>tourGo(1);$('tSkip').onclick=tourEnd;$('tCard').focus({preventScroll:true})}
/* «خلّنا نعرف ذوقك»: pick a cover, rate it on the big stars; each rating goes through the same path as the book page */
function tourRate(el){const B=TOUR.books,n=Object.keys(TOUR.rates).length,done=n>=3,sel=B[TOUR.sel];
  if(!B.length){tourEnd();return}
  el.innerHTML=`<div class="tour-dim"></div><section class="tour-rate" id="tCard" role="dialog" aria-modal="true" aria-labelledby="tTitle" tabindex="-1">
   <span class="grab" aria-hidden="true"></span><h2 id="tTitle">خلّنا نعرف ذوقك</h2><p>قيّم ٣ كتب قرأتها، وشريك القراءة يرشّح لك على ذوقك من أول يوم.</p>
   <div class="tour-bars" aria-hidden="true">${[0,1,2].map(i=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>
   <div class="tour-grid">${B.map((id,i)=>{const w=W[id],r=TOUR.rates[id];return `<div class="tour-b"><button type="button" data-tb="${i}" aria-pressed="${i===TOUR.sel}" aria-label="${esc(edOf(w).t)}">${face(w,edOf(w))}${r?`<span class="tour-pill">★ ${num(r)}</span>`:''}</button><span>${esc(edOf(w).t)}</span></div>`}).join('')}</div>
   <div class="tour-stars"><div class="tour-st-t">قيّم «${esc(edOf(W[sel]).t)}»</div><div class="tour-st" role="group" aria-label="التقييم">${[1,2,3,4,5].map(v=>`<button type="button" data-tv="${v}" class="${(TOUR.rates[sel]||0)>=v?'on':''}" aria-label="${num(v)} من ٥">${TSTAR}</button>`).join('')}</div></div>
   <span style="flex:1"></span>
   <button type="button" class="tour-go${done?' on':''}" id="tGo" aria-disabled="${!done}">${done?'يلا نبدأ':n?'قيّمت '+num(n)+' من ٣':'قيّم ٣ كتب'}</button>
   <button type="button" class="tour-skip wide" id="tLater">أسويها بعدين</button></section>`;
  el.querySelectorAll('[data-tb]').forEach(b=>b.onclick=()=>{TOUR.sel=+b.dataset.tb;tourRate(el);el.querySelector(`[data-tb="${TOUR.sel}"]`)?.focus()});
  el.querySelectorAll('[data-tv]').forEach(b=>b.onclick=()=>tourSave(sel,+b.dataset.tv));
  $('tGo').onclick=()=>{if(Object.keys(TOUR.rates).length>=3)tourEnd()};$('tLater').onclick=tourEnd;
  if(!tourRate.f){tourRate.f=1;$('tCard').focus({preventScroll:true})}}
async function tourSave(id,v){const el=$('tour');if(!el)return;const was=TOUR.rates[id];TOUR.rates[id]=v;
  const nxt=TOUR.books.findIndex(x=>!TOUR.rates[x]);if(nxt>=0)TOUR.sel=nxt;tourRate(el);
  try{const tk=await SA().token();const r=await fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({work_id:id,rating:v,read_on:today()})});
    if(!r.ok)throw r.status;setL(id,{st:'read',r:v,fin:L(id).fin||today(),ed:L(id).ed||edOf(W[id]).lang})}
  catch(e){if(was)TOUR.rates[id]=was;else delete TOUR.rates[id];TOUR.sel=TOUR.books.indexOf(id);if($('tour'))tourRate($('tour'));toast(e===429?'كثرت المحاولات، جرّب بعد شوي':'ما قدرنا نحفظ التقييم، جرّب مرة ثانية')}}
