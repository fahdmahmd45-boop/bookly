/* ================= «رفّي» themes: the shelf as a real bookcase (crown, one tile per row, cabinet) =================
   Images in public/shelves/<theme>/, measurements in public/shelves/shelves.json (pixels at the 605 source width; the
   build inlines that file here as SHELVES). Every theme shares the same inside of a row, so books are the same size in all
   six. wood is free and the default; the regional ones come with Pro (checked again in the database). */
/*@SHELVES@*/
const SH_T=[['wood','خشبي'],['najdi','نجدي'],['hijazi','حجازي'],['south','جنوبي'],['north','شمالي'],['east','شرقي']],SH_N=Object.fromEntries(SH_T),SH_PER=10;
let shPrev=null;   /* a Pro theme a non-Pro reader is trying on: shown on their shelf, never saved */
const shOk=t=>t==='wood'||!!(ACC&&PROF&&PROF.is_pro);
function shSaved(){let t;if(ACC)t=PROF&&PROF.shelf_theme;else try{t=localStorage.getItem('bookly-shelf')}catch(e){}return SHELVES.themes[t]&&shOk(t)?t:'wood'}
const shTheme=()=>shPrev||shSaved();
/* spines readers shared with everyone and an admin approved: work id → {u,a}, drawn on every shelf that has the book
   (your own photo still wins). Kept a day in localStorage so the shelf draws them straight away. */
let PUBSP={};try{const c=JSON.parse(localStorage.getItem('bookly-pubsp')||'null');if(c&&Date.now()-c.t<864e5&&c.m)PUBSP=c.m}catch(e){}
const pubAsked=new Set();
async function pubSpines(ws,root){const ids=ws.map(w=>w.id).filter(id=>!pubAsked.has(id));if(!ids.length||!SA()||!SA().sharedSpines)return;ids.forEach(id=>pubAsked.add(id));
  let rows;try{rows=await SA().sharedSpines(ids)}catch(e){ids.forEach(id=>pubAsked.delete(id));return}
  const got=new Map(rows.map(r=>[r.id,{u:r.u,a:+(+r.a).toFixed(3)}])),ch=new Set();
  ids.forEach(id=>{const n=got.get(id),o=PUBSP[id];if(n&&(!o||o.u!==n.u||o.a!==n.a)){PUBSP[id]=n;ch.add(id)}else if(!n&&o){delete PUBSP[id];ch.add(id)}});
  if(!ch.size)return;try{localStorage.setItem('bookly-pubsp',JSON.stringify({t:Date.now(),m:PUBSP}))}catch(e){}
  if(!root||!root.isConnected)return;   /* redraw only the spines that changed, where they stand */
  root.querySelectorAll('.shf-b[data-bk]').forEach(b=>{const id=b.dataset.bk;if(!ch.has(id)||L(id).sp||!W[id])return;
    const t=document.createElement('div');t.innerHTML=spineHTML(W[id],b.classList.contains('lean'),b.classList.contains('fc'));const nb=t.firstElementChild;b.replaceWith(nb);nb.onclick=()=>pullBook(nb);fcDraw(nb)});
  sampleSpines([...ch].filter(id=>!PUBSP[id]&&W[id]).map(id=>W[id]))}

/* a name too long for its plate gets a smaller size (about half its size per letter), down to 11; past that it ends in «…» */
const shNpFs=(T,t)=>{const x=Math.max(11,(T.nameplate.w-24)/(t.length*.5));return x<17.75?`;font-size:calc(var(--s) * ${x.toFixed(2)}px)`:''};
const shName=()=>{const p=ACC&&PROF,n=p&&(p.display_name||p.username);return n?'مكتبة '+n:'مكتبتي'};
/* sizes for a bookcase `w` pixels wide; heights are whole pixels so the pieces meet without a hairline */
function shGeo(t,w){const S=SHELVES,T=S.themes[t],s=w/S.canvasWidth,r=Math.round,bay=S.bayHeight*s,tl=r(T.tileHeight*s);
  return{t,T,w,s,crH:r(T.crownHeight*s),tlH:tl,bay,lastH:r(bay),btH:r(T.bottomHeight*s),il:S.interiorLeft*s,iw:S.interiorWidth*s,
    np:{x:T.nameplate.x*s,y:T.nameplate.y*s,w:T.nameplate.w*s,h:T.nameplate.h*s},mpY:bay+(tl-bay)/2}}
/* months → rows of ten; a month always starts a fresh row. groups: [[label, works]] */
/* A book the reader stood with its cover out takes the room of FC_U spines (it stands turned: .574 of its height, see .shf-b.fc), and a shelf takes FC_MAX of them: a third
   on the same shelf is drawn as a spine (its choice stays). shCut fills shelves of `per` spines' room from a list of
   books: rows of {b: the books, f: which stand cover out, u: the room taken}. */
const FC_U=2.4,FC_MAX=2,shFc=w=>!!(L(w.id).fc&&spineData(w).cv);
function shCut(ws,per){const rows=[];let b=[],f=[],u=0,n=0;const push=()=>{rows.push({b,f,u});b=[];f=[];u=0;n=0};
  ws.forEach(w=>{const want=shFc(w);let fc=want&&n<FC_MAX;if(b.length&&u+(fc?FC_U:1)>per+.3){push();fc=want}b.push(w);f.push(fc);u+=fc?FC_U:1;if(fc)n++});
  if(b.length)push();return rows}
/* the last book of a shelf that is not full leans (never one standing cover out) */
const shLean=(r,j,per)=>j===r.b.length-1&&r.b.length>1&&r.u<=per-1&&!r.f[j];
/* ---------- a book standing with its cover out ----------
   Drawn, not a tilted picture: the book is turned 35° towards you and seen from a little above its top, the way the
   case's own shelves are. From the hinge (its near, upright edge) the cover goes back to one side and the spine's
   edge to the other; between them you see the top of its pages. Light comes from the hinge's side; it throws a shadow
   on the shelf. Sizes are in its height h: a cover is .667 wide, the book .15 thick, the eye 2.8 away and .1 above its
   top. It takes FC.w of its height along the shelf. Drawn from (0,0) down to h; the hinge is near the right for an
   Arabic book, near the left for an English one. img may be missing: the cover is then its colour.
   One drawing for the shelf on the site (fcDraw, on a canvas in the book's button) and the shared picture (bookRow in
   client/share.js gets it as window.BooklyFace). */
const FC={w:.565,sv:.0824,cw:.667,th:.15,p:2.8,sin:.5736,cos:.8192,eye:-.1},FC_H=300,FC_PX=.14,FC_PY=.07,FC_CW=Math.round(FC_H*FC.w*(1+2*FC_PX)),FC_CH=Math.round(FC_H*(1+2*FC_PY));
function faceOut(ctx,img,h,col,en){const W=h*FC.w,hinge=en?h*FC.sv:W-h*FC.sv,dir=en?1:-1,P=h*FC.p,y0=h*FC.eye;col=col||'#5b4a3a';
  /* a point X to the side of the hinge and z behind it: where it is drawn, its top and its height */
  const pt=(X,z)=>{const sc=P/(P+z);return{x:hinge+X*sc,top:y0*(1-sc),hh:h*sc}},cov=u=>pt(dir*u*FC.cos,u*FC.sin),spn=v=>pt(-dir*v*FC.sin,v*FC.cos);
  const cw=h*FC.cw,th=h*FC.th,A={x:hinge,top:0,hh:h},B=cov(cw),D=spn(th),C=pt(dir*(cw*FC.cos-th*FC.sin),cw*FC.sin+th*FC.cos),bot=p=>p.top+p.hh;
  const path=(ps,f)=>{ctx.beginPath();ps.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(f){ctx.fillStyle=f;ctx.fill()}};
  const side=(a,b)=>[[a.x,a.top],[b.x,b.top],[b.x,bot(b)],[a.x,bot(a)]],lin=(x0,y0_,x1,y1,stops)=>{const g=ctx.createLinearGradient(x0,y0_,x1,y1);stops.forEach(([o,c])=>g.addColorStop(o,c));return g};
  /* its shadow on the shelf: the shape it stands on, thrown back and to the cover's side */
  ctx.save();ctx.shadowColor='rgba(0,0,0,.75)';ctx.shadowBlur=h*.05;ctx.shadowOffsetX=dir*h*.03;ctx.shadowOffsetY=-h*.008;path([[A.x,bot(A)],[B.x,bot(B)],[C.x,bot(C)],[D.x,bot(D)]],'rgba(0,0,0,.55)');ctx.restore();
  /* the top of the pages */
  path([[A.x,A.top],[B.x,B.top],[C.x,C.top],[D.x,D.top]],'#efe7d6');ctx.save();ctx.clip();
  ctx.fillStyle=lin(A.x,0,C.x,0,[[0,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.22)']]);ctx.fillRect(Math.min(B.x,D.x),Math.min(B.top,C.top)-1,Math.abs(D.x-B.x),h*.1);
  ctx.strokeStyle='rgba(60,40,20,.22)';ctx.lineWidth=Math.max(.35,h*.003);for(let i=1;i<6;i++){const t=i/6;ctx.beginPath();ctx.moveTo(A.x+(D.x-A.x)*t,A.top+(D.top-A.top)*t);ctx.lineTo(B.x+(C.x-B.x)*t,B.top+(C.top-B.top)*t);ctx.stroke()}ctx.restore();
  /* the spine's edge: rounded by its light, with the two gilt lines the other spines carry */
  path(side(A,D),col);ctx.save();ctx.clip();ctx.fillStyle=lin(A.x,0,D.x,0,[[0,'rgba(255,255,255,.34)'],[.25,'rgba(255,255,255,.1)'],[.6,'rgba(0,0,0,.28)'],[1,'rgba(0,0,0,.62)']]);ctx.fillRect(Math.min(A.x,D.x),-h*.05,Math.abs(D.x-A.x),h*1.1);
  ctx.strokeStyle='rgba(240,205,140,.6)';ctx.lineWidth=Math.max(.5,h*.007);[.085,.115,.885,.915].forEach(t=>{ctx.beginPath();ctx.moveTo(A.x,A.top+A.hh*t);ctx.lineTo(D.x,D.top+D.hh*t);ctx.stroke()});ctx.restore();
  /* the cover: its picture cropped to a cover's shape and laid on in upright strips, each as tall as it looks from there */
  path(side(A,B),col);
  if(img&&img.width){const k=Math.max(cw/img.width,h/img.height),sw=cw/k,sH=h/k,sx0=(img.width-sw)/2,sy0=(img.height-sH)/2,N=Math.max(48,Math.ceil(cw*2));
    for(let i=0;i<N;i++){const a=cov(cw*i/N),b=cov(cw*(i+1)/N);   /* strip i counts from the hinge: the picture's right edge for an Arabic book */
      ctx.drawImage(img,en?sx0+sw*i/N:sx0+sw*(N-1-i)/N,sy0,sw/N,sH,Math.min(a.x,b.x)-.3,a.top,Math.abs(b.x-a.x)+.6,a.hh)}}
  /* the light on it: the groove beside the hinge, a shine after it, the far edge in shade; brighter above than below */
  ctx.save();path(side(A,B));ctx.clip();const x0=Math.min(A.x,B.x),xw=Math.abs(B.x-A.x);
  ctx.fillStyle=lin(A.x,0,B.x,0,[[0,'rgba(0,0,0,.45)'],[.022,'rgba(0,0,0,.12)'],[.045,'rgba(255,255,255,.3)'],[.12,'rgba(255,255,255,.06)'],[.42,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.36)']]);ctx.fillRect(x0,-h*.05,xw,h*1.1);
  ctx.fillStyle=lin(0,0,0,h,[[0,'rgba(255,255,255,.1)'],[.5,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.16)']]);ctx.fillRect(x0,-h*.05,xw,h*1.1);ctx.restore();
  /* the board's edge catching the light along the top, and a fine dark line round the cover */
  ctx.lineWidth=Math.max(.4,h*.004);ctx.strokeStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.moveTo(A.x,A.top);ctx.lineTo(B.x,B.top);ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.4)';ctx.beginPath();ctx.moveTo(B.x,B.top);ctx.lineTo(B.x,bot(B));ctx.lineTo(A.x,bot(A));ctx.stroke()}
faceOut.w=FC.w;window.BooklyFace=faceOut;
/* the site's shelf: draw every cover-out book under `root` on its canvas (its picture is kept once loaded, so drawing
   the shelf again doesn't blink) */
const FC_IM=new Map();
function fcDraw(root){(root.matches&&root.matches('canvas.fc-cv')?[root]:[...root.querySelectorAll('canvas.fc-cv')]).forEach(c=>{const u=c.dataset.cv,
  go=im=>{const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.translate(FC_H*FC.w*FC_PX,FC_H*FC_PY);
    faceOut(x,im,FC_H,getComputedStyle(c.parentNode).getPropertyValue('--c').trim(),!!c.dataset.en)};
  if(FC_IM.has(u)){go(FC_IM.get(u));return}go(null);const im=new Image();im.decoding='async';im.onload=()=>{FC_IM.set(u,im);if(c.isConnected)go(im)};im.onerror=()=>FC_IM.set(u,null);im.src=u})}
function shRows(groups,per){const rows=[];groups.forEach(([label,ws])=>{const cs=shCut(ws,per);cs.forEach((c,i)=>rows.push({...c,end:i===cs.length-1,label,n:ws.length}))});return rows}
const shPlateT=r=>r.label+' · '+kutub(r.n);
/* The picture's «بالشهور»: months share a shelf while they fit, each going on whole, and the plate names the span
   («أكتوبر – ديسمبر ٢٠٢٦»). A shelf a month used to leave near-empty shelves and most of a year out of the picture for
   a reader with a few books a month. A month longer than a shelf, and the books with no date, keep shelves of their own. */
function shPack(groups,per){const rows=[];let cur=null;
  const span=ks=>{const a=ks[ks.length-1],b=ks[0];return a===b?monthLabel(a):a.slice(0,4)===b.slice(0,4)?MONTHS[+a.slice(5)-1]+' – '+monthLabel(b):monthLabel(a)+' – '+monthLabel(b)};
  groups.forEach(([k,ws])=>{
    const cs=shCut(ws,per);
    if(!k||cs.length>1){cur=null;cs.forEach((c,i)=>rows.push({...c,end:i===cs.length-1,label:monthLabel(k),n:ws.length}));return}
    const both=cur&&shCut(cur.b.concat(ws),per);
    if(both&&both.length===1){Object.assign(cur,both[0]);cur.ks.push(k)}else rows.push(cur={...cs[0],end:true,ks:[k]});
    cur.label=span(cur.ks);cur.n=cur.b.length});
  return rows}
const shPlateCSS=T=>{const m=T.monthPlate;return`background:${m.background};color:${m.color}${m.border?';border:1px solid '+m.border:''}`};
const shF=x=>+x.toFixed(1);
/* a shelf picture's link, with the pictures' version: the service worker keeps versioned files on the phone */
const shSrc=(t,p)=>`/shelves/${t}/${p}.webp?v=${(window.BOOKLY_V||{}).shelves||1}`;
/* opened with no network before the pictures were ever saved: draw the shelf again once the network is back */
addEventListener('online',()=>{if(route.cur==='library'&&ltab==='shelf'&&[...document.querySelectorAll('.tsh img')].some(i=>i.complete&&!i.naturalWidth))render(true)});
function shVars(g){return`--bw:${g.w}px;--s:${g.s.toFixed(4)};--crh:${g.crH}px;--tlh:${g.tlH}px;--lsh:${g.lastH}px;--bth:${g.btH}px;--il:${shF(g.il)}px;--iw:${shF(g.iw)}px;--rh:${shF(g.bay)}px;--pb:${shF(g.tlH-g.bay-2)}px;--mpy:${shF(g.mpY)}px;--npx:${shF(g.np.x)}px;--npy:${shF(g.np.y)}px;--npw:${shF(g.np.w)}px;--nph:${shF(g.np.h)}px;--tile:url(${shSrc(g.t,'tile')})`}
/* as wide as the content, at most 460, centred */
const shW=el=>Math.max(200,Math.min(460,Math.floor((el&&el.clientWidth)||358)));
function shCase(groups,t,w){const g=shGeo(t,w),T=g.T,rows=shRows(groups,SH_PER),mp=shPlateCSS(T);if(!rows.length)rows.push({b:[],f:[],u:0,end:0});
  const last=rows[rows.length-1],plate=(r,c)=>`<span class="tsh-mp${c||''}" style="${mp}">${esc(shPlateT(r))}</span>`;
  return`<div class="shf tsh" data-th="${t}" style="${shVars(g)}">
    <div class="tsh-cr"><img src="${shSrc(t,'crown')}" width="605" height="${T.crownHeight}" alt="" decoding="async"><span class="tsh-np" dir="auto" style="color:${T.nameplate.color}${shNpFs(T,shName())}">${esc(shName())}</span></div>
    ${rows.map(r=>`<div class="tsh-r${r===last?' last':''}"><div class="shf-row">${r.b.map((w,j)=>spineHTML(w,shLean(r,j,SH_PER),r.f[j])).join('')}${r.b.length?'':'<span class="shf-empty">رفّك ينتظر أول كتاب</span>'}</div>${r.end&&r!==last&&r.label?plate(r):''}</div>`).join('')}
    <div class="tsh-bt"><img src="${shSrc(t,'bottom')}" width="605" height="${T.bottomHeight}" alt="" loading="lazy" decoding="async">${last.end&&last.label?plate(last,' bt'):''}</div></div>`}
/* the page can change width (rotating an iPad, the side panel): keep every size whole-pixel for the new width */
let shRO=null;
function shWatch(lb){if(!window.ResizeObserver)return;if(shRO)shRO.disconnect();let lw=lb.clientWidth;
  shRO=new ResizeObserver(()=>{if(!lb.isConnected){shRO.disconnect();return}if(lb.clientWidth===lw)return;lw=lb.clientWidth;
    lb.querySelectorAll('.tsh').forEach(el=>{el.style.cssText=shVars(shGeo(el.dataset.th,shW(lb)))})});shRO.observe(lb)}

/* «ثيمة الرف: …» → the picker: six themes, try any on your shelf */
const BRUSH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 14.5 4 20"/><path d="M14 4.5c2-1.5 4.6-1 5.5 1s-.5 4-3 6l-4 3.5-3-3z"/></svg>';
function shPick(){let sel=shTheme();
  openSheet(shHead('ثيمة رفّك')+`<p class="th-sub">تقدر تعاين أي ثيمة على رفك</p>
    <div class="th-g" role="radiogroup" aria-label="ثيمة رفّك">${SH_T.map(([k,n])=>`<button type="button" class="th-o" role="radio" data-th="${k}" aria-checked="${k===sel}"><span class="th-im"><img src="${shSrc(k,'thumb')}" alt="" decoding="async"></span><span>${n}</span><i class="th-bd${k==='wood'?'':' pro'}">${k==='wood'?'مجاني':'برو'}</i></button>`).join('')}</div>
    <button class="btn pri wide" id="thOk">طبّق على رفّي</button><p class="auth-msg" id="thMsg" role="alert"></p>`);
  const g=$('sheetIn').querySelector('.th-g');
  g.onclick=e=>{const b=e.target.closest('[data-th]');if(!b)return;sel=b.dataset.th;g.querySelectorAll('[data-th]').forEach(x=>x.setAttribute('aria-checked',x===b))};
  $('thOk').onclick=async()=>{const ok=$('thOk');
    if(!shOk(sel)){shPrev=sel;closeSheet();render(true);return}   /* not Pro: try it on, nothing saved */
    shPrev=null;if(sel===shSaved()){closeSheet();render(true);return}
    if(!ACC){try{localStorage.setItem('bookly-shelf',sel)}catch(e){}closeSheet();render(true);return}
    ok.disabled=true;try{PROF=await SA().updateProfile({shelf_theme:sel});profCache.set(PROF);closeSheet();render(true)}
    catch(e){ok.disabled=false;$('thMsg').textContent='ما قدرنا نحفظ الثيمة. تأكد من النت وجرّب مرة ثانية.'}}}
/* the card over the tab bar while a non-Pro reader tries a regional theme */
const shPreviewHTML=()=>shPrev&&!shOk(shPrev)?`<div class="tsh-pv" role="status"><div><b>معاينة: الثيمة ${SH_N[shPrev]}</b><span>ثيمات المناطق مع برو</span></div><a class="btn acc" href="#settings-pro">اشترك في برو</a></div>`:'';

/* ---------- «شارك مكتبتك»: the shelf as a story or post picture (drawn by client/share.js) ---------- */
const SH_KEEP={story:3,post:2};   /* rows that fit the picture; the newest books first */
/* the title's verb for many / one / two books */
const SH_TITLE={read:['قرأتها','قرأته','قرأتهم'],reading:['أقرأها الحين','أقرأه الحين','أقرأهم الحين'],want:['أبي أقرأها','أبي أقرأه','أبي أقرأهم'],fav:['في المفضّلة','في المفضّلة','في المفضّلة'],own:['في مكتبتي الورقية','في مكتبتي الورقية','في مكتبتي الورقية']};
const SH_TITLE0={read:'كتب قرأتها',reading:'كتب أقرأها الحين',want:'كتب أبي أقرأها',fav:'كتبي المفضّلة',own:'مكتبتي الورقية'};
const plusN=n=>'+'+num(n)+(n>=3&&n<=10?' كتب':' كتاب');
/* the period line: «ديسمبر ٢٠٢٦», «نوفمبر وديسمبر ٢٠٢٦», «٢٠٢٦», «من ٢٠٢٤ إلى ٢٠٢٦» */
function shPeriodT(per,keys){const ds=keys.filter(Boolean).sort();if(!ds.length)return'';
  const y=k=>num(+k.slice(0,4)),m=k=>MONTHS[+k.slice(5)-1];
  if(per==='month')return m(ds[0])+' '+y(ds[0]);
  if(per==='year')return ds.length===1?m(ds[0])+' '+y(ds[0]):ds.length===2?m(ds[0])+' و'+m(ds[1])+' '+y(ds[1]):y(ds[0]);
  const y0=ds[0].slice(0,4),y1=ds[ds.length-1].slice(0,4);return y0===y1?num(+y0):'من '+num(+y0)+' إلى '+num(+y1)}
function libCard(st){const ent=Object.entries(S.lib).filter(([w])=>W[w]),own=st.shelf==='own',now=new Date(),ym=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  /* the paper library is one group: its dates are when you added the book, not when you read it */
  let groups=own?[['',libGroups(ent,'own').flatMap(g=>g[1])]].filter(g=>g[1].length):libGroups(ent,st.shelf);
  if(!own&&st.period==='month')groups=groups.filter(g=>g[0]===ym);else if(!own&&st.period==='year')groups=groups.filter(g=>g[0].slice(0,4)===(st.year||ym.slice(0,4)));
  /* st.arr: 'months' keeps the months apart, with their plates (shPack); anything else fills the case book after book, like the shelf on the site */
  const keys=groups.map(g=>g[0]),flow=!own&&st.arr!=='months';if(flow)groups=[['',groups.flatMap(g=>g[1])]].filter(g=>g[1].length);
  const n=groups.reduce((a,g)=>a+g[1].length,0),p=ACC&&PROF||{},name=(p.display_name||p.username||'').trim();
  /* rows that fit, newest first; anything left over is counted on the last plate */
  const all=flow||own?shRows(groups.map(([k,ws])=>[monthLabel(k),ws]),SH_PER):shPack(groups,SH_PER),keep=all.slice(0,SH_KEEP[st.size]),shown=keep.reduce((a,r)=>a+r.b.length,0);
  const rows=keep.map((r,i)=>{const last=i===keep.length-1,more=last&&n>shown;
    return{books:r.b.map((w,j)=>({...spineData(w),lean:shLean(r,j,SH_PER),fc:r.f[j]?shareCover(w.id,edOf(w))||spineData(w).cv:''})),
      plate:more?(st.on.count?plusN(n-shown):null):flow?null:own?(last&&st.on.count?kutub(n):null):r.end||last?(st.on.count?shPlateT(r):r.label):null}});
  const per=!own&&st.on.period?shPeriodT(st.period,keys):'';
  const cnt=st.on.count,tt=SH_TITLE[st.shelf];
  const title=cnt?(n===1?'كتاب واحد '+tt[1]:kutub(n)+' '+(n===2?tt[2]:tt[0])):SH_TITLE0[st.shelf];
  /* the story shows the count on its own, big, from 3 books up: «٢٢» over «كتاب قرأتها»; otherwise the whole title */
  const big=cnt&&n>2?num(n):'',label=big?kutub(n).replace(/^\S+\s/,'')+' '+tt[0]:title;
  /* «أفضل ٣»: your highest-rated books in the picture, the newest finish first among equals */
  const tops=groups.flatMap(g=>g[1]).map(w=>({w,l:L(w.id)})).filter(x=>x.l.r>0).sort((a,b)=>b.l.r-a.l.r||String(b.l.fin||'').localeCompare(String(a.l.fin||''))).slice(0,3)
    .map(({w,l})=>{const ed=edOf(w);return{t:ed.t,img:shareCover(w.id,ed),r:+l.r}});
  const g=shGeo(shTheme(),358);
  return{theme:g.t,geo:g,plate:g.T.monthPlate,nameplate:{color:g.T.nameplate.color,text:st.on.name&&name?'مكتبة '+name:'مكتبتي'},rows,title,big,label,tops,
    sub:[st.on.name?name:'',per].filter(Boolean).join(' · '),period:per,name:st.on.name?name:'',username:st.on.name?(p.username||''):'',
    avatar:st.on.name?(p.avatar_url||null):null,initial:((name||'?')[0]||'?').toUpperCase(),host:location.host,
    link:(st.shelf==='read'||st.shelf==='want')&&p.username&&!p.is_private?location.origin+'/#shelf-'+st.shelf+'-'+p.username:null,
    own,months:new Set(keys.filter(Boolean)).size,rtl:document.documentElement.dir!=='ltr',slug:'library-'+st.shelf}}
/* yr: the year on show on the shelf (shYear), so the picture starts from what the reader is looking at */
async function libShare(yr){const p=ACC&&PROF||{},now=new Date(),cur=String(now.getFullYear()),y=yr&&/^\d{4}$/.test(yr.y)?yr.y:cur;
  const opts={shelves:SIDE_F,shelf:lfilter,size:'story',period:yr&&yr.y==='all'?'all':'year',year:y,arr:'flow',
    periods:[...(y===cur?[['month','الشهر الحالي']]:[]),['year',num(+y)],['all','كل المكتبة']],
    arrs:[['flow','ورا بعض'],['months','بالشهور']],
    fields:[['name','اسمك',!!(p.display_name||p.username)],['count','عدد الكتب',true],['period','الفترة',true]].filter(f=>f[2]),
    make:libCard};
  try{await loadShare();await window.BooklyShare.openLib(opts,{openSheet,shHead,toast,closeSheet})}catch(e){toast('ما قدرنا نفتح المشاركة، جرّب مرة ثانية')}}
