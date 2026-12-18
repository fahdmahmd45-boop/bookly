/* ================= SHARE CARD: a reader's review as a story (1080×1920) or a post (1080×1440) picture =================
   Loaded on demand. Draws on a canvas at the design's 540×960 or 540×720 size, ×2.
   Four looks (light, dark, ticket, quote); the reader picks what shows. Cover, title, author, stars,
   review text and the Booksle mark always show. Fonts: Thmanyah Sans regular only. */
(()=>{
const W=540,X=2;let H=960;/* H: 960 for a story, 720 for a post */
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
  /* the notch is painted in the card's colour; with no colour given (a picture, a gradient behind) it is cut out of the book */
  const nx=x+bw-bw*.17-bw/3,ny=yMid-bh/2,cut=()=>{ctx.moveTo(nx,ny);ctx.lineTo(nx+bw/3,ny);ctx.lineTo(nx+bw/3,ny+bh*.47);ctx.lineTo(nx+bw/6,ny+bh*.33);ctx.lineTo(nx,ny+bh*.47);ctx.closePath()};
  ctx.fillStyle=C.acc;rr(ctx,x,yMid-bh/2,bw,bh,[bw*.17,bw*.25,bw*.25,bw*.17]);if(notch)ctx.fill();else{cut();ctx.fill('evenodd')}
  if(notch){ctx.fillStyle=notch;ctx.beginPath();cut();ctx.fill()}
  text(ctx,APP,size,x+bw+size*.47,yMid-size*.65,{color,align:'left',dir:'ltr'});return bw+size*.47+measure(ctx,APP,size)}
const brandW=(ctx,size,book)=>(book||size*.8)+size*.47+measure(ctx,APP,size);
function cover(ctx,img,x,y,w,h,{radius=[3,9,9,3],shadow='rgba(20,20,20,.38)',blur=26,dy=14,title=''}={}){
  ctx.save();ctx.shadowColor=shadow;ctx.shadowBlur=blur;ctx.shadowOffsetY=dy;rr(ctx,x,y,w,h,radius);ctx.fillStyle=C.soft;ctx.fill();ctx.restore();
  ctx.save();rr(ctx,x,y,w,h,radius);ctx.clip();
  if(img){const s=Math.max(w/img.width,h/img.height),iw=img.width*s,ih=img.height*s;ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih)}
  else{const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#c96f4e');g.addColorStop(1,'#7d3f2c');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    const s=Math.max(10,Math.round(w/7));const ls=clip(ctx,wrap(ctx,title,s,w-s*1.6),4,s,w-s*1.6);lines(ctx,ls,s,1.35,x+w/2,y+h*.18,{color:'#fff',align:'center'})}
  ctx.restore()}
function avatar(ctx,img,initial,cx,cy,d,bg,ink,fs){fs=fs||d*.45;ctx.save();ctx.beginPath();ctx.arc(cx,cy,d/2,0,Math.PI*2);ctx.closePath();
  if(img){ctx.clip();const s=Math.max(d/img.width,d/img.height);ctx.drawImage(img,cx-img.width*s/2,cy-img.height*s/2,img.width*s,img.height*s)}
  else{ctx.fillStyle=bg;ctx.fill();ctx.restore();text(ctx,initial,fs,cx,cy-fs*.65,{color:ink,align:'center'});return}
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
/* ---------- the four looks as a 3:4 post (540×720 → 1080×1440). The review stops at a fixed number of lines with «…» ---------- */
/* the reader line used in posts: avatar (optional), name + @username, the reading date under them; from the right edge */
function whoLine(ctx,d,im,xRight,yMid,{av=0,avBg,avInk,ink,mut}){const showWho=!!(d.name||d.username);let x=xRight;
  if(showWho&&av){avatar(ctx,im.avatar,d.initial,x-av/2,yMid,av,avBg,avInk);x-=av+10}
  if(showWho&&d.dateLine){who(ctx,d,x,yMid-9,15,13,ink,mut);text(ctx,d.dateLine,12,x,yMid+9-12*.65,{color:mut})}
  else if(showWho)who(ctx,d,x,yMid,15,13,ink,mut);else if(d.dateLine)text(ctx,d.dateLine,12,x,yMid-12*.65,{color:mut})}
const clampL=(ctx,s,size,maxW,n)=>clip(ctx,wrap(ctx,s,size,maxW),n,size,maxW);

function postLight(ctx,d,im){ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);const L=40,R=W-40,iw=R-L;
  whoLine(ctx,d,im,R,34+19,{av:36,avBg:C.acc2,avInk:C.acc,ink:C.ink,mut:C.mut});
  brand(ctx,L,34+19,15,C.mut,C.bg,12);
  /* the details strip on the bottom edge */
  const det=d.details,n=det.length,cw=n?W/n:0;let stripT=H-30;
  if(n){const cells=det.map(x=>({lab:x.label,val:clampL(ctx,x.value,15,cw-24,2)}));const sh=18+12*1.3+4+Math.max(...cells.map(c=>c.val.length))*15*1.45+22;stripT=H-sh;
    ctx.fillStyle=C.card;ctx.fillRect(0,stripT,W,sh);ctx.fillStyle=C.line;ctx.fillRect(0,stripT,W,1);
    cells.forEach((c,i)=>{const x=W-(i+1)*cw;if(i)ctx.fillRect(x+cw,stripT,1,sh);text(ctx,c.lab,12,x+cw/2,stripT+18,{color:C.mut,align:'center'});lines(ctx,c.val,15,1.45,x+cw/2,stripT+18+12*1.3+4,{align:'center'})})}
  /* book row and review, centred between the header and the strip */
  const cvW=124,cvH=186,colW=iw-cvW-22,tl=clampL(ctx,d.title,30,colW,2),au=clampL(ctx,d.author,16,colW,2);
  const colH=tl.length*30*1.25+4+au.length*16*1.3+8+26,rowH=Math.max(cvH,colH);
  const body=d.body?clampL(ctx,d.body,19,iw,5):[],bh=body.length*19*1.75;
  const top=72+18,bot=stripT-18,total=rowH+(bh?22+bh:0);let y=top+Math.max(0,(bot-top-total)/2);
  cover(ctx,im.cover,R-cvW,y+(rowH-cvH)/2,cvW,cvH,{blur:28,dy:18,shadow:'rgba(20,20,20,.45)',title:d.title});
  let cy=y+(rowH-colH)/2;const cx=R-cvW-22;cy+=lines(ctx,tl,30,1.25,cx,cy)+4;cy+=lines(ctx,au,16,1.3,cx,cy,{color:C.mut})+8;stars(ctx,d.rating,26,cx,cy+13,C.line);
  if(bh)lines(ctx,body,19,1.75,R,y+rowH+22)}

function postDark(ctx,d,im){const hl=(540*.342+720*.94)/2,lg=ctx.createLinearGradient(270-.342*hl,360-.94*hl,270+.342*hl,360+.94*hl);lg.addColorStop(0,'#1d1a1a');lg.addColorStop(1,'#2b1913');ctx.fillStyle=lg;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.scale(1,340/420);const rg=ctx.createRadialGradient(0,0,0,0,0,420);rg.addColorStop(0,'rgba(204,61,28,.6)');rg.addColorStop(.5,'rgba(204,61,28,.14)');rg.addColorStop(.75,'rgba(204,61,28,0)');rg.addColorStop(1,'rgba(204,61,28,0)');ctx.fillStyle=rg;ctx.fillRect(0,0,W,H*420/340);ctx.restore();
  const L=42,R=W-42,iw=R-L,ink='#f6f1ea',mut='#a19d96';
  /* footer */
  const fMid=H-30-17,line=fMid-17-16;ctx.fillStyle='rgba(246,241,234,.12)';ctx.fillRect(L,line,iw,1);
  whoLine(ctx,d,im,R,fMid,{av:32,avBg:C.acc,avInk:'#1d1a1a',ink,mut});brand(ctx,L,fMid,15,'#cfc8bd','#261814',12);
  /* measure the middle */
  const cvW=150,cvH=225,colW=iw-cvW-26,tl=clampL(ctx,d.title,32,colW,2),au=clampL(ctx,d.author,17,colW,2);
  const colH=(d.kicker?13*1.3+6:0)+tl.length*32*1.2+6+au.length*17*1.3+6+26+6;
  const body=d.body?clampL(ctx,d.body,21,iw,4):[],bh=body.length*21*1.7;
  const st={bg:'rgba(255,255,255,.08)',border:'rgba(255,255,255,.16)',ink,mut};const chH=d.details.length?chips(ctx,d.details,14,R,0,iw,st,false):0;
  const total=cvH+(bh?30+bh:0)+(chH?22+chH:0),top=40,bot=line-16;let y=top+Math.max(0,(bot-top-total)/2);
  ctx.save();ctx.translate(R-cvW/2,y+cvH/2);ctx.rotate(-4*Math.PI/180);cover(ctx,im.cover,-cvW/2,-cvH/2,cvW,cvH,{shadow:'rgba(0,0,0,.75)',blur:36,dy:24,title:d.title});ctx.restore();
  let cy=y+cvH-colH;const cx=R-cvW-26;
  if(d.kicker){text(ctx,d.kicker,13,cx,cy,{color:mut});cy+=13*1.3+6}
  cy+=lines(ctx,tl,32,1.2,cx,cy,{color:ink})+6;cy+=lines(ctx,au,17,1.3,cx,cy,{color:'#cfc8bd'})+6;stars(ctx,d.rating,26,cx,cy+13,'rgba(246,241,234,.2)');
  y+=cvH;if(bh){y+=30;y+=lines(ctx,body,21,1.7,R,y,{color:ink})}
  if(chH)chips(ctx,d.details,14,R,y+22,iw,st,true)}

function postTicket(ctx,d,im){ctx.fillStyle=C.page;ctx.fillRect(0,0,W,H);const tx=30,tw=W-60,L=tx+24,R=tx+tw-24,iw=R-L;
  const dates=d.dates||[];ctx.font=f(14);const dW=dates.length?16+Math.max(...dates.map(x=>Math.max(measure(ctx,x.value,14),measure(ctx,x.label,11)))):0;
  const cvW=92,cvH=138,colW=iw-cvW-18-(dW?dW+18:0),tl=clampL(ctx,d.title,27,colW,2),au=clampL(ctx,d.author,15,colW,2);
  const colH=tl.length*27*1.25+3+au.length*15*1.3+6+22,rowH=Math.max(cvH,colH,dates.length?dates.length*(11*1.3+14*1.3)+(dates.length-1)*8:0);
  const body=d.body?clampL(ctx,d.body,17,iw,5):[],bh=body.length*17*1.75;
  const st={bg:C.bg,border:C.line,ink:C.ink,mut:C.mut};const chH=d.details.length?chips(ctx,d.details,13,R,0,iw,st,false):0;
  const headH=18+20+10,stripH=14+30+14;
  const th=Math.min(H-56,headH+4+rowH+18+2+(bh?16+bh+2:0)+(chH?12+chH:0)+16+stripH),ty=(H-th)/2;
  ctx.save();ctx.shadowColor='rgba(20,20,20,.35)';ctx.shadowBlur=50;ctx.shadowOffsetY=30;rr(ctx,tx,ty,tw,th,24);ctx.fillStyle=C.card;ctx.fill();ctx.restore();
  ctx.save();rr(ctx,tx,ty,tw,th,24);ctx.clip();
  let y=ty+18;const bwid=brandW(ctx,14,12);brand(ctx,R-bwid,y+10,14,C.ink,C.card,12);text(ctx,d.ticketNo,13,L,y+10-13*.65,{color:C.mut,align:'left'});y+=20+10+4;
  cover(ctx,im.cover,R-cvW,y+(rowH-cvH)/2,cvW,cvH,{blur:20,dy:12,shadow:'rgba(20,20,20,.45)',title:d.title});
  let cy=y+(rowH-colH)/2;const cx=R-cvW-18;cy+=lines(ctx,tl,27,1.25,cx,cy)+3;cy+=lines(ctx,au,15,1.3,cx,cy,{color:C.mut})+6;stars(ctx,d.rating,22,cx,cy+11,C.line);
  if(dW){const dx=L+dW;ctx.save();ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(dx+1,y);ctx.lineTo(dx+1,y+rowH);ctx.stroke();ctx.restore();
    const dh=dates.length*(11*1.3+14*1.3)+(dates.length-1)*8;let yy=y+(rowH-dh)/2;dates.forEach(x=>{text(ctx,x.label,11,dx-16,yy,{color:C.mut});yy+=11*1.3;text(ctx,x.value,14,dx-16,yy);yy+=14*1.3+8})}
  y+=rowH+18;
  ctx.save();ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(tx+18,y);ctx.lineTo(tx+tw-18,y);ctx.stroke();ctx.restore();
  ctx.fillStyle=C.page;[tx-2,tx+tw+2].forEach(x=>{ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill()});y+=2;
  if(bh){y+=16;y+=lines(ctx,body,17,1.75,R,y)+2}
  if(chH){y+=12;chips(ctx,d.details,13,R,y,iw,st,true);y+=chH}
  y+=16;ctx.fillStyle=C.soft;ctx.fillRect(tx,y,tw,ty+th-y);
  const by=y+14;ctx.fillStyle=C.ink;for(let x=0;x<140;x+=14){[[0,2],[5,6],[9,12]].forEach(([a,b])=>{if(x+a<140)ctx.fillRect(R-140+x+a,by,Math.min(b,140-x)-a,30)})}
  if(d.name||d.username){let x=L;if(d.username){const s='@'+d.username;text(ctx,s,13,x,by+15-13*.65,{color:C.mut,align:'left',dir:'ltr'});x+=measure(ctx,s,13)+6}
    if(d.name)text(ctx,d.name,15,x+measure(ctx,d.name,15),by+15-15*.65)}
  ctx.restore()}

function postQuote(ctx,d,im){ctx.fillStyle=C.acc2;ctx.fillRect(0,0,W,H);const L=40,R=W-40,iw=R-L;
  whoLine(ctx,d,im,R,32+18,{ink:C.ink,mut:C.mut});stars(ctx,d.rating,24,L+starsW(24),32+18,'#e7d6cf');
  /* the white book strip on the bottom edge, cover standing 40px above it */
  const sh=16+50+18,sT=H-sh;ctx.fillStyle=C.card;ctx.fillRect(0,sT,W,sh);ctx.fillStyle=C.line;ctx.fillRect(0,sT,W,1);
  cover(ctx,im.cover,R-60,sT+16-40,60,90,{blur:16,dy:10,shadow:'rgba(20,20,20,.5)',title:d.title});
  const bw=brandW(ctx,15,12),tw=iw-60-14-bw-14,tl=clampL(ctx,d.title,20,tw,1)[0]||'',au=clampL(ctx,d.author,14,tw,1)[0]||'';
  const tm=sT+16+25;text(ctx,tl,20,R-74,tm-20*1.3+2-20*.15);text(ctx,au,14,R-74,tm+2,{color:C.mut});brand(ctx,L,tm,15,C.mut,C.card,12);
  /* quote mark, review, details */
  const body=clampL(ctx,d.body,25,iw,5),bh=body.length*25*1.6;
  const det=d.details.map(x=>({x,l:clampL(ctx,x.label+': '+x.value,15,iw,1)[0]})),dh=det.length?20+det.length*15*1.5+(det.length-1)*5:0;
  const qh=96*.55,top=32+36,bot=sT-20,total=qh+10+bh+dh;let y=top+Math.max(0,(bot-top-total)/2);
  ctx.font=f(96);ctx.fillStyle=C.acc;ctx.textAlign='right';ctx.direction='rtl';ctx.textBaseline='top';ctx.fillText('”',R,y-10);y+=qh+10;
  y+=lines(ctx,body,25,1.6,R,y);
  if(det.length){y+=20;det.forEach(({x,l})=>{const lab=x.label+': ';if(l.startsWith(lab)){text(ctx,lab,15,R,y+(15*1.5-15*1.3)/2,{color:C.mut});text(ctx,l.slice(lab.length),15,R-measure(ctx,lab,15),y+(15*1.5-15*1.3)/2)}else text(ctx,l,15,R,y+(15*1.5-15*1.3)/2);y+=15*1.5+5})}}

const POSTS={light:postLight,dark:postDark,ticket:postTicket,quote:postQuote};


/* ---------- images: same-origin cover, CORS avatar; a failure just draws the fallback ---------- */
const imgCache={};
function load(src){if(!src)return Promise.resolve(null);if(imgCache[src])return imgCache[src];
  return imgCache[src]=new Promise(ok=>{const i=new Image();i.crossOrigin='anonymous';i.decoding='async';i.onload=()=>ok(i);i.onerror=()=>{delete imgCache[src];ok(null)};i.src=src;setTimeout(()=>ok(null),9000)})}

function render(canvas,look,d,im,size){FONT=getComputedStyle(document.body).fontFamily||FONT;const post=size==='post';H=post?720:960;canvas.width=W*X;canvas.height=H*X;const ctx=canvas.getContext('2d');canvas.dir='rtl';ctx.setTransform(X,0,0,X,0,0);ctx.direction='rtl';
  (post?POSTS[look]:LOOKS[look][1])(ctx,d,im)}

/* ---------- the sheet ---------- */
const DL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
const TICK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';
async function open(data,ui){
  try{FONT=getComputedStyle(document.body).fontFamily||FONT;await document.fonts.load(f(24),'بوكلي '+APP+' ٤٧')}catch(e){}
  const fields=[['name','الاسم',!!data.name],['username','اليوزرنيم',!!data.username],['date','تاريخ القراءة',!!data.readOn],
    ['liked','أعجبني',!!data.liked],['disliked','ما أعجبني',!!data.disliked],['suits','يناسب مين',!!data.forWhom]].filter(x=>x[2]);
  const on={};fields.forEach(([k])=>on[k]=true);
  const looks=Object.keys(LOOKS).filter(k=>k!=='quote'||data.body);let look='ticket',size='post';
  ui.openSheet(ui.shHead('شارك تقييمك')+`<div class="shc">
    <div class="seg shc-size" role="radiogroup" aria-label="مقاس الصورة">${[['story','ستوري 9:16'],['post','بوست 3:4']].map(([k,l])=>`<button type="button" role="radio" data-size="${k}" aria-pressed="${k===size}" aria-checked="${k===size}">${l}</button>`).join('')}</div>
    <div class="shc-pv"><canvas id="shcC" role="img" aria-label="معاينة الكرت"></canvas></div>
    <div class="shc-looks" role="radiogroup" aria-label="شكل الكرت">${looks.map(k=>`<button type="button" class="chip" role="radio" data-look="${k}" aria-pressed="${k===look}" aria-checked="${k===look}">${LOOKS[k][0]}</button>`).join('')}</div>
    ${fields.length?`<div class="shc-h">وش يطلع في الكرت</div><div class="shc-tg">${fields.map(([k,t])=>`<button type="button" data-tg="${k}" aria-pressed="true">${TICK}<span>${t}</span></button>`).join('')}</div>`:''}
    <p class="shc-n">الغلاف والنجوم والتقييم وشعار Booksle ثابتة دايم.${data.spoilerNote?' '+data.spoilerNote:''}</p>
    <button type="button" class="btn pri wide shc-save" id="shcSave">${DL}حفظ الصورة</button>
    <div class="shc-go"><button type="button" class="btn" data-go="ig" id="shcIg">إنستقرام</button><button type="button" class="btn" data-go="tt">تيك توك</button><button type="button" class="btn" data-go="more">المزيد</button></div></div>`);
  const cv=document.getElementById('shcC'),box=document.getElementById('sheetIn');
  const im={cover:await load(data.cover),avatar:await load(data.avatar)};
  const card=()=>{const dl=[];const fin=on.date&&data.readOn;
    if(on.liked&&data.liked)dl.push({label:'أعجبني',value:data.liked});if(on.disliked&&data.disliked)dl.push({label:'ما أعجبني',value:data.disliked});if(on.suits&&data.forWhom)dl.push({label:'يناسب',value:data.forWhom});
    return{title:data.title,author:data.author,rating:data.rating,body:data.body,kicker:data.kicker,initial:data.initial,
      name:on.name?data.name:'',username:on.username?data.username:'',dateLine:fin?data.dateLine:'',dates:fin?data.dates:[],ticketNo:data.ticketNo,details:dl}};
  const draw=()=>{render(cv,look,card(),im,size);cv.classList.toggle('post',size==='post');const ig=document.getElementById('shcIg');if(ig)ig.textContent=size==='post'?'إنستقرام':'ستوري إنستقرام'};draw();
  box.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{size=b.dataset.size;box.querySelectorAll('[data-size]').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.setAttribute('aria-checked',x===b)});draw()});
  box.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{look=b.dataset.look;box.querySelectorAll('[data-look]').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.setAttribute('aria-checked',x===b)});draw()});
  box.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;on[k]=!on[k];b.setAttribute('aria-pressed',on[k]);draw()});
  const file=()=>new Promise(ok=>{const c=document.createElement('canvas');render(c,look,card(),im,size);c.toBlob(b=>ok(b?new File([b],`booksle-${data.slug||'review'}-${size}.png`,{type:'image/png'}):null),'image/png')});
  outlets(box,ui,file,()=>size,data.title)}

/* the picture's ways out, for every share sheet: «حفظ الصورة», and Instagram / TikTok / more through the share menu */
function outlets(box,ui,file,sizeOf,title){
  const canFile=fl=>{try{return!!(fl&&navigator.canShare&&navigator.canShare({files:[fl]}))}catch(e){return false}};
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const download=fl=>{const u=URL.createObjectURL(fl),a=document.createElement('a');a.href=u;a.download=fl.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)};
  const share=async fl=>{try{await navigator.share({files:[fl],title});return true}catch(e){if(e&&e.name==='AbortError')return true;return false}};
  const busy=async(btn,fn)=>{if(btn.disabled)return;btn.disabled=true;try{await fn()}finally{btn.disabled=false}};
  const save=document.getElementById('shcSave');
  save.onclick=()=>busy(save,async()=>{const fl=await file();if(!fl){ui.toast('ما قدرنا نجهّز الصورة');return}
    /* iPhone keeps pictures in Photos through the share sheet («Save Image»); elsewhere it downloads */
    if(ios&&canFile(fl)){if(await share(fl))return}
    download(fl);ui.toast('حفظنا الصورة')});
  box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>busy(b,async()=>{const fl=await file();if(!fl){ui.toast('ما قدرنا نجهّز الصورة');return}const g=b.dataset.go;
    const app=g==='ig'?'إنستقرام':g==='tt'?'تيك توك':'';
    const kind=sizeOf()==='post'?'بوست':'ستوري';
    if(canFile(fl)){if(app)ui.toast(`اختار ${app} من القائمة، وبعدها ${kind}`);if(await share(fl))return}
    download(fl);ui.toast(app?`حفظنا الصورة. افتح ${app} وارفعها ${kind}`:'حفظنا الصورة')}))}


/* ================= «شارك مكتبتك»: your shelf, in its theme, as a story (540×960) or a post (540×720), ×2 =================
   The app (client/shelf.js) hands over everything already worked out (rows, spines, plates, words); this draws it the
   way «رفّي» shows it: crown, tile rows, cabinet, then the month plates on top. */
const DK={bg:'#111113',ink:'#f7f6f2',sub:'#c9c4bc',mut:'#a19d96'};
function glowBg(ctx){ctx.fillStyle=DK.bg;ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(W,0);ctx.scale(1,390/430);
  const g=ctx.createRadialGradient(0,0,0,0,0,430);g.addColorStop(0,'rgba(204,61,28,.62)');g.addColorStop(.48,'rgba(204,61,28,.24)');g.addColorStop(1,'rgba(204,61,28,0)');
  ctx.fillStyle=g;ctx.fillRect(-W,0,W*2,H*430/390);ctx.restore()}
/* a CSS background as a canvas fill: a colour, or linear-gradient(180deg, …) between y0 and y1 */
function cssFill(ctx,bg,y0,y1){const m=/^linear-gradient\(180deg,(.*)\)$/.exec(String(bg).replace(/\s+/g,' ').trim());if(!m)return bg;
  const parts=m[1].split(/,(?![^(]*\))/).map(x=>x.trim()),g=ctx.createLinearGradient(0,y0,0,y1);
  parts.forEach((p,i)=>{const pm=/^(.*?)\s+([\d.]+)%$/.exec(p);g.addColorStop(pm?+pm[2]/100:i/(parts.length-1),pm?pm[1]:p)});return g}
const ell=(ctx,t,max)=>{if(ctx.measureText(t).width<=max)return t;while(t.length>1&&ctx.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…'};
function plate(ctx,p,t,cx,y,fs,maxW,centre){ctx.font=f(fs);const tw=Math.min(ctx.measureText(t).width,maxW-24),w=tw+24,h=fs*1.5+3,top=centre?y-h/2:y,x=cx-w/2;
  ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=2;ctx.shadowOffsetY=1;rr(ctx,x,top,w,h,2);ctx.fillStyle=cssFill(ctx,p.background,top,top+h);ctx.fill();ctx.restore();
  ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(x+1,top+.5,w-2,1);
  if(p.border){rr(ctx,x+.5,top+.5,w-1,h-1,2);ctx.strokeStyle=p.border;ctx.lineWidth=1;ctx.stroke()}
  ctx.fillStyle=p.color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.direction='rtl';ctx.fillText(ell(ctx,t,maxW-24),cx,top+1+fs*.75)}
/* one spine at 0,0 (w×h), as .shf-b draws it: colour + the light across it, and its style s0–s3, or your photo of it */
function spine(ctx,b,w,h,photo){ctx.save();rr(ctx,0,0,w,h,[2,2,1,1]);ctx.clip();
  if(photo){ctx.fillStyle='#2a1d12';ctx.fillRect(0,0,w,h);const s=Math.max(w/photo.width,h/photo.height);ctx.drawImage(photo,(w-photo.width*s)/2,(h-photo.height*s)/2,photo.width*s,photo.height*s);
    const g=ctx.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(0,0,0,.32)');g.addColorStop(.45,'rgba(255,255,255,.07)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore();return}
  ctx.fillStyle=b.c;ctx.fillRect(0,0,w,h);
  const g=ctx.createLinearGradient(0,0,w,0);[[0,'rgba(0,0,0,.38)'],[.2,'rgba(255,255,255,.16)'],[.42,'rgba(255,255,255,.05)'],[.72,'rgba(0,0,0,.08)'],[1,'rgba(0,0,0,.42)']].forEach(([o,c])=>g.addColorStop(o,c));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const band=(y,hh,c)=>{ctx.fillStyle=c;ctx.fillRect(0,y,w,hh)};
  if(b.sty===0){band(9,2,'rgba(240,205,140,.55)');band(13,2,'rgba(240,205,140,.35)');band(h-12,2,'rgba(240,205,140,.55)');band(h-16,2,'rgba(240,205,140,.35)')}
  if(b.sty===2){ctx.fillStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.arc(w/2,h-16.5,4.5,0,Math.PI*2);ctx.fill()}
  if(b.sty===3){band(0,13,'rgba(0,0,0,.28)');band(h-16,16,'rgba(0,0,0,.28)')}
  /* the title, turned like writing-mode:vertical-rl */
  ctx.font=f(12);ctx.direction=b.en?'ltr':'rtl';const lab=b.sty===1,max=lab?h-42:h-38,t=ell(ctx,b.t||'',Math.max(10,max)),tw=ctx.measureText(t).width;
  ctx.translate(w/2,h/2);ctx.rotate(Math.PI/2);ctx.textAlign='center';ctx.textBaseline='middle';
  if(lab){ctx.fillStyle='rgba(250,244,232,.9)';ctx.fillRect(-tw/2-6,-7,tw+12,14);ctx.fillStyle='#2a1d12'}
  else{ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=1;ctx.shadowOffsetX=1;ctx.fillStyle='rgba(255,255,255,.92)'}
  ctx.fillText(t,0,1);ctx.restore();
  ctx.save();rr(ctx,0,0,w,h,[2,2,1,1]);ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=.5;ctx.stroke();ctx.restore()}
/* a book standing with its cover out, turned 35° towards you and seen from a little above (the site's .shf-b.fc, with
   the same figures): the cover goes back from the hinge in upright strips, each as tall and as high as it looks from
   2.667 h away; the spine's edge beside it; the light from the hinge side; a shadow where it stands.
   Drawn from (0,0) down to h, .571 h wide; the hinge is near the right for an Arabic book, near the left for an English one. */
const FC={w:.571,sv:.0927,cw:.667,th:.17,p:2.667,sin:.5736,cos:.8192,eye:.3};
function faceOut(ctx,img,h,col,en){const W=h*FC.w,hinge=en?h*FC.sv:W-h*FC.sv,dir=en?1:-1,P=h*FC.p,y0=h*FC.eye;
  /* a point x along a face turned by (sn,cs): how far from the hinge it is drawn, its top and its height */
  const at=(x,sn,cs)=>{const sc=P/(P+x*sn);return{dx:x*cs*sc,top:y0*(1-sc),hh:h*sc}};
  const quad=(a,b)=>{ctx.beginPath();ctx.moveTo(a.x,a.top);ctx.lineTo(b.x,b.top);ctx.lineTo(b.x,b.top+b.hh);ctx.lineTo(a.x,a.top+a.hh);ctx.closePath()};
  const near={x:hinge,top:0,hh:h},e=at(h*FC.th,FC.cos,FC.sin),far=at(h*FC.cw,FC.sin,FC.cos);e.x=hinge-dir*e.dx;far.x=hinge+dir*far.dx;
  /* where it stands */
  ctx.save();ctx.translate(W/2-dir*W*.02,h+1);ctx.scale(1,.11);const sh=ctx.createRadialGradient(0,0,0,0,0,W*.56);sh.addColorStop(0,'rgba(0,0,0,.6)');sh.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=sh;ctx.beginPath();ctx.arc(0,0,W*.56,0,Math.PI*2);ctx.fill();ctx.restore();
  /* the spine's edge: a face turned the other way (55°), lit at the hinge and dark at the back */
  ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=4;ctx.shadowOffsetX=-dir*3;ctx.shadowOffsetY=1;quad(near,e);ctx.fillStyle=col||'#2a1d12';ctx.fill();ctx.shadowColor='transparent';
  let g=ctx.createLinearGradient(hinge,0,e.x,0);g.addColorStop(0,'rgba(255,255,255,.3)');g.addColorStop(.22,'rgba(255,255,255,.08)');g.addColorStop(.6,'rgba(0,0,0,.3)');g.addColorStop(1,'rgba(0,0,0,.62)');ctx.fillStyle=g;ctx.fill();ctx.restore();
  /* the cover, cropped to a cover's shape, strip by strip */
  ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=4;ctx.shadowOffsetX=-dir*3;ctx.shadowOffsetY=1;quad(near,far);ctx.fillStyle='#2a1d12';ctx.fill();ctx.restore();
  const cw=h*FC.cw,k=Math.max(cw/img.width,h/img.height),sw=cw/k,sH=h/k,sx0=(img.width-sw)/2,sy0=(img.height-sH)/2,N=Math.max(48,Math.ceil(cw*3));
  for(let i=0;i<N;i++){const a=at(cw*i/N,FC.sin,FC.cos),b=at(cw*(i+1)/N,FC.sin,FC.cos),x0=hinge+dir*a.dx,x1=hinge+dir*b.dx;
    /* strip i counts from the hinge: the picture's right edge for an Arabic book, its left for an English one */
    const sx=en?sx0+sw*i/N:sx0+sw*(N-1-i)/N;ctx.drawImage(img,sx,sy0,sw/N,sH,Math.min(x0,x1)-.3,a.top,Math.abs(x1-x0)+.6,a.hh)}
  /* the light on it: the groove beside the hinge, a soft shine after it, the far edge in shade */
  ctx.save();quad(near,far);ctx.clip();g=ctx.createLinearGradient(hinge,0,far.x,0);
  [[0,'rgba(0,0,0,.42)'],[.025,'rgba(0,0,0,.1)'],[.05,'rgba(255,255,255,.26)'],[.13,'rgba(255,255,255,.05)'],[.4,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.34)']].forEach(([o,c])=>g.addColorStop(o,c));
  ctx.fillStyle=g;ctx.fillRect(Math.min(hinge,far.x),0,Math.abs(far.x-hinge),h);ctx.restore()}
/* a row of books standing on `base`: ten across the inside, wider ones giving way like flex-shrink */
function bookRow(ctx,books,g,base,rtl,im){const avail=g.iw-12,maxH=g.bay-6,unit=avail/10.7;
  /* b.fc: the reader stood this one with its cover out (as on the site: .shf-b.fc). Without its picture it is a spine. */
  const cvs=im.cv||{},FH=.96;
  const ws=books.map(b=>{const ph=b.sp&&im.sp[b.sp.u];return b.fc&&cvs[b.fc]?{fix:1,cv:cvs[b.fc],w:maxH*FH*FC.w}:ph?{fix:1,w:Math.max(9,Math.min(72,maxH*b.hf*b.sp.a))}:{w:unit*b.wd}});
  const over=ws.reduce((a,x)=>a+x.w,0)+Math.max(0,ws.length-1)-avail,flex=ws.filter(x=>!x.fix).reduce((a,x)=>a+x.w,0);
  if(over>0&&flex)ws.forEach(x=>{if(!x.fix)x.w=Math.max(0,x.w-over*x.w/flex)});
  let x=rtl?g.il+g.iw-6:g.il+6;
  books.forEach((b,i)=>{const w=ws[i].w,cv=ws[i].cv,h=maxH*(cv?FH:b.hf),left=rtl?x-w:x;ctx.save();
    if(cv){const gap=2;ctx.translate(rtl?left-gap:left+gap,base-h);faceOut(ctx,cv,h,b.c,b.en);ctx.restore();x=rtl?left-1-gap*2:left+w+1+gap*2;return}
    if(b.lean){ctx.translate(left+w,base-h+h*.012);ctx.rotate(7*Math.PI/180);ctx.translate(-w,0)}else ctx.translate(left,base-h);
    spine(ctx,b,w,h,b.sp&&im.sp[b.sp.u]);ctx.restore();x=rtl?left-1:left+w+1})}
/* the bookcase, `k` times the size it has on a 390 phone, its top-left at x0,y0 */
function bookcase(ctx,d,im,x0,y0,k){const g=d.geo,rtl=d.rtl!==false,plates=[];ctx.save();ctx.translate(x0,y0);ctx.scale(k,k);
  if(im.crown)ctx.drawImage(im.crown,0,0,g.w,g.crH);
  /* a long name gets the smaller size, and smaller still (down to 6.5) until it fits its plate; only then «…» */
  {const t=d.nameplate.text;let fs=t.length>13?9:g.s*17.75;ctx.font=f(fs);while(fs>6.5&&ctx.measureText(t).width>g.np.w-14){fs-=.5;ctx.font=f(fs)}   /* -14: clear of the plate's ends */
    ctx.direction=/[\u0600-\u06FF]/.test(t)?'rtl':'ltr'}
  ctx.fillStyle=d.nameplate.color;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.save();ctx.shadowColor='rgba(255,255,255,.35)';ctx.shadowOffsetY=1;ctx.fillText(ell(ctx,d.nameplate.text,g.np.w-8),g.np.x+g.np.w/2,g.np.y+g.np.h/2+1);ctx.restore();
  let y=g.crH-1;const rows=d.rows.length?d.rows:[{books:[],plate:null}];
  rows.forEach((r,i)=>{const last=i===rows.length-1,h=last?g.lastH:g.tlH;
    if(im.tile){const sh=Math.min(im.tile.height,h/g.s);ctx.drawImage(im.tile,0,0,im.tile.width,sh,0,y,g.w,sh*g.s)}
    bookRow(ctx,r.books,g,last?y+h+3:y+g.bay+2,rtl,im);
    if(r.plate)plates.push(last?{t:r.plate,bt:1}:{t:r.plate,y:y+g.mpY});y+=h-1});
  if(im.bottom)ctx.drawImage(im.bottom,0,y,g.w,g.btH);
  plates.forEach(p=>plate(ctx,d.plate,p.t,g.w/2,p.bt?y+g.s*6.8:p.y,g.s*19.4,g.iw-8,!p.bt));
  ctx.restore()}
/* the case's height at the phone size (358 wide) for the rows it shows; pieces overlap 1px */
const caseH=d=>{const g=d.geo,r=Math.max(1,d.rows.length);return g.crH+(r-1)*(g.tlH-1)+(g.lastH-1)+(g.btH-1)};
/* «جدار الثيمة»: a wall in the theme's own colours (from its name plate), the case standing on a floor */
const WALL={wood:{bg:'#e8d3a2',ink:'#3d2a0c',mut:'#7a5a28',floor:'#d6bc84'},najdi:{bg:'#efe2c8',ink:'#4a3220',mut:'#8a6c4c',floor:'#e2d0ae'},
  hijazi:{bg:'#1f4d41',ink:'#f1e9d6',mut:'#c9b98f',floor:'#173c33'},south:{bg:'#f8f5ee',ink:'#1b1b1b',mut:'#6f6c66',floor:'#ebe5d8'},
  north:{bg:'#5a1712',ink:'#efe6d6',mut:'#d9b9a6',floor:'#45110d'},east:{bg:'#3b2418',ink:'#f1e7d6',mut:'#cdb79a',floor:'#2c1a11'}};
const LOOKS_LIB=[['glow','داكن'],['wall','جدار الثيمة'],['top','أفضل ٣']];
/* a soft oval shadow (w×h, blurred by b) centred on cx,cy */
function floorShadow(ctx,cx,cy,w,h,b,a=.28){ctx.save();ctx.translate(cx,cy);ctx.scale(1,(h/2+b)/(w/2+b));const r=w/2+b,g=ctx.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,`rgba(0,0,0,${a})`);g.addColorStop((w/2-b)/r,`rgba(0,0,0,${+(a*5/7).toFixed(3)})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.restore()}
/* «أفضل ٣»: the covers standing in front of the shelf, the first in the middle, bigger and raised; stars under each */
function topCovers(ctx,d,im,{cx,bottom:starsBottom,big,base,gap,ss,sg,lift}){const t=d.tops,k=t.length;if(!k)return;
  /* left to right on the picture: third, first, second (the second stands on the first's right) */
  const seq=k===3?[2,0,1]:k===2?[0,1]:[0],ws=seq.map(i=>i?base:big),tw=ws.reduce((a,b)=>a+b,0)+gap*(k-1);let x=cx-tw/2;
  seq.forEach((i,j)=>{const w=ws[j],h=Math.round(w*1.5),dy=i?0:-lift,bottom=starsBottom-ss-sg+dy,b=t[i];
    cover(ctx,im.tops[i],x,bottom-h,w,h,{radius:[3,9,9,3],shadow:'rgba(0,0,0,.6)',blur:22,dy:12,title:b.t});
    stars(ctx,b.r,ss*1.15,x+w/2+starsW(ss*1.15,2)/2,starsBottom-ss/2+dy,'rgba(255,255,255,.22)',2);x+=w+gap})}
function drawLib(canvas,d,im,size,look){FONT=getComputedStyle(document.body).fontFamily||FONT;const post=size==='post';H=post?720:960;
  canvas.width=W*X;canvas.height=H*X;const ctx=canvas.getContext('2d');canvas.dir='rtl';ctx.setTransform(X,0,0,X,0,0);ctx.direction='rtl';
  const mid=(t,size,y,{x=W/2,align='center',color=DK.ink,dir='rtl',max=W}={})=>{ctx.font=f(size);ctx.fillStyle=color;ctx.textAlign=align;ctx.direction=dir;ctx.textBaseline='middle';ctx.fillText(ell(ctx,t,max),x,y)};
  const wl=WALL[d.theme]||WALL.wood,cH=caseH(d),top=look==='top',wall=look==='wall';
  const ink=wall?wl.ink:top?'#f2f1ee':DK.ink,mut=wall?wl.mut:top?DK.mut:DK.sub;
  if(wall){ctx.fillStyle=wl.bg;ctx.fillRect(0,0,W,H)}else if(top){ctx.fillStyle=DK.bg;ctx.fillRect(0,0,W,H)}else glowBg(ctx);
  /* post: the words in a column on the right, 190 wide, from 44 */
  const R=W-36,cw=190,postHead=hp=>{let y=44;brand(ctx,R-brandW(ctx,18,13),y+9,18,ink,null,13);y+=18+10+18;
    clip(ctx,wrap(ctx,d.title,hp,cw),3,hp,cw).forEach(l=>{mid(l,hp,y+hp*1.15/2,{x:R,align:'right',color:ink});y+=hp*1.15});
    if(d.period){y+=10;clip(ctx,wrap(ctx,d.period,15,cw),2,15,cw).forEach(l=>{mid(l,15,y+10.5,{x:R,align:'right',color:mut});y+=21})}return y};
  if(!post){
    /* story: the mark and the reader on one line at 84; the case on the left (×.75) standing on a floor that never moves
       (850), so a short shelf leaves its space above, beside the count. That line sits inside the top 125 on purpose
       (approved): it lands right under Instagram's own name row. */
    const sc=.75,fy=850,sy=Math.round(fy-sc*(cH-10)),cx=407,cw=202;
    if(wall||top){ctx.fillStyle=wall?wl.floor:'#1b1b1e';ctx.fillRect(0,fy,W,H-fy)}else{ctx.fillStyle='rgba(247,246,242,.14)';ctx.fillRect(0,fy,W,1)}
    floorShadow(ctx,155,fy,250,18,8,.45);brand(ctx,32,110,20,mut,null,15);
    if(d.name){const[ab,ai]=wall?[wl.floor,wl.ink]:top?['#2a2a2e','#f2f1ee']:['#3a1e17','#ff9a80'],nx=W-96;avatar(ctx,im.avatar,d.initial,W-58,110,52,ab,ai,22);
      if(d.username){mid(d.name,20,100.5,{x:nx,align:'right',color:ink,max:240});mid('@'+d.username,15,122.5,{x:nx,align:'right',color:mut,dir:'ltr',max:240})}
      else mid(d.name,20,110,{x:nx,align:'right',color:ink,max:240})}
    /* the column beside the case: the count big (from 3 books up) over its words, or the words alone and larger; then the
       period, then «أفضل ٣». It starts level with the first row, and moves up when it would otherwise reach the floor. */
    const ls=d.big?(d.label.length>14?22:26):(d.label.length>14?28:34),ll=wrap(ctx,d.label,ls,cw),pl=d.period?wrap(ctx,d.period,16,cw):[],tp=top&&d.tops.length?24+8+108+6+10:0;
    const ch=(d.big?91.2:0)+6+ll.length*ls*1.25+(pl.length?29+pl.length*22.4:0)+tp;let y=Math.min(sy+Math.round(sc*d.geo.crH)+(top?-40:6),fy-16-ch);
    if(d.big){ctx.font=f(96);const bs=Math.min(96,Math.floor(96*cw/ctx.measureText(d.big).width));mid(d.big,bs,y+45.6,{x:cx,color:ink});y+=91.2}
    y+=6;ll.forEach(l=>{mid(l,ls,y+ls*.625,{x:cx,color:ink});y+=ls*1.25});
    if(pl.length){y+=16;ctx.save();ctx.globalAlpha=.5;ctx.fillStyle=mut;ctx.fillRect(cx-16,y,32,1);ctx.restore();y+=13;pl.forEach(l=>{mid(l,16,y+11.2,{x:cx,color:mut});y+=22.4})}
    bookcase(ctx,d,im,18,sy,sc);
    if(tp)topCovers(ctx,d,im,{cx,bottom:y+tp,big:72,base:58,gap:7,ss:10,sg:6,lift:8});return}
  if(wall){const sc=Math.min(.8,650/cH),fy=Math.round(40+sc*(cH-10));ctx.fillStyle=wl.floor;ctx.fillRect(0,fy,W,H-fy);floorShadow(ctx,174,fy,300,18,7);
    let y=postHead(d.title.length>16?28:34);
    if(d.name){y+=10+14;const un=d.username?'@'+d.username:'';ctx.font=f(13);const uw=un?ctx.measureText(un).width+6:0;
      mid(d.name,15,y+10.5,{x:R,align:'right',color:ink,max:cw-uw});ctx.font=f(15);const nw=Math.min(cw-uw,ctx.measureText(d.name).width);
      if(un)mid(un,13,y+11,{x:R-nw-6,align:'right',color:mut,dir:'ltr'})}
    bookcase(ctx,d,im,174-d.geo.w*sc/2,40,sc);return}
  if(top){ctx.fillStyle='#1b1b1e';ctx.fillRect(0,560,W,H-560);
    /* the title on the right with the mark across from it, the shelf cut to a 440 box, the covers on the floor */
    const bw=brandW(ctx,17,13),hp=d.title.length>18?24:28,tw=W-64-bw-16;brand(ctx,32,36+8+8.5,17,DK.mut,null,13);
    const tl=clip(ctx,wrap(ctx,d.title,hp,tw),2,hp,tw);let y=36;tl.forEach(l=>{mid(l,hp,y+hp*1.15/2,{x:W-32,align:'right',color:ink});y+=hp*1.15});
    if(d.sub)mid(d.sub,14,y+6+9.8,{x:W-32,align:'right',color:DK.mut,max:tw});
    ctx.save();ctx.beginPath();ctx.rect(0,128,W,440);ctx.clip();bookcase(ctx,d,im,W/2-d.geo.w*.58/2,128,.58);ctx.restore();
    topCovers(ctx,d,im,{cx:W/2,bottom:H-24,big:100,base:84,gap:16,ss:11,sg:8,lift:14});return}
  /* «داكن» post: avatar, name and the site under the words, the shelf on the left from the top */
  let y=postHead(34);
  if(d.name){y+=10+22;avatar(ctx,im.avatar,d.initial,R-20,y+20,40,'#3a1e17','#ff9a80');const nx=R-50;
    if(d.username){mid(d.name,15,y+10.5,{x:nx,align:'right',max:cw-50});mid('@'+d.username,13,y+30,{x:nx,align:'right',color:DK.mut,dir:'ltr',max:cw-50})}
    else mid(d.name,15,y+20,{x:nx,align:'right',max:cw-50});y+=40}
  y+=10;mid(d.host,12,y+8.4,{x:R,align:'right',color:DK.mut,dir:'ltr'});
  bookcase(ctx,d,im,174-d.geo.w*.8/2,34,.8)}

const LINK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
const IG='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor" stroke="none"/></svg>';
const TT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.6 2.3 4.2 5 4.5"/></svg>';
const MOREI='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';
async function openLib(o,ui){
  try{FONT=getComputedStyle(document.body).fontFamily||FONT;await document.fonts.load(f(24),'مكتبة ريم '+APP+' ٤٧')}catch(e){}
  let saved='glow';try{saved=localStorage.getItem('bookly-share-look')||'glow'}catch(e){}
  const st={shelf:o.shelf,size:o.size,period:o.period,year:o.year,arr:o.arr||'flow',look:LOOKS_LIB.some(x=>x[0]===saved)?saved:'glow',on:{name:true,count:true,period:true}};o.fields.forEach(([k])=>st.on[k]=true);if(!o.fields.some(x=>x[0]==='name'))st.on.name=false;
  const radio=(attr,items,cur,cls)=>items.map(([k,l])=>`<button type="button" class="chip${cls||''}" role="radio" data-${attr}="${k}" aria-pressed="${k===cur}" aria-checked="${k===cur}">${l}</button>`).join('');
  ui.openSheet(ui.shHead('شارك مكتبتك')+`<div class="shc shlib">
    <div class="seg shc-size" role="radiogroup" aria-label="مقاس الصورة">${[['story','ستوري 9:16'],['post','بوست 3:4']].map(([k,l])=>`<button type="button" role="radio" data-size="${k}" aria-pressed="${k===st.size}" aria-checked="${k===st.size}">${l}</button>`).join('')}</div>
    <div class="shc-pv lib"><canvas id="shcC" role="img" aria-label="معاينة الصورة"></canvas></div>
    <div class="shc-h">الرف</div><div class="chips scroll shlib-ch" role="radiogroup" aria-label="الرف">${radio('shelf',o.shelves,st.shelf)}</div>
    <div class="shlib-per"><div class="shc-h">الفترة</div><div class="shlib-ch" role="radiogroup" aria-label="الفترة">${radio('per',o.periods,st.period)}</div></div>
    ${o.arrs?`<div class="shlib-arr"><div class="shc-h">ترتيب الرف</div><div class="shlib-ch" role="radiogroup" aria-label="ترتيب الرف">${radio('arr',o.arrs,st.arr)}</div></div>`:''}
    <div class="shc-h">شكل الصورة</div><div class="chips scroll shlib-ch" role="radiogroup" aria-label="شكل الصورة">${radio('look',LOOKS_LIB,st.look)}</div>
    ${o.fields.length?`<div class="shc-h">وش يطلع في الصورة</div><div class="shc-tg">${o.fields.map(([k,t])=>`<button type="button" data-tg="${k}" aria-pressed="true">${TICK}<span>${t}</span></button>`).join('')}</div>`:''}
    <button type="button" class="btn pri wide shc-save" id="shcSave">${DL}حفظ الصورة</button>
    <div class="shc-go ic"><button type="button" data-go="ig"><span>${IG}</span><b id="shcIg">ستوري إنستقرام</b></button><button type="button" data-go="tt"><span>${TT}</span><b>تيك توك</b></button><button type="button" id="shlLink"><span>${LINK}</span><b>رابط مكتبتي</b></button><button type="button" data-go="more"><span>${MOREI}</span><b>المزيد</b></button></div></div>`);
  const cv=document.getElementById('shcC'),box=document.getElementById('sheetIn');let d=o.make(st);
  const t0=d.theme,im={sp:{},cv:{}};[im.crown,im.tile,im.bottom,im.avatar]=await Promise.all(['crown','tile','bottom'].map(p=>load(`/shelves/${t0}/${p}.webp?v=${(window.BOOKLY_V||{}).shelves||1}`)).concat(load(d.avatar)));
  const photos=async x=>{const bs=x.rows.flatMap(r=>r.books);await Promise.all(bs.filter(b=>b.sp&&!(b.sp.u in im.sp)).map(async b=>{im.sp[b.sp.u]=await load(b.sp.u)}).concat(bs.filter(b=>b.fc&&!(b.fc in im.cv)).map(async b=>{im.cv[b.fc]=await load(b.fc)})))};
  const lookBtn=k=>box.querySelector(`[data-look="${k}"]`),setLook=k=>{st.look=k;box.querySelectorAll('[data-look]').forEach(x=>{x.setAttribute('aria-pressed',x.dataset.look===k);x.setAttribute('aria-checked',x.dataset.look===k)})};
  let seq=0;const draw=async()=>{const me=++seq;d=o.make(st);
    /* «أفضل ٣» needs a rated book on this shelf; without one it hides, and a picture showing it goes back to «داكن» */
    lookBtn('top').hidden=!d.tops.length;if(st.look==='top'&&!d.tops.length)setLook('glow');
    const[,tops]=await Promise.all([photos(d),st.look==='top'?Promise.all(d.tops.map(t=>load(t.img))):[]]);if(me!==seq)return;im.tops=tops;
    drawLib(cv,d,im,st.size,st.look);cv.classList.toggle('post',st.size==='post');
    box.querySelector('.shlib-per').hidden=d.own;const pt=box.querySelector('[data-tg="period"]');if(pt)pt.hidden=d.own;
    /* a shelf a month only means something when the picture holds more than one month */
    {const ar=box.querySelector('.shlib-arr');if(ar)ar.hidden=d.own||d.months<2}
    document.getElementById('shlLink').hidden=!d.link;document.getElementById('shcIg').textContent=st.size==='post'?'إنستقرام':'ستوري إنستقرام'};
  await draw();
  const pick=(attr,key)=>box.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>{st[key]=b.dataset[attr];box.querySelectorAll(`[data-${attr}]`).forEach(x=>{x.setAttribute('aria-pressed',x===b);x.setAttribute('aria-checked',x===b)});draw()});
  pick('size','size');pick('shelf','shelf');pick('per','period');pick('look','look');pick('arr','arr');
  box.querySelectorAll('[data-look]').forEach(b=>b.addEventListener('click',()=>{try{localStorage.setItem('bookly-share-look',b.dataset.look)}catch(e){}}));
  box.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;st.on[k]=!st.on[k];b.setAttribute('aria-pressed',st.on[k]);draw()});
  document.getElementById('shlLink').onclick=async()=>{const u=d.link;if(!u)return;let ok=false;
    try{await navigator.clipboard.writeText(u);ok=true}catch(e){try{const t=document.createElement('textarea');t.value=u;t.setAttribute('readonly','');t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();ok=document.execCommand('copy');t.remove()}catch(x){}}
    ui.toast(ok?'نسخت الرابط':u)};
  const file=()=>new Promise(ok=>{const c=document.createElement('canvas');drawLib(c,d,im,st.size,st.look);c.toBlob(b=>ok(b?new File([b],`booksle-${d.slug}-${st.size}.png`,{type:'image/png'}):null),'image/png')});
  outlets(box,ui,file,()=>st.size,d.title)}

window.BooklyShare={open,openLib,render,drawLib,LOOKS,POSTS};
})();
