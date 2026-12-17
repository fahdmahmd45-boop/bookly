/* ---------- profile cover (DESIGN_SYSTEM §4D) ----------
   A cover is either up to 8 covers of books the reader has read (kept as book ids) or a photo from their device.
   The photo is resized here (≤1600px), then checked and re-encoded on the server (/api/profile-cover: JPEG/PNG/WebP
   by their bytes, WebP out, no EXIF/GPS) into the reader's own folder. Its position is saved as {x, y, z}, not as a
   cropped copy, so it can be moved again later. profiles_guard re-checks all of it in the database. */
const CV_BOOK='<svg viewBox="0 0 24 24"><path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11"/></svg>';
const CV_UP='<svg viewBox="0 0 24 24"><path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';
const CV_MOVE='<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';
const CV_MAX=8;
/* the cover of a profile, from the reader's own row (cover_*) or from get_profile (cover) */
const cvOf=p=>!p?null:p.cover!==undefined?p.cover:p.cover_kind?{kind:p.cover_kind,books:p.cover_books||[],url:p.cover_url,pos:p.cover_pos}:null;
const cvPos=c=>{const q=c&&c.pos||{};const n=(v,lo,hi,d)=>Number.isFinite(+v)?Math.min(hi,Math.max(lo,+v)):d;return {x:n(q.x,0,100,50),y:n(q.y,0,100,50),z:n(q.z,1,3,1)}};
const cvImg=(url,q,id)=>`<img class="ph-photo"${id?` id="${id}"`:''} src="${esc(url)}" alt="" style="--x:${q.x}%;--y:${q.y}%;--z:${q.z}" referrerpolicy="no-referrer" decoding="async" draggable="false">`;
function coverHTML(p,own){const c=cvOf(p);let inner='';
  if(c&&c.kind==='books'){const ws=(c.books||[]).map(id=>W[id]).filter(w=>w&&!w.custom).slice(0,CV_MAX);if(ws.length)inner=`<div class="ph-books">${ws.map(w=>`<span class="ph-bk">${face(w)}</span>`).join('')}</div>`}
  else if(c&&c.kind==='photo'&&c.url)inner=cvImg(c.url,cvPos(c));
  const none=!inner;/* no cover yet: a slim strip, not an empty box */
  if(none&&own)inner=`<button type="button" class="ph-add" id="cvAdd">${CAM}<span>أضف غلاف</span></button>`;
  return `<div class="ph-cv${none?' none':''}">${inner}${own&&c?`<button type="button" class="ph-cam" id="cvBtn" aria-label="غلاف الصفحة">${CAM}</button>`:''}</div>`}
/* the profile head: cover, avatar over its edge, the main button, then name and username on the page background */
function profHead(p,o){o=o||{};const name=p.display_name||p.username;
  return `<div class="ph">${coverHTML(p,o.own)}
    <div class="ph-row"><span class="ph-av">${o.av||`<button type="button" class="ph-avb" aria-label="صورة الحساب">${avatarHTML(p,'xl')}</button>`}</span><div class="ph-act">${o.act||''}</div></div>
    <div class="ph-n"><h1>${proMark(p)}<bdi>${esc(name)}</bdi></h1><span class="ph-un">${p.is_private?LOCK:''}<bdi dir="ltr">@${esc(p.username)}</bdi></span>${o.tag||''}</div></div>`}
function coverWire(after){const a=$('cvAdd'),b=$('cvBtn');if(a)a.onclick=()=>coverSheet(after);if(b)b.onclick=()=>coverSheet(after)}

function coverSheet(after){const c=cvOf(PROF);
  openSheet(shHead('غلاف الصفحة')+`<div class="grp-b"><button class="row" id="cvBooks"><span class="row-i">${CV_BOOK}</span><span class="row-t">من كتب قرأتها<small>اختر لين ٨ أغلفة تصف جنب بعض</small></span>${CHEV}</button>
    <button class="row" id="cvPhoto"><span class="row-i">${CV_UP}</span><span class="row-t">صورة من جهازك</span></button></div>
    ${c?`<div class="grp-b cv-more">${c.kind==='photo'?`<button class="row" id="cvMove"><span class="row-i">${CV_MOVE}</span><span class="row-t">حرّك وكبّر<small>للصورة من جهازك بس</small></span></button>`:''}
    <button class="row danger" id="cvDel"><span class="row-i">${TRASH}</span><span class="row-t">شيل الغلاف</span></button></div>`:''}`);
  $('cvBooks').onclick=()=>{closeSheet();coverPick.sel=null;location.hash='#cover'};
  $('cvPhoto').onclick=()=>{closeSheet();coverPickPhoto(after)};
  const mv=$('cvMove');if(mv)mv.onclick=()=>{closeSheet();coverEdit(c.url,cvPos(c),after)};
  const del=$('cvDel');if(del)del.onclick=async()=>{closeSheet();if(await coverSave({cover_kind:null,cover_books:null,cover_url:null,cover_pos:null}))toast('شلنا الغلاف');after&&after()}}

async function coverSave(patch){try{PROF=await SA().updateProfile(patch);profCache.set(PROF);if(PROF.username)delete UCACHE[PROF.username];mePage.at=0;return true}
  catch(e){toast(/invalid_cover/.test(e&&e.message||'')?'ما قدرنا نحفظ هذا الغلاف':'ما قدرنا نحفظ الغلاف، جرّب مرة ثانية');return false}}

/* #cover: pick covers from «قرأتها»; tapping numbers them in order, tapping again removes */
function coverPick(){const v=$('view');if(!ACC||!PROF){location.replace('#me');return}
  const read=WORKS.filter(w=>!w.custom&&L(w.id).st==='read').sort((a,b)=>String(L(b.id).fin||'').localeCompare(String(L(a.id).fin||'')));
  if(coverPick.sel==null){const c=cvOf(PROF);coverPick.sel=c&&c.kind==='books'?(c.books||[]).filter(id=>W[id]):[]}
  const sel=coverPick.sel;
  if(!read.length){v.innerHTML=`<section class="scr cvp">${topbar({back:1,title:'أغلفة من كتب قرأتها',noProf:1})}
      <div class="empty cv-empty">${CV_BOOK}<b>ما عندك كتب في «قرأتها»</b><span>لما تسجّل كتب قرأتها تقدر تحط أغلفتها هنا. لين ذاك ارفع صورة من جهازك.</span>
      <button class="btn sm" id="cvUp">${CV_UP}صورة من جهازك</button></div></section>`;
    $('cvUp').onclick=()=>coverPickPhoto(()=>{location.hash='#me'});return}
  v.innerHTML=`<section class="scr cvp">${topbar({back:1,title:'أغلفة من كتب قرأتها',noProf:1})}
    <div class="cvp-h"><span>رتّبها بالضغط. الأول يطلع أول.</span><span>${num(sel.length)} من ${num(CV_MAX)}</span></div>
    <div class="cvp-g">${read.map(w=>{const i=sel.indexOf(w.id);return `<button type="button" class="cvp-b${i>=0?' on':''}" data-cv="${esc(w.id)}" aria-pressed="${i>=0}" aria-label="${esc(edOf(w).t)}">${face(w)}<i>${i>=0?num(i+1):''}</i></button>`}).join('')}</div>
    <div class="cvp-foot"><button class="btn pri wide" id="cvUse" ${sel.length?'':'disabled'}>استخدمها غلاف (${num(sel.length)})</button></div></section>`;
  v.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>{const id=b.dataset.cv,i=sel.indexOf(id);if(i>=0)sel.splice(i,1);else if(sel.length<CV_MAX)sel.push(id);else{toast('لين ٨ أغلفة');return}render(true)});
  $('cvUse').onclick=async()=>{if(!sel.length)return;if(await coverSave({cover_kind:'books',cover_books:sel.slice(0,CV_MAX),cover_url:null,cover_pos:null})){coverPick.sel=null;toast('تحدّث غلافك');location.hash='#me'}}}

/* a photo: checked and shrunk here, then re-encoded on the server, then placed by the reader */
function coverPickPhoto(after){const i=document.createElement('input');i.type='file';i.accept='image/jpeg,image/png,image/webp';i.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(i);
  i.onchange=async()=>{const f=i.files&&i.files[0];i.remove();if(!f)return;
    if(f.size>8*1024*1024){toast('الصورة أكبر من ٨ ميقا');return}
    const h=new Uint8Array(await f.slice(0,12).arrayBuffer());
    const ok=(h[0]===0xff&&h[1]===0xd8&&h[2]===0xff)||(h[0]===0x89&&h[1]===0x50&&h[2]===0x4e&&h[3]===0x47)||(h[0]===0x52&&h[1]===0x49&&h[2]===0x46&&h[3]===0x46&&h[8]===0x57&&h[9]===0x45&&h[10]===0x42&&h[11]===0x50);
    if(!ok){toast('اختر صورة JPG أو PNG أو WebP');return}
    toast('نجهّز الصورة…');let blob;
    try{blob=await coverShrink(f)}catch(e){toast('ما قدرنا نقرأ الصورة، جرّب صورة ثانية');return}
    let url;try{const tk=await SA().token();const r=await fetch('/api/profile-cover',{method:'POST',headers:{'content-type':blob.type||'image/jpeg',authorization:'Bearer '+tk},body:blob});
      const j=await r.json().catch(()=>({}));if(!r.ok||!j.url)throw j.error||r.status;url=j.url}
    catch(e){toast(e==='type'?'هذي مو صورة نقدر نستخدمها':e==='too_big'?'الصورة كبيرة زيادة':'ما قدرنا نرفع الصورة، جرّب مرة ثانية');return}
    coverEdit(url,{x:50,y:50,z:1},after,true)};
  i.click()}
function coverShrink(file){return createImageBitmap(file,{imageOrientation:'from-image'}).then(bm=>{const s=Math.min(1,1600/bm.width),c=document.createElement('canvas');
  c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);bm.close&&bm.close();
  return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('img')),'image/jpeg',.9))})}

/* reposition: full screen, drag (or two fingers) to move, slider (or pinch) to zoom; «حفظ» stores {x,y,z} */
function coverEdit(url,q,after,fresh){q={...q};const d=document.createElement('div');d.className='cvx';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','حرّك وكبّر');
  d.innerHTML=`<div class="cvx-top"><button type="button" class="cvx-b" id="cvxNo">إلغاء</button><b>حرّك وكبّر</b><button type="button" class="cvx-b ok" id="cvxOk">حفظ</button></div>
    <div class="cvx-frame" id="cvxF">${cvImg(url,q,'cvxImg')}</div>
    <label class="cvx-z"><span>صغّر</span><input type="range" id="cvxZ" min="1" max="3" step="0.01" value="${q.z}" aria-label="التكبير"><span>كبّر</span></label>`;
  document.body.appendChild(d);document.documentElement.classList.add('sb-lock');
  const img=$('cvxImg'),fr=$('cvxF'),z=$('cvxZ'),paint=()=>{img.style.setProperty('--x',q.x+'%');img.style.setProperty('--y',q.y+'%');img.style.setProperty('--z',q.z)};
  const pts=new Map();let last=null,dist0=0,z0=1;
  fr.addEventListener('pointerdown',e=>{fr.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const[a,b]=[...pts.values()];dist0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=q.z}last=[e.clientX,e.clientY]});
  fr.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){const[a,b]=[...pts.values()];q.z=Math.min(3,Math.max(1,z0*Math.hypot(a[0]-b[0],a[1]-b[1])/(dist0||1)));z.value=q.z;paint();return}
    const r=fr.getBoundingClientRect(),dx=e.clientX-last[0],dy=e.clientY-last[1];last=[e.clientX,e.clientY];
    q.x=Math.min(100,Math.max(0,q.x-dx/r.width*100/q.z*1.6));q.y=Math.min(100,Math.max(0,q.y-dy/r.height*100/q.z*1.6));paint()});
  const up=e=>{pts.delete(e.pointerId);last=pts.size?[...pts.values()][0]:null};fr.addEventListener('pointerup',up);fr.addEventListener('pointercancel',up);
  z.oninput=()=>{q.z=+z.value;paint()};
  const close=()=>{d.remove();document.documentElement.classList.remove('sb-lock')};
  $('cvxNo').onclick=()=>{close();if(fresh)toast('ما حفظنا الصورة')};
  $('cvxOk').onclick=async()=>{const pos={x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10,z:Math.round(q.z*100)/100};
    if(await coverSave({cover_kind:'photo',cover_url:url,cover_pos:pos,cover_books:null})){close();toast('تحدّث غلافك');after&&after()}}}
