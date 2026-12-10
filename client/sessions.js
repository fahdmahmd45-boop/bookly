/* ---------- reading sessions + stats (DESIGN_SYSTEM §4A, §4B) ----------
   A running session lives on this device as timestamps (start, pause start, paused total), never as a counter, so it
   survives closing the tab or the app going to the background. Saving sends start/end/pauses and pages to
   session_add, which checks everything and keeps the row private to the reader. Stats come from reading_stats (SQL). */
const SS_LS='bookly-sess';
const PLAY='<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>';
const SS_PAUSE='<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',SS_STOP='<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
/* the running session, if its book is still in the catalogue. A book that was merged or removed leaves its session
   behind in the phone: counting that as «running» blocked every new session, with no way to end it */
const ssGet=()=>{try{const s=JSON.parse(localStorage.getItem(SS_LS)||'null');return s&&s.w&&+s.at&&W[s.w]?s:null}catch(e){return null}};
const ssSet=s=>{try{s?localStorage.setItem(SS_LS,JSON.stringify(s)):localStorage.removeItem(SS_LS)}catch(e){}};
/* reading time so far in ms: now − start − paused (a pause still open counts up to its start) */
const ssMs=s=>Math.max(0,(s.pz||Date.now())-s.at-(s.ps||0));
const ssClock=ms=>{const t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t/60)%60,x=t%60,p=n=>String(n).padStart(2,'0');return (h?`${h}:${p(m)}:${p(x)}`:`${p(m)}:${p(x)}`).replace(/\d/g,d=>UIL==='en'?d:'٠١٢٣٤٥٦٧٨٩'[d])};
const ssTime=ms=>new Date(ms).toLocaleTimeString(UIL==='en'?'en-US':'ar-SA-u-nu-arab',{hour:'numeric',minute:'2-digit'});
const ssMin=m=>EN?(m<60?num(m)+' min':num(Math.floor(m/60))+'h'+(m%60?' '+num(m%60)+'m':'')):m<60?num(m)+' دقيقة':num(Math.floor(m/60))+' س'+(m%60?' '+num(m%60)+' د':'');
const ssPages=w=>{const e=edOf(w);return e&&+e.pages||0};

/* ---------- timer or stopwatch, and the cover that fills (claude/spec-reading-timer-fill.md, direction أ) ----------
   A session may carry d = its length in ms (a timer); without d it's a stopwatch. Time is still worked out from the
   stored timestamps, so a timer keeps going if the app closes. «كمّل شوي» drops d and the same session counts on. */
const SS_PREF='bookly-sess-pref',SS_MINS=[10,20,30,45,60];
const ssPref=()=>{try{const p=JSON.parse(localStorage.getItem(SS_PREF)||'null');if(p&&(p.mode==='timer'||p.mode==='watch'))return{mode:p.mode,m:Math.min(300,Math.max(1,Math.round(+p.m)||30))}}catch(e){}return{mode:'timer',m:30}};
const ssPrefSet=p=>{try{localStorage.setItem(SS_PREF,JSON.stringify(p))}catch(e){}};
/* the reader's own page count (asked once) wins over the edition's */
const ssTotal=w=>+L(w.id).tp||ssPages(w);
const ssPctOf=(w,pg)=>{const t=ssTotal(w);if(!t)return null;pg=+pg||0;return pg>=t?100:Math.max(0,Math.min(99,Math.round(pg/t*100)))};
const ssPct=w=>ssPctOf(w,L(w.id).pg);
/* timer: what's left; stopwatch: what has gone by */
const ssView=s=>{const e=ssMs(s);return s.d?{ms:Math.max(0,s.d-e),up:e>=s.d,left:1}:{ms:e,up:false,left:0}};
const HOURG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg>';
const WATCH='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4"/></svg>';
let SS_AC=null;
const ssAudioOn=()=>{try{SS_AC=SS_AC||new(window.AudioContext||window.webkitAudioContext)();SS_AC.resume()}catch(e){}};
const ssBeep=()=>{try{if(!SS_AC)return;const t=SS_AC.currentTime,o=SS_AC.createOscillator(),g=SS_AC.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.4);o.connect(g).connect(SS_AC.destination);o.start(t);o.stop(t+.45)}catch(e){}};

/* the cover that fills from the bottom: grey copy under a coloured copy clipped to --p (unknown pages: grey + «؟») */
function fillCover(w,p,badge,ed,old){ed=ed||edOf(w);const f=face(w,ed),u=p==null;
  return `<span class="fc${u?' fc-u':''}" style="--p:${u?0:p}%" role="img" aria-label="${u?'ما نعرف عدد صفحات الكتاب':num(p)+'٪ من الكتاب'}"><span class="fc-g" aria-hidden="true">${f}</span>${u?'':`<span class="fc-c" aria-hidden="true">${f}</span><i class="fc-l" aria-hidden="true"></i>`}${old!=null?`<i class="fc-o" style="bottom:${old}%" aria-hidden="true"></i>`:''}${badge?`<b class="fc-b" aria-hidden="true">${u?'؟':num(p)+'٪'}</b>`:''}</span>`}
const pctLine=w=>{const p=ssPct(w),pg=+L(w.id).pg||0;return p==null?'كم صفحة الكتاب؟':num(p)+'٪'+(pg?' · صفحة '+num(pg):'')};

function sessStart(id){if(!ACC){toast('سجّل دخول عشان تسجّل جلساتك');accountSheet('signin');return}
  const s=ssGet();if(s&&s.w!==id){toast('عندك جلسة شغّالة لكتاب ثاني');location.hash='#session-'+s.w;return}
  if(s){location.hash='#session-'+id;return}
  sessPrefSheet(id)}
/* «كم تبي تقرأ؟»: timer (10–60 or your own 1–300) or stopwatch; the last choice is ready next time */
function sessPrefSheet(id){const w=W[id];if(!w)return;const ed=edOf(w),pg=L(id).pg,P=ssPref();let mode=P.mode,m=P.m,own=!SS_MINS.includes(m);
  openSheet(`<div class="bko-h"><span class="lk-cov bko-c">${face(w,ed)}</span><span class="bko-t"><b class="sp-t">كم تبي تقرأ؟</b><small>${esc(ed.t)}${pg?' · وقفت عند صفحة '+num(pg):''}</small></span><button class="x" data-close aria-label="إغلاق">×</button></div>
    <div class="seg sp-seg" role="group" aria-label="نوع الجلسة"><button type="button" data-spm="timer">${HOURG}مؤقت</button><button type="button" data-spm="watch">${WATCH}ساعة إيقاف</button></div>
    <div id="spBody"></div><button type="button" class="btn pri wide sp-go" id="spGo"></button><button type="button" class="btn ghost wide sp-x" data-close>إلغاء</button>`);
  const paint=()=>{document.querySelectorAll('[data-spm]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.spm===mode));
    $('spBody').innerHTML=mode==='watch'?`<div class="sp-w"><b>من غير حد</b><span>تقرأ على راحتك، والوقت يعدّ للأعلى. توقفه لما تخلص.</span></div>`
      :`<div class="sp-l">مدة الجلسة</div><div class="sp-grid">${SS_MINS.map(x=>`<button type="button" data-spd="${x}" aria-pressed="${!own&&m===x}">${num(x)} دقيقة</button>`).join('')}<button type="button" data-spd="c" aria-pressed="${own}">${PEN_I}غيرها</button></div>
       ${own?`<div class="sp-c"><button type="button" id="spMinus" aria-label="أنقص ٥ دقايق">−</button><label class="sp-in"><input id="spIn" inputmode="numeric" maxlength="3" value="${m}" aria-label="كم دقيقة"><span>دقيقة</span></label><button type="button" id="spPlus" aria-label="زد ٥ دقايق">+</button></div><p class="sp-h">من ١ إلى ٣٠٠ دقيقة.</p>`:''}
       <p class="sp-h sp-ok">✓ آخر اختيار ينحفظ، وتلقاه جاهز المرة الجاية.</p>`;
    $('spGo').innerHTML=PLAY+(mode==='timer'?'ابدأ · '+num(m)+' دقيقة':'ابدأ');
    document.querySelectorAll('[data-spd]').forEach(b=>b.onclick=()=>{if(b.dataset.spd==='c'){own=true}else{own=false;m=+b.dataset.spd}paint();if(own){const i=$('spIn');i&&i.focus()}});
    const i=$('spIn');if(i){const set=v=>{m=Math.min(300,Math.max(1,v));i.value=m;$('spGo').innerHTML=PLAY+'ابدأ · '+num(m)+' دقيقة'};
      i.oninput=()=>{const v=+String(i.value).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');if(v)set(v)};
      $('spMinus').onclick=()=>set(m-5<1?1:m-(m%5||5));$('spPlus').onclick=()=>set(m+5-(m%5))}};
  document.querySelectorAll('[data-spm]').forEach(b=>b.onclick=()=>{mode=b.dataset.spm;paint()});paint();
  $('spGo').onclick=()=>{ssAudioOn();ssPrefSet({mode,m});if(L(id).st!=='reading')setL(id,{st:'reading'});
    ssSet({w:id,at:Date.now(),ps:0,pz:null,d:mode==='timer'?m*60000:null});closeSheet();location.hash='#session-'+id}}

function sessionPage(id){const v=$('view'),s=ssGet(),w=W[id];
  if(!w||!s||s.w!==id){location.replace(w?'#book-'+id:'#library');return}
  const ed=edOf(w),pg=L(id).pg,tm=!!s.d;
  v.innerHTML=`<section class="scr ss">${topbar({back:1,title:'جلسة قراءة',noProf:1})}
    <div class="ss-mode${tm?' tm':''}" id="ssMode"></div>
    <div class="ss-ring"><svg viewBox="0 0 200 275" aria-hidden="true"><rect class="ss-rt" x="5" y="5" width="190" height="265" rx="24" pathLength="100"/>${tm?'<rect class="ss-ra" id="ssArc" x="5" y="5" width="190" height="265" rx="24" pathLength="100"/>':'<circle class="ss-dot" cx="100" cy="5" r="6"/>'}</svg><span class="ss-cv2">${fillCover(w,ssPct(w),1,ed)}</span></div>
    <h2 class="ss-h">${esc(ed.t)}</h2><p class="ss-sub">${esc(aName(w,ed.lang))}${pg?' · وقفت عند صفحة '+num(pg):''}</p>
    <div class="ss-t" id="ssT0"><span class="ss-k">${tm?'باقي':'مضى'}</span><b id="ssClock" dir="ltr" aria-live="off"></b><span id="ssWhen"></span></div><p class="sr" id="ssLive" aria-live="polite"></p>
    <div class="ss-act"><button class="btn pri" id="ssEnd">${SS_STOP}إنهاء</button><button class="btn" id="ssPause"></button></div></section>`;
  let said=0;
  const tick=()=>{const x=ssGet();if(!x||x.w!==id||!$('ssClock')){clearInterval(sessionPage.t);return}const r=ssView(x),pz=!!x.pz;
    $('ssClock').textContent=ssClock(r.ms);$('ssT0').className='ss-t'+(pz?' paused':'')+(r.up?' up':'');
    $('ssMode').className='ss-mode'+(x.d?' tm':'')+(pz?' pz':'');$('ssMode').innerHTML=(x.d?HOURG:WATCH)+`<span>${pz?'متوقف · ':''}${x.d?'مؤقت · '+num(Math.round(x.d/60000))+' دقيقة':'ساعة إيقاف · تعدّ للأعلى'}</span>`;
    $('ssPause').innerHTML=pz?PLAY+'استئناف':SS_PAUSE+'إيقاف مؤقت';
    $('ssWhen').textContent='بدأت '+ssTime(x.at)+(x.d&&!pz&&!r.up?' · تنتهي '+ssTime(Date.now()+r.ms):'');
    const a=$('ssArc');if(a){a.style.strokeDasharray=`${x.d?Math.max(0,r.ms/x.d*100):0} 100`;a.classList.toggle('pz',pz)}
    if(x.d&&!pz){const left=Math.ceil(r.ms/60000);if(left<=5&&left>1&&said<5){said=5;$('ssLive').textContent='باقي ٥ دقايق'}else if(left<=1&&!r.up&&said<1){said=1;$('ssLive').textContent='باقي دقيقة'}}
    if(r.up&&!x.ack){x.ack=1;ssSet(x);$('ssLive').textContent='خلص وقتك';if(!document.hidden){navigator.vibrate&&navigator.vibrate(200);ssBeep()}timeUpSheet(id)}};
  tick();clearInterval(sessionPage.t);sessionPage.t=setInterval(tick,1000);
  $('ssPause').onclick=()=>{ssAudioOn();const x=ssGet();if(!x)return;if(x.pz){x.ps=(x.ps||0)+Date.now()-x.pz;x.pz=null}else x.pz=Date.now();ssSet(x);tick()};
  $('ssEnd').onclick=()=>{const x=ssGet();if(!x)return;if(!x.pz){x.pz=Date.now();ssSet(x)}sessEndSheet(id)}}
function timeUpSheet(id){const s=ssGet();if(!s||!s.d)return;
  openSheet(`<div class="ss-up"><h3>خلص وقتك</h3><p>قريت ${ssMin(Math.round(s.d/60000))}. تبي تكمّل شوي ولا تخلّص؟</p>
    <button type="button" class="btn pri wide" id="upDone">خلّصت</button><button type="button" class="btn wide" id="upMore">كمّل شوي</button>
    <p class="ss-n">«كمّل شوي» يحوّلها لساعة إيقاف وتكمل من حيث وقفت.</p><p class="ss-n">اهتزاز خفيف وصوت قصير عند انتهاء الوقت</p></div>`);
  $('upDone').onclick=()=>{const x=ssGet();if(!x)return;if(!x.pz){x.pz=Date.now();ssSet(x)}closeSheet();setTimeout(()=>sessEndSheet(id),60)};
  $('upMore').onclick=()=>{const x=ssGet();if(!x)return;x.d=null;ssSet(x);closeSheet();sessionPage(id)}}

/* end of a session: one field (the page you reached), the % live on the cover; the page count is asked once if unknown */
function sessEndSheet(id,msg,vals){const s=ssGet(),w=W[id];if(!s||!w)return;const ed=edOf(w),mins=Math.max(1,Math.round(ssMs(s)/60000)),known=ssTotal(w);
  const v=vals||{f:L(id).pg||'',t:'',tp:'',ef:0},retry=msg==='SAVE';
  openSheet(`<div class="se-h"><h3>خلّصت الجلسة</h3><b>${ssMin(mins)}</b><small><bdi>${esc(ed.t)}</bdi> · ${ssTime(s.at)} – ${ssTime(s.pz||Date.now())}</small></div>
    <div class="se-row"><label class="se-f"><span>وصلت صفحة كم؟</span><input id="ssT" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(String(v.t))}" autocomplete="off"></label><span class="se-cv" id="seCv">${fillCover(w,ssPct(w),0,ed)}</span></div>
    <p class="se-from" id="seFrom"${v.f===''||v.ef?' hidden':''}>بديت من صفحة <span id="seFv">${num(+v.f||0)}</span> · <button type="button" class="linkb" id="seEdF">غيّرها</button></p>
    <label class="field se-fl" id="seFL"${v.f===''||v.ef?'':' hidden'}><span>من صفحة</span><input id="ssF" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(String(v.f))}" autocomplete="off"></label>
    ${known?`<div class="se-box" id="seBox"><b id="seP"></b><small id="seR"></small></div>`
      :`<div class="se-box se-ask" id="seAsk"><b>كم صفحة الكتاب؟</b><small>نسأل مرة وحدة بس، وبعدها نحسب نسبة قراءتك ونملّي الغلاف.</small><input id="seTp" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(String(v.tp))}" placeholder="عدد الصفحات" aria-label="كم صفحة الكتاب"><b id="seP"></b><small id="seR"></small><button type="button" class="linkb se-later" id="seLater">خلّها بعدين</button></div>`}
    <button class="btn pri wide" id="ssSave">${retry?'جرّب مرة ثانية':'حفظ الجلسة'}</button><p class="ss-err" id="ssErr" role="alert">${retry?'ما قدرنا نحفظ الجلسة. جرّب مرة ثانية.':msg?esc(msg):''}</p>
    <button class="btn wide ss-drop" id="ssDrop">تجاهل الجلسة</button>`);
  const nf=x=>{x=String(x).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();return x===''?null:/^\d{1,5}$/.test(x)?+x:NaN};
  const total=()=>known||(nf(($('seTp')||{}).value||'')||0);
  const live=()=>{const a=nf($('ssF').value),b=nf($('ssT').value),t=total(),P=$('seP'),R=$('seR'),cv=$('seCv').querySelector('.fc');$('ssErr').textContent='';
    if(t&&b!=null&&!Number.isNaN(b)){const p=b>=t?100:Math.max(0,Math.min(99,Math.round(b/t*100)));P.textContent=`${num(b)} من ${num(t)} صفحة · ${num(p)}٪`;
      if(known){if(cv)cv.style.setProperty('--p',p+'%')}else $('seCv').innerHTML=fillCover(w,p,0,ed)}else if(!known&&!(cv&&cv.classList.contains('fc-u')))$('seCv').innerHTML=fillCover(w,null,0,ed);
    if(!(t&&b!=null&&!Number.isNaN(b)))P.textContent=t?`${num(+L(id).pg||0)} من ${num(t)} صفحة`:'';
    R.textContent=a!=null&&b!=null&&b>=a?`قرأت ${num(b-a)} صفحة`:''};
  ['ssF','ssT','seTp'].forEach(k=>{const e=$(k);if(e)e.oninput=live});{const m=$('ssErr').textContent;live();$('ssErr').textContent=m}
  setTimeout(()=>{const t=$('ssT');t&&t.focus()},80);
  $('seEdF').onclick=()=>{$('seFrom').hidden=true;$('seFL').hidden=false;$('ssF').focus()};
  $('ssDrop').onclick=()=>{ssSet(null);closeSheet();toast('تجاهلنا الجلسة');location.replace('#book-'+id)};
  const save=async noTp=>{const a=nf($('ssF').value),b=nf($('ssT').value),tp=noTp||known?null:nf(($('seTp')||{}).value||''),err=m=>{$('ssErr').textContent=m};
    if(Number.isNaN(a)||Number.isNaN(b)||Number.isNaN(tp))return err('اكتب أرقام الصفحات بس');
    if(a!=null&&b!=null&&b<a)return err('«وصلت صفحة» لازم تكون بعد الصفحة اللي بديت منها');
    const max=known||tp||0;if(tp!=null&&(tp<1||tp>20000))return err('اكتب عدد صفحات الكتاب');
    if(max&&((b||0)>max||(a||0)>max))return err(`الكتاب فيه ${num(max)} صفحة`);
    const x=ssGet();if(!x)return;const btn=$('ssSave');btn.disabled=true;err('');
    const cur={f:$('ssF').value,t:$('ssT').value,tp:($('seTp')||{}).value||'',ef:!$('seFL').hidden};
    try{await SA().rpc('session_add',{p_work:id,p_started:new Date(x.at).toISOString(),p_ended:new Date(x.pz||Date.now()).toISOString(),p_paused_s:Math.round((x.ps||0)/1000),p_from:a,p_to:b,p_pages:null,p_source:'timer'})}
    catch(e){btn.disabled=false;sessEndSheet(id,/bad_pages/.test(e&&e.message)?'تأكد من أرقام الصفحات':/bad_minutes/.test(e&&e.message)?'الجلسة لازم تكون دقيقة على الأقل':'SAVE',cur);return}
    const oldP=ssPct(w),p={ls:{at:x.at,m:mins}};if(b!=null)p.pg=b;if(tp)p.tp=tp;setL(id,p);ssSet(null);statsCache.clear();SUM.at=0;closeSheet();
    const read=a!=null&&b!=null?b-a:null,newP=ssPct(w),go=()=>newP===100?finishSheet(id):rewardSheet(id,mins,read,b,oldP,newP);
    if(route.cur==='library')go();else{location.replace('#library');setTimeout(go,120)}};
  $('ssSave').onclick=()=>save(false);const lt=$('seLater');if(lt)lt.onclick=()=>save(true)}
/* after saving: what this session added, the cover filling from where you were, the days in a row, the month's goal */
function rewardSheet(id,mins,read,to,oldP,newP){const w=W[id];if(!w)return;const ed=edOf(w),t=ssTotal(w),fill=newP!=null;let first=true;
  const draw=()=>{const d=SUM.d,anim=first&&fill&&oldP!=null&&oldP!==newP&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    openSheet(`<div class="rw"><div class="rw-n"><b>${read?'+'+num(read):num(mins)}</b><span>${read?'صفحة':'دقيقة'}</span></div>
    ${fill?`<div class="rw-f"><span class="rw-cv" id="rwCv">${fillCover(w,anim?oldP:newP,0,ed,oldP!=null&&oldP!==newP?oldP:null)}</span><div class="rw-ft"><b dir="${EN?'ltr':'rtl'}">${oldP!=null&&oldP!==newP?num(oldP)+'٪ ← ':''}<span id="rwP">${num(newP)}٪</span></b><span>${to?'وصلت صفحة '+num(to)+(t?(EN?' of ':' من ')+num(t):''):esc(ed.t)}</span>${oldP!=null&&oldP!==newP?'<small>الخط المنقّط مكانك قبل الجلسة</small>':''}</div></div>`
      :`<p class="rw-l">${read?ssMin(mins)+' · ':''}${esc(ed.t)}${to?' · وصلت صفحة '+num(to):''}</p>`}
    ${d?`<div class="rw-s"><b>${d.streak>1?num(d.streak)+' أيام ورا بعض':'أول يوم في السلسلة'}</b><div class="lt-wk">${d.days.map((x,i)=>`<span class="${x.m?'on':''}${x.d===d.today?' now':''}"><i></i>${DN7[i]}</span>`).join('')}</div></div>`:'<div class="rw-s sk"></div>'}
    ${libGoal()}<button class="btn pri wide" id="rwOk">تمام</button></div>`);
    if(anim){const fc=$('rwCv').querySelector('.fc'),pe=$('rwP');fc.classList.add('anim');requestAnimationFrame(()=>requestAnimationFrame(()=>fc.style.setProperty('--p',newP+'%')));
      const t0=performance.now(),step=n=>{const k=Math.min(1,(n-t0)/800),e=1-Math.pow(1-k,3);if(pe)pe.textContent=num(Math.round(oldP+(newP-oldP)*e))+'٪';if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
    first=false;$('rwOk').onclick=()=>{closeSheet();if(route.cur==='library')library()};const g=$('ltGoal');if(g)g.onclick=goalSheet};
  draw();SUM.at=0;sumLoad(true);const tm=setInterval(()=>{if(!$('rwOk')){clearInterval(tm);return}if(SUM.d&&SUM.at){clearInterval(tm);draw()}},300);setTimeout(()=>clearInterval(tm),8000)}
/* 100%: «خلّصته؟ قيّمه» — a star saves the rating like the book page does and moves the book to «قرأته» */
function finishSheet(id){const w=W[id];if(!w)return;const ed=edOf(w);
  openSheet(`<div class="fin"><span class="fin-cv">${fillCover(w,100,1,ed)}</span><h3>وصلت آخر صفحة</h3><p>خلّصته؟ قيّمه</p>
    <div class="tr-st fin-st" role="group" aria-label="التقييم">${[1,2,3,4,5].map(n=>`<button type="button" data-fv="${n}" aria-label="${num(n)} من ٥">${TSTAR}</button>`).join('')}</div>
    <p class="ss-n">أول ما تضغط نجمة ينحفظ التقييم وتتحول حالته إلى «قرأته».</p><p class="ss-err" id="finErr" role="alert"></p>
    <button type="button" class="btn wide" id="finRev">أكتب مراجعة</button><button type="button" class="btn ghost wide fin-no" data-close>لسا ما خلّصته</button></div>`);
  document.querySelectorAll('[data-fv]').forEach(b=>b.onclick=async()=>{const v=+b.dataset.fv;document.querySelectorAll('[data-fv]').forEach(x=>x.classList.toggle('on',+x.dataset.fv<=v));
    try{const tk=await SA().token();const r=await fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({work_id:id,rating:v,read_on:today()})});if(!r.ok)throw r.status;
      setL(id,{st:'read',r:v,fin:today(),ed:L(id).ed||ed.lang});closeSheet();toast('مبروك، انضاف لقائمة «قرأته»');render(true)}
    catch(e){$('finErr').textContent='ما انحفظ تقييمك. جرّب مرة ثانية.'}});
  $('finRev').onclick=()=>{closeSheet();setTimeout(()=>reviewSheet(id),60)}}
/* «عدّل الصفحة» on the book page: where you are, and the page count if the edition doesn't have one */
function pageSheet(id,msg){const w=W[id];if(!w)return;const ed=edOf(w),known=ssPages(w);
  openSheet(shHead('وين وصلت؟')+`<div class="ss-pp"><label class="field"><span>وصلت صفحة</span><input id="pgN" inputmode="numeric" maxlength="5" value="${esc(String(L(id).pg||''))}"></label>
    <label class="field"><span>صفحات الكتاب</span><input id="pgT" inputmode="numeric" maxlength="5" value="${esc(String(L(id).tp||known||''))}" ${known?'disabled':''}></label></div>
    <p class="ss-err" role="alert">${msg?esc(msg):''}</p><button class="btn pri wide" id="pgS">حفظ</button>`);
  $('pgS').onclick=()=>{const n=x=>{x=String(x).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();return x===''?null:/^\d{1,5}$/.test(x)?+x:NaN};
    const p=n($('pgN').value),t=known||n($('pgT').value);if(Number.isNaN(p)||Number.isNaN(t))return pageSheet(id,'اكتب أرقام بس');
    if(t&&p>t)return pageSheet(id,`الكتاب فيه ${num(t)} صفحة`);
    setL(id,{pg:p,tp:known?null:t});closeSheet();render(true)}}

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
  const ago=ls?(()=>{const d=Math.floor((new Date(today()+'T00:00:00+03:00')-new Date(new Date(ls.at).toISOString().slice(0,10)+'T00:00:00+03:00'))/864e5);return daysAgo(d)})():'';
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
  const mx=Math.max(1,...d.days.map(x=>x.m)),DN=EN?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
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
