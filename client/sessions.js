/* ---------- reading sessions + stats (DESIGN_SYSTEM §4A, §4B) ----------
   A running session lives on this device as timestamps (start, pause start, paused total), never as a counter, so it
   survives closing the tab or the app going to the background. Saving sends start/end/pauses and pages to
   session_add, which checks everything and keeps the row private to the reader. Stats come from reading_stats (SQL). */
const SS_LS='bookly-sess';
const PLAY='<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>';
const SS_PAUSE='<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',SS_STOP='<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
const ssGet=()=>{try{const s=JSON.parse(localStorage.getItem(SS_LS)||'null');return s&&s.w&&+s.at?s:null}catch(e){return null}};
const ssSet=s=>{try{s?localStorage.setItem(SS_LS,JSON.stringify(s)):localStorage.removeItem(SS_LS)}catch(e){}};
/* reading time so far in ms: now − start − paused (a pause still open counts up to its start) */
const ssMs=s=>Math.max(0,(s.pz||Date.now())-s.at-(s.ps||0));
const ssClock=ms=>{const t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t/60)%60,x=t%60,p=n=>String(n).padStart(2,'0');return (h?`${h}:${p(m)}:${p(x)}`:`${p(m)}:${p(x)}`).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])};
const ssTime=ms=>new Date(ms).toLocaleTimeString('ar-SA-u-nu-arab',{hour:'numeric',minute:'2-digit'});
const ssMin=m=>m<60?num(m)+' دقيقة':num(Math.floor(m/60))+' س'+(m%60?' '+num(m%60)+' د':'');
const ssPages=w=>{const e=edOf(w);return e&&+e.pages||0};

function sessStart(id){if(!ACC){toast('سجّل دخول عشان تسجّل جلساتك');accountSheet('signin');return}
  const s=ssGet();if(s&&s.w!==id){toast('عندك جلسة شغّالة لكتاب ثاني');location.hash='#session-'+s.w;return}
  if(!s){if(L(id).st!=='reading')setL(id,{st:'reading'});ssSet({w:id,at:Date.now(),ps:0,pz:null})}
  location.hash='#session-'+id}
function sessionPage(id){const v=$('view'),s=ssGet(),w=W[id];
  if(!w||!s||s.w!==id){location.replace(w?'#book-'+id:'#library');return}
  const ed=edOf(w),pg=L(id).pg;
  v.innerHTML=`<section class="scr ss">${topbar({back:1,title:'جلسة قراءة',noProf:1})}
    <div class="ss-bk"><span class="ss-cv">${face(w,ed,1)}</span><h2>${esc(ed.t)}</h2><p>${esc(aName(w,ed.lang))}${pg?' · وقفت عند صفحة '+num(pg):''}</p></div>
    <div class="ss-t${s.pz?' paused':''}"><b id="ssClock" dir="ltr" aria-live="off">${ssClock(ssMs(s))}</b><span>بدأت ${ssTime(s.at)}</span></div>
    <div class="ss-act"><button class="btn" id="ssPause">${s.pz?PLAY+'استئناف':SS_PAUSE+'إيقاف مؤقت'}</button><button class="btn pri" id="ssEnd">${SS_STOP}إنهاء</button></div></section>`;
  clearInterval(sessionPage.t);sessionPage.t=setInterval(()=>{const c=$('ssClock'),x=ssGet();if(!c||!x){clearInterval(sessionPage.t);return}c.textContent=ssClock(ssMs(x))},1000);
  $('ssPause').onclick=()=>{const x=ssGet();if(!x)return;if(x.pz){x.ps=(x.ps||0)+Date.now()-x.pz;x.pz=null}else x.pz=Date.now();ssSet(x);sessionPage(id)};
  $('ssEnd').onclick=()=>{const x=ssGet();if(!x)return;if(!x.pz){x.pz=Date.now();ssSet(x)}sessEndSheet(id)}}

/* end of a session: pages from/to (from = where they stopped last time), then save or discard */
function sessEndSheet(id,msg,vals){const s=ssGet(),w=W[id];if(!s||!w)return;const ed=edOf(w),max=ssPages(w),mins=Math.max(1,Math.round(ssMs(s)/60000));
  const f=vals?vals.f:(L(id).pg||''),t=vals?vals.t:'';
  openSheet(shHead('خلّصت الجلسة')+`<p class="ss-meta"><span>${esc(ed.t)} · ${ssTime(s.at)} – ${ssTime(s.pz||Date.now())}</span><b>${ssMin(mins)}</b></p>
    <div class="ss-pp"><label class="field"><span>من صفحة</span><input id="ssF" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(String(f))}" autocomplete="off"></label>
    <label class="field"><span>إلى صفحة</span><input id="ssT" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(String(t))}" autocomplete="off"></label></div>
    <p class="ss-live" id="ssLive" aria-live="polite"></p>
    <button class="btn pri wide" id="ssSave">حفظ الجلسة</button><p class="ss-err" id="ssErr" role="alert">${msg?esc(msg):''}</p>
    <button class="btn wide ss-drop" id="ssDrop">تجاهل الجلسة</button>`);
  const nf=x=>{x=String(x).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();return x===''?null:/^\d{1,5}$/.test(x)?+x:NaN};
  const live=()=>{const a=nf($('ssF').value),b=nf($('ssT').value);$('ssErr').textContent='';$('ssLive').textContent=a!=null&&b!=null&&b>=a?`قرأت ${num(b-a)} صفحة`:''};
  $('ssF').oninput=live;$('ssT').oninput=live;{const m=$('ssErr').textContent;live();$('ssErr').textContent=m}
  $('ssDrop').onclick=()=>{ssSet(null);closeSheet();toast('تجاهلنا الجلسة');location.replace('#book-'+id)};
  $('ssSave').onclick=async()=>{const a=nf($('ssF').value),b=nf($('ssT').value),err=m=>{$('ssErr').textContent=m};
    if(Number.isNaN(a)||Number.isNaN(b))return err('اكتب أرقام الصفحات بس');
    if(a!=null&&b!=null&&b<a)return err('«إلى صفحة» لازم تكون بعد «من صفحة»');
    if(max&&((b||0)>max||(a||0)>max))return err(`الكتاب فيه ${num(max)} صفحة`);
    const x=ssGet();if(!x)return;const btn=$('ssSave');btn.disabled=true;err('');
    try{await SA().rpc('session_add',{p_work:id,p_started:new Date(x.at).toISOString(),p_ended:new Date(x.pz||Date.now()).toISOString(),p_paused_s:Math.round((x.ps||0)/1000),p_from:a,p_to:b,p_pages:null,p_source:'timer'})}
    catch(e){btn.disabled=false;sessEndSheet(id,/bad_pages/.test(e&&e.message)?'تأكد من أرقام الصفحات':/bad_minutes/.test(e&&e.message)?'الجلسة لازم تكون دقيقة على الأقل':'ما قدرنا نحفظ الجلسة. جرّب مرة ثانية.',{f:$('ssF').value,t:$('ssT').value});return}
    const p={ls:{at:x.at,m:mins}};if(b!=null)p.pg=b;setL(id,p);ssSet(null);statsCache.clear();SUM.at=0;closeSheet();
    const read=a!=null&&b!=null?b-a:null;
    if(route.cur==='library')rewardSheet(id,mins,read,b);else{location.replace('#library');setTimeout(()=>rewardSheet(id,mins,read,b),120)}}}
/* after saving: what this session added, the days in a row and the month's goal (design §4G) */
function rewardSheet(id,mins,read,to){const w=W[id];if(!w)return;
  const draw=()=>{const d=SUM.d;openSheet(`<div class="rw"><div class="rw-n"><b>${read?'+'+num(read):num(mins)}</b><span>${read?'صفحة':'دقيقة'}</span></div>
    <p class="rw-l">${read?ssMin(mins)+' · ':''}${esc(edOf(w).t)}${to?' · وصلت صفحة '+num(to):''}</p>
    ${d?`<div class="rw-s"><b>${d.streak>1?num(d.streak)+' أيام ورا بعض':'أول يوم في السلسلة'}</b><div class="lt-wk">${d.days.map((x,i)=>`<span class="${x.m?'on':''}${x.d===d.today?' now':''}"><i></i>${DN7[i]}</span>`).join('')}</div></div>`:'<div class="rw-s sk"></div>'}
    ${libGoal()}<button class="btn pri wide" id="rwOk">تمام</button></div>`);
    $('rwOk').onclick=()=>{closeSheet();if(route.cur==='library')library()};const g=$('ltGoal');if(g)g.onclick=goalSheet};
  draw();SUM.at=0;sumLoad(true);const t=setInterval(()=>{if(!$('rwOk')){clearInterval(t);return}if(SUM.d&&SUM.at){clearInterval(t);draw()}},300);setTimeout(()=>clearInterval(t),8000)}

/* a session from before: when (today / yesterday / another day), minutes and pages */
function sessPastSheet(id,msg,vals){if(!ACC){toast('سجّل دخول عشان تسجّل جلساتك');accountSheet('signin');return}
  const w=W[id];if(!w)return;const ed=edOf(w),v=vals||{day:'t',date:'',m:'',p:''};
  openSheet(shHead('أضف جلسة سابقة')+`<div class="ss-row"><span class="ss-mini">${face(w,ed)}</span><b>${esc(ed.t)}</b></div>
    <div class="ss-l">متى</div><div class="chips"><button class="chip" data-day="t" aria-pressed="${v.day==='t'}">اليوم</button><button class="chip" data-day="y" aria-pressed="${v.day==='y'}">أمس</button><button class="chip" data-day="o" aria-pressed="${v.day==='o'}">تاريخ ثاني</button></div>
    <input type="date" id="spD" class="ss-date" max="${today()}" value="${esc(v.date)}" ${v.day==='o'?'':'hidden'}>
    <div class="ss-pp"><label class="field"><span>كم دقيقة</span><input id="spM" inputmode="numeric" maxlength="4" value="${esc(v.m)}"></label><label class="field"><span>كم صفحة</span><input id="spP" inputmode="numeric" maxlength="4" value="${esc(v.p)}"></label></div>
    <button class="btn pri wide" id="spSave">أضف الجلسة</button><p class="ss-err" role="alert">${msg?esc(msg):''}</p>`);
  const cur=()=>({day:document.querySelector('[data-day][aria-pressed=true]').dataset.day,date:$('spD').value,m:$('spM').value,p:$('spP').value});
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const c=cur();c.day=b.dataset.day;sessPastSheet(id,'',c);if(c.day==='o')setTimeout(()=>{const d=$('spD');d&&d.showPicker&&d.showPicker()},50)});
  $('spSave').onclick=async()=>{const c=cur(),n=x=>{x=String(x).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();return /^\d{1,4}$/.test(x)?+x:NaN};
    const m=n(c.m),pp=c.p.trim()===''?0:n(c.p);
    if(!(m>=1&&m<=1440))return sessPastSheet(id,'اكتب الدقايق رقم من ١ إلى ١٤٤٠',c);
    if(Number.isNaN(pp)||pp>2000)return sessPastSheet(id,'اكتب عدد الصفحات رقم',c);
    let end;const now=Date.now();
    if(c.day==='t')end=now;else{const d=c.day==='y'?new Date(now-864e5).toISOString().slice(0,10):c.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>today())return sessPastSheet(id,'اختر التاريخ',c);end=Math.min(now,new Date(d+'T21:00:00+03:00').getTime())}
    try{await SA().rpc('session_add',{p_work:id,p_started:new Date(end-m*60000).toISOString(),p_ended:new Date(end).toISOString(),p_paused_s:0,p_from:null,p_to:null,p_pages:pp,p_source:'manual'})}
    catch(e){return sessPastSheet(id,'ما قدرنا نضيف الجلسة. جرّب مرة ثانية.',c)}
    if(!L(id).ls||end>L(id).ls.at)setL(id,{ls:{at:end-m*60000,m}});statsCache.clear();SUM.at=0;closeSheet();toast('أضفنا الجلسة');render(true)}}

/* the book page block: start (or go back to) a session, the last one, and «a session from before» */
function sessBlock(id){const l=L(id);if(l.st!=='reading')return '';const s=ssGet(),on=s&&s.w===id,ls=l.ls;
  const ago=ls?(()=>{const d=Math.floor((new Date(today()+'T00:00:00+03:00')-new Date(new Date(ls.at).toISOString().slice(0,10)+'T00:00:00+03:00'))/864e5);return d<=0?'اليوم':d===1?'أمس':'قبل '+num(d)+' أيام'})():'';
  return `<button class="btn acc wide ss-go" data-sess="${esc(id)}">${PLAY}${on?'ارجع للجلسة':'ابدأ جلسة قراءة'}</button>
    <p class="ss-last">${ls?`آخر جلسة ${ago} · ${ssMin(ls.m)}${l.pg?' · وقفت عند صفحة '+num(l.pg):''}`:'ما سجّلت جلسات لهذا الكتاب للحين'} · <button class="linkb" data-past="${esc(id)}">أضف جلسة سابقة</button></p>`}
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-sess],[data-play],[data-past]');if(!a)return;e.preventDefault();e.stopPropagation();
  if(a.dataset.past)sessPastSheet(a.dataset.past);else sessStart(a.dataset.sess||a.dataset.play)});

/* stats (my library → «الإحصائيات»): week or month, four boxes and one bar per day, all counted in SQL */
const statsCache=new Map();let statsPer='week';
function statsHTML(){if(!ACC)return `<div class="st-guest"><b>إحصائيات جلساتك</b><span>سجّل دخول، وابدأ جلسة قراءة من صفحة أي كتاب تقرأه الحين.</span></div>`;
  const d=statsCache.get(statsPer);
  const seg=`<div class="seg st-seg" role="group" aria-label="الفترة"><button data-per="week" aria-pressed="${statsPer==='week'}">هذا الأسبوع</button><button data-per="month" aria-pressed="${statsPer==='month'}">هذا الشهر</button></div>`;
  if(!d||d.loading)return seg+`<div class="st-box sk" aria-busy="true">${'<div><b></b><span></span></div>'.repeat(4)}</div><div class="sec"><h2>كل يوم</h2></div><div class="st-chart sk"></div>`;
  if(d.err)return seg+`<div class="st-err"><span>ما قدرنا نجيب إحصائياتك.</span><button class="btn sm" id="stRetry">جرّب مرة ثانية</button></div>`;
  if(!d.sessions)return seg+`<div class="st-empty"><b>ما سجّلت جلسات ${statsPer==='week'?'هالأسبوع':'هالشهر'}</b><button class="btn sm" id="stStart">${PLAY}ابدأ جلسة</button></div>`;
  const mx=Math.max(1,...d.days.map(x=>x.m)),DN=['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
  return seg+`<div class="st-box"><div><b>${ssMin(d.minutes)}</b><span>وقت القراءة</span></div><div><b>${num(d.pages)}</b><span>صفحة</span></div><div><b>${num(d.sessions)}</b><span>جلسات</span></div><div><b>${num(d.books)}</b><span>كتب</span></div></div>
    <div class="sec"><h2>كل يوم</h2><span class="sub">بالدقائق</span></div>
    <div class="st-chart${statsPer==='month'?' mo':''}">${d.days.map(x=>{const dt=new Date(x.d+'T12:00:00+03:00');return `<div class="st-c${x.d===d.today?' now':''}${x.m?'':' zero'}"><em>${x.m?num(x.m):''}</em><i style="height:${x.m?Math.max(6,x.m/mx*100):0}%"></i><span>${statsPer==='week'?DN[dt.getUTCDay()]:num(+x.d.slice(8))}</span></div>`}).join('')}</div>`}
function statsLoad(force){if(!ACC)return;const k=statsPer;if(!force&&statsCache.has(k)&&!statsCache.get(k).err)return;statsCache.set(k,{loading:1});
  SA().rpc('reading_stats',{p_period:k,p_back:0}).then(d=>{statsCache.set(k,d&&Array.isArray(d.days)?d:{err:1})},()=>statsCache.set(k,{err:1})).then(()=>{if(route.cur==='library'&&ltab==='stats')statsPaint()})}
function statsPaint(){const el=$('stSess');if(!el)return;el.innerHTML=statsHTML();
  el.querySelectorAll('[data-per]').forEach(b=>b.onclick=()=>{statsPer=b.dataset.per;statsLoad();statsPaint()});
  const r=$('stRetry');if(r)r.onclick=()=>{statsLoad(true);statsPaint()};
  const st=$('stStart');if(st)st.onclick=startPick;
  const ch=el.querySelector('.st-chart.mo .now');if(ch)ch.scrollIntoView({block:'nearest',inline:'center'})}
