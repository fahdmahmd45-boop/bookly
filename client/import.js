/* ---------- bring your library from another reading app: #import ----------
   The reader downloads their own export file from the other app (its official export; we never touch that site) and
   picks it here. The file is read on this device, in a Web Worker (client/impw.js: type check, size and row caps,
   cleaned cells), and is never uploaded or kept. Books we have go into the library exactly as if chosen by hand;
   books already there are left alone. Matching, no AI: ISBN, then title + author here, then the database's closest
   titles (import_candidates, pg_trgm): a near-certain one is taken, unsure ones are the reader's choice, never a guess.
   Reviews with stars are published through the usual checks (the reader can switch that off); notes and reviews
   without stars stay private. The job is saved on the device, so it carries on after leaving the page or the app. */
const IMP={file:null,name:'',recs:null,src:'',err:'',rv:1,job:null};
const IMP_MB=5,IMP_LS='bookly-imp',IMP_AUTO=.82,IMP_MIN=.45;
try{IMP.job=JSON.parse(localStorage.getItem(IMP_LS)||'null')}catch(e){}   // a job saved by an earlier visit
const IMPI='<svg viewBox="0 0 24 24"><path d="M12 3v11"/><path d="m7.5 9.5 4.5 4.5 4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';
const IMP_UP='<svg viewBox="0 0 24 24"><path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';
const IMP_DOC='<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>';
const kutub=n=>n===1?'كتاب واحد':n===2?'كتابين':n>=3&&n<=10?num(n)+' كتب':num(n)+' كتاب';
const IMP_STN={read:'قرأتها',reading:'أقرأها الحين',want:'أبي أقرأها'};
const IMP_ERR={type:'هذا مو ملف تصدير مكتبة. اختر ملف CSV أو Excel اللي نزّلته من التطبيق الثاني.',big:'الملف أكبر من ٥ ميقا. تأكد إنه ملف تصدير المكتبة.',rows:'الملف فيه أكثر من ٢٠ ألف سطر، وهذا أكبر من أي مكتبة.',
  empty:'الملف ما فيه كتب.',cols:'ما لقينا في الملف أعمدة الكتب (العنوان والرف). اختر ملف «تصدير المكتبة» نفسه.',zip:'ملف Excel هذا غريب أو كبير زيادة، ما نقدر نفتحه.',slow:'الملف أخذ وقت طويل وما خلص. جرّب ملف أصغر.'};

/* matching on the device: the ISBN first; otherwise the same title by the same author. A title is compared without its
   series «(…، #2)», «#1» or subtitle, with ٢ / II read as 2 («صخب الخسيف II» = «صخب الخسيف 2»). */
function impIndex(){if(impIndex.w===WORKS)return impIndex.m;const isb=new Map(),tit=new Map();
  for(const w of catalog())for(const ed of Object.values(w.eds)){const is=ed.isbn&&isbn13(ed.isbn);if(is&&!isb.has(is))isb.set(is,[w,ed]);
    for(const k of impKeys(ed.t)){if(!tit.has(k))tit.set(k,[]);tit.get(k).push([w,ed])}}
  impIndex.w=WORKS;return impIndex.m={isb,tit}}
const ROMAN={i:1,ii:2,iii:3,iv:4,v:5,vi:6};
function impKeys(t){t=String(t||'');const ser=t.match(/#\s*(\d+)\s*\)\s*$/),base=t.replace(/\s*\([^)]*#[^)]*\)\s*$/,'').replace(/\s*#\s*\d+\s*$/,'');
  const k=x=>norm(x.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[«»"'“”‘’.,!?؟،:;\-–—()]/g,' ').replace(/\s+/g,' ').trim().replace(/ (i{1,3}|iv|v|vi)$/,(m,r)=>' '+ROMAN[r]);
  const full=k(base),short=k(base.split(/[:：]/)[0]),out=[full,short];if(ser&&!/\d$/.test(full))out.push(full+' '+ser[1]);
  return [...new Set(out.filter(x=>x.length>1))]}
const plain=s=>norm(String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,''));   // Brontë = Bronte
const skel=s=>plain(s).replace(/\b(al|el)[-\s]/g,'').replace(/[aeiouyhw'’\-]/g,'');   // Bothayna Al-Essa ≈ Buthayna Al-Eisa
function impAuthorOK(w,a){const names=aName(w,'ar')+' '+aName(w,'en'),toks=plain(a).split(/[\s.,]+/).filter(x=>x.length>=3);if(!toks.length)return false;
  if(toks.some(x=>plain(names).includes(x)))return true;
  const sk=skel(names);return skel(a).split(/[\s.,]+/).filter(x=>x.length>=3).some(x=>sk.split(/\s+/).includes(x))}
/* an author we only have in Arabic can't be checked against a Latin name: then a long title that only one book has will do */
function impMatch(rec){const{isb,tit}=impIndex();for(const is of rec.isbns){const m=isb.get(is);if(m)return m}
  for(const k of impKeys(rec.t)){const all=tit.get(k)||[],c=all.filter(([w])=>impAuthorOK(w,rec.a));if(c.length)return c[0];
    const ws=new Set(all.map(([w])=>w.id));if(ws.size===1&&(k.length>=6||/\d$/.test(k)&&k.length>=4)&&!/[a-z]/.test(plain(aName(all[0][0],'ar')+' '+aName(all[0][0],'en')))&&!/[؀-ۿ]/.test(rec.a))return all[0]}
  return null}

/* ---- reading the file: in the worker, stopped after 15s ---- */
function impRead(file){IMP.err='';IMP.recs=null;IMP.file=null;IMP.name=file?file.name:'';if(!file)return importPage();
  if(file.size>IMP_MB*1024*1024){IMP.err='big';return importPage()}
  IMP.reading=1;importPage();
  file.arrayBuffer().then(buf=>new Promise(res=>{const wk=new Worker('/impw.js?v='+((window.BOOKLY_V||{}).impw||'1'));
    const t=setTimeout(()=>{wk.terminate();res({ok:false,err:'slow'})},15000);
    wk.onmessage=e=>{clearTimeout(t);wk.terminate();res(e.data||{ok:false,err:'type'})};wk.onerror=()=>{clearTimeout(t);wk.terminate();res({ok:false,err:'type'})};
    wk.postMessage({buf},[buf])})).catch(()=>({ok:false,err:'type'}))
  .then(r=>{IMP.reading=0;if(r.ok){IMP.recs=r.recs;IMP.src=r.src;IMP.file=1}else IMP.err=r.err||'type';if(route.cur==='import')importPage()})}

/* ---- the job: saved on the device until it finishes ---- */
const impSave=()=>{try{IMP.job?localStorage.setItem(IMP_LS,JSON.stringify(IMP.job)):localStorage.removeItem(IMP_LS)}catch(e){}};
const impSid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);
function impEntry(rec,ed){const e={ed:ed.lang};if(rec.st)e.st=rec.st;if(rec.r)e.r=rec.r;if(rec.st==='read'&&rec.fin&&rec.fin<=today())e.fin=rec.fin;
  if(rec.st==='want'&&rec.at)e.at=rec.at;if(rec.own)e.own=1;if(rec.fav)e.fav=1;if(rec.notes)e.notes=rec.notes;if(rec.rev&&!(rec.r&&IMP.job&&IMP.job.rv))e.rev=rec.rev;return e}
/* one book found: into the library (unless it's there already) and its review into the queue */
function impTake(J,rec,w,ed){if(J.seen.includes(w.id)){J.dup=(J.dup||0)+1;return}J.seen.push(w.id);J.found++;
  let add=0;if(!L(w.id).st&&!L(w.id).own&&!L(w.id).fav){const e=impEntry(rec,ed);if(e.st||e.own||e.fav){S.lib[w.id]=e;markDirty(w.id);J.added++;add=1;if(e.st)J.by[e.st]=(J.by[e.st]||0)+1;if(e.r)J.by.r=(J.by.r||0)+1}else J.empty=(J.empty||0)+1}else J.had=(J.had||0)+1;
  /* every rating goes up like a rating given here (with its review when the reader publishes reviews); a bare rating
     only for a book this import added or one already rated the same here, so it never contradicts the reader's own */
  const body=J.rv&&rec.rev?rec.rev:null;
  if(rec.r&&(body||add||L(w.id).r===rec.r))J.revs.push({work_id:w.id,rating:rec.r,body,spoiler:!!(body&&rec.sp),read_on:rec.st==='read'&&rec.fin&&rec.fin<=today()?rec.fin:null})}
const impSlim=r=>({t:r.t,a:r.a,isbns:r.isbns.slice(0,2),st:r.st,r:r.r,fin:r.fin,at:r.at,own:r.own?1:0,fav:r.fav?1:0,rev:r.rev,sp:r.sp?1:0,notes:r.notes});

function impBegin(){if(!IMP.recs)return;const recs=IMP.recs;IMP.recs=null;IMP.file=null;
  const J=IMP.job={sid:impSid(),n:recs.length,doneN:0,found:0,added:0,by:{},seen:[],todo:[],choice:[],miss:[],revs:[],rv:IMP.rv?1:0,rs:{saved:0,pending:0},phase:'match',at:Date.now()};
  for(const rec of recs){const m=impMatch(rec);if(m)impTake(J,rec,m[0],m[1]);else if(rec.st||rec.r)J.todo.push(impSlim(rec));else J.empty=(J.empty||0)+1;J.doneN++}
  J.doneN-=J.todo.length;if(J.added)save();impSave();location.hash='#import';importPage();impRun()}

/* the steps that need the network; safe to call again at any time (it carries on from what is saved) */
async function impRun(){const J=IMP.job;if(!J||J.phase==='done'||impRun.on)return;impRun.on=1;
  try{
    while(J.todo.length){const part=J.todo.slice(0,150);let res;
      try{res=await SA().rpc('import_candidates',{p_items:part.map((r,i)=>({i,t:r.t,a:r.a}))})}catch(e){res=null}
      if(!Array.isArray(res)){J.net=1;impSave();impPaint();return}   // offline: carries on later
      J.net=0;const by=new Map(res.map(x=>[x.i,x.c||[]]));
      part.forEach((rec,i)=>{const c=(by.get(i)||[]).filter(x=>W[x.w]&&x.s>=IMP_MIN);
        if(c.length&&c[0].s>=IMP_AUTO&&!(c[1]&&c[1].s>c[0].s-.08))impTake(J,rec,W[c[0].w],W[c[0].w].eds[c[0].l]||edOf(W[c[0].w]));
        else if(c.length)J.choice.push({rec,c:c.slice(0,3).map(x=>({w:x.w,l:x.l}))});
        else J.miss.push(rec)});
      J.todo=J.todo.slice(part.length);J.doneN+=part.length;save();impSave();impPaint()}
    if(J.revs.length){J.phase='reviews';impPaint();
      // a guest, or an account without a username, can't publish: the reviews stay with their books as private drafts
      if(ACC&&!PROF)try{await loadProfile()}catch(e){}
      if(!ACC||!(PROF&&PROF.username)){J.rs[ACC?'user':'login']=1;impKeepRevs(J)}
      const onBook=!(PROF&&PROF.is_private);
      while(J.revs.length){const part=J.revs.slice(0,40);let j=null,st=0;
        try{const tk=await SA().token();const r=await fetch('/api/reviews/import',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({items:part,on_book:onBook,session:J.sid})});st=r.status;j=await r.json().catch(()=>null)}catch(e){}
        if(st===429&&j&&j.error==='import_limit'){J.rs.rate=1;impKeepRevs(J);break}   // a 4th file within the hour
        if(st===429){J.net=1;impSave();impPaint();await new Promise(r=>setTimeout(r,60000));J.net=0;continue}   // too fast: wait a minute
        if(!j||st>=400){J.net=1;impSave();impPaint();return}
        J.net=0;J.rs.saved+=j.saved||0;J.rs.pending+=j.pending||0;J.rs.rated=(J.rs.rated||0)+(j.rated||0);J.rs.skip=(J.rs.skip||0)+(j.skipped||0)+(j.failed||0);J.revs=J.revs.slice(part.length);impSave();impPaint()}}
    J.phase='done';J.end=Date.now();impSave();mePage.c=null;
    if(route.cur!=='import'){const left=J.choice.length+J.miss.length;toast(left?'خلص الاستيراد، و'+kutub(left)+' تحتاج منك نظرة':'خلص استيراد مكتبتك',{t:'شوف',h:'#import'})}impPaint()}
  finally{impRun.on=0}}
/* reviews that can't go up stay with their book as a private draft: never lost (a bare rating is already on the book) */
function impKeepRevs(J){for(const r of J.revs)if(r.body&&L(r.work_id).st&&!L(r.work_id).rev)S.lib[r.work_id].rev=r.body;J.revs=[];save()}
function impPaint(){if(route.cur==='import'&&(location.hash==='#import'||location.hash===''))importPage()}
function impResume(){if(IMP.job&&IMP.job.phase!=='done')impRun();else impApproved()}
/* «لما ينضاف أي واحد منها، يحط في مكتبتك بنفس حالته»: books asked for from this import's «not found» list go into the
   library, as the file had them, once their request is approved. The file's shelf, rating and dates live only in this
   saved job, so this runs on the device that imported. Ratings go up like the import's own. */
async function impApproved(){const J=IMP.job;if(!J||!J.miss||!J.miss.some(m=>m.req)||!ACC||!SA()||impApproved.on)return;
  if(!ACC.synced){setTimeout(impApproved,1500);return}   // the account's library first, so nothing here overwrites it
  impApproved.on=1;
  try{let rs;try{rs=await SA().myRequests()}catch(e){return}
    const ok=(rs||[]).filter(r=>r.status==='approved'&&r.work_id&&W[r.work_id]);if(!ok.length)return;
    const revs=[];let n=0;
    for(const r of ok){const i=J.miss.findIndex(m=>m.req&&norm(m.t)===norm(r.title));if(i<0)continue;
      const rec=J.miss.splice(i,1)[0],w=W[r.work_id],ed=w.eds[/[\u0600-\u06FF]/.test(rec.t)?'ar':'en']||edOf(w);
      if(L(w.id).st||L(w.id).own||L(w.id).fav)continue;   // already there: the reader's own entry wins
      const e=impEntry(rec,ed);if(!(e.st||e.own||e.fav))continue;
      S.lib[w.id]=e;markDirty(w.id);n++;
      if(rec.r)revs.push({work_id:w.id,rating:rec.r,body:J.rv&&rec.rev?rec.rev:null,spoiler:!!(J.rv&&rec.rev&&rec.sp),read_on:rec.st==='read'&&rec.fin&&rec.fin<=today()?rec.fin:null})}
    impSave();if(!n)return;save();
    if(revs.length&&PROF&&PROF.username)try{const tk=await SA().token();await fetch('/api/reviews/import',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({items:revs,on_book:!PROF.is_private,session:J.sid})})}catch(e){}
    toast(EN?(n===1?'A book you asked for was added to your library':num(n)+' books you asked for were added to your library'):(n===1?'انضاف كتاب':'انضافت '+kutub(n))+' من اللي طلبتها لمكتبتك',{t:'مكتبتي',h:'#library-shelf'});if(route.cur==='library')render()}
  finally{impApproved.on=0}}

/* ---- screens (design/DESIGN_SYSTEM.md §4C): upload → progress → summary, plus «choose» and «not found» ---- */
function impStart(){if(IMP.job&&IMP.job.phase==='done'){IMP.job=null;impSave()}IMP.recs=null;IMP.file=null;IMP.err='';location.hash='#import'}
function importPage(){const v=$('view'),sub=location.hash.split('-')[1],J=IMP.job;
  if(sub==='choose'&&J)return impChoosePage();if(sub==='miss'&&J)return impMissPage();
  if(J&&J.phase!=='done')return impProgress();if(J)return impSummary();
  const rvN=IMP.recs?IMP.recs.filter(x=>x.rev&&x.r).length:0;
  v.innerHTML=`<section class="scr imp">${topbar({back:1,title:'استيراد مكتبتك',noProf:1})}
    <p class="imp-in">نقرأ ملفك ونطابق كل كتاب مع كتالوج Booksle. الملف يُقرأ على جهازك وما يُرفع لأي مكان.</p>
    <div class="imp-src on"><span class="imp-src-ic">${IMP_DOC}</span><span class="imp-src-t"><b>من تطبيق قراءة ثاني</b><small>من الإعدادات أو صفحة مكتبتك فيه: «تصدير المكتبة» أو «Export»</small></span><span class="imp-src-ok" aria-hidden="true">✓</span></div>
    <label class="imp-drop${IMP.err?' bad':''}">${IMP_UP}<b>${IMP.reading?'نقرأ الملف…':'اختر الملف'}</b><small dir="auto">${IMP.name?esc(IMP.name):'CSV أو Excel'}</small>
      <input type="file" id="impF" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="sr"></label>
    ${IMP.err?`<p class="imp-err" role="alert">${IMP_ERR[IMP.err]||IMP_ERR.type}</p>`:IMP.recs?`<p class="imp-ok">في ملفك ${kutub(IMP.recs.length)}.</p>`:''}
    ${rvN?`<label class="row solo sw-row imp-rvsw"><span class="row-t">انشر مراجعاتي (${num(rvN)})<small>تنزل باسمك بعد فحص الإساءة. ملاحظاتك تبقى خاصة.</small></span><input type="checkbox" class="sw" id="impV" ${IMP.rv?'checked':''}></label>`:''}
    <div class="imp-foot"><button class="btn pri wide" id="impGo" ${IMP.recs?'':'disabled'}>ابدأ الاستيراد</button></div></section>`;
  $('impF').onchange=e=>impRead(e.target.files[0]);const rv=$('impV');if(rv)rv.onchange=()=>{IMP.rv=rv.checked?1:0};$('impGo').onclick=impBegin}
function impKpi(J){const miss=J.miss.length;return `<div class="kpi"><div><b>${num(J.found)}</b><span>لقيناها</span></div><div><b>${num(J.added)}</b><span>أضفناها</span></div><div><b>${num(miss)}</b><span>ما لقيناها</span></div></div>`}
function impProgress(){const J=IMP.job,tot=Math.max(1,J.n),rv=J.phase==='reviews';
  const rvLeft=J.revs.length,rvDone=J.rs.saved+J.rs.pending+(J.rs.rated||0)+(J.rs.skip||0);
  $('view').innerHTML=`<section class="scr imp">${topbar({back:1,title:'استيراد مكتبتك',noProf:1})}
    <div class="imp-run"><h1>${rv?'نرسل تقييماتك…':'نطابق كتبك…'}</h1>
      <p class="imp-of">${rv?`${num(rvDone)} من ${num(rvDone+rvLeft)}`:`${num(J.doneN)} من ${kutub(J.n)}`}</p>
      <div class="imp-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round((rv?rvDone/Math.max(1,rvDone+rvLeft):J.doneN/tot)*100)}"><i style="width:${(rv?rvDone/Math.max(1,rvDone+rvLeft):J.doneN/tot)*100}%"></i></div>
      <div class="imp-cnt"><span>لقينا ${num(J.found)}</span><span>أضفنا ${num(J.added)}</span><span>ما لقينا ${num(J.miss.length)}</span></div>
      ${J.net?'<p class="imp-err">انقطع الاتصال. نكمل من وين وقفنا أول ما يرجع.</p>':''}
      <p class="imp-note">تقدر تطلع من الصفحة، نكمل ونقول لك لما نخلّص.</p></div></section>`;
}
function impRvText(J){const x=J.rs,mr=n=>n===1?'مراجعة وحدة':n===2?'مراجعتين':n<=10?num(n)+' مراجعات':num(n)+' مراجعة';
  const tq=n=>n===1?'تقييم واحد':n===2?'تقييمين':n<=10?num(n)+' تقييمات':num(n)+' تقييم';
  return [x.rated?`نزل ${tq(x.rated)} على صفحتك.`:'',x.saved?`نزلت ${mr(x.saved)} باسمك.`:'',x.pending?`${mr(x.pending)} تنتظر مراجعتنا قبل ما تنزل.`:'',x.rate?'وصلت لحد الاستيراد (٣ مرات في الساعة)، فبقية مراجعاتك محفوظة كمسودة مع كتبها.':'',x.login?'مراجعاتك محفوظة كمسودة مع كتبها. سجّل دخول وانشرها من صفحة كل كتاب.':'',x.user?'مراجعاتك محفوظة كمسودة مع كتبها. اختر اسم مستخدم وانشرها من صفحة كل كتاب.':''].filter(Boolean).join(' ')}
/* every row of the file is accounted for: added, already in the library, a repeat of another row, no status, to choose, not found */
function impAcct(J){if(J.added===J.n)return '';const x=[J.added?'أضفنا '+kutub(J.added):'',J.had?(J.had===1?'كتاب واحد كان في مكتبتك من قبل وتركناه مثل ما هو':kutub(J.had)+' كانت في مكتبتك من قبل وتركناها مثل ما هي'):'',J.dup?(J.dup===1?'كتاب واحد مكرر في الملف':kutub(J.dup)+' مكررة في الملف')+' (نفس الكتاب أكثر من مرة)':'',
  J.empty?kutub(J.empty)+' بدون حالة ولا تقييم في الملف':'',J.choice.length?kutub(J.choice.length)+' تنتظرك تختار الكتاب الصح':'',J.miss.length?kutub(J.miss.length)+' ما لقيناها في الكتالوج':''].filter(Boolean);
  return 'في ملفك '+kutub(J.n)+': '+(x.length>1?x.slice(0,-1).join('، ')+'، و'+x[x.length-1]:x[0])+'.'}
function impSummary(){const J=IMP.job,by=J.by||{},ch=J.choice.length,miss=J.miss.length;
  $('view').innerHTML=`<section class="scr imp">${topbar({back:1,title:'خلص الاستيراد',noProf:1})}${impKpi(J)}${impAcct(J)?`<p class="grp-n imp-acct">${impAcct(J)}</p>`:''}
    ${J.added?`<div class="grp-h">وين راحت</div><div class="grp-b">${['read','reading','want'].filter(k=>by[k]).map(k=>`<div class="row"><span class="row-t">${IMP_STN[k]}</span><span class="row-v">${num(by[k])}</span></div>`).join('')}${by.r?`<div class="row"><span class="row-t">تقييمات</span><span class="row-v">${num(by.r)}</span></div>`:''}</div>`:''}
    ${impRvText(J)?`<p class="grp-n" aria-live="polite">${impRvText(J)}</p>`:''}
    ${ch?`<a class="row solo imp-go" href="#import-choose"><span class="row-t">اختر الكتاب الصح (${num(ch)})<small>لقينا أكثر من كتاب قريب من عنوانه</small></span>${CHEV}</a>`:''}
    ${miss?`<a class="row solo imp-go" href="#import-miss"><span class="row-t">${kutub(miss)} ما لقيناها<small>اطلب نضيفها للكتالوج</small></span>${CHEV}</a>`:''}
    <div class="imp-foot"><a class="btn pri wide" href="#library">روح لمكتبتي</a><button class="btn wide imp-again" id="impX">استورد ملف ثاني</button></div></section>`;
  $('impX').onclick=impStart}
function impChoosePage(){const J=IMP.job;
  $('view').innerHTML=`<section class="scr imp">${topbar({back:1,title:'اختر الكتاب الصح',noProf:1})}
    <p class="imp-in">${J.choice.length?'لكل كتاب من ملفك لقينا كتب قريبة منه. اختر الصح، أو «ولا واحد».':'خلصت. كل الكتب اخترتها.'}</p>
    ${J.choice.slice(0,40).map((x,i)=>`<div class="imp-ch"><div class="imp-ch-q" dir="auto"><b>${esc(x.rec.t)}</b><small>${esc(x.rec.a)}</small></div>
      <div class="imp-ch-c">${x.c.filter(c=>W[c.w]).map(c=>{const w=W[c.w],ed=w.eds[c.l]||edOf(w);return `<button class="imp-pick" data-ch="${i}" data-w="${esc(c.w)}" data-l="${esc(ed.lang)}"><span class="imp-pick-cv">${face(w,ed)}</span><span><b>${esc(ed.t)}</b><small>${esc(aName(w,ed.lang))}</small></span></button>`}).join('')}
      <button class="btn sm imp-none" data-no="${i}">ولا واحد</button></div></div>`).join('')}</section>`;
  const v=$('view'),done=()=>{save();impSave();impChoosePage()};
  v.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{const x=J.choice[+b.dataset.ch],w=W[b.dataset.w];if(!x||!w)return;J.choice.splice(+b.dataset.ch,1);
    const rv0=J.revs.length;impTake(J,x.rec,w,w.eds[b.dataset.l]||edOf(w));done();if(J.revs.length>rv0&&J.phase==='done'){J.phase='reviews';impSave();impRun()}});
  v.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>{const x=J.choice.splice(+b.dataset.no,1)[0];if(x)J.miss.push(x.rec);done()})}
function impMissPage(){const J=IMP.job,miss=J.miss,room=Math.max(0,200-Object.keys(S.custom).length),left=miss.filter(m=>!m.req).length;
  $('view').innerHTML=`<section class="scr imp">${topbar({back:1,title:'ما لقيناها',noProf:1})}
    <p class="imp-in">${kutub(miss.length)}. لما ينضاف أي واحد منها، يحط في مكتبتك بنفس حالته.</p>
    <div class="grp-b imp-miss">${miss.slice(0,100).map((m,i)=>`<div class="row"><span class="row-t" dir="auto">${esc(m.t)}<small dir="auto">${esc(m.a)}</small></span>${m.req?'<span class="imp-req">طلبته</span>':`<button class="btn sm" data-imq="${i}">اطلب الكتاب</button>`}</div>`).join('')}</div>
    ${miss.length>100?`<p class="grp-n">وفيه ${kutub(miss.length-100)} غيرها.</p>`:''}
    <div class="imp-foot">${left?`<button class="btn wide" id="impAllQ">اطلب الكل (${num(Math.min(50,left))})</button>`:''}
    ${room&&miss.length?`<button class="linkb imp-own" id="impAll">أو أضفها لمكتبتك ككتب خاصة (${num(Math.min(room,miss.length))})</button>`:''}</div></section>`;
  const v=$('view');
  v.querySelectorAll('[data-imq]').forEach(b=>b.onclick=()=>impRequest([miss[+b.dataset.imq]]));
  const q=$('impAllQ');if(q)q.onclick=()=>impRequest(miss.filter(m=>!m.req).slice(0,50));
  const all=$('impAll');if(all)all.onclick=()=>{const n=impCustom(miss.slice());if(n){toast(`انضافت ${kutub(n)} لمكتبتك ككتب خاصة`);J.miss=miss.slice(n);impSave();impMissPage()}}}
/* a request is the same as one made by hand (book_requests); asking twice for the same title is skipped */
async function impRequest(list){if(!ACC){toast('سجّل دخول عشان تطلب كتاب');accountSheet('signin');return}if(!needUser(()=>impRequest(list)))return;
  let have=[];try{have=(await SA().myRequests()).map(r=>norm(r.title))}catch(e){}
  let n=0;for(const m of list){if(m.req)continue;if(!have.includes(norm(m.t))){try{await SA().requestBook({title:m.t,author:m.a,isbn:m.isbns[0]||'',note:'من استيراد المكتبة'})}catch(e){toast('ما قدرنا نرسل الطلب، جرّب بعدين');break}}
    m.req=1;n++;have.push(norm(m.t))}
  impSave();if(n)toast(n===1?'وصل طلبك':'وصلت طلباتك');impMissPage()}
/* a book we don't have, kept as the reader's own book (same title + author as one they already have = the same book) */
function impCustom(list){let n=0;const room=200-Object.keys(S.custom).length,key=(t,a)=>norm(t)+'|'+norm(a),by=new Map(Object.entries(S.custom).map(([id,c])=>[key(c.t,c.a),id]));
  for(const m of list){if(n>=room){toast('وصلت لحد الكتب الخاصة (٢٠٠)');break}
    let id=by.get(key(m.t.slice(0,120),m.a.slice(0,80)));
    if(!id){id='u'+(m.isbns[0]||(Date.now().toString(36)+n));if(!S.custom[id])S.custom[id]={t:m.t.slice(0,120),a:m.a.slice(0,80),isbn:m.isbns[0]||'',lang:/[؀-ۿ]/.test(m.t)?'ar':'en'};by.set(key(m.t,m.a),id)}
    if(!L(id).st){const e={ed:S.custom[id].lang};if(m.st)e.st=m.st;if(m.rev)e.rev=m.rev;if(m.notes)e.notes=m.notes;if(m.r)e.r=m.r;if(m.st==='read'&&m.fin&&m.fin<=today())e.fin=m.fin;if(m.own)e.own=1;if(e.st||e.own){S.lib[id]=e;markDirty(id)}}
    n++}
  if(n){build();save()}return n}
