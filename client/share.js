/* ================= SHARE CARD: a reader's review as a 1080×1920 story picture =================
   Loaded on demand. Draws on a canvas at the design's 540×960 size, ×2.
   Four looks (light, dark, ticket, quote); the reader picks what shows. Cover, title, author, stars,
   review text and the Booksle mark always show. Fonts: Thmanyah Sans regular only. */
(()=>{
const W=540,H=960,X=2;
const APP='Booksle';/* the app's name on every card: change it here if the name changes */
const MORE='…التقييم كامل في '+APP;
const C={bg:'#f7f6f2',page:'#e9e7e2',card:'#ffffff',ink:'#141414',mut:'#6f6c66',line:'#e7e4dd',soft:'#efede7',acc:'#cc3d1c',acc2:'#fff0ec',star:'#f5a524'};
let FONT='Tahoma, sans-serif';
const f=s=>`400 ${s}px ${FONT}`;

/* ---------- drawing helpers ---------- */
function rr(ctx,x,y,w,h,r){const [a,b,c,d]=Array.isArray(r)?r:[r,r,r,r];ctx.beginPath();ctx.moveTo(x+a,y);ctx.lineTo(x+w-b,y);ctx.quadraticCurveTo(x+w,y,x+w,y+b);ctx.lineTo(x+w,y+h-c);ctx.quadraticCurveTo(x+w,y+h,x+w-c,y+h);ctx.lineTo(x+d,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-d);ctx.lineTo(x,y+a);ctx.quadraticCurveTo(x,y,x+a,y);ctx.closePath()}
function measure(ctx,s,size){ctx.font=f(size);return ctx.measureText(s).width}
/* split into lines that fit maxW; words first, long words by letters */
function wrap(ctx,text,size,maxW){ctx.font=f(size);const out=[];
  for(const para of String(text||'').split(/\n+/)){const words=para.split(/\s+/).filter(Boolean);let line='';
    for(let w of words){const tryL=line?line+' '+w:w;if(ctx.measureText(tryL).width<=maxW){line=tryL;continue}
      if(line)out.push(line);
      while(ctx.measureText(w).width>maxW){let k=w.length;while(k>1&&ctx.measureText(w.slice(0,k)).width>maxW)k--;out.push(w.slice(0,k));w=w.slice(k)}
      line=w}
    if(line)out.push(line)}
  return out}
function clip(ctx,lines,max,size,maxW){if(lines.length<=max)return lines;const keep=lines.slice(0,max);ctx.font=f(size);let last=keep[max-1];
  while(last&&ctx.measureText(last+'…').width>maxW)last=last.replace(/\s*\S+$/,'')||last.slice(0,-1);keep[max-1]=(last||'')+'…';return keep}
/* the biggest size from `sizes` whose wrapped text fits in maxH; at the smallest, cut with … */
/* maxLines keeps a long review readable on a phone: the card is a taste of it, not the whole text */
function fit(ctx,text,sizes,lh,maxW,maxH,maxLines){maxLines=maxLines||99;for(const s of sizes){const ls=wrap(ctx,text,s,maxW);if(ls.length<=maxLines&&ls.length*s*lh<=maxH)return{size:s,lines:ls,h:ls.length*s*lh}}
  const s=sizes[sizes.length-1],n=Math.max(2,Math.min(maxLines,Math.floor(maxH/(s*lh))));const ls=wrap(ctx,text,s,maxW).slice(0,n-1);ls.push({t:MORE,more:1});return{size:s,lines:ls,h:ls.length*s*lh}}
function lines(ctx,ls,size,lh,x,y,{color=C.ink,align='right',dir='rtl',more=C.mut}={}){ctx.font=f(size);ctx.textAlign=align;ctx.direction=dir;ctx.textBaseline='middle';
  ls.forEach((l,i)=>{const m=l&&l.more;ctx.fillStyle=m?more:color;ctx.font=f(m?Math.round(size*.82):size);ctx.fillText(m?l.t:l,x,y+i*size*lh+size*lh/2)});return ls.length*size*lh}
function text(ctx,s,size,x,y,o){return lines(ctx,[s],size,1.3,x,y,o)}
function star(ctx,cx,cy,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r*.45:r;ctx.lineTo(cx+rad*Math.cos(a),cy+rad*Math.sin(a))}ctx.closePath()}
/* five stars from the right (RTL), filled to `v` out of 5, halves included; returns the width */
function stars(ctx,v,size,xRight,yMid,off,gap){gap=gap??3;const r=size*.42,step=size*.84+gap;v=Math.max(0,Math.min(5,+v||0));
  for(let i=0;i<5;i++){const cx=xRight-r-i*step;ctx.save();star(ctx,cx,yMid,r);ctx.fillStyle=off;ctx.fill();const fill=Math.max(0,Math.min(1,v-i));
    if(fill>0){ctx.clip();ctx.fillStyle=C.star;ctx.fillRect(cx+r-2*r*fill,yMid-r,2*r*fill,2*r)}ctx.restore()}
  return 5*step-gap}
const starsW=(size,gap)=>5*(size*.84+(gap??3))-(gap??3);
/* the Booksle mark: coral book with a ribbon notch + «Booksle», left to right, from x */
function brand(ctx,x,yMid,size,color,notch,book){book=book||size*.8;const bw=book,bh=book*1.25;
  ctx.fillStyle=C.acc;rr(ctx,x,yMid-bh/2,bw,bh,[bw*.17,bw*.25,bw*.25,bw*.17]);ctx.fill();
  const nx=x+bw-bw*.17-bw/3,ny=yMid-bh/2;ctx.fillStyle=notch;ctx.beginPath();ctx.moveTo(nx,ny);ctx.lineTo(nx+bw/3,ny);ctx.lineTo(nx+bw/3,ny+bh*.47);ctx.lineTo(nx+bw/6,ny+bh*.33);ctx.lineTo(nx,ny+bh*.47);ctx.closePath();ctx.fill();
  text(ctx,APP,size,x+bw+size*.47,yMid-size*.65,{color,align:'left',dir:'ltr'});return bw+size*.47+measure(ctx,APP,size)}
const brandW=(ctx,size,book)=>(book||size*.8)+size*.47+measure(ctx,APP,size);
function cover(ctx,img,x,y,w,h,{radius=[3,9,9,3],shadow='rgba(20,20,20,.38)',blur=26,dy=14,title=''}={}){
  ctx.save();ctx.shadowColor=shadow;ctx.shadowBlur=blur;ctx.shadowOffsetY=dy;rr(ctx,x,y,w,h,radius);ctx.fillStyle=C.soft;ctx.fill();ctx.restore();
  ctx.save();rr(ctx,x,y,w,h,radius);ctx.clip();
  if(img){const s=Math.max(w/img.width,h/img.height),iw=img.width*s,ih=img.height*s;ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih)}
  else{const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#c96f4e');g.addColorStop(1,'#7d3f2c');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    const s=Math.max(10,Math.round(w/7));const ls=clip(ctx,wrap(ctx,title,s,w-s*1.6),4,s,w-s*1.6);lines(ctx,ls,s,1.35,x+w/2,y+h*.18,{color:'#fff',align:'center'})}
  ctx.restore()}
function avatar(ctx,img,initial,cx,cy,d,bg,ink){ctx.save();ctx.beginPath();ctx.arc(cx,cy,d/2,0,Math.PI*2);ctx.closePath();
  if(img){ctx.clip();const s=Math.max(d/img.width,d/img.height);ctx.drawImage(img,cx-img.width*s/2,cy-img.height*s/2,img.width*s,img.height*s)}
  else{ctx.fillStyle=bg;ctx.fill();ctx.restore();text(ctx,initial,d*.45,cx,cy-d*.45*.65,{color:ink,align:'center'});return}
  ctx.restore()}
/* name (rtl) then @username (ltr) on one line, from the right edge; returns width */
function who(ctx,d,xRight,yMid,nameSize,unSize,nameC,unC){let x=xRight;
  if(d.name){text(ctx,d.name,nameSize,x,yMid-nameSize*.65,{color:nameC});x-=measure(ctx,d.name,nameSize)+6}
  if(d.username){const s='@'+d.username;text(ctx,s,unSize,x,yMid-unSize*.65,{color:unC,align:'right',dir:'ltr'});x-=measure(ctx,s,unSize)}
  return xRight-x}
function chip(ctx,label,value,size,x,y,maxW,{bg,border,ink,mut}){const pad=14,h=size*1.4+14,lab=label+' · ';
  const lw=measure(ctx,lab,size);let v=value;const room=maxW-pad*2-lw;if(measure(ctx,v,size)>room)v=clip(ctx,wrap(ctx,v,size,room),1,size,room)[0];
  const w=Math.min(maxW,pad*2+lw+measure(ctx,v,size));
  rr(ctx,x-w,y,w,h,h/2);ctx.fillStyle=bg;ctx.fill();if(border){ctx.strokeStyle=border;ctx.lineWidth=1;ctx.stroke()}
  text(ctx,lab,size,x-pad,y+h/2-size*.65,{color:mut});text(ctx,v,size,x-pad-lw,y+h/2-size*.65,{color:ink});return{w,h}}
/* chips laid out right to left, wrapping; returns the height used (draw=false only measures) */
function chips(ctx,items,size,xRight,y,maxW,st,draw){const gap=8,h=size*1.4+14;let x=xRight,row=0,used=0;
  for(const it of items){const lab=it.label+' · ',full=28+measure(ctx,lab,size)+measure(ctx,it.value,size),w=Math.min(maxW,full);
    if(x-w<xRight-maxW-0.5&&x!==xRight){row++;x=xRight}
    if(draw)chip(ctx,it.label,it.value,size,x,y+row*(h+gap),maxW,st);x-=w+gap;used=(row+1)*h+row*gap}
  return used}

/* ---------- the four looks ---------- */
function light(ctx,d,im){ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);const L=44,R=W-44,top=44,bottom=H-34;
  let y=top;const showWho=!!(d.name||d.username);
  if(showWho||d.dateLine){const hh=showWho&&d.dateLine?40:38;
    if(showWho)avatar(ctx,im.avatar,d.initial,R-19,y+hh/2,38,C.acc2,C.acc);
    const tx=showWho?R-48:R;
    if(showWho&&d.dateLine){who(ctx,d,tx,y+10,16,14,C.ink,C.mut);text(ctx,d.dateLine,13,tx,y+21,{color:C.mut})}
    else if(showWho)who(ctx,d,tx,y+hh/2,16,14,C.ink,C.mut);else text(ctx,d.dateLine,13,tx,y+hh/2-8,{color:C.mut});
    y+=hh}
  const logoY=bottom-10,areaT=y+12,areaB=logoY-10-12,maxW=440;
  /* measure the middle: cover, title, author, stars, review, details */
  const title=clip(ctx,wrap(ctx,d.title,28,452),2,28,452),th=title.length*28*1.3;
  const det=d.details,n=det.length,cw=n?(452-(n-1))/n:0;
  const cells=det.map(x=>({lab:x.label,val:clip(ctx,wrap(ctx,x.value,15,cw-20),3,15,cw-20)}));
  const detH=n?28+13*1.3+4+Math.max(...cells.map(c=>c.val.length))*15*1.45:0;
  let coverH=266,coverW=168;
  const fixed=()=>coverH+22+th+2+16*1.3+10+26+(d.body?16:0)+(n?20+detH:0);
  if(fixed()>areaB-areaT-60){coverH=200;coverW=126}
  const body=d.body?fit(ctx,d.body,[18,17,16],1.7,maxW,Math.max(30,areaB-areaT-fixed()),7):{h:0,lines:[],size:18};
  const total=fixed()+body.h;let cy=areaT+Math.max(0,(areaB-areaT-total)/2);
  cover(ctx,im.cover,W/2-coverW/2,cy,coverW,coverH,{title:d.title});cy+=coverH+22;
  cy+=lines(ctx,title,28,1.3,W/2,cy,{align:'center'})+2;
  cy+=text(ctx,d.author,16,W/2,cy,{color:C.mut,align:'center'})+10;
  stars(ctx,d.rating,26,W/2+starsW(26)/2,cy+13,C.line);cy+=26;
  if(d.body){cy+=16;cy+=lines(ctx,body.lines,body.size,1.7,W/2,cy,{align:'center'})}
  if(n){cy+=20;ctx.save();rr(ctx,L,cy,452,detH,20);ctx.clip();ctx.fillStyle=C.line;ctx.fillRect(L,cy,452,detH);
    cells.forEach((c,i)=>{const x=R-i*(cw+1)-cw;ctx.fillStyle=C.card;ctx.fillRect(x,cy,cw,detH);
      text(ctx,c.lab,13,x+cw/2,cy+14,{color:C.mut,align:'center'});lines(ctx,c.val,15,1.45,x+cw/2,cy+14+13*1.3+4,{align:'center'})});
    ctx.restore()}
  const bw=brandW(ctx,15,12);brand(ctx,W/2-bw/2,logoY,15,C.mut,C.bg,12)}

function dark(ctx,d,im){const lg=ctx.createLinearGradient(270-.342*544,480-.94*544,270+.342*544,480+.94*544);lg.addColorStop(0,'#1d1a1a');lg.addColorStop(1,'#2b1913');ctx.fillStyle=lg;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.scale(1,360/420);const rg=ctx.createRadialGradient(0,0,0,0,0,420);rg.addColorStop(0,'rgba(204,61,28,.6)');rg.addColorStop(.5,'rgba(204,61,28,.14)');rg.addColorStop(.75,'rgba(204,61,28,0)');rg.addColorStop(1,'rgba(204,61,28,0)');ctx.fillStyle=rg;ctx.fillRect(0,0,W,H*420/360);ctx.restore();
  const L=44,R=W-44,ink='#f6f1ea';const cw=190,ch=300,top=48;
  ctx.save();ctx.translate(R-cw/2,top+ch/2);ctx.rotate(-4*Math.PI/180);cover(ctx,im.cover,-cw/2,-ch/2,cw,ch,{shadow:'rgba(0,0,0,.7)',blur:36,dy:18,title:d.title});ctx.restore();
  /* the side column, bottom-aligned with the cover */
  const colR=R-cw-24,colW=colR-L,title=clip(ctx,wrap(ctx,d.title,32,colW),3,32,colW),auth=clip(ctx,wrap(ctx,d.author,17,colW),2,17,colW);
  const colH=(d.kicker?14*1.3+6:0)+title.length*32*1.25+6+auth.length*17*1.3+8+26;let y=top+ch-8-colH;
  if(d.kicker){text(ctx,d.kicker,14,colR,y,{color:'#a19d96'});y+=14*1.3+6}
  y+=lines(ctx,title,32,1.25,colR,y,{color:ink})+6;y+=lines(ctx,auth,17,1.3,colR,y,{color:'#cfc8bd'})+8;
  stars(ctx,d.rating,26,colR,y+13,'rgba(246,241,234,.2)');
  /* footer */
  const footTop=H-36-32-16;ctx.fillStyle='rgba(246,241,234,.12)';ctx.fillRect(L,footTop,R-L,1);const fy=footTop+16+16;
  if(d.name||d.username){avatar(ctx,im.avatar,d.initial,R-16,fy,32,C.acc,'#1d1a1a');who(ctx,d,R-42,fy,15,14,ink,'#a19d96')}
  brand(ctx,L,fy,15,'#cfc8bd','#241815',12);
  /* review and chips between */
  const st={bg:'rgba(255,255,255,.08)',border:'rgba(255,255,255,.16)',ink,mut:'#a19d96'};
  const chipsH=d.details.length?chips(ctx,d.details,15,R,0,R-L,st,false):0;
  const bodyTop=top+ch+40,bodyMax=footTop-24-(chipsH?28+chipsH:0)-bodyTop;
  let by=bodyTop;
  if(d.body){const b=fit(ctx,d.body,[24,22,20],1.7,R-L,bodyMax,10);by+=lines(ctx,b.lines,b.size,1.7,R,by,{color:ink,more:'#a19d96'})}
  if(chipsH)chips(ctx,d.details,15,R,by+28,R-L,st,true)}

function ticket(ctx,d,im){ctx.fillStyle=C.page;ctx.fillRect(0,0,W,H);const tx=40,tw=W-80,L=tx+24,R=tx+tw-24,iw=R-L;
  /* measure */
  const tt=clip(ctx,wrap(ctx,d.title,28,iw-106-18),3,28,iw-106-18),au=clip(ctx,wrap(ctx,d.author,16,iw-124),2,16,iw-124);
  const headH=20+18+14,bookH=Math.max(168,tt.length*28*1.3+4+au.length*16*1.3+6+24*1.2)+4+22;
  const dates=d.dates||[];const dateH=dates.length?2+16*2+12*1.3+2+16*1.3:0;
  const st={bg:C.bg,border:C.line,ink:C.ink,mut:C.mut};
  const chipsH=d.details.length?chips(ctx,d.details,14,R,0,iw,st,false):0;const detH=chipsH?14+chipsH+4:0;
  const stripH=18+16*2+32;const fixed=headH+bookH+dateH+2+(d.body?18+4:0)+detH+stripH;
  const body=d.body?fit(ctx,d.body,[17,16],1.75,iw,Math.max(26,H-112-fixed),8):{h:0,lines:[],size:17};
  const th=fixed+body.h,ty=Math.max(56,(H-th)/2);
  ctx.save();ctx.shadowColor='rgba(20,20,20,.28)';ctx.shadowBlur=40;ctx.shadowOffsetY=22;rr(ctx,tx,ty,tw,th,24);ctx.fillStyle=C.card;ctx.fill();ctx.restore();
  ctx.save();rr(ctx,tx,ty,tw,th,24);ctx.clip();
  let y=ty+20;const bwid=brandW(ctx,14,12);brand(ctx,R-bwid,y+9,14,C.ink,C.card,12);text(ctx,d.ticketNo,14,L,y,{color:C.mut,align:'left'});y+=18+14;
  /* book row: cover on the right, words to its left, centred against it */
  const rowH=bookH-4-22;cover(ctx,im.cover,R-106,y+(rowH-168)/2,106,168,{blur:18,dy:10,title:d.title});
  const wordsH=tt.length*28*1.3+4+au.length*16*1.3+6+24*1.2;let wy=y+(rowH-wordsH)/2;const wx=R-106-18;
  wy+=lines(ctx,tt,28,1.3,wx,wy)+4;wy+=lines(ctx,au,16,1.3,wx,wy,{color:C.mut})+6;stars(ctx,d.rating,24,wx,wy+12,C.line);
  y+=rowH+22;
  const dash=yy=>{ctx.save();ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(tx+18,yy);ctx.lineTo(tx+tw-18,yy);ctx.stroke();ctx.restore()};
  if(dates.length){dash(y);y+=2+16;const colW=(iw-20)/3;dates.forEach((x,i)=>{const cx=R-i*(colW+10);text(ctx,x.label,12,cx,y,{color:C.mut});text(ctx,x.value,16,cx,y+12*1.3+2)});y+=12*1.3+2+16*1.3+16}
  dash(y);y+=2;
  if(d.body){y+=18;y+=lines(ctx,body.lines,body.size,1.75,R,y);y+=4}
  if(chipsH){y+=14;chips(ctx,d.details,14,R,y,iw,st,true);y+=chipsH+4}
  y+=18;ctx.fillStyle=C.soft;ctx.fillRect(tx,y,tw,ty+th-y);
  const by=y+16;ctx.fillStyle=C.ink;for(let x=0;x<150;x+=14){[[0,2],[5,6],[9,12]].forEach(([a,b])=>{if(x+a<150)ctx.fillRect(R-150+x+a,by,Math.min(b,150-x)-a,32)})}
  if(d.name||d.username)(()=>{let x=L;if(d.username){const s='@'+d.username;text(ctx,s,14,x,by+16-14*.65,{color:C.mut,align:'left',dir:'ltr'});x+=measure(ctx,s,14)+6}
    if(d.name)text(ctx,d.name,15,x+measure(ctx,d.name,15),by+16-15*.65)})();
  ctx.restore()}

function quote(ctx,d,im){ctx.fillStyle=C.acc2;ctx.fillRect(0,0,W,H);const L=44,R=W-44,top=48,bottom=H-40;
  if(d.name||d.username)who(ctx,d,R,top+14,16,15,C.ink,C.mut);
  stars(ctx,d.rating,24,L+starsW(24),top+14,C.line);
  /* the book card at the bottom */
  const cardH=14*2+101,cardY=bottom-cardH;
  ctx.save();rr(ctx,L,cardY,R-L,cardH,20);ctx.fillStyle=C.card;ctx.fill();ctx.strokeStyle=C.line;ctx.lineWidth=1;ctx.stroke();ctx.restore();
  cover(ctx,im.cover,R-14-64,cardY+14,64,101,{radius:[2,6,6,2],blur:12,dy:6,title:d.title});
  const tw=R-14-64-14-(L+14)-70,tl=clip(ctx,wrap(ctx,d.title,21,tw),2,21,tw);let ty=cardY+cardH/2-(tl.length*21*1.3+15*1.3+2)/2;
  ty+=lines(ctx,tl,21,1.3,R-14-64-14,ty)+2;text(ctx,clip(ctx,wrap(ctx,d.author,15,tw),1,15,tw)[0]||'',15,R-14-64-14,ty,{color:C.mut});
  brand(ctx,L+14,cardY+cardH-14-8,13,C.mut,C.card,10);
  /* quote mark, review, details */
  let y=top+28+60;
  const det=d.details.map(x=>({x,ls:clip(ctx,wrap(ctx,x.label+': '+x.value,16,R-L),2,16,R-L)}));const detH=det.length?28+det.reduce((a,c)=>a+c.ls.length*16*1.5,0)+(det.length-1)*8:0;
  ctx.font=f(110);ctx.fillStyle=C.acc;ctx.textAlign='right';ctx.direction='rtl';ctx.textBaseline='top';ctx.fillText('”',R,y-14);y+=110*.55;
  const b=fit(ctx,d.body,[32,30,28,26,24],1.55,R-L,cardY-28-detH-(y+14),9);y+=14;y+=lines(ctx,b.lines,b.size,1.55,R,y);
  if(det.length){y+=28;det.forEach(({x,ls})=>{ctx.font=f(16);const lab=x.label+': ';
    ls.forEach((l,i)=>{if(i===0&&l.startsWith(lab)){text(ctx,lab,16,R,y+i*24-16*.65+(24-16*1.3)/2,{color:C.mut});text(ctx,l.slice(lab.length),16,R-measure(ctx,lab,16),y+i*24-16*.65+(24-16*1.3)/2)}else text(ctx,l,16,R,y+i*24-16*.65+(24-16*1.3)/2)});
    y+=ls.length*24+8})}}

const LOOKS={light:['فاتح',light],dark:['داكن',dark],ticket:['تذكرة',ticket],quote:['اقتباس',quote]};

/* ---------- images: same-origin cover, CORS avatar; a failure just draws the fallback ---------- */
const imgCache={};
function load(src){if(!src)return Promise.resolve(null);if(imgCache[src])return imgCache[src];
  return imgCache[src]=new Promise(ok=>{const i=new Image();i.crossOrigin='anonymous';i.decoding='async';i.onload=()=>ok(i);i.onerror=()=>{delete imgCache[src];ok(null)};i.src=src;setTimeout(()=>ok(null),9000)})}

function render(canvas,look,d,im){FONT=getComputedStyle(document.body).fontFamily||FONT;canvas.width=W*X;canvas.height=H*X;const ctx=canvas.getContext('2d');canvas.dir='rtl';ctx.setTransform(X,0,0,X,0,0);ctx.direction='rtl';
  LOOKS[look][1](ctx,d,im)}

/* ---------- the sheet ---------- */
const DL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
const TICK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';
async function open(data,ui){
  try{FONT=getComputedStyle(document.body).fontFamily||FONT;await document.fonts.load(f(24),'بوكلي '+APP+' ٤٧')}catch(e){}
  const fields=[['name','الاسم',!!data.name],['username','اليوزرنيم',!!data.username],['date','تاريخ القراءة',!!data.readOn],
    ['liked','أعجبني',!!data.liked],['disliked','ما أعجبني',!!data.disliked],['suits','يناسب مين',!!data.forWhom]].filter(x=>x[2]);
  const on={};fields.forEach(([k])=>on[k]=true);
  const looks=Object.keys(LOOKS).filter(k=>k!=='quote'||data.body);let look='ticket';
  ui.openSheet(ui.shHead('شارك تقييمك')+`<div class="shc">
    <div class="shc-pv"><canvas id="shcC" role="img" aria-label="معاينة الكرت"></canvas></div>
    <div class="shc-looks" role="radiogroup" aria-label="شكل الكرت">${looks.map(k=>`<button type="button" class="chip" role="radio" data-look="${k}" aria-pressed="${k===look}" aria-checked="${k===look}">${LOOKS[k][0]}</button>`).join('')}</div>
    ${fields.length?`<div class="shc-h">وش يطلع في الكرت</div><div class="shc-tg">${fields.map(([k,t])=>`<button type="button" data-tg="${k}" aria-pressed="true">${TICK}<span>${t}</span></button>`).join('')}</div>`:''}
    <p class="shc-n">الغلاف والنجوم والتقييم وشعار Booksle ثابتة دايم.${data.spoilerNote?' '+data.spoilerNote:''}</p>
    <button type="button" class="btn pri wide shc-save" id="shcSave">${DL}حفظ الصورة</button>
    <div class="shc-go"><button type="button" class="btn" data-go="ig">ستوري إنستقرام</button><button type="button" class="btn" data-go="tt">تيك توك</button><button type="button" class="btn" data-go="more">المزيد</button></div></div>`);
  const cv=document.getElementById('shcC'),box=document.getElementById('sheetIn');
  const im={cover:await load(data.cover),avatar:await load(data.avatar)};
  const card=()=>{const dl=[];const fin=on.date&&data.readOn;
    if(on.liked&&data.liked)dl.push({label:'أعجبني',value:data.liked});if(on.disliked&&data.disliked)dl.push({label:'ما أعجبني',value:data.disliked});if(on.suits&&data.forWhom)dl.push({label:'يناسب',value:data.forWhom});
    return{title:data.title,author:data.author,rating:data.rating,body:data.body,kicker:data.kicker,initial:data.initial,
      name:on.name?data.name:'',username:on.username?data.username:'',dateLine:fin?data.dateLine:'',dates:fin?data.dates:[],ticketNo:data.ticketNo,details:dl}};
  const draw=()=>render(cv,look,card(),im);draw();
  box.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{look=b.dataset.look;box.querySelectorAll('[data-look]').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.setAttribute('aria-checked',x===b)});draw()});
  box.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;on[k]=!on[k];b.setAttribute('aria-pressed',on[k]);draw()});
  const file=()=>new Promise(ok=>{const c=document.createElement('canvas');render(c,look,card(),im);c.toBlob(b=>ok(b?new File([b],`bookly-${data.slug||'review'}.png`,{type:'image/png'}):null),'image/png')});
  const canFile=fl=>{try{return!!(fl&&navigator.canShare&&navigator.canShare({files:[fl]}))}catch(e){return false}};
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const download=fl=>{const u=URL.createObjectURL(fl),a=document.createElement('a');a.href=u;a.download=fl.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)};
  const share=async fl=>{try{await navigator.share({files:[fl],title:data.title});return true}catch(e){if(e&&e.name==='AbortError')return true;return false}};
  const busy=async(btn,fn)=>{if(btn.disabled)return;btn.disabled=true;try{await fn()}finally{btn.disabled=false}};
  const save=document.getElementById('shcSave');
  save.onclick=()=>busy(save,async()=>{const fl=await file();if(!fl){ui.toast('ما قدرنا نجهّز الصورة');return}
    /* iPhone keeps pictures in Photos through the share sheet («Save Image»); elsewhere it downloads */
    if(ios&&canFile(fl)){if(await share(fl))return}
    download(fl);ui.toast('حفظنا الصورة')});
  box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>busy(b,async()=>{const fl=await file();if(!fl){ui.toast('ما قدرنا نجهّز الصورة');return}const g=b.dataset.go;
    const app=g==='ig'?'إنستقرام':g==='tt'?'تيك توك':'';
    if(canFile(fl)){if(app)ui.toast(`اختار ${app} من القائمة، وبعدها ستوري`);if(await share(fl))return}
    download(fl);ui.toast(app?`حفظنا الصورة. افتح ${app} وارفعها ستوري`:'حفظنا الصورة')}))}

window.BooklyShare={open,render,LOOKS};
})();
