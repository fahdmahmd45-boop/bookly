{
const {AU,CATS,W:WL,FEATURED,PICKS,CB}=window.BOOKLY_DATA;
// the catalogue file sends our own covers as paths (see catalogJSON); put the storage address back once
const fullUrl=e=>{if(CB&&e){if(e.img&&!/^(https?:|\/)/.test(e.img))e.img=CB+e.img;if(e.th&&!/^(https?:|\/)/.test(e.th))e.th=CB+e.th}};
for(const w of WL){fullUrl(w.ar);fullUrl(w.en)}
/* English page: the catalogue's fixed vocabulary is Arabic data. The English bundle is prefixed with its English names
   (i18n/en.json → data). Category and subcategory names are swapped once, here, in CATS and in every book's `cat:sub` tags
   together, so the places that match one against the other still agree. Moods and the rest are swapped only where shown
   (DL), because they are also stored in the reader's interests. */
const DATA_EN=window.BOOKLY_DATA_EN||null;
const DL=(k,v)=>DATA_EN&&v!=null&&DATA_EN[k][v]||v;
const SUB_AR={};   /* English subcategory name → the catalogue's own name: what gets saved to the server is always the catalogue's */
if(DATA_EN){const sb=s=>{const e=DATA_EN.sub[s]||s;SUB_AR[e]=s;return e};CATS.forEach(c=>{c[1]=DATA_EN.cat[c[0]]||c[1];c[2]=c[2].map(sb)});
  for(const w of WL)if(w.s)w.s=w.s.map(x=>{const i=x.indexOf(':');return i<0?x:x.slice(0,i+1)+sb(x.slice(i+1))})}
/* The rest of the catalogue (descriptions, publisher, notes, bios, full-size covers; see splitCatalog) loads after the
   first screen. Pages that show those fields wait for it (MORE.need), so they never redraw with new text. */
const MORE={ok:!window.BOOKLY_MORE,p:null,load(){if(this.ok)return Promise.resolve();if(this.p)return this.p;let n=0;
  const go=()=>fetch(window.BOOKLY_MORE,{priority:'low'}).then(r=>{if(!r.ok)throw r.status;return r.json()}).then(d=>{const by={};for(const w of WL)by[w.id]=w;
    for(const[id,m]of Object.entries(d.W||{})){const w=by[id];if(!w)continue;if(m.d!=null)w.d=m.d;if(m.yNote)w.yNote=m.yNote;for(const l of['ar','en'])if(m[l]&&w[l]){fullUrl(m[l]);Object.assign(w[l],m[l])}}
    for(const[k,b]of Object.entries(d.AU||{}))if(AU[k])AU[k][3]=b;
    this.ok=true;build()}).catch(e=>{if(++n<4)return new Promise(r=>setTimeout(r,1500*n)).then(go);this.ok=true});   // give up quietly: pages show what they have
  return this.p=go()},
  need(h){if(this.ok)return false;$('view').innerHTML=`<section class="scr">${topbar({back:1})}<div class="skel-page" aria-busy="true"></div></section>`;
    this.load().then(()=>{if((location.hash.slice(1)||'home')===h)route(1)});return true}};
/* A book that joined the catalogue after this page loaded (the reader's own request, just approved): read the
   catalogue once more and take that one book in, so nobody has to reload to see it. */
const catAdd=(()=>{const busy={};return id=>{if(W[id]&&!W[id].custom)return Promise.resolve(true);
  return busy[id]||(busy[id]=fetch('/api/catalog?fresh='+encodeURIComponent(id)+'-'+Math.floor(Date.now()/60000))   /* a new address each minute: an answer from before the book joined is never served twice */.then(r=>{if(!r.ok)throw r.status;return r.json()}).then(d=>{
    const w=(d.W||[]).find(x=>x.id===id);if(!w)return false;fullUrl(w.ar);fullUrl(w.en);
    if(DATA_EN&&w.s)w.s=w.s.map(x=>{const i=x.indexOf(':');return i<0?x:x.slice(0,i+1)+(DATA_EN.sub[x.slice(i+1)]||x.slice(i+1))});
    for(const[k,a]of Object.entries(d.AU||{}))if(!AU[k])AU[k]=a;if(!WL.some(x=>x.id===id))WL.push(w);build();return !!(W[id]&&!W[id].custom)}).catch(()=>false).finally(()=>{delete busy[id]}))}})();
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* the app language first: numbers, times and dates follow it (Arabic digits in Arabic, Latin in English) */
const EN_READY=!!window.BOOKLY_EN;
const UIL=EN_READY?(()=>{try{return localStorage.getItem('bookly-ui-lang')==='en'?'en':'ar'}catch(e){return 'ar'}})():'ar';
const AD=new Intl.NumberFormat(UIL==='en'?'en-US':'ar-SA',{useGrouping:false});
const num=n=>AD.format(n);
/* Grammar that string swapping can't handle (Arabic dual/plural, word order): the English bundle takes the EN branch. */
const EN=UIL==='en';
/* Text in the other language (an English title on the Arabic page, an Arabic title on the English page) keeps its own
   direction, so its punctuation sits right, but lines up with the page's start edge like everything around it. */
const XA=EN?'left':'right',xd=lang=>!lang||lang===UIL?'':`dir="${lang==='en'?'ltr':'rtl'}" style="text-align:${XA}"`;
const daysAgo=d=>EN?(d<=0?'Today':d===1?'Yesterday':num(d)+' days ago'):d<=0?'اليوم':d===1?'أمس':d===2?'قبل يومين':d<=10?'قبل '+num(d)+' أيام':'قبل '+num(d)+' يوم';
/* ---------- app language (عربي / English) ----------
   T('key', ...values) returns the text in the reader's app language; {0}, {1}… are filled from values. A key missing in
   English falls back to Arabic. Phase 1 covers settings and the tab bar; the rest of the app is still Arabic only.
   Names, reviews and book titles are never translated. */
/* EN_READY comes from the server (lib/i18n.ts, BOOKLY_EN_READY): English shows in settings but stays locked until it's on.
   The English bundle (public/app.en.js) is the same code with its Arabic text swapped at build time (i18n/en.json). */
const STR={ar:{
 'tab.home':'الرئيسية','tab.advisor':'شريك القراءة','tab.browse':'تصفّح','tab.library':'مكتبتي','tab.me':'حسابي','tab.nav':'التنقل','back':'رجوع',
 'set.title':'الإعدادات','set.edit':'عدّل الملف','set.pickUser':'اختار يوزرك','set.guestT':'ما سجّلت دخول','set.guestS':'سجّل عشان تنحفظ مكتبتك وتصير لك صفحة','set.signin':'دخول','set.reader':'قارئ Booksle',
 'g.prefs':'التفضيلات','theme':'المظهر','th.auto':'تلقائي','th.light':'فاتح','th.dark':'داكن',
 'push':'الإشعارات','push.sub':'لما توصلك رسالة أو طلب متابعة','push.install':'أضف Booksle لشاشة جوالك الرئيسية أول، وافتحه من هناك','push.denied':'مقفلة من إعدادات الجوال: فعّلها لـ Booksle من هناك','push.unsup':'متصفحك ما يدعم الإشعارات',
 'push.okT':'تمام، بيوصلك إشعار لما يجيك شي','push.installT':'الإشعارات تشتغل من التطبيق على الشاشة الرئيسية','push.failT':'ما قدرنا نفعّلها، جرّب مرة ثانية',
 'lang':'اللغة','lang.sub':'Language · لغة التطبيق ولغة الكتب','imp':'استيراد مكتبتك','imp.sub':'من تطبيق قراءة ثاني','reqs':'طلبات الكتب','reqs.sub':'الكتب اللي طلبت نضيفها','reqs.open':'{0} تحت المراجعة','reqs.done':'كل طلباتك انردّ عليها','interests':'اهتمامات القراءة','interests.sub':'شريك القراءة والمختارات تتبعها','picked':'{0} مختار','none':'ولا شي',
 'g.privsec':'الخصوصية والأمان','privacy':'الخصوصية','privacy.sub':'حساب خاص، مين يشوفك ويراسلك، والحظر','signsec':'تسجيل الدخول والأمان','signsec.sub':'الإيميل، كلمة المرور، وتذكّر الجهاز',
 'g.admin':'الإدارة','admin.row':'طلبات الكتب والمراجعات','admin.sub':'تشوفها أنت بس','logout':'تسجيل الخروج','loggedOut':'سجّلت خروج',
 'del':'حذف الحساب','del.sub':'حسابك ويومياتك ومراجعاتك تنحذف نهائيًا','del.hint':'يفتح صفحة تأكيد. ما ينحذف شي من ضغطة وحدة.','foot':'Booksle · نكتشف الكتب، ما نبيعها',
 'applang':'لغة التطبيق','applang.sub':'App language','applang.hint':'الأزرار والقوائم والصفحات. لما تختار English، التطبيق كله ينقلب ويصير من اليسار.','soon':'قريبًا','soonT':'الإنجليزي قريبًا، نخلّص ترجمة باقي التطبيق أول',
 'booklang':'لغة الكتب','booklang.sub':'أي طبعات الكتب نوريك أول','booklang.hint':'مراجعات القرّاء تبقى باللغة اللي انكتبت فيها.','bl.ar':'عربي','bl.both':'الاثنين',
 'g.yours':'حسابك','priv':'حساب خاص','priv.on':'يومياتك وريفيوهاتك يشوفها بس اللي توافق على متابعتهم، وتقييمك يدخل في متوسط الكتاب بدون اسمك.','priv.off':'أي أحد يشوف صفحتك ويومياتك، والريفيو اللي تختار له «تحت الكتاب» يطلع لكل القرّاء.',
 'priv.confirm':'تخلّي حسابك عام؟ أي أحد بيشوف يومياتك، وأي طلبات متابعة معلّقة تنقبل.','priv.onT':'صار حسابك خاص','priv.offT':'صار حسابك عام',
 'g.lists':'قوائمك','fvis':'مين يشوف قائمة متابعيني','fgvis':'مين يشوف قائمة اللي أتابعهم','everyone':'الكل','nobody':'ولا أحد','following':'اللي أتابعهم','lists.hint':'لو حسابك خاص، القوائم تنقفل عن غير المتابِعين مهما اخترت هنا.',
 'g.msgs':'الرسائل','dmp':'مين يقدر يراسلني','g.block':'الحظر','blocked':'الحسابات المحظورة','block.hint':'اللي تحظره ما يشوف صفحتك ولا يقدر يراسلك.',
 'g.signin':'الدخول','email':'الإيميل','pw':'غيّر كلمة المرور','rem':'خلّني مسجّل في هذا الجهاز','rem.sub':'ما نسألك عن الدخول مرة ثانية لين تسجّل خروج بنفسك.','rem.onT':'بنخليك مسجّل في هذا الجهاز','rem.offT':'بنطلب منك الدخول إذا انمسحت بيانات المتصفح',
 'g.device':'هذا الجهاز','wipe':'امسح بياناتي من هذا الجهاز','wipe.acc':'ويسجّل خروجك هنا. حسابك وما فيه يبقى محفوظ','wipe.guest':'مكتبتك وقوائمك تنمسح','wipe.confirm':'اضغط مرة ثانية للتأكيد',
 'saved':'حفظناها','saveFail':'ما قدرنا نحفظها','upd':'تحقق من التحديث','upd.checking':'نشيّك…','upd.latest':'عندك آخر نسخة',
 'pol':'الخصوصية والشروط','pol.sub':'وش نحفظ من بياناتك، وكيف تحذفها',
 'help':'المساعدة والتواصل','help.sub':'مشكلة، اقتراح، أو سؤال','g.contact':'راسلنا','c.bug':'مشكلة في التطبيق','c.bug.sub':'شي ما يشتغل أو يطلع غلط','c.idea':'اقتراح أو ميزة','c.idea.sub':'وش تبي نضيف أو نحسّن','c.acc':'حسابي وبياناتي','c.acc.sub':'الدخول، الخصوصية، أو حذف بياناتك','c.other':'شي ثاني','c.other.sub':'أي سؤال أو ملاحظة','c.hint':'يفتح تطبيق الإيميل برسالة جاهزة فيها نسخة التطبيق، عشان نفهم طلبك أسرع.','c.mail':'إيميل التواصل','c.copy':'انسخ','c.copied':'نسخنا الإيميل','c.req':'كتاب مو موجود؟','c.req.sub':'اطلب نضيفه لـ Booksle','c.line':'اكتب رسالتك فوق هذا الخط','c.guest':'بدون حساب',
 'tour.again':'اعرض الجولة مرة ثانية','tour.sub':'وين كل شي في Booksle، في ٣٠ ثانية',
 'pro.row.sub':'الشارة، ٢٥ رسالة مع شريك القراءة، ثيمات','pro.row.on':'مفعّل عندك','pro.priceS':'٧٫٩٩ ر.س','pro.active':'مفعّل',
 'pro.on':'مفعّل عندك. شكرًا إنك معنا.','pro.price':'٧٫٩٩ ريال بالشهر · الاشتراك قريبًا','pro.g.feat':'وش يعطيك Pro','pro.g.theme':'الثيمات',
 'pro.f1':'الشارة جنب اسمك','pro.f1s':'في صفحتك ومراجعاتك والرسائل','pro.f2':'٢٥ رسالة باليوم مع شريك القراءة','pro.f2s':'المجاني ١٠ رسائل',
 'pro.f3':'ثيمات للتطبيق','pro.f3s':'غيّر لون Booksle كله','pro.f4':'إحصائيات السنة','pro.f4s':'سنتك في القراءة كاملة، وملخصها',
 'pro.f5':'أشكال إضافية لكرت المشاركة','pro.f5s':'لما تشارك تقييمك','pro.f6':'٢٠ طلب كتاب باليوم','pro.f6s':'المجاني ٥ طلبات','pro.f7':'ثيمات لرفّك','pro.f7s':'نجدي، حجازي، جنوبي، شمالي، وشرقي','pro.theme':'لون التطبيق','pro.theme.sub':'يتغيّر على هذا الجهاز',
 'pro.theme.lock':'متاحة لمشتركين Pro','pro.foot':'الاشتراك ما فتح للحين. أول ما يفتح، تقدر تشترك من هنا.',
 'acc.coral':'مرجاني','acc.blue':'أزرق','acc.green':'أخضر','acc.violet':'بنفسجي','acc.amber':'عنبري',
},en:{
 'tab.home':'Home','tab.advisor':'Reading partner','tab.browse':'Browse','tab.library':'Library','tab.me':'Profile','tab.nav':'Navigation','back':'Back',
 'set.title':'Settings','set.edit':'Edit profile','set.pickUser':'Choose a username','set.guestT':'You’re not signed in','set.guestS':'Sign in to save your library and get your own page','set.signin':'Sign in','set.reader':'Booksle reader',
 'g.prefs':'Preferences','theme':'Appearance','th.auto':'Auto','th.light':'Light','th.dark':'Dark',
 'push':'Notifications','push.sub':'When you get a message or a follow request','push.install':'Add Booksle to your home screen first, then open it from there','push.denied':'Turned off in your phone settings: turn them on for Booksle there','push.unsup':'Your browser doesn’t support notifications',
 'push.okT':'Done, we’ll notify you when something comes in','push.installT':'Notifications work from the home-screen app','push.failT':'Couldn’t turn them on, try again',
 'lang':'Language','lang.sub':'اللغة · App and book language','imp':'Import your library','imp.sub':'From another reading app','reqs':'Book requests','reqs.sub':'Books you asked us to add','reqs.open':'{0} under review','reqs.done':'All your requests have been answered','interests':'Reading interests','interests.sub':'Your reading partner and picks follow these','picked':'{0} picked','none':'None',
 'g.privsec':'Privacy & security','privacy':'Privacy','privacy.sub':'Private account, who can see and message you, blocking','signsec':'Sign-in & security','signsec.sub':'Email, password and remember this device',
 'g.admin':'Admin','admin.row':'Book requests and reviews','admin.sub':'Only you can see this','logout':'Log out','loggedOut':'You’re signed out',
 'del':'Delete account','del.sub':'Your account, diary and reviews are deleted for good','del.hint':'Opens a confirmation page. Nothing is deleted in one tap.','foot':'Booksle · We help you find books. We don’t sell them.',
 'applang':'App language','applang.sub':'لغة التطبيق','applang.hint':'Buttons, menus and pages. With English, the whole app flips to left-to-right.','soon':'Soon','soonT':'English is coming soon',
 'booklang':'Book language','booklang.sub':'Which editions we show you first','booklang.hint':'Readers’ reviews stay in the language they were written in.','bl.ar':'Arabic','bl.both':'Both',
 'g.yours':'Your account','priv':'Private account','priv.on':'Only people you approve see your diary and reviews. Your rating still counts in the book’s average, without your name.','priv.off':'Anyone can see your page and diary, and reviews you post «under the book» show to every reader.',
 'priv.confirm':'Make your account public? Anyone will see your diary, and pending follow requests will be accepted.','priv.onT':'Your account is now private','priv.offT':'Your account is now public',
 'g.lists':'Your lists','fvis':'Who can see my followers','fgvis':'Who can see who I follow','everyone':'Everyone','nobody':'No one','following':'People I follow','lists.hint':'If your account is private, your lists are hidden from non-followers whatever you pick here.',
 'g.msgs':'Messages','dmp':'Who can message me','g.block':'Blocking','blocked':'Blocked accounts','block.hint':'People you block can’t see your page or message you.',
 'g.signin':'Sign-in','email':'Email','pw':'Change password','rem':'Keep me signed in on this device','rem.sub':'We won’t ask you to sign in again until you sign out yourself.','rem.onT':'You’ll stay signed in on this device','rem.offT':'We’ll ask you to sign in if browser data is cleared',
 'g.device':'This device','wipe':'Clear my data from this device','wipe.acc':'And signs you out here. Your account and everything in it stays saved','wipe.guest':'Your library and lists are cleared','wipe.confirm':'Tap again to confirm',
 'saved':'Saved','saveFail':'Couldn’t save it','upd':'Check for updates','upd.checking':'Checking…','upd.latest':'You’re up to date',
 'pol':'Privacy & terms','pol.sub':'What we keep about you and how to delete it',
 'help':'Help & contact','help.sub':'A problem, an idea or a question','g.contact':'Email us','c.bug':'Report a problem','c.bug.sub':'Something isn’t working right','c.idea':'Suggest an idea','c.idea.sub':'What we should add or improve','c.acc':'Account and data','c.acc.sub':'Signing in, privacy, or deleting your data','c.other':'Something else','c.other.sub':'Any question or note','c.hint':'Opens your email app with a ready message that includes the app version, so we can help faster.','c.mail':'Contact email','c.copy':'Copy','c.copied':'Email copied','c.req':'Missing a book?','c.req.sub':'Ask us to add it to Booksle','c.line':'Write your message above this line','c.guest':'no account',
 'tour.again':'Show the tour again','tour.sub':'Where everything is in Booksle, in 30 seconds',
 'pro.row.sub':'The badge, 25 reading-partner messages, themes','pro.row.on':'Active','pro.priceS':'SAR 7.99','pro.active':'Active',
 'pro.on':'Active. Thanks for being with us.','pro.price':'SAR 7.99 a month · subscriptions soon','pro.g.feat':'What Pro gives you','pro.g.theme':'Themes',
 'pro.f1':'The badge next to your name','pro.f1s':'On your page, reviews and messages','pro.f2':'25 reading-partner messages a day','pro.f2s':'Free gets 10',
 'pro.f3':'App themes','pro.f3s':'Change the colour of all of Booksle','pro.f4':'Year stats','pro.f4s':'Your whole reading year, summed up',
 'pro.f5':'More share-card styles','pro.f5s':'When you share a rating','pro.f6':'20 book requests a day','pro.f6s':'Free gets 5','pro.f7':'Themes for your shelf','pro.f7s':'Najdi, Hijazi, Southern, Northern and Eastern','pro.theme':'App colour','pro.theme.sub':'Changes on this device',
 'pro.theme.lock':'For Pro members','pro.foot':'Subscriptions aren’t open yet. When they open, you can subscribe here.',
 'acc.coral':'Coral','acc.blue':'Blue','acc.green':'Green','acc.violet':'Violet','acc.amber':'Amber',
}};
function T(k,...a){let s=STR[UIL][k]??STR.ar[k]??k;a.forEach((x,i)=>{s=s.split('{'+i+'}').join(x)});return s}
/* switching reloads the app so every screen (and the tab bar from the server) redraws in the new language */
function setUiLang(l){try{localStorage.setItem('bookly-ui-lang',l==='en'?'en':'ar')}catch(e){}location.reload()}
document.documentElement.lang=UIL;document.documentElement.dir=UIL==='en'?'ltr':'rtl';
{const nav=document.querySelector('.tabbar');if(nav){nav.setAttribute('aria-label',T('tab.nav'));if(UIL!=='ar')nav.querySelectorAll('a[data-v]').forEach(a=>{const n=[...a.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());if(n)n.textContent=T('tab.'+a.dataset.v)})}}
const rnd=(a,b)=>a+Math.random()*(b-a);
const OL={ar:'العربية',en:'الإنجليزية',zh:'الصينية',ja:'اليابانية',ko:'الكورية',tr:'التركية',fa:'الفارسية',ur:'الأردية',hi:'الهندية',sv:'السويدية',da:'الدنماركية',nl:'الهولندية',pl:'البولندية',cs:'التشيكية',sr:'الصربية',hu:'المجرية',fr:'الفرنسية',ru:'الروسية',es:'الإسبانية',pt:'البرتغالية',de:'الألمانية',no:'النرويجية',it:'الإيطالية',he:'العبرية',el:'اليونانية'};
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
  if(d.custom&&typeof d.custom==='object')for(const[k,v]of Object.entries(d.custom).slice(0,200))if(/^u[a-z0-9]+$/.test(k)&&v&&v.t)o.custom[k]={t:String(v.t).slice(0,120),a:String(v.a||'').slice(0,80),isbn:String(v.isbn||'').replace(/\D/g,'').slice(0,13),lang:v.lang==='en'?'en':'ar',...(typeof v.img==='string'&&/^https:\/\/[^\s"'<>]{1,400}$/.test(v.img)?{img:v.img}:{}),...(typeof v.pub==='string'&&v.pub?{pub:v.pub.slice(0,120)}:{}),...(+v.pages>0&&+v.pages<20000?{pages:Math.round(+v.pages)}:{}),...(/^[0-9a-f-]{36}$/.test(v.rq||'')?{rq:v.rq}:{}),...(v.ask?{ask:1}:{}),...(v.rj?{rj:1}:{})};   /* cover, publisher and pages stay too (they used to be dropped on every load) */
  if(d.lib&&typeof d.lib==='object')for(const[k,v]of Object.entries(d.lib))if(v&&typeof v==='object'){const e={};
    if(['read','reading','want'].includes(v.st))e.st=v.st;if(v.fav)e.fav=1;if(v.own)e.own=1;if(v.fc)e.fc=1;if(v.ed==='ar'||v.ed==='en')e.ed=v.ed;
    if(typeof v.r==='number'&&Number.isInteger(v.r*2)&&v.r>=1&&v.r<=5)e.r=v.r;if(v.rev)e.rev=String(v.rev).slice(0,5000);if(v.notes)e.notes=String(v.notes).slice(0,5000);
    if(v.sp&&typeof v.sp.u==='string'&&/^https:\/\/[^/]+\/storage\/v1\/object\/public\/spines\/[\w-]+\/[\w-]+\.jpg$/.test(v.sp.u)&&+v.sp.a>0&&+v.sp.a<1)e.sp={u:v.sp.u,a:+v.sp.a,...(v.sp.sh?{sh:1}:{})};   // a photo of its spine (spineCam); sh: also shared with every reader
    if(Number.isInteger(v.pg)&&v.pg>0&&v.pg<=100000)e.pg=v.pg;if(v.ls&&Number.isFinite(+v.ls.at)&&Number.isInteger(v.ls.m)&&v.ls.m>0&&v.ls.m<=1440)e.ls={at:+v.ls.at,m:v.ls.m};   // reading sessions: last page, last session
    if(/^\d{4}-\d{2}-\d{2}$/.test(v.fin||''))e.fin=v.fin;if(/^\d{4}-\d{2}-\d{2}$/.test(v.start||''))e.start=v.start;if(e.st==='want'&&/^\d{4}-\d{2}-\d{2}$/.test(v.at||''))e.at=v.at;o.lib[k]=e}
  o.nope=(d.nope||[]).filter(x=>typeof x==='string');o.seen=(d.seen||[]).filter(x=>typeof x==='string').slice(-400);
  o.lists=(d.lists||[]).filter(l=>l&&l.id).slice(0,50).map(l=>({id:String(l.id),name:String(l.name||'قائمة').slice(0,60),ws:(l.ws||[]).filter(x=>typeof x==='string')}));
  if(d.goals)for(const[k,v]of Object.entries(d.goals))if(/^\d{4}-\d{2}$/.test(k)&&Number.isInteger(v))o.goals[k]=Math.max(1,Math.min(50,v));
  o.gone=goneClean(d.gone);return o};
/* books taken out of the library, with the time: the account keeps this list so every other device drops them too
   (merging is a union, so without it a phone that still had a book would put it back). Kept 180 days, at most 2000. */
function goneClean(g){const o={},now=Date.now();if(g&&typeof g==='object')Object.entries(g).filter(([k,t])=>/^[A-Za-z0-9_-]{1,80}$/.test(k)&&Number.isFinite(+t)&&now-t<180*864e5).sort((a,b)=>b[1]-a[1]).slice(0,2000).forEach(([k,t])=>o[k]=+t);return o}
try{const r=localStorage.getItem(LS);if(r)S=clean(JSON.parse(r));else{const old=JSON.parse(localStorage.getItem('bookly-v1')||'null');
  if(old){S.lang=old.lang||'both';S.likes=old.likes||[];(old.read||[]).forEach(w=>S.lib[w]={st:'read'});(old.want||[]).forEach(id=>{const w=id.replace(/-en$/,'');S.lib[w]=S.lib[w]||{st:'want',ed:id.endsWith('-en')?'en':'ar'}});S.nope=old.nope||[]}}}catch(e){}
let ACC=null,busy=false,again=false,tm=null;
/* things held in memory for one signed-in reader (chat, other readers' pages, my page): dropped when the account changes */
const RESETS=[];const resetSession=()=>RESETS.forEach(f=>{try{f()}catch(e){}});
const freshS=()=>({v:2,lang:S.lang,likes:[],lib:{},nope:[],seen:[],lists:[],goals:{},custom:{},gone:{}});
function persisted(){for(const id in S.custom){const c=S.custom[id];if(c.pending&&S.lib[id]&&Object.keys(S.lib[id]).some(k=>k!=='ed'&&S.lib[id][k])){delete c.pending;if(!c.rq)c.ask=1}}   /* kept for real now: it also goes to us for review (reqSync) */
  const gone=goneClean(S.gone);for(const id in S.lib)delete gone[id];
  return {...S,custom:Object.fromEntries(Object.entries(S.custom).filter(([,c])=>!c.pending)),gone}}
/* changes made on this device that the account hasn't received yet (weak signal, app closed mid-save).
   They win over the account's older copy when it's merged in, and are sent again until they arrive. */
const LSD='bookly-unsynced';let DIRTY=(()=>{try{return JSON.parse(localStorage.getItem(LSD)||'null')}catch(e){return null}})(),GEN=0,retryT=0;
function markDirty(w){if(!ACC)return;if(!DIRTY||DIRTY.id!==ACC.id)DIRTY={id:ACC.id,lib:[],all:0};if(w){if(!DIRTY.lib.includes(w))DIRTY.lib.push(w)}else DIRTY.all=1;try{localStorage.setItem(LSD,JSON.stringify(DIRTY))}catch(e){}}
function clearDirty(){DIRTY=null;try{localStorage.removeItem(LSD)}catch(e){}}
function save(w){GEN++;try{localStorage.setItem(LS,JSON.stringify(persisted()))}catch(e){}if(ACC){markDirty(w);clearTimeout(tm);tm=setTimeout(push,700)}}
async function push(){if(!ACC||!ACC.synced||!window.BooklyAuth)return;if(busy){again=true;return}busy=true;const g=GEN,me=ACC.id;
  try{await window.BooklyAuth.save(JSON.parse(JSON.stringify(persisted())));if(g===GEN&&ACC&&ACC.id===me)clearDirty()}
  catch(e){toast('ما قدرنا نحفظ في حسابك، نحاول مرة ثانية');clearTimeout(retryT);retryT=setTimeout(push,15000)}
  busy=false;if(again){again=false;push()}}
addEventListener('online',()=>{if(DIRTY&&ACC&&ACC.synced)push()});
function mergeState(d){const c=clean(d),inCloud=new Set(Object.keys(c.lib));c.lib={...S.lib,...c.lib};
  const mine=DIRTY&&ACC&&DIRTY.id===ACC.id?DIRTY:null,mineLib=new Set(mine?mine.lib:[]);
  /* removed on another device (or by the account): drop this device's copy, unless it was changed here since */
  const gone={...goneClean(S.gone)};for(const[k,t]of Object.entries(c.gone))gone[k]=Math.max(gone[k]||0,t);
  for(const w in gone){if(inCloud.has(w)&&!(w in c.gone))continue;if(mineLib.has(w)&&S.lib[w]){delete gone[w];continue}if(!inCloud.has(w))delete c.lib[w];else delete gone[w]}
  c.gone=gone;
  if(mine){for(const w of mine.lib){if(S.lib[w])c.lib[w]=S.lib[w];else delete c.lib[w]}
    if(mine.all){c.lists=[...S.lists,...c.lists.filter(l=>!S.lists.some(x=>x.id===l.id))];c.goals={...c.goals,...S.goals};c.lang=S.lang}}c.custom={...S.custom,...c.custom};c.nope=[...new Set([...c.nope,...S.nope])];c.seen=[...new Set([...c.seen,...S.seen])].slice(-400);
  if(!(mine&&mine.all)){c.lists=[...c.lists,...S.lists.filter(l=>!c.lists.some(x=>x.id===l.id))];c.goals={...S.goals,...c.goals}}c.likes=[...new Set([...c.likes,...S.likes])];return c}
/* signed in = signed in, even if the library download fails on a weak connection: keep the account,
   retry the download quietly, and never upload until the cloud copy has been merged in */
/* one download at a time: sign-in reports itself several times on launch (initial session, signed in, token refresh)
   and each report used to start its own download of the library (4 requests on every launch) */
async function syncIn(n){n=n||0;if(!ACC||ACC.synced||!window.BooklyAuth)return;const me=ACC.id;if(syncIn.on===me)return;syncIn.on=me;
  try{const d=await window.BooklyAuth.load();syncIn.on=0;if(!ACC||ACC.id!==me)return;if(d&&d.v===2){S=mergeState(d);build()}ACC.synced=true;
    /* nothing new on this device: keep the copy here, don't send the account the same library back */
    if(d&&!DIRTY&&JSON.stringify(persisted())===JSON.stringify(d)){try{localStorage.setItem(LS,JSON.stringify(persisted()))}catch(e){}}else save();render(true)}
  catch(e){syncIn.on=0;setTimeout(()=>syncIn(n+1),Math.min(2000*2**n,30000))}}
/* the reader's own profile, kept on this phone so their photo and name show at once on launch (the server copy replaces
   it a moment later). One profile only; cleared on sign-out. */
const profCache={get(id){try{const p=JSON.parse(localStorage.getItem('bookly-prof')||'null');return p&&p.id===id?p:null}catch(e){return null}},
  set(p){try{if(p)localStorage.setItem('bookly-prof',JSON.stringify(p));else localStorage.removeItem('bookly-prof')}catch(e){}}};
/* Profile photo flicker: the first draw happens before sign-in is confirmed, so the top bar showed the guest icon, then
   your initial, then an empty circle while the photo loaded. Start from the last signed-in profile instead (sign-in
   confirms it moments later; signed out, it is dropped), and load that photo eagerly. */
let BOOTP=(()=>{try{return JSON.parse(localStorage.getItem('bookly-prof')||'null')}catch(e){return null}})();
async function setAccount(u){const id=u&&u.id;if(!u&&BOOTP){BOOTP=null;profCache.set(null);if(!ACC)render(true)}if((ACC&&ACC.id)===id){if(ACC&&!ACC.synced)syncIn();if(ACC&&!ACC.pl)loadProfile();return}
  clearTimeout(tm);clearTimeout(retryT);again=false;resetSession();if(DIRTY&&DIRTY.id!==id)clearDirty();
  if(!u){const was=!!ACC;ACC=null;PROF=null;cvReset();if(was){profCache.set(null);S={...freshS(),lang:'both'};try{localStorage.removeItem(LS)}catch(e){}build();render(true)}return}
  /* straight from one account to another: start from an empty library, never merge the last reader's into this one */
  if(ACC){S=freshS();cvReset();try{localStorage.removeItem(LS)}catch(e){}build()}
  ACC={id,email:u.email||'',name:(u.user_metadata||{}).name||'',synced:false};PROF=profCache.get(id);render(true);note();syncIn();loadProfile()}
/* Only an explicit sign-out logs you out. A missing session while a saved one still exists means the token
   refresh hit a network blip (common on phones waking up): keep the account and retry quietly. */
/* «خلّني مسجّل»: on by default; the server keeps a long-lived sign-in so a wiped browser storage doesn't sign you out */
const remF=()=>`<label class="chk rem"><input type="checkbox" id="remB" ${(()=>{try{return localStorage.getItem('bookly-remember')!=='0'}catch(e){return true}})()?'checked':''}><span>خلّني مسجّل في هذا الجهاز</span></label>`;
function remSet(){const b=$('remB');if(!b)return;try{localStorage.setItem('bookly-remember',b.checked?'1':'0')}catch(e){}}
const hasSaved=()=>{try{return!!localStorage.getItem('bookly-auth')}catch(e){return false}};
/* the user saved with the session: lets the app open signed in at once, before the token refresh answers */
const savedUser=()=>{try{const s=JSON.parse(localStorage.getItem('bookly-auth')||'null');return s&&s.user&&s.user.id?s.user:null}catch(e){return null}};
let rcT=0,rcN=0;function recheck(){clearTimeout(rcT);if(!hasSaved()){setAccount(null);return}
  const su=savedUser();if(su&&!ACC)setAccount(su);
  rcT=setTimeout(()=>{rcN++;const A=window.BooklyAuth;if(!A)return;A.user().then(u=>{if(u){rcN=0;setAccount(u)}else recheck()}).catch(recheck)},Math.min(1500*2**Math.min(rcN,5),30000))}
function authBoot(){const A=window.BooklyAuth;const su=savedUser();if(su&&!ACC)setAccount(su);if(!A)return;A.user().then(u=>u?(rcN=0,setAccount(u)):recheck()).catch(recheck)}
addEventListener('bookly-auth-ready',authBoot);
addEventListener('bookly-auth',e=>{const d=e.detail||{};if(d.user){rcN=0;setAccount(d.user)}else if(d.event==='SIGNED_OUT')setAccount(null);else recheck()});
addEventListener('online',()=>{rcN=0;if(hasSaved())authBoot()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&hasSaved()){rcN=0;authBoot();if(ACC&&!ACC.synced)syncIn()}});
const L=w=>S.lib[w]||{};
const setL=(w,patch)=>{const prev=L(w).st,e={...L(w),...patch};if(patch.st==='want'&&prev!=='want'&&!patch.at)e.at=today();if('st' in patch&&patch.st!=='want')delete e.at;Object.keys(e).forEach(k=>{if(e[k]===null||e[k]===undefined||e[k]===''||e[k]===0)delete e[k]});if(Object.keys(e).length){S.lib[w]=e;if(S.gone)delete S.gone[w]}else{delete S.lib[w];(S.gone=S.gone||{})[w]=Date.now()}save(w)};
/* the reading status, set from the book page or the book options sheet */
function setSt(id,st,lang){const l=L(id),patch={st,ed:lang||l.ed||edOf(W[id]).lang};if(st==='read'){patch.fin=l.fin||today();patch.start=l.start||null}if(st==='reading')patch.start=l.start||today();if(st!=='read')patch.fin=null;setL(id,patch);
  st==='want'?toast('انضاف لـ«أبي أقرأها»',{t:'شوف القائمة',h:wantHref()}):toast(st==='read'?'مبروك، انضاف لقائمة «قرأته»':'بالتوفيق في القراءة')}

/* ================= CATALOGUE ================= */
let W={},WORKS=[];
/* Search index: each work's searchable text (titles, authors, themes, subjects, categories), normalised once and kept per
   work object. Searching used to normalise all ~11,000 works on every keystroke: the first one froze the page for about
   2 seconds and each later one for 0.2 to 0.9. build() makes new objects, so a rebuilt catalogue is indexed again,
   in small slices while the browser is idle (never one long task). */
const HAY=new WeakMap();
const hayOf=w=>{let h=HAY.get(w);if(h==null){h=norm([...Object.values(w.eds).map(e=>e.t),aName(w,'ar'),aName(w,'en'),...w.th,...w.s.map(s=>s.split(':')[1]),...catOf(w).map(c=>CATBY[c][1])].join(' '));HAY.set(w,h)}return h};
const idle=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:2000}):setTimeout(f,50);
function hayWarm(){const list=WORKS;let i=0;const step=d=>{if(list!==WORKS)return;const end=performance.now()+Math.min(d&&d.timeRemaining?d.timeRemaining():8,12);
  while(i<list.length&&performance.now()<end)hayOf(list[i++]);if(i<list.length)idle(step)};idle(step)}
function build(){W={};WORKS=[];
  WL.forEach(w=>{const o={...w,eds:{}};if(w.ar)o.eds.ar={...w.ar,lang:'ar',img:w.ar.img||null};if(w.en)o.eds.en={...w.en,lang:'en',img:w.en.img||null};W[w.id]=o;WORKS.push(o)});
  Object.entries(S.custom).forEach(([id,c])=>{const o={id,custom:1,aName:c.a,ak:null,s:[],m:[],th:[],y:null,ol:c.lang,dif:null,d:c.rq&&!c.rj?'كتاب أضفته بنفسك إلى مكتبتك. وصلنا، وإذا راجعناه واعتمدناه يصير في Booksle للكل.':'كتاب أضفته بنفسك إلى مكتبتك.',eds:{}};
    o.eds[c.lang]={t:c.t,lang:c.lang,isbn:c.isbn||null,img:c.img||null,pub:c.pub||undefined,pages:c.pages||undefined};W[id]=o;WORKS.push(o)});hayWarm()}
build();
const catalog=()=>WORKS.filter(w=>!w.custom);
const AUC=()=>{if(AUC.w===WORKS&&AUC.n===WORKS.length)return AUC.m;const m={};for(const w of WORKS)if(!w.custom&&w.ak)m[w.ak]=(m[w.ak]||0)+1;AUC.w=WORKS;AUC.n=WORKS.length;AUC.m=m;return m};
/* a long grid of books shows 48 at a time and adds more as you scroll (thousands of cards at once froze phones) */
const CHUNK=48;
function gridHTML(list,attrs){gridHTML.q=list;return `<div class="grid"${attrs||''} data-lazy="${list.length}">${list.slice(0,CHUNK).map(card).join('')}</div>${list.length>CHUNK?'<button type="button" class="btn wide grid-more" data-more>عرض المزيد</button>':''}`}
function wireGrid(root){const g=root.querySelector('[data-lazy]'),b=root.querySelector('[data-more]');if(!g||!b)return;const list=gridHTML.q;let n=CHUNK;
  const more=()=>{if(!g.isConnected)return io&&io.disconnect();g.insertAdjacentHTML('beforeend',list.slice(n,n+CHUNK).map(card).join(''));n+=CHUNK;if(n>=list.length){b.remove();io&&io.disconnect()}};
  b.onclick=more;const io='IntersectionObserver' in window?new IntersectionObserver(e=>{if(e[0].isIntersecting)more()},{rootMargin:'600px'}):null;io&&io.observe(b)}
const isbn13=s=>{s=String(s||'').replace(/[^0-9Xx]/g,'');if(s.length===13)return s;if(s.length!==10)return null;const b='978'+s.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=(+b[i])*(i%2?3:1);return b+((10-t%10)%10)};
function edOf(w,force){const e=w.eds,pref=force||L(w.id).ed;if(pref&&e[pref])return e[pref];
  if(S.lang==='ar'&&e.ar)return e.ar;if(S.lang==='en'&&e.en)return e.en;if(e.ar&&e.ar.img)return e.ar;return e.ar||e.en}
const aKey=w=>w.ak;
function aName(w,lang){if(w.custom)return w.aName||'كاتب غير معروف';const a=AU[w.ak];if(lang==='en')return a[1]+(w.co?', '+w.co:'');return a[0]+(w.co?' وآخرون':'')}
const yTxt=w=>w.y==null?null:(typeof w.y==='number'?(w.yNote?w.yNote+' ':'')+num(w.y):DL('year',w.y));
const catOf=w=>w.s.map(x=>x.split(':')[0]);
const subOf=w=>w.s.map(x=>x.split(':')[1]);
const gLabel=w=>w.custom?'كتاب مضاف':subOf(w)[0]||CATBY[catOf(w)[0]]?.[1]||'';
const lenOf=w=>{const p=w.eds.ar?.pages||w.eds.en?.pages;return p?(p<250?'قصير':p<=450?'متوسط':'طويل'):({قصير:'قصير',متوسط:'متوسط',طويل:'طويل'}[w.len]||'متوسط')};/* w.len is catalogue data (always Arabic); the values are UI words, so the English bundle shows them in English */
/* a work's tags never change once loaded: build them once (home ranks the whole catalogue with them) */
const TAGC=new WeakMap();const tags=w=>{let t=TAGC.get(w);if(!t){t=[...w.s,...w.s.map(x=>x.split(':')[0]),...w.m,...w.th,'@'+w.ak,lenOf(w)];TAGC.set(w,t)}return t};
const col=w=>PAL[hash(w.id)%PAL.length];
/* half stars too (a review can be 3.5): the half star is filled on its leading side */
// One glyph run filled to the rating (like starsHTML), so empty and half stars look the same everywhere and never wrap.
const stars=r=>{r=Math.max(0,Math.min(5,+r||0));if(!r)return '';return `<span class="stc" style="--v:${r/5*100}%" role="img" aria-label="${num(r)} من ٥">★★★★★</span>`};
/* covers: lists use the small thumbnail; big=1 (book page, shelf pop-up, scan result) uses the full cover. The first few covers of each screen load straight away, the rest when scrolled near. */
let FACE_N=0;
/* A reader's own photo of a cover the catalogue lacks (coverSuggest in social.js): they see it at once, everyone else
   after an admin approves it. Kept per account on this device and refreshed from the server with the profile. */
let MYCV={};try{const c=JSON.parse(localStorage.getItem('bookly-mycv')||'null');if(c&&c.m)MYCV=c.m}catch(e){}
const CV_RE=/^https:\/\/[^/]+\/storage\/v1\/object\/public\/cover-suggestions\/[\w-]+\/[\w-]+\.jpg$/;
const myCv=(id,l)=>{const x=MYCV[id+':'+l];return x&&typeof x.u==='string'&&CV_RE.test(x.u)?x:null};
const cvSave=()=>{try{localStorage.setItem('bookly-mycv',JSON.stringify({m:MYCV}))}catch(e){}};
const cvReset=()=>{MYCV={};try{localStorage.removeItem('bookly-mycv')}catch(e){}};
/* Covers already shown once in this visit. When a screen is drawn again (fresh data arrives, coming back to a tab) the
   cover is a new element; with decoding="async" the phone paints the drawn stand-in for a few frames before the picture
   it already holds, so the books flicker. A cover seen before is asked for at once and decoded with the frame. */
const SEEN=new Set;document.addEventListener('load',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&t.parentNode&&t.parentNode.classList.contains('bk'))SEEN.add(t.getAttribute('src'))},true);
const rr=ed=>ed.rare?'<span class="rr" aria-label="طبعة نادرة">نادرة</span>':'';
function face(w,ed,big){ed=ed||edOf(w);const own=!ed.img&&myCv(w.id,ed.lang);if(ed.img||own){const src=own?own.u:!big&&ed.th||ed.img,n=FACE_N++,seen=SEEN.has(src),ld=seen?'loading="eager"':big||n<4?'loading="eager" fetchpriority="high"':'loading="lazy"';const c=col(w),c2=PAL[(hash(w.id)>>>3)%PAL.length];return `<div class="bk" ${ed.lang==='en'?'dir="ltr"':''} style="background:linear-gradient(160deg,${c},${c2})"><div class="r"></div><div class="t">${esc(ed.t)}</div><div class="a">${esc(aName(w,ed.lang))}</div><img src="${esc(src)}" alt="غلاف ${esc(ed.t)}" ${ld} decoding="${seen?'sync':'async'}" referrerpolicy="no-referrer" onerror="this.remove()">${rr(ed)}</div>`}
  const c=col(w),c2=PAL[(hash(w.id)>>>3)%PAL.length];
  return `<div class="bk" ${ed.lang==='en'?'dir="ltr"':''} style="background:linear-gradient(160deg,${c},${c2})"><div class="r"></div><div class="t">${esc(ed.t)}</div><div class="a">${esc(aName(w,ed.lang))}</div>${rr(ed)}</div>`}
const RIB='<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1.5 1.5h11v13L7 10.8 1.5 14.5z"/></svg>';
const wantHref=()=>PROF&&PROF.username?'#shelf-want-'+PROF.username:'#library';
function wantBtn(id,cls,txt){const st=L(id).st;if(st==='read'||st==='reading'||!W[id])return '';const on=st==='want',t=edOf(W[id]).t;
  return `<button type="button" class="wq${cls?' '+cls:''}" data-wq="${id}" aria-pressed="${on}" aria-label="${on?'شيل «'+esc(t)+'» من «أبي أقرأها»':'أضف «'+esc(t)+'» لـ«أبي أقرأها»'}">${RIB}${txt?`<span>${on?'في قائمتك':'أبي أقرأه'}</span>`:''}</button>`}
/* one pulse when a button turns on (not when it turns off); the class goes when the animation ends */
function popOnce(b){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');const end=()=>{b.classList.remove('pop');b.removeEventListener('animationend',end)};b.addEventListener('animationend',end);setTimeout(end,600)}
function toggleWant(id){const w=W[id];if(!w)return;const st=L(id).st;if(st==='read'||st==='reading')return;
  if(st==='want'){setL(id,{st:null,at:null});toast('شلناه من «أبي أقرأها»')}else{setL(id,{st:'want',ed:edOf(w).lang});toast('انضاف لـ«أبي أقرأها»',{t:'شوف القائمة',h:wantHref()})}
  document.querySelectorAll(`[data-wq="${id}"]`).forEach(b=>{const on=L(id).st==='want';b.setAttribute('aria-pressed',on);if(on)popOnce(b);const sp=b.querySelector('span');if(sp)sp.textContent=on?'في قائمتك':'أبي أقرأه';b.setAttribute('aria-label',(on?'شيل «':'أضف «')+edOf(w).t+(on?'» من «أبي أقرأها»':'» لـ«أبي أقرأها»'))})}
/* opt: the reader's own shelf, so the cover also gets «…» (book options). The play or want button keeps its corner. */
const cardH=(w,opt)=>{const ed=edOf(w),rd=L(w.id).st==='reading',r=!rd&&L(w.id).r,q=rd?`<button type="button" class="wq pl-q" data-play="${w.id}" aria-label="ابدأ جلسة قراءة: ${esc(ed.t)}">${PLAY}</button>`:wantBtn(w.id);const wrap=q||opt;return `${wrap?`<div class="bcw"${opt?` data-lp="${w.id}"`:''}${rd?` style="--pp:${ssPct(w)||0}%"`:''}>`:''}<a class="bc" href="#book-${w.id}">${rd?fillCover(w,ssPct(w),1,ed):face(w,ed)}<b ${xd(ed.lang)}>${esc(ed.t)}</b><span>${esc(aName(w,'ar'))}</span>${rd?`<span class="bc-p">${pctLine(w)}</span>`:r?`<span class="st">${stars(r)}</span>`:`<span>${esc(gLabel(w))}${w.y&&typeof w.y==='number'?' · '+num(w.y):''}</span>`}</a>${q||''}${opt?bkoBtn(w.id,q?' alt':''):''}${wrap?'</div>':''}`};
const card=w=>cardH(w);
const wide=w=>{const ed=edOf(w);return `<a class="bw" href="#book-${w.id}" style="text-decoration:none;color:inherit">${face(w,ed)}<div><b ${xd(ed.lang)}>${esc(ed.t)}</b><span>${esc(aName(w,'ar'))}</span><div class="meta"><i>${esc(gLabel(w))}</i>${typeof w.y==='number'?`<i>${num(w.y)}</i>`:''}${L(w.id).r?`<i style="color:var(--gold)">${stars(L(w.id).r)}</i>`:''}</div><p>${esc(w.d)}</p></div></a>`};
const toast=(m,act)=>{const t=$('toast');if(act){t.innerHTML=`<span>${esc(m)}</span><a href="${act.h}">${esc(act.t)}</a>`;t.classList.add('act')}else{t.textContent=m;t.classList.remove('act')}t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),act?3800:2000)};
const ICO={sun:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',moon:'<svg viewBox="0 0 24 24"><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.5 6.5 0 0 0 10 10z"/></svg>',user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',back:'<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>'};
function theme(){try{return localStorage.getItem('bookly-theme')||'dark'}catch(e){return 'dark'}}
function isDark(){const t=theme();return t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches)}
function applyTheme(){const t=theme(),r=document.documentElement;if(t==='auto')r.removeAttribute('data-theme');else r.dataset.theme=t;
  document.querySelectorAll('meta[name=theme-color]').forEach(m=>{m.removeAttribute('media');m.content=isDark()?'#111113':'#f7f6f2'})}
function setTheme(t){try{localStorage.setItem('bookly-theme',t)}catch(e){}applyTheme();document.querySelectorAll('[data-theme-t]').forEach(b=>{b.innerHTML=isDark()?ICO.sun:ICO.moon;b.setAttribute('aria-label',isDark()?'الوضع الفاتح':'الوضع الداكن')})}
applyTheme();
/* Pro themes: the app's accent colour, per device. Anyone who isn't Pro is put back on coral (see route). */
const ACCENTS=['coral','blue','green','violet','amber'];
function accent(){try{const a=localStorage.getItem('bookly-accent');return ACCENTS.includes(a)?a:'coral'}catch(e){return 'coral'}}
function setAccent(a){try{localStorage.setItem('bookly-accent',a)}catch(e){}const r=document.documentElement;if(a==='coral')r.removeAttribute('data-acc');else r.dataset.acc=a}
const TBI={advisor:'<svg viewBox="0 0 24 24"><path d="M7.3 3h9.4a2.3 2.3 0 0 1 2.3 2.3v10.9a2.3 2.3 0 0 1-2.3 2.3H7.3A2.3 2.3 0 0 1 5 16.2V5.3A2.3 2.3 0 0 1 7.3 3z"/><path d="M15.8 3v15.5"/><path d="M11.6 18.5v2.6l-1.2-.9-1.2.9v-2.6"/><circle cx="8.5" cy="9.8" r="1.1" style="fill:currentColor;stroke:none"/><circle cx="12.3" cy="9.8" r="1.1" style="fill:currentColor;stroke:none"/><path d="M8.5 13c1.1 1.3 2.7 1.3 3.8 0"/></svg>',library:'<svg viewBox="0 0 24 24"><path d="M5 4h4v16H5zM10 4h4v16h-4z"/><path d="m15 5 3.6-.9 3 15.5-3.7.9z"/></svg>',browse:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'};
/* top bar (design/DESIGN_SYSTEM.md §3): scan only where o.scan (home, my library); the account button is always last */
/* the drawn ring and the dropping bookmark in a title play once per visit, not on every page change (it looked like the bar reloading) */
const TBSEEN=new Set(),tbOnce=k=>TBSEEN.has(k)?' still':(TBSEEN.add(k),'');
function topbar(o){o=o||{};const me=ACC?PROF:BOOTP,prof=ACC||me?avatarHTML(me,'',1):ICO.user;
  return `<header class="tb${o.acc?' acc':''}"><div class="tb-in">${o.back?`<button class="tb-i" data-back aria-label="${T('back')}">${ICO.back}</button>`:''}${o.brand?`<a class="brand" href="#home"><i></i>Booksle</a>${o.title?`<p class="tb-t tb-pg" aria-hidden="true">${o.title}</p>`:''}`:(o.title&&o.mark?`<h1 class="tb-t mk"><i class="tb-mk${tbOnce('mk')}" aria-hidden="true"></i><span>${o.title}</span></h1>`:o.title?`<h1 class="tb-t"><span>${o.title}</span>${o.ic==='browse'?`<svg class="tb-ring${tbOnce('ring')}" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M18 34C12 14 70 4 120 6s76 14 70 30-70 22-120 19S6 44 14 28c6-10 26-16 46-17"/></svg>`:''}</h1>`:'<span class="tb-sp"></span>')}
   <div class="tb-a">${o.extra||''}${o.bell&&ACC?`<a class="tb-i tb-msg tb-nt" href="#notifs" aria-label="التنبيهات">${BELL}<i data-ntn>${BADGE.nt?num(BADGE.nt):''}</i></a>`:''}${o.scan?`<button class="tb-i" data-scan aria-label="امسح باركود كتاب">${IC.scan}</button>`:''}${o.noProf?'':`<button class="tb-i tb-p" data-prof aria-label="${ACC||me?'حسابي':'دخول والإعدادات'}">${prof}</button>`}</div></div></header>`}
document.addEventListener('click',e=>{const t=e.target;
  if(t.closest('[data-theme-t]')){setTheme(isDark()?'light':'dark');return}
  if(t.closest('[data-prof]')){location.hash='#me';return}
  if(t.closest('[data-back]')){history.length>1?history.back():(location.hash='#home')}});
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
const score=(w,p)=>{const t=tags(w);let a=0;for(const x of t)a+=p[x]||0;return a/Math.sqrt(t.length)};
const sim=(a,b)=>{const A=new Set(tags(a)),B=tags(b);let i=0;B.forEach(t=>A.has(t)&&i++);return i/(A.size+B.length-i)};
const langOK=w=>S.lang==='both'||w.eds[S.lang];
function forYou(n){const p=profile(),nope=new Set(S.nope);return catalog().filter(w=>!S.lib[w.id]?.st&&!nope.has(w.id)&&langOK(w)).map(w=>[w,score(w,p)+Math.random()*.3]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}
function hintOf(w){const sub=(w.s[0]||'').split(':').pop()||'';const tr=w.ol&&w.ol!=='ar'?' مترجم':'';const th=(w.th||[]).slice(0,2);const p=w.eds.ar?.pages||w.eds.en?.pages;const ln=p?(p<180?'قصير':p>420?'طويل':''):'';
  return[sub+tr,th.length?(EN?'About '+th.join(' and '):'عن '+th.join(' و')):'',[DL('mood',(w.m||[])[0]),ln].filter(Boolean).join(EN?', ':' و')].filter(Boolean).join(' · ')}
function cleanHint(h,w){h=String(h||'').replace(/\s+/g,' ').trim().slice(0,140);const t=edOf(w).t,a=aName(w,'ar').replace(' وآخرون','');if(!h||(t&&h.includes(t))||(a&&h.includes(a)))return hintOf(w);return h}
/* the reveal always has three wrapped books: top up a short list with the closest matches */
function fill3(recs){const out=recs.slice(0,3);if(out.length&&out.length<3){const ex=new Set([...out.map(r=>r.id),...chat.flatMap(m=>m.recs||[]).map(r=>r.id),...S.nope]);
    for(const x of similar(W[out[0].id],6,ex)){if(out.length>=3)break;out.push({id:x.id,why:x.d||''});ex.add(x.id)}}
  return out.map(r=>({...r,hint:cleanHint(r.hint,W[r.id])}))}
function similar(w,n,ex){return catalog().filter(x=>x!==w&&!done(x.id)&&!(ex&&ex.has(x.id))).map(x=>[x,sim(w,x)+Math.random()*.02]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}
function related(ak){const mine=catalog().filter(w=>w.ak===ak),cs=new Set(mine.flatMap(catOf)),ss=new Set(mine.flatMap(w=>w.s));const sc={};
  catalog().forEach(w=>{if(w.ak===ak)return;let v=0;w.s.forEach(s=>{if(ss.has(s))v+=2});catOf(w).forEach(c=>{if(cs.has(c))v+=1});if(v)sc[w.ak]=(sc[w.ak]||0)+v});
  return Object.entries(sc).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0])}

/* ================= SHEET ================= */
let lastFocus=null;
function openSheet(html){stopScan();lastFocus=document.activeElement;$('sheetIn').innerHTML=html;$('sheet').classList.toggle('sh-q',!!$('sheetIn').querySelector('input[data-live]'));$('sheet').scrollTop=0;$('scrim').classList.add('on');$('sheet').classList.add('on');/* the page behind can't take focus or taps while a sheet is open */{const ap=document.querySelector('.app');if(ap)ap.inert=true}setTimeout(()=>{const f=$('sheet').querySelector('input,button,a');f&&f.focus({preventScroll:true})},60)}
function closeSheet(){stopScan();if(!$('sheet').classList.contains('on'))return;$('scrim').classList.remove('on');$('sheet').classList.remove('on');{const ap=document.querySelector('.app');if(ap)ap.inert=false}lastFocus&&lastFocus.focus&&lastFocus.focus({preventScroll:true})}
$('scrim').onclick=closeSheet;$('sheet').addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const shHead=t=>`<div class="sh-h"><h3>${t}</h3><button class="x" data-close aria-label="إغلاق">×</button></div>`;

/* ================= HOME ================= */
/* Booksle picks: a fresh set every week (weeks start Sunday, Riyadh time), always one Ghazi book */
function weekNo(){return Math.floor((Date.now()+3*36e5+4*864e5)/(7*864e5))}
function seeded(n){let a=n>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function weekPicks(){if(PICKS&&PICKS.ids&&PICKS.ids.length){const p=PICKS.ids.map(id=>W[id]).filter(w=>w&&edOf(w).img);if(p.length>=3)return p}
  const wk=weekNo(),r=seeded(wk*2654435761),pool=catalog().filter(w=>!w.custom&&edOf(w).img&&((w.d||'').length>30||w.dl));
  const shuf=a=>a.map(x=>[r(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  const gos=pool.filter(w=>w.ak==='gos').sort((a,b)=>a.id<b.id?-1:1),g=gos.length?gos[wk%gos.length]:null;
  const out=[],seen=new Set(['gos']);for(const w of shuf(pool.filter(w=>w.ak!=='gos'))){if(out.length>=5)break;if(seen.has(w.ak))continue;seen.add(w.ak);out.push(w)}
  if(g)out.splice(Math.floor(r()*(out.length+1)),0,g);
  return out.length?out:FEATURED.map(id=>W[id]).filter(Boolean)}
/* wall of real covers behind the reading-partner card: Ghazi and Mahfouz first, then a mix */
let ADVW=null;
function advWall(){if(!ADVW){const withImg=catalog().filter(w=>!w.custom&&edOf(w).img);const first=withImg.filter(w=>w.ak==='gos'||w.ak==='mahf').sort(()=>Math.random()-.5);
    const rest=withImg.filter(w=>w.ak!=='gos'&&w.ak!=='mahf').sort(()=>Math.random()-.5);const pick=[...first.slice(0,10),...rest].slice(0,42);
    const mix=[];pick.forEach((w,i)=>mix.splice(Math.floor(Math.random()*(mix.length+1)),0,w));ADVW=[...new Set(mix.map(w=>{const e=edOf(w);return e.th||e.img}))]}
  if(!ADVW.length)return'';return wallHTML(ADVW,'adv-shade',80,50,.5)}
/* The tilted cover wall is drawn into a canvas: the tilt and the rounded corners live in the
   bitmap itself, so iOS Safari can't leak square corners when the page is zoomed or layered. */
const WALLS=[],WIMG={};let wallQ=0;
function wallHTML(urls,shade,ix,iy,a){const id=urls.join('|')+ix;let k=WALLS.findIndex(o=>o.id===id);if(k<0)k=WALLS.push({id,urls,ix,iy,a})-1;if(!wallQ)wallQ=requestAnimationFrame(paintWalls);
  return`<div class="wall-clip" aria-hidden="true"><canvas class="wallc" data-wall="${k}"></canvas><div class="${shade}"></div></div>`}
function wallImg(u,redo){let i=WIMG[u];if(!i){i=WIMG[u]=new Image();i.referrerPolicy='no-referrer';i.decoding='async';i.cbs=new Set;
    i.onload=()=>{i.ok=1;i.cbs.forEach(f=>f());i.cbs.clear()};i.onerror=()=>{i.bad=1;i.cbs.clear()};i.src=u}
  if(!i.ok&&!i.bad)i.cbs.add(redo);return i}
function paintWalls(){wallQ=0;document.querySelectorAll('canvas.wallc').forEach(drawWall)}
function drawWall(c){const o=WALLS[c.dataset.wall],box=c.parentNode;if(!o||!box)return;const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;
  const d=Math.min(window.devicePixelRatio||1,3);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const x=c.getContext('2d');if(!x)return;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);
  const r=Math.min(parseFloat(getComputedStyle(box).borderTopLeftRadius)||0,w/2,h/2);
  x.save();x.beginPath();x.moveTo(r,0);x.arcTo(w,0,w,h,r);x.arcTo(w,h,0,h,r);x.arcTo(0,h,0,0,r);x.arcTo(0,0,w,0,r);x.closePath();x.clip();
  x.globalAlpha=o.a;x.translate(w/2,h/2);x.rotate(-12*Math.PI/180);
  const gw=w+2*o.ix,cw=(gw-48)/7,ch=cw*1.5,x0=-gw/2,y0=-(h+2*o.iy)/2,redo=()=>{if(!c.isConnected)return;if(!c._q)c._q=requestAnimationFrame(()=>{c._q=0;drawWall(c)})};
  /* only the covers that land inside the card are fetched: the tilted grid is bigger than the card, and loading all 42
     of them made the home page ask for ~35 images nobody sees */
  const t=-12*Math.PI/180,co=Math.cos(t),si=Math.sin(t),rr=Math.hypot(cw,ch)/2;
  o.urls.forEach((u,n)=>{const px=x0+(n%7)*(cw+8),py=y0+Math.floor(n/7)*(ch+8),cx=px+cw/2,cy=py+ch/2;
    if(Math.abs(cx*co-cy*si)>w/2+rr||Math.abs(cx*si+cy*co)>h/2+rr)return;
    const i=wallImg(u,redo);if(i.bad)return;
    x.save();x.beginPath();x.rect(px,py,cw,ch);x.clip();x.fillStyle='#2a221c';x.fillRect(px,py,cw,ch);
    if(i.ok&&i.naturalWidth){const s=Math.max(cw/i.naturalWidth,ch/i.naturalHeight),iw=i.naturalWidth*s,ih=i.naturalHeight*s;x.drawImage(i,px+(cw-iw)/2,py+(ch-ih)/2,iw,ih)}
    x.restore()});
  x.restore()}
addEventListener('resize',()=>{if(!wallQ)wallQ=requestAnimationFrame(paintWalls)})
function home(){const v=$('view');const p=profile(),hasP=Object.keys(p).length>0;
  const reading=catalog().concat(WORKS.filter(w=>w.custom)).filter(w=>L(w.id).st==='reading');
  const fy=forYou(10),recent=catalog().slice(-10).reverse(),feat=weekPicks();
  const rated=WORKS.filter(w=>L(w.id).r).sort((a,b)=>L(b.id).r-L(a.id).r).slice(0,10);
  const m=ym(today()),readM=Object.values(S.lib).filter(l=>l.st==='read'&&l.fin&&ym(l.fin)===m).length,goal=S.goals[m];
  v.innerHTML=`<section class="scr">
  ${topbar({brand:1,title:'الرئيسية',scan:1,bell:1})}
  <h1 class="hero-t">وش ودّك تقرأ؟</h1>
  <a class="search big" href="#browse" id="hs" style="text-decoration:none"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>ابحث بالعنوان، الكاتب، الموضوع أو ISBN</a>
  <div class="adv">${advWall()}<h2>شريك القراءة</h2><p>قل له وش في بالك، يسألك كم سؤال لين يفهمك، وبعدها يحط لك ٣ كتب ملفوفة على رف، وتقشّرها بنفسك.</p>
   <div class="chips"><button class="chip pri" data-ask="${ABOUT_Q}">${ABOUT_Q}</button>${['أبي كتاب عن السياسة','أبي أقرأ شعر','مبتدئ في الذكاء الاصطناعي','رواية غامضة وقصيرة'].map(q=>`<button class="chip" data-ask="${esc(q)}">${q}</button>`).join('')}</div></div>
  <div class="sec"><h2>${PICKS&&PICKS.community?'مختارات القرّاء':'مختارات الأسبوع'}</h2><span class="sec-n">${PICKS&&PICKS.community?'من تفاعلكم · ':''}تتجدد كل أحد</span></div><div class="hrow">${feat.map(wide).join('')}</div>
  <div class="sec"><h2>${hasP?'لك، على ذوقك':'ابدأ من هنا'}</h2></div><div class="hrow">${fy.map(card).join('')}</div>
  <div class="sec"><h2>التصنيفات</h2><a href="#browse">الكل</a></div>
  <div class="tiles">${CATS.slice(0,8).map(([k,n],i)=>`<a class="tile" href="#cat-${k}" style="background:${PAL[i*3%PAL.length]}">${catIcon(k)}<span>${n}<small style="display:block">${num(catalog().filter(w=>catOf(w).includes(k)).length)} كتاب</small></span></a>`).join('')}</div>
  ${reading.length?`<div class="sec"><h2>تقرأه الحين</h2><a href="#library">مكتبتي</a></div><div class="hrow">${reading.map(card).join('')}</div>`:''}
  ${goal?`<div class="sec"><h2>هدف ${MONTHS[+m.slice(5)-1]}</h2><a href="#library">مكتبتي</a></div><div class="goal"><b>${num(readM)} من ${num(goal)} كتب</b><div class="bar"><i style="width:${Math.min(100,readM/goal*100)}%"></i></div></div>`:''}
  ${rated.length?`<div class="sec"><h2>الأعلى في تقييمك</h2></div><div class="hrow">${rated.map(card).join('')}</div>`:''}
  <div class="sec"><h2>أُضيفت حديثًا</h2></div><div class="hrow">${recent.map(card).join('')}</div>
  </section>`;
  v.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{location.hash='#advisor';setTimeout(()=>send(b.dataset.ask),50)})}

/* ================= BOOK PAGE ================= */
/* under a cover the catalogue lacks: take its photo (or change / remove yours) */
function cvSugHTML(w,ed){if(w.custom)return `<button type="button" class="btn sm cv-sug" id="cvSug">${CAM}${ed.img?'غيّر صورة الغلاف':'صوّر غلاف الكتاب'}</button>${ed.img?'':'<p class="cv-sug-n">كتاب أضفته بنفسك، وغلافه يطلع لك أنت.</p>'}${ACC&&S.custom[w.id]&&!S.custom[w.id].rq&&!S.custom[w.id].ask?'<button type="button" class="linkb cv-ask" id="cvAsk">اطلب إضافته لـBooksle للكل</button>':''}`;
  if(ed.img)return '';const m=myCv(w.id,ed.lang);
  return `<button type="button" class="btn sm cv-sug" id="cvSug">${CAM}${m?'غيّر صورة الغلاف':'صوّر غلاف الكتاب'}</button><p class="cv-sug-n">${m?(m.st==='rejected'?'ما اعتمدناها للكل، تطلع لك أنت بس.':'تطلع لك أنت، ونعتمدها للكل بعد المراجعة.'):'ما عندنا غلاف لهالنسخة. صوّره ويطلع لك على طول.'}</p>`}
function bookPage(id,force){const w=W[id],v=$('view');if(!w){v.innerHTML='<section class="scr"><div class="empty"><b>ما لقينا الكتاب</b><a href="#browse">ارجع للتصفّح</a></div></section>';return}
  addSeen(id);const l=L(id),ed=edOf(w,force),other=Object.values(w.eds).filter(x=>x!==ed);
  const ln=ed.lang==='en'?'الإنجليزية':'العربية',tr=w.ol&&w.ol!==ed.lang;
  const F=[['اللغة',tr?ln+(EN?' (translated'+(OL[w.ol]?' from '+OL[w.ol]:'')+')':' (مترجمة'+(OL[w.ol]?' عن '+OL[w.ol]:'')+')'):ln],['المترجم',ed.tr],['الناشر',ed.pub],['النشر',yTxt(w)],['الطبعة',ed.ed?String(ed.ed).replace(/^الطبعة\s+/,''):null],
    ['الصفحات',ed.pages?num(ed.pages):null],['الصيغة',DL('bind',ed.bind)],['الصعوبة',DL('dif',w.dif)],['بلد الكاتب',w.ak?DL('country',AU[w.ak][2]):null],
    ['ISBN',ed.isbn?(isbn13(ed.isbn)||ed.isbn)+(ed.isbnNote?' ('+ed.isbnNote+')':''):null],['الندرة',ed.rare?(ed.rareNote||'طبعة نادرة (تحققنا منها)'):null]]
    .filter(x=>x[1]).map(([k,v])=>[k,v,String(v).length>22||k==='ISBN'||k==='الندرة']);
  {let half=F.filter(x=>!x[2]),full=F.filter(x=>x[2]);if(half.length%2)half[half.length-1][2]=true;F.splice(0,F.length,...half,...full)}

  v.innerHTML=`<section class="scr">${topbar({back:1})}
  <div class="bp"><div class="cov">${l.st==='reading'?(()=>{const p=ssPct(w),t=ssTotal(w),pg=+l.pg||0;return `${fillCover(w,p,1,ed)}<div class="cov-p">${p==null?'<b>ما نعرف عدد صفحات الكتاب</b>':`<b>${num(pg)} من ${num(t)} صفحة</b><span>${num(p)}٪ من الكتاب</span>`}<button type="button" class="linkb" id="pgEd">${p==null?'كم صفحة الكتاب؟':'عدّل الصفحة'}</button></div>`})():face(w,ed,1)}${cvSugHTML(w,ed)}</div><div>
   <h1 ${xd(ed.lang)}>${esc(ed.t)}</h1>
   <div class="au">${w.ak?`<a href="#author-${w.ak}">${esc(aName(w,'ar'))}</a>`:esc(aName(w))}${w.co?` <span dir="ltr">(+ ${esc(w.co)})</span>`:''}${yTxt(w)?' · '+esc(yTxt(w)):''}</div>
   <div class="badges">${ed.rare?`<span class="bdg rare">طبعة نادرة</span>`:''}${w.s.map(s=>{const[c,sb]=s.split(':');return `<a class="bdg" href="#cat-${c}-${CATBY[c][2].indexOf(sb)}">${esc(sb)}</a>`}).join('')}${w.m.map(m=>`<span class="bdg">${esc(DL('mood',m))}</span>`).join('')}</div>
   <p class="desc" style="margin-top:12px">${esc(w.d)}</p>
   <button class="ask-b" id="askB"><svg viewBox="0 0 24 24"><path d="M7.3 3h9.4a2.3 2.3 0 0 1 2.3 2.3v10.9a2.3 2.3 0 0 1-2.3 2.3H7.3A2.3 2.3 0 0 1 5 16.2V5.3A2.3 2.3 0 0 1 7.3 3z"/><path d="M15.8 3v15.5"/><path d="M11.6 18.5v2.6l-1.2-.9-1.2.9v-2.6"/><circle cx="8.5" cy="9.8" r="1.1" style="fill:currentColor;stroke:none"/><circle cx="12.3" cy="9.8" r="1.1" style="fill:currentColor;stroke:none"/><path d="M8.5 13c1.1 1.3 2.7 1.3 3.8 0"/></svg>اسأل شريك القراءة عنه قبل تقرأه</button>
   ${other.length?`<div class="seg ed-switch" role="group" aria-label="النسخة">${Object.values(w.eds).map(x=>`<button data-ed="${x.lang}" aria-pressed="${x===ed}">${x.lang==='en'?'English':'العربية'}</button>`).join('')}</div>`:''}
   <div class="panel" style="margin-top:14px">
    <div class="status" role="group" aria-label="حالة القراءة">${[['want','أبي أقرأه'],['reading','أقرأه الحين'],['read','قرأته']].map(([k,t])=>`<button data-st="${k}" aria-pressed="${l.st===k}">${t}</button>`).join('')}</div>${S.lib[id]?`<button type="button" class="btn sm bk-rm" id="bkRmB">${TRASH}شيله من مكتبتي</button><p class="bk-rm-n">ينشال من رفوفك. وإذا عليه تقييم أو مراجعة نسألك قبل.</p>`:''}
    ${sessBlock(id)}
    <div class="toggles"><button data-tg="fav" aria-pressed="${!!l.fav}">${IC.heart}مفضّل</button><button data-tg="own" aria-pressed="${!!l.own}">${IC.shelf}عندي نسخة ورقية</button></div>
    <div class="stars" role="group" aria-label="تقييمك">${[1,2,3,4,5].map(i=>`<button data-r="${i}" class="${l.r>=i?'on':l.r>=i-.5?'half':''}" aria-label="${num(i)} من ٥">★</button>`).join('')}<span>${l.r?'تقييمك '+num(l.r)+' من ٥':'قيّمه'}</span></div>
    ${l.st==='read'?`<label class="field"><span>خلّصته في</span><input type="date" id="fin" value="${l.fin||''}" max="${today()}"></label>`:''}
    ${l.st==='reading'?`<label class="field"><span>بديت فيه</span><input type="date" id="start" value="${l.start||''}" max="${today()}"></label>`:''}
    <div class="bk-act2"><button class="btn sm" id="toChat"><svg viewBox="0 0 24 24"><path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4.5-7-7-4.5z"/></svg><span>أرسله لصديق</span></button></div>
   </div>
   <div class="facts" style="margin-top:16px">${F.map(([k,val,full])=>`<div${full?' class="full"':''}><span>${k}</span><b${k==='ISBN'?' '+xd('en'):''}>${esc(val)}</b></div>`).join('')}</div>
   ${w.custom?'':`<div class="sec"><h2>تقييمات القرّاء</h2></div><div class="rv-box" id="rvBox"><div class="up-load"><i></i></div></div>`}
   <div class="panel" style="margin-top:16px"><b>ملاحظاتك الخاصة</b><span class="sub" style="display:block">ما يشوفها غيرك.</span>
    <label class="field"><span>ملاحظات القراءة</span><textarea id="notes" rows="3" placeholder="اقتباس، فكرة، صفحة توقفت عندها…">${esc(l.notes||'')}</textarea></label></div>
   ${w.ak?`<div class="sec"><h2>عن الكاتب</h2></div><a class="arow" href="#author-${w.ak}"><span class="av" style="background:${PAL[hash(w.ak)%PAL.length]}">${esc(AU[w.ak][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[w.ak][0])}</b><small>${esc(AU[w.ak][3])}</small></span><span class="c">←</span></a>`:''}
   ${w.custom?'':`<div class="sec"><h2>كتب تشبهه</h2></div><div class="hrow">${similar(w,10).map(card).join('')}</div>`}
  </div></div></section>`;
  v.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{setL(id,{ed:b.dataset.ed});bookPage(id)});
  {const cs=$('cvSug');if(cs)cs.onclick=()=>coverSuggest(id,ed.lang);const ca=$('cvAsk');if(ca)ca.onclick=()=>{if(!S.custom[id])return;S.custom[id].ask=1;save();ca.remove();toast('وصلنا، نراجعه ونرد عليك');reqSync()}}
  $('askB').onclick=()=>{if(!ACC){toast('سجّل دخول عشان تسأل شريك القراءة');accountSheet('signin');return}send('وش رأيك في «'+ed.t+'» لـ'+aName(w,'ar')+'؟ عن وش هو، وأسلوبه، ويناسبني ولا لا؟',{focus:id})};
  v.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{if(L(id).st===b.dataset.st)return;setSt(id,b.dataset.st,ed.lang);bookPage(id,force)});
  const rmB=$('bkRmB');if(rmB)rmB.onclick=()=>bookRemove(id);const pe=$('pgEd');if(pe)pe.onclick=()=>pageSheet(id);
  v.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;setL(id,{[k]:L(id)[k]?null:1,ed:L(id).ed||ed.lang});b.setAttribute('aria-pressed',!!L(id)[k]);toast(L(id)[k]?(k==='fav'?'انضاف للمفضّلة':'انضاف لمكتبتك الورقية'):'تم')});
  v.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const r=+b.dataset.r;if(ACC&&!w.custom){reviewSheet(id,r);return}setL(id,{r:L(id).r===r?null:r});bookPage(id,force)});
  const fin=$('fin');if(fin)fin.onchange=()=>setL(id,{fin:fin.value||null});const st=$('start');if(st)st.onchange=()=>setL(id,{start:st.value||null});
  if(!w.custom)bookSocial(id);
  let t2;$('notes').oninput=e=>{clearTimeout(t2);t2=setTimeout(()=>setL(id,{notes:e.target.value}),400)};
  $('toChat').onclick=()=>shareToChat(id)}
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
  v.innerHTML=`<section class="scr">${topbar({back:1})}
  <div class="au-h"><span class="av" style="background:${PAL[hash(ak)%PAL.length]}">${esc(a[0].replace(/^ال/,'')[0])}</span><div><h1>${esc(a[0])}</h1><p><span dir="ltr">${esc(a[1])}</span> · ${esc(DL('country',a[2]))}</p></div></div>
  <p class="desc">${esc(a[3])}</p>
  <div class="stats" style="margin-top:14px"><div><b>${num(books.length)}</b><span>كتب في Booksle</span></div><div><b>${num(books.filter(w=>L(w.id).st==='read').length)}</b><span>قرأتها</span></div><div><b>${num(new Set(books.flatMap(catOf)).size)}</b><span>مجالات</span></div></div>
  <button class="btn acc" id="askA" style="width:100%;margin-top:14px">اسأل شريك القراءة عن كتب ${esc(a[0])}</button>
  <div class="sec"><h2>كتبه</h2></div><div class="grid">${books.map(w=>{const ed=edOf(w);return `<a class="bc" href="#book-${w.id}">${face(w,ed)}<b ${xd(ed.lang)}>${esc(ed.t)}</b><span>${typeof w.y==='number'?num(w.y):esc(w.y||'')}</span></a>`}).join('')}</div>
  ${rel.length?`<div class="sec"><h2>كتّاب قريبين منه</h2></div>${rel.map(k=>`<a class="arow" href="#author-${k}"><span class="av" style="background:${PAL[hash(k)%PAL.length]}">${esc(AU[k][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[k][0])}</b><small><span dir="ltr">${esc(AU[k][1])}</span> · ${esc(DL('country',AU[k][2]))}</small></span><span class="c">←</span></a>`).join('')}`:''}</section>`;
  $('askA').onclick=()=>{location.hash='#advisor';setTimeout(()=>send('أبي أقرأ ل'+a[0]),50)}}

/* ================= BROWSE + SEARCH ================= */
let bq='';
function browse(){const v=$('view');
  v.innerHTML=`<section class="scr">${topbar({title:'تصفّح',ic:'browse'})}
  <label class="search big"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" value="${esc(bq)}" placeholder="عنوان، كاتب، موضوع، تصنيف أو ISBN" aria-label="بحث" autocomplete="off"></label><div id="res"></div></section>`;
  const q=$('q');let t=0;q.oninput=()=>{bq=q.value;clearTimeout(t);t=setTimeout(()=>{if(q.isConnected)results()},bq.trim()?150:0)};   // one search per pause in typing, not per letter
  if(route.focusSearch){route.focusSearch=false;const p=$('qProxy');if(p&&p.value)q.value=bq=p.value;q.focus();if(p)p.remove()}   // focus first: removing the focused stand-in first closed the iPhone keyboard, and a focus() outside the tap can't open it again
  results()}
/* Home's search bar opens Browse with the keyboard up. iOS shows the keyboard only for a focus() made inside the tap
   itself, and Browse is drawn a moment later, so the tap focuses a hidden stand-in field first; Browse then moves the
   focus, and anything typed meanwhile, into its real search field. */
document.addEventListener('click',e=>{if(!(e.target.closest&&e.target.closest('#hs')))return;route.focusSearch=true;let p=$('qProxy');
  if(!p){p=document.createElement('input');p.id='qProxy';p.className='q-proxy';p.tabIndex=-1;p.autocomplete='off';document.body.appendChild(p)}
  p.value='';p.focus({preventScroll:true})});
function norm(s){return String(s).toLowerCase().replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')}
function results(){const r=$('res'),q=norm(bq.trim());
  if(!q){r.innerHTML=`<div class="sec" style="margin-top:8px"><h2>التصنيفات</h2></div><div class="tiles">${CATS.map(([k,n,subs],i)=>`<a class="tile" href="#cat-${k}" style="background:${PAL[i*3%PAL.length]}">${catIcon(k)}<span>${n}<small style="display:block">${subs.slice(0,3).join('، ')}</small></span></a>`).join('')}</div>
   <div class="sec"><h2>الكتّاب</h2><span class="sub">${num(Object.keys(AU).length)}</span></div><div id="auL">${authorsTop().slice(0,30).map(authorRow).join('')}</div>${authorsTop().length>30?'<button type="button" class="btn wide grid-more" id="auMore">عرض كتّاب أكثر</button>':''}`;
   const am=$('auMore');if(am){let n=30;am.onclick=()=>{const all=authorsTop();$('auL').insertAdjacentHTML('beforeend',all.slice(n,n+60).map(authorRow).join(''));n+=60;if(n>=all.length)am.remove()}}return}
  const dig=q.replace(/\D/g,''),is=dig.length>=10?isbn13(dig):null;
  const books=WORKS.filter(w=>{return hayOf(w).includes(q)||(is&&Object.values(w.eds).some(e=>e.isbn&&isbn13(e.isbn)===is))});
  if(results.au!==AU||results.an!==Object.keys(AU).length){results.au=AU;results.an=Object.keys(AU).length;results.ah=Object.keys(AU).map(k=>[k,norm(AU[k][0]+' '+AU[k][1])])}   // authors' names, normalised once
  const auth=results.ah.filter(x=>x[1].includes(q)).map(x=>x[0]);
  const subs=CATS.flatMap(([k,n,ss])=>[...(norm(n).includes(q)?[[k,null,n]]:[]),...ss.map((s,i)=>[k,i,s]).filter(x=>norm(x[2]).includes(q))]);
  r.innerHTML=(auth.length?`<div class="sec"><h2>كتّاب</h2></div>${auth.map(authorRow).join('')}`:'')+
   (subs.length?`<div class="sec"><h2>تصنيفات</h2></div><div class="chips">${subs.map(([k,i,n])=>`<a class="chip" href="#cat-${k}${i!=null?'-'+i:''}">${esc(n)}</a>`).join('')}</div>`:'')+
   (books.length?`<div class="sec"><h2>${EN?'Books':'كتب'}</h2><span class="sub">${num(books.length)}</span></div>${gridHTML(books)}`:'')+
   (!books.length&&!auth.length&&!subs.length?`<div class="empty"><b>ما لقينا شي</b>${is?'هذا الـ ISBN مو موجود في Booksle للحين. <button class="btn sm" data-scan style="margin-top:10px">أضفه لمكتبتك</button>':'جرّب كلمة أقصر، أو اسأل شريك القراءة.'}${is||!bq.trim()?`<button class="btn sm acc" data-req style="margin-top:12px">ما لقيته؟ اطلب نضيفه</button>`:`<button class="btn sm acc" data-req="${esc(bq.trim())}" style="margin-top:12px">اطلب إضافة «${esc(bq.trim().slice(0,40))}»</button>`}</div>`:`<button class="req-l" data-req>ما لقيت الكتاب اللي تدوره؟ <b>اطلب نضيفه</b></button>`);wireGrid(r)}
const authorsTop=()=>{const m=AUC();if(authorsTop.m!==m){authorsTop.m=m;authorsTop.l=Object.keys(AU).sort((a,b)=>(m[b]||0)-(m[a]||0))}return authorsTop.l};
const authorRow=k=>{const c=AUC()[k]||0;return `<a class="arow" href="#author-${k}"><span class="av" style="background:${PAL[hash(k)%PAL.length]}">${esc(AU[k][0].replace(/^ال/,'')[0])}</span><span><b>${esc(AU[k][0])}</b><small><span dir="ltr">${esc(AU[k][1])}</span> · ${esc(DL('country',AU[k][2]))}</small></span><span class="c">${num(c)}</span></a>`};
function catPage(k,si){const c=CATBY[k],v=$('view');if(!c){location.hash='#browse';return}
  const all=catalog().filter(w=>catOf(w).includes(k));const sub=si!=null?c[2][si]:null;const list=sub?all.filter(w=>w.s.includes(k+':'+sub)):all;
  v.innerHTML=`<section class="scr">${topbar({back:1,title:esc(c[1])})}<p class="sub">${num(all.length)} كتاب في ${num(c[2].length)} تصنيفات فرعية</p>
  <div class="chips" style="margin:14px 0"><a class="chip" href="#cat-${k}" aria-pressed="${sub==null}">الكل <small>${num(all.length)}</small></a>${c[2].map((s,i)=>{const n=all.filter(w=>w.s.includes(k+':'+s)).length;return `<a class="chip" href="#cat-${k}-${i}" aria-pressed="${sub===s}">${esc(s)} <small>${num(n)}</small></a>`}).join('')}</div>
  <button class="btn acc" id="askC" style="width:100%">اسأل شريك القراءة عن ${esc(sub||c[1])}</button>
  ${list.length?gridHTML(list,' style="margin-top:16px"'):`<div class="empty"><b>ما فيه كتب هنا للحين</b>نضيفها قريب. اسأل شريك القراءة عن الأقرب.</div>`}</section>`;
  wireGrid(v);
  $('askC').onclick=()=>{location.hash='#advisor';setTimeout(()=>send('أبي كتاب في '+(sub||c[1])),50)}}

/* ================= LIBRARY ================= */
let ltab='sess',lfilter='read',lmore=0,statYear=new Date().getFullYear();
const SIDE_F=[['read','قرأتها'],['own','مكتبتي الورقية'],['fav','المفضّلة'],['reading','أقرأها الحين'],['want','أبي أقرأها']];   /* the shelves: chips in «رفّي», «رفوفي» in the side panel */
/* ---------- bookcase: ten books to a shelf, a fresh shelf whenever one fills ---------- */
const SPC=(()=>{try{return JSON.parse(localStorage.getItem('bookly-spc')||'{}')}catch(e){return{}}})();let spcT=0;
function spineCol(w){const u=edOf(w).img;return u&&SPC[u]?SPC[u]:col(w)}
/* spine colour = the cover's own colour, deepened the way cloth and board spines read darker than the printed front */
function sampleSpines(ws){ws.forEach(w=>{const u=edOf(w).img;if(!u||u in SPC)return;SPC[u]='';const im=new Image();im.crossOrigin='anonymous';
  im.onload=()=>{try{const c=document.createElement('canvas');c.width=6;c.height=10;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,6,10);const d=x.getImageData(0,0,6,10).data;
    let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++}r/=n*255;g/=n*255;b/=n*255;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dd=mx-mn;let h=0,s=dd?dd/(1-Math.abs(2*l-1)):0;
    if(dd){h=mx===r?((g-b)/dd)%6:mx===g?(b-r)/dd+2:(r-g)/dd+4;h=Math.round(h*60+360)%360}
    const v=`hsl(${h} ${Math.round(Math.min(.62,s)*100)}% ${Math.round(Math.max(.2,Math.min(.44,l*.8))*100)}%)`;SPC[u]=v;
    document.querySelectorAll('.shf-b[data-spu]').forEach(e=>{if(e.dataset.spu===u){e.style.setProperty('--c',v);if(e.classList.contains('fc'))fcDraw(e)}});
    clearTimeout(spcT);spcT=setTimeout(()=>{try{localStorage.setItem('bookly-spc',JSON.stringify(SPC))}catch(e){}},400)}catch(e){}};
  im.src=u})}
/* one spine's look, fixed per book: width (×1/10.7 of the row), height (×(row − 6), the tallest is 1), style s0–s3, colour,
   or your own photo of it. The shelf (spineHTML) and the shared shelf picture (client/share.js) both draw from this. */
function spineData(w){const ed=edOf(w),hs=hash(w.id),sp=L(w.id).sp||PUBSP[w.id];   /* your own photo, else the one readers shared and we approved */
  /* cv: the cover to stand it face out with (its small picture; a reader's own suggested cover while it has none) */
  const own=!ed.img&&myCv(w.id,ed.lang);
  return{id:w.id,t:ed.t,en:ed.lang==='en',img:ed.img||'',cv:own?own.u:ed.th||ed.img||'',wd:+(.84+(hs%9)*.045).toFixed(3),hf:+((79+(hs>>>4)%19)/97).toFixed(3),sty:(hs>>>9)%4,c:spineCol(w),sp:sp&&sp.u?sp:null}}
/* fc: this one stands with its cover out (the reader's choice, two to a shelf: shCut in client/shelf.js) */
function spineHTML(w,lean,fc){const d=spineData(w);
  /* standing cover out: drawn on a canvas by faceOut (client/shelf.js), the same drawing the shared picture uses */
  if(fc&&d.cv)return `<button class="shf-b fc" data-bk="${d.id}" style="--hf:.93;--c:${d.c}"${d.img?` data-spu="${esc(d.img)}"`:''} aria-label="${esc(d.t)}"><canvas class="fc-cv" width="${FC_CW}" height="${FC_CH}" data-cv="${esc(d.cv)}"${d.en?' data-en="1"':''}></canvas></button>`;
  /* your own photo of its spine: as wide as the photo says next to its height (its real thickness) */
  if(d.sp)return `<button class="shf-b ph${lean?' lean':''}" data-bk="${d.id}" style="--hf:${d.hf};--a:${d.sp.a}" aria-label="${esc(d.t)}"><img src="${esc(d.sp.u)}" alt="" loading="lazy" decoding="async" draggable="false"></button>`;
  return `<button class="shf-b s${d.sty}${lean?' lean':''}" data-bk="${d.id}" style="--w:${d.wd};--hf:${d.hf};--c:${d.c}"${d.img?` data-spu="${esc(d.img)}"`:''} aria-label="${esc(d.t)}"><span${d.en?' dir="ltr"':''}>${esc(d.t)}</span></button>`}
/*@SHELF@*/
const ST_L={read:'قرأته',reading:'أقرأه الحين',want:'أبي أقرأه'};
function pullBook(el){const id=el.dataset.bk,w=W[id];if(!w||document.querySelector('.shf-ov'))return;const ed=edOf(w),l=L(id),r=el.getBoundingClientRect(),isFc=el.classList.contains('fc'),turn=isFc?0:ed.lang==='en'?-84:84;
  const ov=document.createElement('div');ov.className='shf-ov';
  ov.innerHTML=`<div class="shf-dim"></div><div class="shf-pop" role="dialog" aria-label="${esc(ed.t)}"><div class="shf-cov">${face(w,ed,1)}</div>
    <div class="shf-info"><b>${esc(ed.t)}</b><span>${esc(aName(w,ed.lang))}</span>${l.r?starsHTML(l.r):''}<small>${[ST_L[l.st],l.fav?'من المفضّلة':'',l.own?'عندك نسخة ورقية':''].filter(Boolean).join(' · ')}</small>
    <div class="shf-btns">${l.st==='reading'?`<button class="btn acc" data-sess="${id}">${PLAY}${(ssGet()||{}).w===id?'ارجع للجلسة':'ابدأ جلسة'}</button><a class="btn" href="#book-${id}">صفحة الكتاب</a>`:`<a class="btn acc" href="#book-${id}">صفحة الكتاب</a><button class="btn" data-bcx>رجّعه للرف</button>`}</div>
    ${S.lib[id]&&spineData(w).cv?`<div class="shf-how"><span>شكله على الرف</span><div class="seg" role="group" aria-label="شكله على الرف"><button type="button" data-fc="0" aria-pressed="${!isFc}">كعب</button><button type="button" data-fc="1" aria-pressed="${isFc}">غلاف</button></div></div>`:''}
    ${S.lib[id]?`<button type="button" class="btn shf-sp" data-spc>${CAM}${l.sp?'غيّر صورة الكعب':'صوّر كعبه الحقيقي'}</button>`:''}${ACC||Object.keys(l).length?`<button type="button" class="linkb shf-opt" data-bko="${id}">خيارات الكتاب</button>`:''}</div></div>`;
  document.body.appendChild(ov);el.classList.add('out');
  const cov=ov.querySelector('.shf-cov'),cr=cov.getBoundingClientRect(),dx=r.left+r.width/2-(cr.left+cr.width/2),dy=r.top+r.height/2-(cr.top+cr.height/2),k=r.height/cr.height;
  const from=`translate(${dx}px,${dy}px) scale(${k}) rotateY(${turn}deg)`;
  if(!RMQ.matches){cov.style.transition='none';cov.style.transform=from;cov.getBoundingClientRect();cov.style.transition='';requestAnimationFrame(()=>{cov.style.transform='';ov.classList.add('on')})}else ov.classList.add('on');
  const close=go=>{if(ov._c)return;ov._c=1;ov.classList.remove('on');if(go||RMQ.matches){ov.remove();el.classList.remove('out');return}
    const r2=el.getBoundingClientRect(),c2=cov.getBoundingClientRect();cov.style.transform=`translate(${r2.left+r2.width/2-(c2.left+c2.width/2)}px,${r2.top+r2.height/2-(c2.top+c2.height/2)}px) scale(${r2.height/c2.height}) rotateY(${turn}deg)`;
    setTimeout(()=>{ov.remove();el.classList.remove('out')},430)};
  ov.querySelector('.shf-dim').onclick=()=>close();const bx=ov.querySelector('[data-bcx]');if(bx)bx.onclick=()=>close();
  /* «شكله على الرف»: spine or cover. Two covers to a shelf; one more is refused with the reason. */
  ov.querySelectorAll('[data-fc]').forEach(x=>x.onclick=()=>{const on=x.dataset.fc==='1',full='في هذا الرف كتابين بالغلاف. رجّع واحد منهم كعب أول.';if(on===isFc||!S.lib[id])return;
    if(on){const row=el.closest('.shf-row');if(row&&row.querySelectorAll('.shf-b.fc').length>=FC_MAX){toast(full);return}S.lib[id].fc=1}else delete S.lib[id].fc;
    save(id);close(1);render(true);
    /* the covers are wider, so the books move along: if it landed on a shelf that already has two, it goes back */
    if(on&&!document.querySelector(`.shf-b.fc[data-bk="${id}"]`)){delete S.lib[id].fc;save(id);render(true);toast(full)}});
  const sc=ov.querySelector('[data-spc]');if(sc)sc.onclick=()=>{close(1);spineCam(id,1)};   /* the spine photo, right from the shelf */ov.querySelector('a').onclick=()=>close(1);
  addEventListener('hashchange',()=>close(1),{once:true})}
/* my library (design §4G): «جلسة قراءة» first, then «رفّي» with one shelf per month; full stats at #library-stats */
function library(tab,f){if(tab==='lists')tab='sess';if(tab)ltab=tab;if(SIDE_F.some(x=>x[0]===f)){lfilter=f;lmore=0}const v=$('view');const ent=Object.entries(S.lib).filter(([w])=>W[w]);
  clearInterval(libSess.t);
  if(ltab==='stats'){v.innerHTML=`<section class="scr">${topbar({back:1,title:'الإحصائيات',noProf:1})}<div id="lb"></div></section>`;const lb=$('lb');
    const reads=ent.filter(([,l])=>l.st==='read').map(([w,l])=>({w:W[w],l}));const dated=reads.filter(x=>x.l.fin);
    const years=[...new Set(dated.map(x=>+x.l.fin.slice(0,4)))].sort((a,b)=>b-a);if(!years.includes(statYear))statYear=years[0]||new Date().getFullYear();
    const inY=dated.filter(x=>+x.l.fin.slice(0,4)===statYear);const byM=Array.from({length:12},(_,i)=>inY.filter(x=>+x.l.fin.slice(5,7)===i+1).length);const mx=Math.max(1,...byM);
    const pages=reads.reduce((a,x)=>a+((x.w.eds[x.l.ed||'ar']||x.w.eds.ar||x.w.eds.en||{}).pages||0),0);const rs=reads.map(x=>x.l.r).filter(Boolean);
    const cc={};reads.forEach(x=>catOf(x.w).forEach(c=>cc[c]=(cc[c]||0)+1));const topC=Object.entries(cc).sort((a,b)=>b[1]-a[1]).slice(0,6);const cm=Math.max(1,...topC.map(x=>x[1]));
    lb.innerHTML=`<div id="stSess">${statsHTML()}</div><div class="sec"><h2>كتبك</h2></div><div class="stats"><div><b>${num(reads.length)}</b><span>كتب قرأتها</span></div><div><b>${pages?num(pages):'—'}</b><span>صفحات معروفة</span></div><div><b>${rs.length?num(Math.round(rs.reduce((a,b)=>a+b,0)/rs.length*10)/10):'—'}</b><span>متوسط تقييمك</span></div></div>
    <div class="sec"><h2>قراءاتك في ${num(statYear)}</h2>${years.length>1?`<select id="yr" class="ib" aria-label="السنة">${years.map(y=>`<option value="${y}" ${y===statYear?'selected':''}>${num(y)}</option>`).join('')}</select>`:''}</div>
    <div class="bars">${byM.map((n,i)=>`<div class="brow"><span>${MONTHS[i]}</span><span class="tr"><i style="width:${n/mx*100}%"></i></span><span>${n?num(n):''}</span></div>`).join('')}</div>
    ${topC.length?`<div class="sec"><h2>مجالاتك</h2></div><div class="bars">${topC.map(([c,n])=>`<div class="brow" style="grid-template-columns:9em minmax(0,1fr) 2em"><span>${CATBY[c][1]}</span><span class="tr"><i style="width:${n/cm*100}%;background:var(--acc)"></i></span><span>${num(n)}</span></div>`).join('')}</div>`:''}
    <div class="sec"><h2>سجل القراءة</h2></div><div class="hist">${histHTML(dated)}${reads.length>dated.length?`<h3>بدون تاريخ</h3>${reads.filter(x=>!x.l.fin).map(histRow).join('')}`:''}${!reads.length?'<div class="empty"><b>ما سجلت قراءات للحين</b>علّم أي كتاب «قرأته» ويطلع هنا بتاريخه.</div>':''}</div>`;
    const yr=$('yr');if(yr)yr.onchange=()=>{statYear=+yr.value;library()};statsPaint();statsLoad();return}
  v.innerHTML=`<section class="scr">${topbar({title:'مكتبتي',mark:1,scan:1})}
  ${!ACC&&window.BooklyAuth&&ent.length?`<button class="savebar" id="saveB"><b>مكتبتك محفوظة في هذا الجهاز بس</b><span>سجّل بإيميلك عشان ما تضيع، وتلقاها في أي جهاز ←</span></button>`:''}
  <div class="seg lt-seg" role="group">${[['sess','جلسة قراءة'],['shelf','رفّي']].map(([k,t])=>`<button data-lt="${k}" aria-pressed="${ltab===k}">${t}</button>`).join('')}</div><div id="lb"></div></section>`;
  v.querySelector('.lt-seg').onclick=e=>{const b=e.target.closest('[data-lt]');if(b&&b.dataset.lt!==ltab){ltab=b.dataset.lt;history.replaceState(null,'','#library'+(ltab==='sess'?'':'-'+ltab));library();window.scrollTo(0,0)}};
  const sb=$('saveB');if(sb)sb.onclick=()=>accountSheet();
  if(ltab==='shelf')libShelf(ent);else{shPrev=null;libSess()}}

/* «رفّي»: status chips, then the books grouped by month (finished / started / added), newest first */
/* a shelf's books by month, newest first: [['2026-12', works], …, ['', undated]]. Month = finish date for «قرأتها», start
   for «أقرأها الحين», added for «أبي أقرأها»; the others take whichever they have */
const shelfHas=(k,l)=>k==='fav'?l.fav:k==='own'?l.own:l.st===k;
function libGroups(ent,k){const when=l=>k==='read'?l.fin:k==='reading'?(l.start||l.at):k==='want'?l.at:(l.fin||l.start||l.at);
  const items=ent.filter(([,l])=>shelfHas(k,l)).map(([w,l])=>({w:W[w],d:/^\d{4}-\d{2}/.test(when(l)||'')?when(l):''}));
  const G=new Map();items.sort((a,b)=>b.d.localeCompare(a.d)).forEach(x=>{const m=x.d.slice(0,7);if(!G.has(m))G.set(m,[]);G.get(m).push(x.w)});
  return[...G.entries()].sort((a,b)=>!a[0]?1:!b[0]?-1:b[0].localeCompare(a[0]))}
const monthLabel=k=>k?MONTHS[+k.slice(5)-1]+' '+num(+k.slice(0,4)):'بدون تاريخ';
/* «قرأتها» shows one year at a time. lyear is the reader's pick for this visit ('all' or a year); with no pick the
   shelf follows the reader: this year if they finished a book in it, else the last year they did, else everything.
   Books with no finish date sit under «كل المكتبة» only, so none is lost. */
let lyear=null;
const finY=w=>{const y=String(L(w.id).fin||'').slice(0,4);return /^\d{4}$/.test(y)?y:''};
function shYear(items){const ys=[...new Set(items.map(finY).filter(Boolean))].sort().reverse(),now=String(new Date().getFullYear());
  return{ys,y:lyear&&(lyear==='all'||ys.includes(lyear))?lyear:ys.includes(now)?now:ys[0]||'all'}}
function shYearSheet(all,yr){const n=y=>all.filter(w=>finY(w)===y).length;
  openSheet(shHead('الفترة')+`<div class="yr-o">${yr.ys.map(y=>`<button type="button" data-yr="${y}" aria-pressed="${yr.y===y}"><b>${num(+y)}</b><small>${kutub(n(y))}</small></button>`).join('')}<button type="button" data-yr="all" aria-pressed="${yr.y==='all'}"><b>كل المكتبة</b><small>${kutub(all.length)}</small></button></div>`);
  $('sheetIn').querySelectorAll('[data-yr]').forEach(b=>b.onclick=()=>{lyear=b.dataset.yr;lmore=0;closeSheet();library()})}
function libShelf(ent){const lb=$('lb'),F=SIDE_F,th=shTheme();
  const cnt=k=>ent.filter(([,l])=>shelfHas(k,l)).length;
  /* one bookcase filled book after book, newest first: a shelf a month left most shelves nearly empty */
  const all=libGroups(ent,lfilter).flatMap(g=>g[1]),yr=lfilter==='read'?shYear(all):{ys:[],y:'all'},items=yr.y==='all'?all:all.filter(w=>finY(w)===yr.y),shown=lmore?items:items.slice(0,SH_PER*6);
  lb.innerHTML=`<div class="chips scroll">${F.map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${lfilter===k}">${t} <small>${num(cnt(k))}</small></button>`).join('')}</div>
    ${ent.length<15?`<button class="savebar imp-bar" id="impB"><b>عندك مكتبة في تطبيق قراءة ثاني؟</b><span>انقل كتبك وتقييماتك في دقيقة ←</span></button>`:''}
    <div class="tsh-h"><span>${F.find(x=>x[0]===lfilter)[1]} <small>· ${kutub(items.length)}</small></span><div class="tsh-hb${yr.ys.length?' yr':''}">${yr.ys.length?`<button class="btn tsh-tb tsh-yr" id="shYr" aria-label="الفترة">${yr.y==='all'?'الكل':num(+yr.y)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`:''}<button class="btn tsh-tb" id="shTh">${BRUSH}ثيمة الرف: ${SH_N[th]}</button>${items.length?`<button class="tsh-sh" id="shSh" aria-label="شارك مكتبتك">${SHARE}</button>`:''}</div></div>
    ${shCase(shown.length?[['',shown]]:[],th,shW(lb))}
    ${items.length&&spTipOn()?spTip():''}
    ${items.length>shown.length?`<button class="btn wide lm-more" id="lmMore">الكتب الأقدم</button>`:''}
    ${items.length?'':`<div class="empty"><b>الرف فاضي</b>${lfilter==='own'?'امسح باركود كتاب عندك، أو افتح أي كتاب واضغط «عندي نسخة ورقية».':'افتح أي كتاب واختر حالته، أو اسأل شريك القراءة.'}</div>`}${shPreviewHTML()}`;
  lb.classList.toggle('pv-on',!!lb.querySelector('.tsh-pv'));shWatch(lb);$('shTh').onclick=shPick;const shb=$('shSh');if(shb)shb.onclick=()=>libShare(yr);{const yb=$('shYr');if(yb)yb.onclick=()=>shYearSheet(all,yr)}
  lb.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{lfilter=b.dataset.f;lmore=0;if(/^#library-shelf-/.test(location.hash))history.replaceState(null,'','#library-shelf');library()});const ib=$('impB');if(ib)ib.onclick=impStart;
  const mo=$('lmMore');if(mo)mo.onclick=()=>{lmore=1;library()};
  lb.querySelectorAll('.shf [data-bk]').forEach(b=>b.onclick=()=>pullBook(b));sampleSpines(shown);fcDraw(lb);pubSpines(shown,lb);
  const tp=$('spTip');if(tp){tp.onclick=e=>{if(e.target.closest('#spTipX')){try{localStorage.setItem('bookly-sp-tip','0')}catch(x){}tp.remove();return}
    const b=lb.querySelector('.shf [data-bk]');if(b){b.scrollIntoView({block:'center',behavior:RMQ.matches?'auto':'smooth'});setTimeout(()=>pullBook(b),RMQ.matches?0:350)}}}}
/* under the shelf, until there's a spine photo in the library or it's closed: how to put a real spine on it */
const spTipOn=()=>{try{if(localStorage.getItem('bookly-sp-tip')==='0')return false}catch(e){}return !Object.values(S.lib).some(l=>l.sp)};
const spTip=()=>`<div class="spt" id="spTip" role="button" tabindex="0"><span class="spt-i">${CAM}</span><span class="spt-t"><b>حطّ كعوب كتبك الحقيقية على الرف</b><small>اضغط أي كتاب وصوّر كعبه</small></span><button type="button" class="spt-x" id="spTipX" aria-label="إخفاء">×</button></div>`;

/* «جلسة قراءة»: today, days in a row, the month's goal, start; the books I'm reading; this week */
const SUM={d:null,at:0,p:null,err:0};RESETS.push(()=>{SUM.d=null;SUM.at=0;SUM.err=0});
function sumLoad(force){if(!ACC||SUM.p)return;if(!force&&SUM.d&&Date.now()-SUM.at<60000)return;SUM.err=0;
  SUM.p=SA().rpc('reading_summary').then(d=>{if(d&&Array.isArray(d.days)){SUM.d=d;SUM.at=Date.now()}else SUM.err=1},()=>{SUM.err=1}).then(()=>{SUM.p=null;if(route.cur==='library'&&ltab==='sess')libSessPaint()})}
const libReading=()=>Object.entries(S.lib).filter(([w,l])=>W[w]&&l.st==='reading').sort((a,b)=>((b[1].ls||{}).at||0)-((a[1].ls||{}).at||0)||String(b[1].start||'').localeCompare(String(a[1].start||''))).map(([w])=>W[w]);
const DN7=['س','ح','ن','ث','ر','خ','ج'];
function libGoal(){const m=ym(today()),goal=S.goals[m]||0,n=Object.values(S.lib).filter(l=>l.st==='read'&&l.fin&&ym(l.fin)===m).length,mn=MONTHS[+m.slice(5)-1];
  return goal?`<button class="lt-goal" id="ltGoal"><span class="lt-goal-t"><span>هدف ${mn}</span><b>${num(n)} من ${num(goal)}</b></span><span class="lt-bar"><i style="width:${Math.min(100,n/goal*100)}%"></i></span></button>`
    :`<button class="lt-goal lt-goal0" id="ltGoal"><span class="lt-goal-t"><span>حدد كم كتاب تبي تقرأ في ${mn}</span><b>+ هدف</b></span></button>`}
function libSess(){$('lb').innerHTML=`<div id="ltTop"></div><div id="ltRail"></div><div id="ltWeek"></div>`;libSessPaint();sumLoad()}
function libSessPaint(){const top=$('ltTop');if(!top)return;clearInterval(libSess.t);const d=SUM.d,s=ssGet(),sw=s&&W[s.w],R=libReading();
  if(!ACC)top.innerHTML=`<div class="lt-card lt-guest"><b>جلسات القراءة</b><span>سجّل دخول، ونحسب لك دقايقك وصفحاتك وأيامك ورا بعض.</span><button class="btn pri wide" id="ltIn">سجّل دخول</button></div>`;
  else if(sw){const ed=edOf(sw),pg=L(s.w).pg;
    top.innerHTML=`<div class="lt-card lt-live"><a class="lt-live-r" href="#session-${esc(s.w)}"><span class="lt-c56">${face(sw,ed)}</span><span class="lt-t"><b>${esc(ed.t)}</b><small>بدأت ${ssTime(s.at)}${pg?' من صفحة '+num(pg):''}</small></span></a>
      <div class="lt-clock${s.pz?' paused':''}"><b id="ltClock" dir="ltr">${ssClock(ssView(s).ms)}</b><span>${s.pz?'متوقفة مؤقتًا':s.d?(ssView(s).up?'خلص وقتك':'باقي · مؤقت'):'جلسة شغّالة'}</span></div>
      <div class="ss-act"><button class="btn" id="ltPause">${s.pz?PLAY+'استئناف':SS_PAUSE+'إيقاف مؤقت'}</button><button class="btn pri" id="ltEnd">${SS_STOP}إنهاء</button></div></div>${libGoal()}`;
    libSess.t=setInterval(()=>{const c=$('ltClock'),x=ssGet();if(!c||!x){clearInterval(libSess.t);return}c.textContent=ssClock(ssView(x).ms)},1000);
    $('ltPause').onclick=()=>{const x=ssGet();if(!x)return;if(x.pz){x.ps=(x.ps||0)+Date.now()-x.pz;x.pz=null}else x.pz=Date.now();ssSet(x);libSessPaint()};
    $('ltEnd').onclick=()=>{const x=ssGet();if(!x)return;if(!x.pz){x.pz=Date.now();ssSet(x)}sessEndSheet(x.w)}}
  else{const days=d?d.days:Array.from({length:7},()=>({}));
    top.innerHTML=`<div class="lt-card${d?'':' sk'}">
      <div class="lt-h"><div><b>اليوم</b><span>${d?`${ssMin(d.today_m)} · ${num(d.today_p)} صفحة`:SUM.err?'ما قدرنا نجيب جلساتك':'…'}</span></div>${d&&d.streak?`<div class="lt-streak"><b>${num(d.streak)}</b><span>${d.streak===1?'يوم':'أيام ورا بعض'}</span></div>`:''}</div>
      <div class="lt-wk">${days.map((x,i)=>`<span class="${x.m?'on':''}${d&&x.d===d.today?' now':''}"><i></i>${DN7[i]}</span>`).join('')}</div>
      ${libGoal()}
      <button class="btn pri wide lt-go" id="ltGo">${PLAY}ابدأ جلسة قراءة</button></div>`}
  const rail=$('ltRail');if(rail)rail.innerHTML=`<div class="sec"><h2>أقرأها الحين</h2><span class="sub">${num(R.length)}</span></div>`+(R.length?`<div class="hrow${sw?' lt-run':''}">${R.map(w=>cardH(w,1)).join('')}</div>`:`<p class="sub lt-none">ما عندك كتاب تقرأه الحين. اضغط «ابدأ جلسة قراءة» واختر كتاب.</p>`);
  const wk=$('ltWeek');if(wk){if(!ACC)wk.innerHTML='';else if(!d)wk.innerHTML=SUM.err?`<div class="lt-week"><p class="sub">ما قدرنا نجيب إحصائياتك.</p><button class="btn sm" id="ltRetry">جرّب مرة ثانية</button></div>`:`<div class="lt-week sk"><div class="lt-days"></div></div>`;
    else{const mx=Math.max(1,...d.days.map(x=>x.m));wk.innerHTML=`<div class="lt-week"><div class="lt-wh"><h3>هالأسبوع</h3><a href="#library-stats">كل الإحصائيات</a></div>
      <div class="lt-days">${d.days.map((x,i)=>`<span class="${x.d===d.today?'now':''}${x.m?'':' zero'}"><em>${x.m?num(x.m):''}</em><i style="height:${x.m?Math.max(6,x.m/mx*100):0}%"></i><small>${DN7[i]}</small></span>`).join('')}</div>
      <p class="lt-sum">${ssMin(d.week_m)} · ${num(d.week_p)} صفحة · ${num(d.week_s)} ${d.week_s===1?'جلسة':'جلسات'}</p></div>`}}
  const go=$('ltGo');if(go)go.onclick=startPick;const gl=$('ltGoal');if(gl)gl.onclick=goalSheet;const li=$('ltIn');if(li)li.onclick=()=>accountSheet('signin');const rt=$('ltRetry');if(rt)rt.onclick=()=>{sumLoad(true);libSessPaint()}}
function goalSheet(){const m=ym(today());let g=S.goals[m]||0;const draw=()=>{openSheet(shHead('هدف '+MONTHS[+m.slice(5)-1])+`<p class="sub" style="margin-top:0">كم كتاب تبي تخلّص هالشهر؟</p>
  <div class="lt-step"><button class="btn" id="gm" aria-label="أقل">−</button><b>${num(g)}</b><button class="btn" id="gp" aria-label="أكثر">+</button></div><button class="btn pri wide" id="gs">${g?'احفظ الهدف':'بدون هدف'}</button>`);
  $('gm').onclick=()=>{g=Math.max(0,g-1);draw()};$('gp').onclick=()=>{g=Math.min(50,g+1);draw()};
  $('gs').onclick=()=>{if(g)S.goals[m]=g;else delete S.goals[m];save();closeSheet();if(route.cur==='library')library()}};draw()}
/* «ابدأ جلسة قراءة»: one book being read → start it; more → choose; none → search */
function startPick(){if(!ACC){toast('سجّل دخول عشان تسجّل جلساتك');accountSheet('signin');return}
  const s=ssGet();if(s&&W[s.w]){location.hash='#session-'+s.w;return}
  const R=libReading();if(R.length===1){sessStart(R[0].id);return}
  const row=w=>{const ed=edOf(w),l=L(w.id),sub=[l.pg?'وقفت عند صفحة '+num(l.pg):l.st==='reading'?'أقرأه الحين':l.st?ST_L[l.st]:aName(w,ed.lang),l.ls?'آخر جلسة '+lastAgo(l.ls.at):''].filter(Boolean).join(' · ');
    return `<button class="pk-row" data-pk="${esc(w.id)}"><span class="pk-c">${face(w,ed)}</span><span class="pk-t"><b>${esc(ed.t)}</b><small>${esc(sub)}</small></span><span class="pk-p" aria-hidden="true">${PLAY}</span></button>`};
  openSheet(shHead('وش بتقرأ؟')+`<input class="search" id="pkq" data-live dir="auto" placeholder="ابحث عن كتاب" autocomplete="off" style="margin:0 0 8px">
    <div id="pkl">${R.length?`<div class="pk-lbl">أقرأها الحين</div>${R.map(row).join('')}`:'<p class="sub">اكتب اسم الكتاب اللي بتقرأه.</p>'}</div>`);
  const wire=()=>$('pkl').querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{closeSheet();sessStart(b.dataset.pk)});wire();
  $('pkq').oninput=e=>{const q=norm(e.target.value.trim());if(q.length<2){$('pkl').innerHTML=R.length?`<div class="pk-lbl">أقرأها الحين</div>${R.map(row).join('')}`:'<p class="sub">اكتب اسم الكتاب اللي بتقرأه.</p>';wire();return}
    const hit=w=>Object.values(w.eds).some(e=>e&&norm(e.t||'').includes(q));
    const mine=WORKS.filter(w=>S.lib[w.id]&&hit(w)),rest=WORKS.filter(w=>!S.lib[w.id]&&!w.custom&&hit(w)).slice(0,Math.max(0,20-mine.length));
    $('pkl').innerHTML=mine.length||rest.length?`${mine.length?`<div class="pk-lbl">من مكتبتك</div>${mine.slice(0,20).map(row).join('')}`:''}${rest.length?`<div class="pk-lbl">من الكتالوج</div>${rest.map(row).join('')}`:''}`:'<p class="sub">ما لقينا كتاب بهذا الاسم.</p>';wire()}}
const lastAgo=t=>daysAgo(Math.floor((Date.now()-t)/864e5));
const histRow=x=>{const ed=edOf(x.w);return `<a class="hrowi" href="#book-${x.w.id}">${face(x.w,ed)}<span><b>${esc(ed.t)}</b><small>${esc(aName(x.w,'ar'))}${x.l.fin?' · '+num(+x.l.fin.slice(8))+' '+MONTHS[+x.l.fin.slice(5,7)-1]:''}</small></span><span class="st">${stars(x.l.r)}</span></a>`};
function histHTML(d){const g={};d.sort((a,b)=>b.l.fin.localeCompare(a.l.fin)).forEach(x=>{const k=x.l.fin.slice(0,7);(g[k]=g[k]||[]).push(x)});
  return Object.entries(g).map(([k,xs])=>`<h3>${MONTHS[+k.slice(5)-1]} ${num(+k.slice(0,4))} · ${num(xs.length)}</h3>${xs.map(histRow).join('')}`).join('')}
/* ================= ACCOUNT ================= */
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const authText=x=>String(x&&(x.code||'')+' '+(x.message||'')).toLowerCase(),authExists=x=>/already|exists|registered/.test(authText(x));
function authErr(x){const m=authText(x);
  if(/invalid login|invalid_credentials/.test(m))return 'الإيميل أو كلمة المرور غلط.';
  if(/not confirmed|email_not_confirmed/.test(m))return 'NOT_CONFIRMED';
  if(authExists(x))return 'هذا الإيميل عنده حساب. ادخل بكلمة المرور، أو اضغط «نسيت كلمة المرور».';
  if(/expired|invalid.*otp|token|otp_/.test(m))return 'الرمز غلط أو انتهى. اطلب رمز جديد.';
  if(/rate|seconds|too many|security purposes/.test(m))return 'طلبات كثيرة ورا بعض. انتظر دقيقة وجرّب.';
  if(/weak|password should|at least/.test(m))return 'كلمة المرور ضعيفة. خلها ٨ حروف أو أكثر، وفيها أرقام وحروف.';
  if(/signups not allowed|user not found|otp_disabled/.test(m))return 'ما لقينا حساب بهذا الإيميل. سوِّ حساب جديد.';
  return 'صار خطأ. تأكد من الاتصال وجرّب مرة ثانية.'}
const pwField=(id,label,ac)=>`<label class="field"><span>${label}</span><span class="pw"><input id="${id}" type="password" dir="ltr" autocomplete="${ac}" minlength="8" required><button type="button" class="eye" data-eye="${id}" aria-label="أظهر كلمة المرور">إظهار</button></span></label>`;
function wireEyes(){document.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=$(b.dataset.eye);const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'إخفاء':'إظهار'})}
const busyBtn=(id,t)=>{const b=$(id);if(b){b.disabled=true;b.dataset.t=b.textContent;b.textContent=t}};
const authMsg=m=>m?`<p class="auth-msg">${esc(m)}</p>`:'';
async function signedIn(u,msg){await setAccount(u);closeSheet();toast(msg||'هلا! مكتبتك صارت محفوظة في حسابك')}

function accountSheet(step,email,msg){const A=window.BooklyAuth;if(!A){toast('تسجيل الدخول غير متاح الحين');return}
  if(ACC&&(!step||step==='account')){closeSheet();location.hash='#me';return}step=step||'signin';email=email||'';
  const seg=on=>`<div class="seg2"><button type="button" class="${on==='in'?'on':''}" data-go="signin">دخول</button><button type="button" class="${on==='up'?'on':''}" data-go="signup">حساب جديد</button></div>`;
  const emailF=(id='em')=>`<label class="field"><span>الإيميل</span><input id="${id}" type="email" dir="ltr" autocomplete="email" inputmode="email" required value="${esc(email)}"></label>`;
  const go=(st,m)=>accountSheet(st,($('em')&&$('em').value.trim().toLowerCase())||email,m);
  const wireGo=()=>document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));

  if(step==='account'){const name=ACC.name||'';
    openSheet(shHead('حسابي')+`<div class="acc-card"><span class="av lg">${esc(((name||ACC.email)[0]||'?').toUpperCase())}</span><div><b>${esc(name||'قارئ Booksle')}</b><small dir="ltr" style="display:block;text-align:${XA}">${esc(ACC.email)}</small><small>مكتبتك وقوائمك وتقييماتك محفوظة في حسابك، وتلقاها في أي جهاز.</small></div></div>
     <div class="auth-list"><button class="btn" id="aName">${name?'غيّر اسمك':'أضف اسمك'}</button><button class="btn" id="aPw">غيّر كلمة المرور</button><button class="btn" id="outB">تسجيل خروج</button></div>`);
    $('aName').onclick=()=>accountSheet('name');$('aPw').onclick=()=>accountSheet('newpass');
    $('outB').onclick=async()=>{await push();await A.signOut();closeSheet();toast('سجّلت خروج')};return}

  if(step==='name'){openSheet(shHead('اسمك')+`<form id="af"><label class="field"><span>الاسم</span><input id="nm" maxlength="40" required value="${esc(ACC&&ACC.name||'')}" autocomplete="name"></label>${authMsg(msg)}<button class="btn acc wide" id="ab">احفظ</button></form>`);
    $('af').onsubmit=async e=>{e.preventDefault();busyBtn('ab','نحفظ…');try{const u=await A.updateName($('nm').value.trim());ACC.name=(u.user_metadata||{}).name||'';closeSheet();render(true);toast('حفظنا اسمك')}catch(x){accountSheet('name','',authErr(x))}};return}

  if(step==='signin'){openSheet(shHead('أهلًا فيك')+seg('in')+`<form id="af">${emailF()}${pwField('pw','كلمة المرور','current-password')}${remF()}${authMsg(msg)}
      <button class="btn acc wide" id="ab">ادخل</button></form>
      <div class="auth-links"><button class="linkb" id="fg">نسيت كلمة المرور؟</button><button class="linkb" id="oc">ادخل برمز على إيميلك</button></div>`);
    wireGo();wireEyes();$('fg').onclick=()=>go('forgot');$('oc').onclick=()=>go('otp');
    $('af').onsubmit=async e=>{e.preventDefault();remSet();const em=$('em').value.trim().toLowerCase(),pw=$('pw').value;busyBtn('ab','ندخلك…');
      try{await signedIn(await A.signIn(em,pw))}catch(x){const m=authErr(x);
        if(m==='NOT_CONFIRMED'){try{await A.resendSignup(em)}catch(y){}accountSheet('code',em,'حسابك للحين ما تفعّل. أرسلنا لك رمز تفعيل.','signup')}else accountSheet('signin',em,m)}};return}

  if(step==='signup'){openSheet(shHead('حساب جديد')+seg('up')+`<form id="af"><label class="field"><span>اسمك</span><input id="nm" maxlength="40" autocomplete="name" placeholder="اختياري"></label>${unField('')}${emailF()}${pwField('pw','كلمة المرور (٨ حروف أو أكثر)','new-password')}${authMsg(msg)}
      <button class="btn acc wide" id="ab">سوِّ حسابي</button></form><p class="auth-note">نرسل لك رمز على إيميلك عشان نتأكد إنه حقك.</p>`);
    wireGo();wireEyes();const getUn=wireUn();
    $('af').onsubmit=async e=>{e.preventDefault();const em=$('em').value.trim().toLowerCase(),pw=$('pw').value,nm=$('nm').value.trim(),un=getUn();
      if(!unOk(un))return accountSheet('signup',em,'اختار يوزر صالح: ٣ إلى ٢٠ حرف إنجليزي صغير أو أرقام أو _ أو .');
      try{if(!await A.rpc('username_available',{u:un}))return accountSheet('signup',em,'اليوزر @'+un+' مأخوذ، جرّب غيره.')}catch(x){}
      if(!EMAIL_RE.test(em))return accountSheet('signup',em,'اكتب إيميل صحيح.');if(pw.length<8)return accountSheet('signup',em,'كلمة المرور لازم تكون ٨ حروف أو أكثر.');
      busyBtn('ab','نسوي حسابك…');try{const r=await A.signUp(em,pw,nm,un);if(r.session)await signedIn(r.user,'هلا! سوّينا حسابك');else accountSheet('code',em,'','signup')}
      catch(x){const m=authErr(x);authExists(x)?accountSheet('signin',em,m):accountSheet('signup',em,m)}};return}

  if(step==='otp'||step==='forgot'){const fg=step==='forgot';
    openSheet(shHead(fg?'نسيت كلمة المرور':'ادخل برمز')+`<p class="sub" style="margin-top:0">${fg?'اكتب إيميلك، ونرسل لك رمز تختار بعده كلمة مرور جديدة.':'نرسل لك رمز على إيميلك، وتدخل بدون كلمة مرور.'}</p>
      <form id="af">${emailF()}${authMsg(msg)}<button class="btn acc wide" id="ab">أرسل الرمز</button></form><button class="linkb center" data-go="signin">ارجع للدخول</button>`);
    wireGo();$('af').onsubmit=async e=>{e.preventDefault();const em=$('em').value.trim().toLowerCase();if(!EMAIL_RE.test(em))return accountSheet(step,em,'اكتب إيميل صحيح.');busyBtn('ab','نرسل…');
      try{fg?await A.sendResetCode(em):await A.sendLoginCode(em);accountSheet('code',em,'',fg?'recovery':'email')}catch(x){accountSheet(step,em,authErr(x))}};return}

  if(step==='code'){const purpose=arguments[3]||'email';
    openSheet(shHead(purpose==='signup'?'فعّل حسابك':purpose==='recovery'?'اكتب الرمز':'اكتب الرمز')+`<p class="sub" style="margin-top:0">أرسلنا رمز إلى <b dir="ltr">${esc(email)}</b>. إذا ما وصلك خلال دقيقة، شيّك على البريد المزعج.</p>
      <form id="af"><input id="otp" class="otp" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="8" required aria-label="الرمز" placeholder="••••••">${authMsg(msg)}
      <button class="btn acc wide" id="ab">${purpose==='recovery'?'كمّل':'تأكيد'}</button></form>
      <div class="auth-links"><button class="linkb" id="rs">أرسل رمز جديد</button><button class="linkb" data-go="signin">غيّر الإيميل</button></div>`);
    wireGo();const otp=$('otp');otp.focus();otp.oninput=()=>{otp.value=otp.value.replace(/\D/g,'').slice(0,8);if(otp.value.length===6&&!$('ab').disabled)$('af').requestSubmit()};
    const rs=$('rs');let left=Math.max(0,Math.ceil(((accountSheet.cool||0)-Date.now())/1000));const tickR=()=>{if(!rs.isConnected)return;rs.disabled=left>0;rs.textContent=left>0?(EN?`New code in ${num(left)}s`:`رمز جديد بعد ${num(left)} ث`):'أرسل رمز جديد';if(left-->0)setTimeout(tickR,1000)};
    if(!left){accountSheet.cool=Date.now()+60000;left=60}tickR();
    rs.onclick=async()=>{accountSheet.cool=Date.now()+60000;left=60;tickR();try{purpose==='signup'?await A.resendSignup(email):purpose==='recovery'?await A.sendResetCode(email):await A.sendLoginCode(email);toast('أرسلنا رمز جديد')}catch(x){toast(authErr(x))}};
    $('af').onsubmit=async e=>{e.preventDefault();const t=otp.value.replace(/\D/g,'');if(t.length<6)return;busyBtn('ab','نتأكد…');
      try{const u=await A.verify(email,t,purpose==='recovery'?'recovery':purpose==='signup'?'signup':'email');
        if(purpose==='recovery'){await setAccount(u);accountSheet('newpass','', '')}else await signedIn(u,purpose==='signup'?'هلا! فعّلنا حسابك':null)}
      catch(x){accountSheet('code',email,authErr(x),purpose)}};return}

  if(step==='newpass'){openSheet(shHead('كلمة مرور جديدة')+`<form id="af">${pwField('pw','كلمة المرور الجديدة','new-password')}${pwField('pw2','أعدها مرة ثانية','new-password')}${authMsg(msg)}
      <button class="btn acc wide" id="ab">احفظها</button></form>`);wireEyes();
    $('af').onsubmit=async e=>{e.preventDefault();const a=$('pw').value,b=$('pw2').value;if(a.length<8)return accountSheet('newpass','','كلمة المرور لازم تكون ٨ حروف أو أكثر.');if(a!==b)return accountSheet('newpass','','الكلمتين مو نفس بعض.');
      busyBtn('ab','نحفظ…');try{await A.updatePassword(a);closeSheet();toast('غيّرنا كلمة المرور')}catch(x){accountSheet('newpass','',authErr(x))}};return}}
function profileSheet(){const A=window.BooklyAuth,t=theme();
  const name=ACC&&ACC.name||'';
  openSheet(shHead(ACC?'حسابي':'الحساب والإعدادات')+(ACC?`<div class="acc-card">${avatarHTML(PROF,'lg')}<div><b>${proMark(PROF)}<bdi>${esc((PROF&&PROF.display_name)||name||'قارئ Booksle')}</bdi></b>${PROF&&PROF.username?`<small dir="ltr" style="display:block;text-align:${XA}">@${esc(PROF.username)}</small>`:''}<small dir="ltr" style="display:block;text-align:${XA}">${esc(ACC.email)}</small></div></div>
      ${PROF&&PROF.username?`<div class="auth-list two"><a class="btn acc" href="#u-${esc(PROF.username)}" data-close>صفحتي</a><button class="btn" id="aEdit">عدّل صفحتي</button></div>`:`<button class="btn acc wide" id="aUser">اختار يوزرك</button><p class="auth-note">عشان يكون لك صفحة، وتكتب ريفيوهات، ويلقاك أصحابك.</p>`}
      <div class="auth-list two"><button class="btn" id="aFind">ابحث عن قرّاء</button><button class="btn" id="aReq">طلبات المتابعة<span class="req-n" id="reqN"></span></button></div>
      <div class="auth-list two"><button class="btn" id="aPw">غيّر كلمة المرور</button><button class="btn" id="outB">تسجيل خروج</button></div>`
     :`<button class="btn acc wide" id="pIn" style="margin-top:0">سجّل دخول أو سوِّ حساب</button><p class="auth-note">عشان مكتبتك تنحفظ وتلقاها في أي جهاز.</p>`)+`
    <div class="set-h">المظهر</div><div class="seg" role="group">${[['auto','تلقائي'],['light','فاتح'],['dark','داكن']].map(([k,l])=>`<button data-th="${k}" aria-pressed="${t===k}">${l}</button>`).join('')}</div>
    <div class="set-h">لغة القراءة</div><div class="seg" role="group">${[['ar','عربي'],['en','English'],['both','الاثنين']].map(([k,l])=>`<button data-lang="${k}" aria-pressed="${S.lang===k}">${l}</button>`).join('')}</div>
    <div class="set-h">وش يعجبك <small>(يحسّن الترشيحات)</small></div><div class="chips">${[...MOODS,...CATS.map(c=>c[0])].map(x=>`<button class="chip" data-like="${x}" aria-pressed="${S.likes.includes(x)}">${CATBY[x]?CATBY[x][1]:DL('mood',x)}</button>`).join('')}</div>
    <div class="auth-list"><button class="btn ghost-danger" id="wipe">امسح بياناتي من هذا الجهاز</button></div>`);
  const q=x=>$('sheetIn').querySelectorAll(x);
  if(ACC){const ae=$('aEdit');if(ae)ae.onclick=()=>editProfileSheet();const au=$('aUser');if(au)au.onclick=()=>usernameSheet(()=>profileSheet());$('aFind').onclick=()=>{if(needUser(findReadersSheet))findReadersSheet()};$('aReq').onclick=()=>requestsSheet();$('aPw').onclick=()=>accountSheet('newpass');$('outB').onclick=async()=>{await push();await A.signOut();closeSheet();toast('سجّلت خروج')};
    A.rpc('follow_requests').then(r=>{const n=$('reqN');if(n&&r&&r.length)n.textContent=num(r.length)}).catch(()=>{});if(!PROF)loadProfile().then(()=>{if($('sheet').classList.contains('on')&&$('aFind'))profileSheet()})}
  else $('pIn').onclick=()=>accountSheet('signin');
  q('[data-th]').forEach(b=>b.onclick=()=>{setTheme(b.dataset.th);q('[data-th]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  q('[data-lang]').forEach(b=>b.onclick=()=>{S.lang=b.dataset.lang;save();q('[data-lang]').forEach(x=>x.setAttribute('aria-pressed',x===b));render(true)});
  q('[data-like]').forEach(b=>b.onclick=()=>{const x=b.dataset.like;S.likes.includes(x)?S.likes=S.likes.filter(y=>y!==x):S.likes.push(x);save();b.setAttribute('aria-pressed',S.likes.includes(x))});
  $('wipe').onclick=e=>{const b=e.currentTarget;if(b.dataset.armed){wipeDevice()}else{b.dataset.armed=1;b.textContent='اضغط مرة ثانية للتأكيد'}}}
/* «امسح بياناتي من هذا الجهاز». Signed in: the account keeps its copy, so this device's copy is removed and you're
   signed out here (it used to upload the empty library over the account). Guest: the library starts over. */
async function wipeDevice(){clearTimeout(tm);again=false;
  if(ACC){ACC.synced=false;try{localStorage.removeItem(LS)}catch(e){}try{await window.BooklyAuth.signOut()}catch(e){}setAccount(null);closeSheet();location.hash='#home';toast('مسحنا بيانات هذا الجهاز، وحسابك باقي محفوظ');return}
  S=freshS();build();save();closeSheet();render();toast('بدأنا من جديد')}
function settings(){location.hash='#settings'}
function settingsOld(){openSheet(shHead('الإعدادات')+`<div class="sub" style="margin-bottom:8px">لغة القراءة</div><div class="seg" role="group">${[['ar','عربي'],['en','English'],['both','الاثنين']].map(([k,t])=>`<button data-lang="${k}" aria-pressed="${S.lang===k}">${t}</button>`).join('')}</div>
  <p class="sub">نختار لك نسخة الكتاب باللغة اللي تفضّلها، وشريك القراءة يرشّح على أساسها.</p>
  <div class="sub" style="margin:18px 0 8px">وش يعجبك (يحسّن الترشيحات)</div><div class="chips">${[...MOODS,...CATS.map(c=>c[0])].map(t=>`<button class="chip" data-like="${t}" aria-pressed="${S.likes.includes(t)}">${CATBY[t]?CATBY[t][1]:DL('mood',t)}</button>`).join('')}</div>
  <button class="opt" id="wipe" style="margin-top:20px"><span class="ic"><svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></span><span><b>امسح بياناتي</b><small>يمسح المكتبة والقوائم والذوق</small></span></button>`);
  $('sheetIn').querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{S.lang=b.dataset.lang;save();render(true);settings()});
  $('sheetIn').querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>{const t=b.dataset.like;S.likes.includes(t)?S.likes=S.likes.filter(x=>x!==t):S.likes.push(t);save();b.setAttribute('aria-pressed',S.likes.includes(t))});
  $('wipe').onclick=e=>{const b=e.currentTarget;if(b.dataset.armed){wipeDevice()}else{b.dataset.armed=1;b.querySelector('small').textContent='اضغط مرة ثانية للتأكيد'}}}

/* ================= SCANNER ================= */
document.addEventListener('click',e=>{if(e.target.closest('[data-scan]')){e.preventDefault();liveScan()}
  const wq=e.target.closest('[data-wq]');if(wq){e.preventDefault();e.stopPropagation();toggleWant(wq.dataset.wq);return}
  const rq=e.target.closest('[data-req]');if(rq){e.preventDefault();requestSheet(rq.dataset.req||(route.cur==='browse'?bq.trim():''))}});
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
   :`<div class="empty" style="padding:14px"><b>مو موجود في Booksle</b><button class="btn sm" id="addC" style="margin-top:8px">أضفه بنفسك</button></div>`;
  $('mr').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>found(W[b.dataset.pick]));const a=$('addC');if(a)a.onclick=()=>customForm('',q)}
/* ================= LIVE SCANNER (full-screen camera, square frame) ================= */
let SC=null;/* SCAN_CB: another screen (the book request form) wants the ISBN back instead of the library lookup */
let SCAN_CB=null;
function stopScan(){const c=SC;SC=null;if(c){c.stop=true;try{c.stream&&c.stream.getTracks().forEach(t=>t.stop())}catch(e){}clearTimeout(c.t)}const o=$('scanx');if(o){o.classList.add('out');setTimeout(()=>o.remove(),220)}}
function beep(){try{const a=window.__booklyAC||(window.__booklyAC=new(window.AudioContext||window.webkitAudioContext)());a.resume();const o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.frequency.value=1250;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.2,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.14);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.16)}catch(e){}}
let DET=null;const BC_FORMATS=['ean_13','ean_8','upc_a'];
function loadJs(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
async function getDetector(){if(DET)return DET;const wrap=bd=>DET=async src=>{const r=await bd.detect(src);return r&&r.length?r[0].rawValue:null};
  if('BarcodeDetector'in window){try{const f=await BarcodeDetector.getSupportedFormats();if(f.includes('ean_13'))return wrap(new BarcodeDetector({formats:BC_FORMATS}))}catch(e){}}
  try{if(!window.BarcodeDetectorPolyfill)await loadJs('/vendor/barcode-detector-3.2.5.js');const bd=new window.BarcodeDetectorPolyfill({formats:BC_FORMATS});await bd.detect(new ImageData(8,8)).catch(()=>{});return wrap(bd)}catch(e){}
  return null}
async function liveScan(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){scanSheet('المتصفح ما يدعم الكاميرا المباشرة. صوّر الباركود أو اكتب الرقم.');return}
  stopScan();closeSheet();
  const o=document.createElement('div');o.className='scanx';o.id='scanx';o.setAttribute('role','dialog');o.setAttribute('aria-label','امسح باركود الكتاب');
  o.innerHTML=`<video id="lv" playsinline muted></video><div class="scanx-shade"><div class="scanx-box" id="sbox"><i></i><i></i><i></i><i></i><b></b></div></div>
   <div class="scanx-top"><button class="scanx-b" id="sx" aria-label="إغلاق">×</button><span>امسح الباركود اللي ورا الكتاب</span><button class="scanx-b" id="lt" hidden aria-label="الفلاش">⚡</button></div>
   <div class="scanx-bot"><p id="ls">نفتح الكاميرا…</p><div class="scanx-acts"><button id="lm">اكتب الرقم</button><button id="lp">صوّر بدالها</button></div></div>`;
  document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('in'));
  const c=SC={stop:false};const v=$('lv'),st=$('ls');
  $('sx').onclick=()=>{const cb=SCAN_CB;SCAN_CB=null;stopScan();cb&&cb.cancel()};$('lm').onclick=()=>{const cb=SCAN_CB;SCAN_CB=null;stopScan();cb?cb.cancel():scanSheet()};$('lp').onclick=()=>{stopScan();$('camIn').click()};
  const fail=e=>{if(c.stop)return;stopScan();scanSheet(e&&e.name==='NotAllowedError'?'ما سمحت للكاميرا. من إعدادات Safari ← الكاميرا ← اسمح، أو صوّر الباركود.':'ما قدرنا نفتح الكاميرا. صوّر الباركود أو اكتب الرقم.')};
  const hit=code=>{if(c.stop)return;const is=isbn13(code);if(!is||!/^97[89]/.test(is)){st.textContent='هذا مو باركود كتاب. دوّر على الباركود اللي فوقه ISBN.';return}
    c.stop=true;$('sbox').classList.add('ok');st.textContent='لقيناه: '+is;beep();try{navigator.vibrate&&navigator.vibrate(40)}catch(e){}
    setTimeout(()=>{const cb=SCAN_CB;SCAN_CB=null;stopScan();cb?cb.hit(is):lookup(is)},320)};
  // open the camera first (fast, keeps the tap gesture), set up the decoder meanwhile
  const cons={audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}};
  const camP=navigator.mediaDevices.getUserMedia(cons);
  const detP=(async()=>{const d=await getDetector();if(d)return d;
    await zx();const H=new Map();H.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.EAN_8,ZXing.BarcodeFormat.UPC_A]);H.set(ZXing.DecodeHintType.TRY_HARDER,true);
    const mr=new ZXing.MultiFormatReader();mr.setHints(H);const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let flip=0;
    return async v=>{const vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;flip=(flip+1)%3;
      // centre square (matches the frame on screen), a wider band, and the full frame
      const m=Math.min(vw,vh),sw=flip===0?m*.8:flip===1?vw*.9:vw,sh=flip===0?m*.8:flip===1?m*.5:vh,sx=(vw-sw)/2,sy=(vh-sh)/2,k=Math.min(1,1000/sw);
      cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cx.drawImage(v,sx,sy,sw,sh,0,0,cv.width,cv.height);
      try{const bm=new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(cv)));return mr.decode(bm).getText()}catch(e){return null}finally{mr.reset()}}})();
  try{c.stream=await camP}catch(e){fail(e);return}if(c.stop){c.stream.getTracks().forEach(t=>t.stop());return}
  v.srcObject=c.stream;try{await v.play()}catch(e){}torch(c);
  // phones with several lenses focus badly up close: a little zoom lets the barcode sit further away
  try{const tr=c.stream.getVideoTracks()[0],cap=tr.getCapabilities?tr.getCapabilities():{};const adv={};if(cap.zoom)adv.zoom=Math.min(cap.zoom.max,Math.max(cap.zoom.min,1.6));if(cap.focusMode&&cap.focusMode.includes('continuous'))adv.focusMode='continuous';if(Object.keys(adv).length)await tr.applyConstraints({advanced:[adv]})}catch(e){}
  st.textContent='نجهّز القارئ…';let det;try{det=await detP}catch(e){fail(e);return}if(c.stop)return;st.textContent='خلّ الباركود داخل المربع، على بعد شبر تقريبًا';
  const t0=Date.now();let hinted=false;
  const loop=async()=>{if(c.stop)return;try{if(v.readyState>=2){const code=await det(v);if(code){hit(code);return}}}catch(e){}
    if(!hinted&&Date.now()-t0>7000){hinted=true;st.textContent='بعّد الجوال شوي وخلّ الإضاءة قوية. وإذا ما ضبط، اضغط «صوّر بدالها».'}
    c.t=setTimeout(loop,90)};loop()}
addEventListener('hashchange',()=>{if(SC||$('scanx'))stopScan()});
function torch(c){try{const tr=c.stream&&c.stream.getVideoTracks()[0];const cap=tr&&tr.getCapabilities&&tr.getCapabilities();if(!cap||!cap.torch)return;const b=$('lt');if(!b)return;b.hidden=false;let on=false;
  b.onclick=async()=>{on=!on;try{await tr.applyConstraints({advanced:[{torch:on}]});b.classList.toggle('on',on)}catch(e){}}}catch(e){}}
async function decodeFile(f){if(!f)return;if(!SCAN_CB)scanSheet('نقرأ الباركود…');try{let code=null;
  try{const d=await getDetector();if(d){const bm=await createImageBitmap(f);code=await d(bm)}}catch(e){}
  if(!code){await zx();const url=URL.createObjectURL(f);try{const rd=new ZXing.BrowserMultiFormatReader();const res=await rd.decodeFromImageUrl(url);code=res.getText()}catch(e){}URL.revokeObjectURL(url)}
  if(!code){const cb=SCAN_CB;SCAN_CB=null;if(cb){toast('ما قدرنا نقرأ الباركود، اكتب الرقم');cb.cancel();return}scanSheet('ما قدرنا نقرأ الباركود. قرّب الكاميرا وخلّ الإضاءة واضحة، أو اكتب الرقم.');return}
  {const cb=SCAN_CB;SCAN_CB=null;const is=isbn13(code);if(cb){is?cb.hit(is):(toast('هذا مو باركود كتاب'),cb.cancel());return}}lookup(code)}catch(e){scanSheet('صار خطأ في قراءة الصورة. جرّب مرة ثانية أو اكتب الرقم.')}}
function zx(){return new Promise((ok,no)=>{if(window.ZXing)return ok();const s=document.createElement('script');s.src='/vendor/zxing-0.21.3.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
$('camIn').onchange=e=>{decodeFile(e.target.files[0]);e.target.value=''};$('picIn').onchange=e=>{decodeFile(e.target.files[0]);e.target.value=''};
function lookup(code){const is=isbn13(code);if(!is||!/^97[89]/.test(is)){scanSheet('هذا الباركود مو ISBN كتاب ('+code+').');return}
  for(const w of WORKS)for(const ed of Object.values(w.eds))if(ed.isbn&&isbn13(ed.isbn)===is){found(w,ed,is);return}
  openSheet(shHead('نبحث عن '+is)+'<p class="sub">لحظة…</p>');
  fetch('/api/isbn/'+is).then(r=>r.json()).then(j=>{if(j.work&&W[j.work]){found(W[j.work],W[j.work].eds[j.lang],is);return}const g=j.guess;if(g&&g.title){const id='u'+is;if(!S.custom[id])S.custom[id]={t:g.title,a:g.author||'',isbn:is,lang:g.lang==='ar'?'ar':'en',img:/^https:\/\//.test(g.cover||'')?g.cover:'',pub:g.publisher||'',pages:+g.pages||0,pending:1};build();found(W[id],null,is,g);return}customForm(is,'',null)}).catch(()=>customForm(is,''))}
function found(w,ed,is,g){if(!MORE.ok&&!w.custom){const lang=ed&&ed.lang;return MORE.load().then(()=>{const x=W[w.id]||w;found(x,lang&&x.eds[lang]||null,is,g)})}ed=ed||edOf(w);const bits=[ed.pub,ed.pages?num(ed.pages)+' صفحة':'',w.y?(typeof w.y==='number'?num(w.y):w.y):''].filter(Boolean).join(' · ');
  openSheet(shHead(is?'لقيناه':'الكتاب')+`<div class="scan-res">${face(w,ed,1)}<div><b class="sr-t"${ed.lang==='en'?' dir="ltr"':''}>${esc(ed.t)}</b><div class="sub"${w.custom?' '+xd(ed.lang):''}>${esc(aName(w,ed.lang==='en'&&w.custom?'en':'ar'))}</div>${bits?`<div class="sub sr-meta">${esc(bits)}</div>`:''}
   ${is?`<div class="sub sr-meta" dir="ltr" style="text-align:${XA}">ISBN ${is}</div>`:''}${w.custom?'':`<a class="sub" href="#book-${w.id}" data-close>التفاصيل ←</a>`}</div></div>
   ${w.d&&!w.custom?`<p class="sr-d">${esc(w.d)}</p>`:''}<p class="sr-ask">وش تبي تسوي فيه؟</p>${acts5(w.id)}
   ${w.custom?`<div class="sr-more"><button class="linkb" id="srEdit">البيانات غلط؟ عدّلها</button>${is?'<button class="linkb" id="srLink">هو كتاب عندكم باسم ثاني</button>':''}</div>`:''}`);
  wire5(w.id,ed.lang);
  const se=$('srEdit');if(se)se.onclick=()=>{const c=S.custom[w.id]||{};customForm(is,c.t||ed.t,{...(g||{}),title:c.t||ed.t,author:c.a,cover:c.img,lang:c.lang,publisher:c.pub,pages:c.pages},w.id)};
  const sl=$('srLink');if(sl)sl.onclick=()=>customForm(is,'',null)}
const acts5=id=>{const l=L(id);
  const row=(k,v,t,on,radio)=>`<button class="pick${on?' on':''}" data-a5="${k}" data-v="${v}" role="${radio?'radio':'checkbox'}" aria-checked="${on}"><span class="pick-t">${t}</span><span class="pick-c${radio?' r':''}" aria-hidden="true"></span></button>`;
  return `<div class="acts5"><div class="pick-g" role="radiogroup" aria-label="حالة القراءة">${[['want','أبي أقرأه'],['reading','أقرأه الحين'],['read','قرأته']].map(([v,t])=>row('st',v,t,l.st===v,1)).join('')}</div>
   <div class="pick-g">${[['own','عندي نسخة ورقية'],['fav','من المفضّلة']].map(([k,t])=>row(k,1,t,!!l[k],0)).join('')}</div><button class="btn pri wide" data-close>تم</button></div>`};
function wire5(id,lang){$('sheetIn').querySelectorAll('[data-a5]').forEach(b=>b.onclick=()=>{const k=b.dataset.a5,v=b.dataset.v,l=L(id);
  if(k==='st'){const st=l.st===v?null:v;setL(id,{st,ed:l.ed||lang,fin:st==='read'?(l.fin||today()):null,start:st==='reading'?(l.start||today()):l.start})}else setL(id,{[k]:l[k]?null:1,ed:l.ed||lang});
  const box=b.closest('.acts5');box.outerHTML=acts5(id);wire5(id,lang);render(true);if(W[id]&&W[id].custom)setTimeout(reqSync,1200)})}
function customForm(is,title,g,editId){openSheet(shHead(g?'لقينا الكتاب':'مو موجود في Booksle للحين')+`${g&&g.cover?`<div class="cf-cov"><img src="${esc(g.cover)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>`:''}<p class="sub" style="margin-top:0">${g?'لقينا بياناته الأساسية، راجعها وأضفه لمكتبتك. ':is?'ISBN '+is+' ما عندنا بياناته. أضفه بنفسك. ':''}نضيف بياناته الكاملة لما يدخل الفهرس.</p>
  <form id="cf"><label class="field"><span>العنوان</span><input id="ct" required maxlength="120" value="${esc(title)}"></label><label class="field"><span>الكاتب</span><input id="ca" maxlength="80" value="${esc(g&&g.author||'')}"></label>
  <label class="field"><span>اللغة</span><select id="cl"><option value="ar">العربية</option><option value="en"${g&&g.lang==='en'?' selected':''}>English</option></select></label><button class="btn acc" style="width:100%;margin-top:14px">أضفه</button></form>${is?`<div class="lk"><b>هو موجود عندنا باسم ثاني؟</b><input class="search" id="lkq" placeholder="اكتب اسم الكتاب أو الكاتب" style="margin:8px 0 0;height:46px" value="${esc(title||'')}"><div id="lkr"></div></div>`:''}`);
  $('cf').onsubmit=e=>{e.preventDefault();const t=$('ct').value.trim();if(!t)return;const id=editId||('u'+Date.now().toString(36));const was=S.custom[id]||{};S.custom[id]={...(was.rq?{rq:was.rq}:{ask:1}),...(was.rj?{rj:1}:{}),t,a:$('ca').value.trim(),isbn:is||'',lang:$('cl').value,img:g&&/^https:\/\//.test(g.cover||'')?g.cover:'',pub:g&&g.publisher||'',pages:g&&+g.pages||0};if(!editId)S.lib[id]={own:1,ed:$('cl').value};build();save();found(W[id],null,is);render(true);setTimeout(reqSync,1200)}
  const lkq=$('lkq');if(lkq){const show=()=>{const n=norm(lkq.value.trim());const r=n.length<2?[]:WORKS.filter(w=>!w.custom&&norm(Object.values(w.eds).map(e=>e.t).join(' ')+' '+aName(w,'ar')+' '+aName(w,'en')).includes(n)).slice(0,4);
      $('lkr').innerHTML=r.map(w=>{const ed=edOf(w);return`<button class="lk-row" data-w="${w.id}"><span class="lk-cov">${face(w,ed)}</span><span><b>${esc(ed.t)}</b><small>${esc(aName(w,'ar'))}</small></span><em>هذا هو</em></button>`}).join('');
      $('lkr').querySelectorAll('[data-w]').forEach(b=>b.onclick=async()=>{const w=W[b.dataset.w],ed=edOf(w),lang=ed.lang;let saved=false;
        if(ACC&&window.BooklyAuth){try{saved=await window.BooklyAuth.linkIsbn(is,w.id,lang)}catch(e){}}
        if(saved){ed.isbn=is;toast('شكرًا! ربطنا الباركود بالكتاب، وأي أحد يمسحه بيلقاه')}found(w,ed,is)})};
    lkq.oninput=show;show()}}


/* ================= ADVISOR ================= */
let chat=[],busyAI=false,sampleFn=undefined,LS_={};RESETS.push(()=>{chat=[]});
/* «وش فكرة Booksle؟» is answered from this fixed text, so the idea always comes across right and costs no AI call */
const ABOUT_Q='وش فكرة Booksle؟';
const ABOUT_A=`Booksle مكان تلقى فيه كتابك الجاي، وتقيّم الكتب اللي قريتها وتشارك تقييمك، وترتّب قراءتك. وما نبيع كتب.

والاسم؟ Books يعني كتب، و le تعني «لي». يعني Booksle = كتب لي: مكتبتك أنت.

• شريك القراءة (أنا): قل لي وش في بالك، موضوع أو مزاج أو كتاب عجبك. أسألك كم سؤال لين أفهم ذوقك، وبعدها أحط لك ٣ كتب ملفوفة على رف.
• الكتب الملفوفة: على كل كتاب تلميحات بدون العنوان. تختار من الإحساس، وبعدها تقشّره بنفسك وتعرف وش هو. وتقدر تسألني عنه وهو ملفوف.
• التقييم والمشاركة: قيّم أي كتاب قريته واكتب مراجعتك، وشاركها كرت جاهز للستوري أو لأصحابك.
• مكتبتي: رفوف لكتبك (أبي أقرأه، أقرأه الحين، قرأته)، وقوائمك وهدفك السنوي.
• القرّاء: مراجعات بدون حرق، تتابع ناس ذوقهم يشبهك، وتشوف وش يقرون.

أرشّح بس من كتب موجودة فعلًا في فهرس Booksle، عربية وإنجليزية. نبدأ؟`;
const START={role:'ai',text:'هلا! عن وش حاب تقرا؟ قل لي موضوع يشغلك، أو كتاب عجبك، أو حتى مزاجك الحين. أسألك كم سؤال، وبعدها أحط لك ٣ كتب ملفوفة على الرف تقشّرها بنفسك.',options:[ABOUT_Q,'رواية تاخذني لعالم ثاني','أبي أفهم السياسة','شي خفيف وممتع','كتاب يغيّر طريقة تفكيري','فاجئني']};
function advisor(){const v=$('view');if(!chat.length)chat=[{...START}];
  v.innerHTML=`<section class="scr chat-scr"><div class="chatwrap">${topbar({title:'شريك القراءة',ic:'advisor',extra:'<button class="tb-i" id="newChat" aria-label="محادثة جديدة" title="محادثة جديدة"><svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>'})}
  <div class="chat" id="chat"></div><form class="composer" id="cmp"><input id="cin" placeholder="مثلًا: أبي أفهم سياسة الخليج" aria-label="اكتب لشريك القراءة" autocomplete="off"><button aria-label="أرسل"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>
  <div class="cap-card" id="capC" hidden></div><p class="ai-note" id="aiNote"></p></div></section>`;
  $('cmp').onsubmit=e=>{e.preventDefault();const t=$('cin').value.trim();if(t){$('cin').value='';send(t)}};
  /* like a messaging app: tapping the field keeps the newest message right above it once the keyboard is up */
  $('cin').onfocus=()=>{if(TOUCH.matches)setTimeout(()=>{if(document.activeElement===$('cin'))scrollTo(0,document.body.scrollHeight)},320)};
  $('newChat').onclick=()=>{chat=[{...START}];LS_={};drawChat(1)};drawChat(1);getSample()}
async function getSample(){if(sampleFn!==undefined){note();quotaLoad();return}sampleFn=null;try{const r=await fetch('/api/advisor');const j=await r.json();sampleFn=j.ok?true:null}catch(e){sampleFn=null}note();quotaLoad()}
/* the reading partner's daily messages (10, or 25 with Pro): counted on the server (advisor_take), shown here,
   and once they run out the field gives way to a card until tomorrow */
let QUOTA=null;
async function quotaLoad(n){if(!ACC||!sampleFn)return;const A=SA();if(!A||!A.rpc){if((n|0)<5)setTimeout(()=>quotaLoad((n|0)+1),800);return}try{QUOTA=await A.rpc('advisor_left')}catch(e){QUOTA=null}if(route.cur==='advisor'){note();capPaint()}}
const capped=()=>!!(QUOTA&&QUOTA.limit!=null&&QUOTA.used>=QUOTA.limit);
function capPaint(){const c=$('capC'),f=$('cmp');if(!c||!f)return;const on=capped();f.hidden=on;c.hidden=!on;if(!on)return;
  c.innerHTML=`<b>خلصت رسائلك اليوم</b><span>ترجع لك ${num(QUOTA.limit)} رسائل جديدة بكرة.${QUOTA.pro?'':' مع Booksle Pro تصير ٢٥ رسالة باليوم.'}</span>${QUOTA.pro?'':'<a class="btn sm" href="#settings-pro">اعرف عن Pro</a>'}`}
function note(){const n=$('aiNote');if(!n)return;if(sampleFn&&ACC){const left=QUOTA&&QUOTA.limit!=null?Math.max(QUOTA.limit-QUOTA.used,0):null;
    n.textContent='يرشّح فقط من كتب موجودة في فهرس Booksle، وما يخترع عناوين.'+(left!=null&&left>0?' باقي لك اليوم '+(left===1?'رسالة وحدة':left===2?'رسالتين':num(left)+(left<=10?' رسائل':' رسالة'))+'.':'');return}
  if(sampleFn&&!ACC){n.innerHTML='تستخدم الحين النسخة المبسّطة. <button class="linkb" id="aiLogin">سجّل دخول</button> عشان يشتغل لك شريك القراءة الذكي.';$('aiLogin').onclick=()=>accountSheet();return}
  n.textContent='المستشار الذكي غير متاح الحين، فنستخدم مستشار Booksle المبسّط.'}
/* opening the page (or a new chat) stays at the top; it follows the newest message only once the reader writes */
function drawChat(stay){const c=$('chat');if(!c)return;c.innerHTML='';
  chat.forEach((m,i)=>{const d=document.createElement('div');d.className='msg '+(m.role==='me'?'me':'ai')+(m.typing?' typing':'');d.textContent=m.text;c.appendChild(d);
    if(m.recs&&m.recs.length){const r=document.createElement('div');r.className='sb-host';c.appendChild(r);mountShelf(r,m)}
    if(m.options&&m.options.length&&i===chat.length-1&&!busyAI){const o=document.createElement('div');o.className='opts';m.options.forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>send(t);o.appendChild(b)});c.appendChild(o)}});
  const last=c.lastElementChild;if(last&&!stay)last.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function send(text,o){o=o||{};if(busyAI)return;if(route.cur!=='advisor'){location.hash='#advisor';await new Promise(r=>setTimeout(r,30))}if(!chat.length)chat=[{...START}];
  if(text===ABOUT_Q){chat.push({role:'me',text});chat.push({role:'ai',text:ABOUT_A,options:['يلا رشّح لي','فاجئني','رواية تاخذني لعالم ثاني']});drawChat();
    setTimeout(()=>{const m=[...document.querySelectorAll('#chat .msg.ai')].pop();if(m)scrollTo({top:m.getBoundingClientRect().top+scrollY-96,behavior:'smooth'})},60);return}
  if(ACC&&sampleFn&&capped()){capPaint();toast('خلصت رسائلك اليوم مع شريك القراءة');return}
  chat.push({role:'me',text,focus:o.focus,wrapped:o.wrapped});busyAI=true;chat.push({role:'ai',text:'يفكّر…',typing:true});drawChat();
  let reply=null;if(sampleFn===undefined)await getSample();
  let aiTried=false;if(sampleFn&&ACC){aiTried=true;try{reply=await askAI()}catch(e){reply=null}}
  /* daily limit reached: the partner says so and the field closes until tomorrow */
  if(reply&&reply.cap){if(QUOTA)QUOTA.used=QUOTA.limit;else QUOTA={used:10,limit:10,pro:false};reply={role:'ai',text:'خلصت رسائلك معي اليوم. ارجع لي بكرة ونكمل.'};aiTried=false}
  else if(aiTried&&reply&&!reply.busy&&QUOTA&&QUOTA.limit!=null)QUOTA.used++;
  if(reply&&reply.busy)reply={role:'ai',text:reply.text,options:[text.slice(0,60)]};
  if(!reply&&aiTried&&sampleFn)reply={role:'ai',text:'ما وصلني الرد كامل. جرّب ترسلها مرة ثانية، أو اكتبها بطريقة ثانية.',options:[text.slice(0,60)]};
  if(!reply)reply=localAI(text);
  if(reply.recs&&reply.recs.length)reply.recs=fill3(reply.recs);
  chat.pop();busyAI=false;chat.push(reply);drawChat();note();capPaint()}
async function askAI(){const read=Object.entries(S.lib).filter(([w,l])=>l.st==='read'&&W[w]).map(([w,l])=>w+(l.r?'('+l.r+'★)':''));
  const want=Object.entries(S.lib).filter(([,l])=>l.st==='want'||l.st==='reading').map(([w])=>w);const shown=chat.flatMap(m=>m.recs||[]).map(r=>r.id);
  const transcript=chat.filter(m=>!m.typing).map(m=>(m.role==='me'?'القارئ: ':'المستشار: ')+m.text+(m.recs?' [رشّحت: '+m.recs.map(r=>r.id).join(', ')+']':'')).join('\n');
  const lastRec=[...chat].reverse().find(m=>m.recs&&m.recs.length),lastMe=[...chat].reverse().find(m=>m.role==='me');
  const shelf=lastRec?lastRec.recs.filter(r=>W[r.id]).map(r=>({id:r.id,open:!!(lastRec.chosen===r.id||(lastRec.rv&&lastRec.rv.opened&&lastRec.rv.opened[r.id]))})):[];
  const tk=window.BooklyAuth&&await window.BooklyAuth.token();if(!tk)return null;
  const r=await fetch('/api/advisor',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk},body:JSON.stringify({transcript,read,want,nope:S.nope,likes:S.likes,shown,lang:S.lang,ui:UIL,shelf,focus:lastMe&&lastMe.focus,wrapped:lastMe&&lastMe.wrapped})});
  if(r.status===503){sampleFn=null;return null}if(r.status===429){const j=await r.json().catch(()=>({}));if(j.error==='daily_cap')return {cap:true};return null}if(!r.ok){const e=await r.json().catch(()=>({}));if(e.error==='busy')return {role:'ai',busy:true,text:'خدمة الذكاء عليها ضغط الحين وما ردّت. أرسلها مرة ثانية بعد ثواني.',options:[]};return null}const res=await r.json();let j=res&&res.reply;
  if(!j){const txt=(res&&res.text)||'';const a=txt.indexOf('{'),b=txt.lastIndexOf('}');if(a<0||b<a)return null;try{j=JSON.parse(txt.slice(a,b+1))}catch(e){return null}}
  const bad=new Set([...read.map(x=>x.replace(/\(.*$/,'')),...S.nope,...shown]);
  const recs=(Array.isArray(j.recs)?j.recs:[]).filter(r=>r&&W[r.id]&&!W[r.id].custom&&!bad.has(r.id)).slice(0,3).map(r=>({id:r.id,why:String(r.why||'').slice(0,240),hint:String(r.hint||'').slice(0,160)}));
  const opts=(Array.isArray(j.options)?j.options:[]).map(x=>String(x).slice(0,60)).filter(Boolean).slice(0,6);
  if(!recs.length&&opts.length&&!opts.some(o=>/رشّح|رشح|recommend|suggest/i.test(o)))opts.unshift('رشّح لي على طول');
  return {role:'ai',text:String(j.say||'').slice(0,1800)||(recs.length?'جهّزت لك كتبك. افتحها واكشفها بنفسك.':'وضّح لي أكثر؟'),options:recs.length?[]:opts.slice(0,6),recs,summary:String(j.summary||'').slice(0,60)}}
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
  else if(/فاجئ|اي شي|أي شي|اي شيء|أي شيء|ما ادري|ما أدري|اختار لي|رشح لي|رشّح لي|surprise|anything|just recommend|pick for me/.test(t)){f.cat=null;f.sub=null;f.depth='any'}
  else if(f.wait==='book'&&f.map&&f.map[text]){const w=W[f.like];f.wait=null;
    if(f.map[text]==='same'&&w){const r=similar(w,3).map(x=>({id:x.id,why:'قريب من «'+edOf(w).t+'» في '+(tags(x).filter(g=>tags(w).includes(g)).slice(0,2).map(g=>g.split(':').pop()).join(' و')||'روحه')+'. '+x.d}));
      if(r.length)return{role:'ai',text:'جهّزت لك كتب قريبة منه.',recs:r,summary:'قريب من «'+edOf(w).t+'»'}}
    if(f.map[text]==='add'&&w){setL(w.id,{st:'want',ed:edOf(w).lang});f.wait='book2';return{role:'ai',text:'ضفته لقائمة «أبي أقرأه» في مكتبتك. تبي أجهّز لك كتب قريبة منه؟',options:['إيه، جهّز لي','أبي شي مختلف']}}
    for(const k in f)delete f[k]}
  else if(/ما ناسبتني|ما ناسبني|مو هذا|didn.?t suit|not this/.test(t)){f.wait='fix';f.map={'أبي أخف':'light','أبي أعمق':'deep','أبي أقصر':'short'};return{role:'ai',text:'ولا يهمك. وش اللي ما ناسبك فيها؟',options:['أبي أخف','أبي أعمق','أبي أقصر','موضوع ثاني']}}
  else if(f.wait==='fix'&&f.map&&f.map[text]){f.depth=f.map[text];f.wait=null}
  else if(/شي ثاني|من جديد|موضوع ثاني|something else|another topic|start over/.test(t)){for(const k in f)delete f[k]}
  else if(/اقصر|أقصر|shorter/.test(t)){f.depth='short'}else if(/اعمق|أعمق|deeper/.test(t)){f.depth='deep'}else if(/غيره|غيرها|other/.test(t)){}
  else if(f.wait==='book2'&&/إيه|ايه|جهز|جهّز|\byes\b|set (them|it) up/i.test(text)&&W[f.like]){const w=W[f.like];f.wait=null;const r=similar(w,3).map(x=>({id:x.id,why:x.d}));if(r.length)return{role:'ai',text:'جهّزت لك كتب قريبة منه.',recs:r,summary:'قريب من «'+edOf(w).t+'»'}}
  else if((()=>{const strip=x=>norm(x).replace(/^(روايه|كتاب|ديوان)\s+/,'').trim();const hitW=catalog().filter(w=>Object.values(w.eds).some(e=>{const n=strip(e.t);return n.length>=4&&t.includes(n)})).sort((a,b)=>strip(edOf(b).t).length-strip(edOf(a).t).length)[0];
      if(!hitW)return false;f.like=hitW.id;f.wait='book';f.map={'جهّز لي كتب قريبة منه':'same','ضيفه لمكتبتي':'add','أبي شي ثاني':'other'};return true})()){
    const w=W[f.like],ed=edOf(w),a=aName(w,'ar'),l=L(w.id);
    const bits=[`«${ed.t}» لـ${a}${w.y?'، نُشرت أول مرة '+(typeof w.y==='number'?num(w.y):w.y):''}.`,w.d,ed.pages?`عدد صفحاتها ${num(ed.pages)} تقريبًا، ومستواها ${DL('dif',w.dif||'متوسط')}.`:'',l.st==='read'?'وأنت قرأته من قبل.':l.st==='want'?'وهو عندك في «أبي أقرأه».':''].filter(Boolean);
    return{role:'ai',text:bits.join(' ')+' وش تبي نسوي؟',options:l.st?['جهّز لي كتب قريبة منه','أبي شي ثاني']:['جهّز لي كتب قريبة منه','ضيفه لمكتبتي','أبي شي ثاني']}}
  else{let hit=null;for(const[k,ws]of Object.entries(KW))if(ws.some(x=>t.includes(norm(x)))){hit=k;break}
    for(const[k,,subs]of CATS)for(const s of subs)if(t.includes(norm(s))){hit=k;f.sub=s}
    const words=t.split(/\s+/).map(x=>x.replace(/^(و|ل|ب|لل)(?=..)/,''));/* words that are common nouns, not a name: «ماطلب كتاب» must not mean the author «مجموعة كتاب» (a name made only of these matches only when typed in full) */
    const GEN=new Set(['كتاب','كتب','كتّاب','مجموعه','مجموعة','مؤلفين','مؤلفون','ادباء','أدباء','باحثين','الباحثين','نخبه','نخبة','علماء','العلماء','فلاسفه','فلاسفة','الفلاسفة','قائلا','قائلاً'].flatMap(x=>[norm(x),norm(x).replace(/^ال/,'')]));
    const nameHit=k=>{const full=norm(AU[k][0]);if(t.includes(full)||t.includes(norm(AU[k][1])))return true;return full.split(/\s+/).filter(p=>p.length>=4&&!/^(عبد|ابن|ابو)/.test(p)&&!GEN.has(p)&&!GEN.has(p.replace(/^ال/,''))).some(p=>words.includes(p)||words.includes(p.replace(/^ال/,'')))};
    const ak=Object.keys(AU).find(nameHit);
    if(ak){const r=catalog().filter(w=>w.ak===ak&&!done(w.id)).slice(0,3).map(w=>({id:w.id,why:'من كتب '+AU[ak][0]+'. '+w.d}));if(r.length)return{role:'ai',text:'جهّزت لك من كتب '+AU[ak][0]+' اللي ما قرأتها.',recs:r,summary:'كتب '+AU[ak][0]}}
    if(hit){f.cat=hit;if(!f.sub)f.sub=null;f.depth=null}else{f.cat=null}}
  if(!f.cat&&f.depth!=='any'){const cs=CATS.filter(c=>catalog().some(w=>catOf(w).includes(c[0])));f.wait='cat';f.map=Object.fromEntries(cs.map(c=>[c[1],c[0]]));return{role:'ai',text:'تمام. وش المجال اللي يشدّك؟',options:cs.slice(0,8).map(c=>c[1])}}
  if(f.cat&&f.sub===null&&f.wait!=='sub'){const subs=CATBY[f.cat][2].filter(s=>catalog().some(w=>w.s.includes(f.cat+':'+s)&&!done(w.id)));if(subs.length>1){f.wait='sub';f.map=Object.fromEntries([...subs.map(s=>[s,s]),['أي شي فيه','']]);return{role:'ai',text:'حلو، '+CATBY[f.cat][1]+'. أي زاوية فيه بالضبط؟',options:[...subs,'أي شي فيه']}}}
  if(!f.depth){f.wait='depth';f.map=EN?{'Light and easy':'light','Deep and rich':'deep','Short':'short','Doesn’t matter':'any'}:{'خفيف وسهل':'light','عميق ودسم':'deep','قصير':'short','ما يفرق':'any'};return{role:'ai',text:'وتبيه يكون كيف؟',options:Object.keys(f.map)}}
  f.wait=null;const recs=pickLocal({cat:f.cat,sub:f.sub||null,depth:f.depth});
  if(!recs.length)return{role:'ai',text:'ما بقى في الفهرس كتاب جديد يناسب هذا بالضبط. نجرّب مجال ثاني؟',options:['فاجئني','شي ثاني']};
  const dl=(EN?{light:'light and easy',deep:'deep',short:'short',any:''}:{light:'خفيف وسهل',deep:'عميق',short:'قصير',any:''})[f.depth]||'';const summ=[f.sub||(f.cat?CATBY[f.cat][1]:'مفاجأة'),dl].filter(Boolean).join('، ');
  return{role:'ai',text:'تمام، فهمت عليك. جهّزت لك كتبك، افتحها واكشفها بنفسك.',recs,summary:summ}}

/* ================= SHELF REVEAL (inside the chat) ================= */
function loadReveal(){if(window.BooklyReveal&&window.BooklyReveal.shelf)return Promise.resolve();return loadReveal.p||(loadReveal.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/reveal'+(UIL==='en'?'.en':'')+'.js?v='+((window.BOOKLY_V||{})[UIL==='en'?'reveal.en':'reveal']||'1');s.async=true;s.onload=ok;s.onerror=()=>{loadReveal.p=null;no()};document.head.appendChild(s)}))}
function shelfFill(m){if(m.shelf&&m.shelf.every(id=>W[id]))return m.shelf;const ex=new Set(m.recs.map(r=>r.id)),out=[];
  const mine=Object.keys(S.lib).filter(id=>W[id]&&!W[id].custom&&!ex.has(id));for(const id of mine.sort(()=>Math.random()-.5)){if(out.length>=8)break;out.push(id);ex.add(id)}
  for(const r of m.recs)for(const w of similar(W[r.id],8,ex)){if(out.length>=22)break;out.push(w.id);ex.add(w.id)}
  for(const w of catalog().sort(()=>Math.random()-.5)){if(out.length>=26)break;if(!ex.has(w.id)&&!w.custom){out.push(w.id);ex.add(w.id)}}
  return m.shelf=out.sort(()=>Math.random()-.5)}
function mountShelf(host,m){if(!m.chosen&&!m.rv)m.recs=fill3(m.recs.filter(r=>W[r.id]));const recs=m.recs.filter(r=>W[r.id]);if(!recs.length)return;
  recs.forEach(r=>{if(!r.hint)r.hint=hintOf(W[r.id])});
  host.innerHTML='<div class="sb-card"><div class="sb-h">جاري ترتيب الرف…</div><div class="sb-shelf"><div class="sb-wall"></div><div class="sb-plank"></div></div></div>';
  loadReveal().then(()=>{if(!host.isConnected)return;if(m.chosen)setTimeout(()=>restOffer(host,m),0);
    BooklyReveal.shelf(host,{recs,fill:shelfFill(m),W,edOf,face,esc,aName,col,L,chosen:m.chosen,state:m.rv||(m.rv={}),
      onOpen:id=>addSeen(id),
      onRead:id=>{const ed=edOf(W[id]);setL(id,{st:'read',fin:L(id).fin||today(),ed:ed.lang});toast('علّمناه «قرأته»، وما بيتكرر عليك')},
      onNope:id=>{if(!S.nope.includes(id))S.nope.push(id);save();toast('ما بنرشّحه لك مرة ثانية')},
      onChoose:id=>{const ed=edOf(W[id]);setL(id,{st:L(id).st==='read'?'read':'want',ed:ed.lang});m.chosen=id;toast('انضاف لـ«أبي أقرأها»',{t:'شوف القائمة',h:wantHref()});restOffer(host,m)},
      onDone:()=>{if(route.cur==='advisor')drawChat()},
      onAsk:(id,n,open)=>send(open?'احكي لي أكثر عن «'+edOf(W[id]).t+'»: وش فكرته، وأسلوبه، ويناسبني ولا لا؟':'احكي لي عن الكتاب الملفوف رقم '+num(n)+' بدون ما تكشف اسمه: عن وش، وأسلوبه، ويناسبني ولا لا؟',{focus:id,wrapped:!open}),
      onNotThese:()=>{const names=recs.map(r=>edOf(W[r.id]).t).join('، ');send(m.chosen?'رشّح لي كتب ثانية':'الكتب اللي جهّزتها ما ناسبتني: '+names)}})}).catch(()=>{host.querySelector('.sb-h').textContent='ما قدرنا نحمّل الرف. تأكد من الاتصال وجرّب مرة ثانية.'})}
/* after the reveal: offer the two books the reader didn't pick for «أبي أقرأها» */
function restOffer(host,m){if(!m.chosen||m.restDone||!host.isConnected)return;const rest=m.recs.map(r=>r.id).filter(id=>id!==m.chosen&&W[id]&&!L(id).st&&!S.nope.includes(id));
  let box=host.nextElementSibling&&host.nextElementSibling.classList.contains('sb-rest')?host.nextElementSibling:null;if(!rest.length){box&&box.remove();return}
  if(!box){box=document.createElement('div');box.className='sb-rest';host.after(box)}
  const two=rest.length>1;
  box.innerHTML=`<span>${EN?`You chose “${esc(edOf(W[m.chosen]).t)}”. What about the other ${two?'two':'one'}?`:`اخترت «${esc(edOf(W[m.chosen]).t)}». الكتاب${two?'ين':''} الباقي${two?'ين':''}؟`}</span><div class="sb-rest-r">${rest.map(id=>`<span class="sb-rest-c">${face(W[id],edOf(W[id]))}</span>`).join('')}<button type="button" class="btn pri">${EN?`Add ${two?'them':'it'} to “Want to read”`:`ضيف${two?'هم':'ه'} لـ«أبي أقرأها»`}</button></div>`;
  box.querySelector('button').onclick=()=>{rest.forEach(id=>{if(!L(id).st)setL(id,{st:'want',ed:edOf(W[id]).lang})});m.restDone=1;box.remove();toast(rest.length>1?'انضافوا لـ«أبي أقرأها»':'انضاف لـ«أبي أقرأها»',{t:'شوف القائمة',h:wantHref()})}}
function openReveal(){location.hash='#advisor'}

/*@SOCIAL@*/
/*@IMPORT@*/
/*@COVER@*/
/*@SESS@*/
/*@TOUR@*/
/* iPad landscape (claude/ipad-layout.md): the tab bar is a side panel. Its extras (the shrink button, «رفوفي», the
   account row and the drag handle) are added to the same nav once; CSS shows them only in that layout. Expanded or
   collapsed is kept per device (html[data-side=c], set before first paint in app/layout.tsx). */
const WIDE=matchMedia('(min-width:1024px),(min-width:900px) and (pointer:fine)');   /* the top bar or the side panel (globals.css) */
const SIDE_I='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/></svg>';
function sideSet(c){const r=document.documentElement;c?r.setAttribute('data-side','c'):r.removeAttribute('data-side');try{localStorage.setItem('bookly-side',c?'c':'e')}catch(e){}
  const b=document.querySelector('.sd-tog');if(b){b.setAttribute('aria-label',c?'وسّع الشريط':'صغّر الشريط');b.setAttribute('aria-expanded',String(!c))}
  setTimeout(()=>{if(!wallQ)wallQ=requestAnimationFrame(paintWalls)},170)}   /* the cover wall redraws at its new width */
function sideInit(){const nav=document.querySelector('.tabbar'),top=nav&&nav.querySelector('.sd-top');if(!top||top.querySelector('.sd-tog'))return;
  const c=document.documentElement.getAttribute('data-side')==='c';
  top.insertAdjacentHTML('beforeend',`<button type="button" class="sd-tog" aria-label="${c?'وسّع الشريط':'صغّر الشريط'}" aria-expanded="${!c}">${SIDE_I}</button>`);
  nav.insertAdjacentHTML('beforeend',`<div class="sd-sh"><p>رفوفي</p>${SIDE_F.map(([k,t])=>`<a href="#library-shelf-${k}" data-sf="${k}"><i aria-hidden="true"></i>${t}</a>`).join('')}</div><div class="sd-me"></div><span class="sd-grip" aria-hidden="true"></span>`);
  top.querySelector('.sd-tog').onclick=()=>sideSet(document.documentElement.getAttribute('data-side')!=='c');
  /* the handle: the panel follows the finger, then lands on the nearer of its two widths */
  const g=nav.querySelector('.sd-grip');let x0=null,w0=0;
  g.addEventListener('pointerdown',e=>{x0=e.clientX;w0=nav.getBoundingClientRect().width;g.setPointerCapture(e.pointerId);nav.classList.add('sd-drag')});
  g.addEventListener('pointermove',e=>{if(x0==null)return;const d=(e.clientX-x0)*(document.dir==='rtl'?-1:1);nav.style.width=Math.max(72,Math.min(232,w0+d))+'px'});
  const end=()=>{if(x0==null)return;x0=null;const w=nav.getBoundingClientRect().width;nav.classList.remove('sd-drag');nav.style.width='';sideSet(w<152)};
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end)}
/* the account row and which shelf is open: after every page change */
function sideSync(){const me=document.querySelector('.sd-me');if(!me)return;const p=ACC?PROF:null,nm=p&&(p.display_name||p.username);
  const h=`<a class="sd-u" href="#me">${ACC?avatarHTML(p||{},'',1):`<span class="sd-ic">${ICO.user}</span>`}<span><b>${esc(nm||(ACC?'حسابي':'دخول'))}</b>${p&&p.username?`<small dir="ltr">@${esc(p.username)}</small>`:''}</span></a><a class="sd-set" href="#settings" aria-label="الإعدادات">${GEAR}</a>`;
  if(me.dataset.h!==h){me.innerHTML=h;me.dataset.h=h}
  document.querySelectorAll('.sd-sh a').forEach(a=>{const on=route.cur==='library'&&ltab==='shelf'&&lfilter===a.dataset.sf;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')})}
/* ================= ROUTER ================= */
function route(keep){if(accent()!=='coral'&&(!ACC||(PROF&&PROF.id===ACC.id&&!PROF.is_pro)))setAccent('coral');if(ACC&&PROF&&PROF.id===ACC.id){const j=JSON.stringify(PROF);if(j!==route.pj){route.pj=j;profCache.set(PROF)}}const h=location.hash.slice(1)||'home';if(!keep)closeSheet();let v=h.split('-')[0];if(!/^library-shelf/.test(h))shPrev=null;   /* a tried-on theme ends when you leave «رفّي» */if(v==='reveal'){location.replace('#advisor');return}if((v==='book'||v==='author')&&MORE.need(h))return;route.cur=v;FACE_N=0;document.documentElement.classList.toggle('ptr-on',v==='home');document.querySelector('.sb-ov')?.remove();document.documentElement.classList.remove('sb-lock');
  const TAB={home:'home',advisor:'advisor',browse:'browse',cat:'browse',author:'browse',scan:'browse',library:'library',import:'library',session:'library',me:'me',cover:'me',settings:'me',edit:'me',inbox:'me',dm:'me',admin:'me',notifs:'me'};
  /* a book or a reader's page belongs to the tab you opened it from (your own page belongs to «حسابي») */
  let tab=TAB[v]||((v==='u'&&PROF&&PROF.username&&h.slice(2).toLowerCase()===PROF.username)||(v==='shelf'&&PROF&&PROF.username&&h.split('-').slice(2).join('-').toLowerCase()===PROF.username)||(v==='reviews'&&PROF&&PROF.username&&h.slice(8).toLowerCase()===PROF.username)?'me':route.tab||'home');route.tab=tab;
  document.querySelectorAll('.tabbar a[data-v]').forEach(a=>{a.dataset.v===tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  if(v==='home')home();else if(v==='advisor')advisor();else if(v==='browse')browse();else if(v==='library')library(h.split('-')[1]||'sess',h.split('-')[2]);else if(v==='import')importPage();else if(v==='cover')coverPick();else if(v==='session')sessionPage(h.slice(8));
  else if(v==='book')bookPage(h.slice(5));else if(v==='u')userPage(decodeURIComponent(h.slice(2)));else if(v==='me')mePage();else if(v==='settings')settingsPage(h.split('-')[1]);else if(v==='edit')editPage();else if(v==='inbox')inboxPage();else if(v==='notifs')notifsPage();else if(v==='admin')adminPage();else if(v==='dm')dmPage(decodeURIComponent(h.slice(3)));else if(v==='shelf'){const kd=h.split('-')[1];shelfPage(kd,decodeURIComponent(h.slice(7+kd.length)))}else if(v==='reviews')reviewsPage(decodeURIComponent(h.slice(8)));else if(v==='author')authorPage(h.slice(7));else if(v==='cat'){const[,k,i]=h.split('-');catPage(k,i!=null?+i:null)}else{location.hash='#home';return}
  if(!keep)scrollTo(0,0);sideSync();if(v==='home')tourMaybe()}
function render(keep){const y=scrollY;route(!!keep);if(keep)scrollTo(0,y)}
const RMQ=matchMedia('(prefers-reduced-motion: reduce)');
/* Switching tabs is instant: a view transition snapshots the whole page first and blocks taps while it plays, which made
   every tab feel slow on iPhone (≈0.3–0.7s). Opening a page inside a tab keeps the short fade (DESIGN_SYSTEM §2: 150ms). */
let navTab=0;document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('.tabbar a[data-v]');if(a){navTab=1;setTimeout(()=>navTab=0,400)}},true);
/* Back keeps your place (Settings → Admin → back used to land at the top): the pages you went through are kept in a
   short list with how far down you were; arriving at the page just before the current one is going back, and it scrolls
   there again once the page is drawn. A page opened anew still starts at the top. (Not kept in history.state: Next.js
   keeps its own data there, and an entry without it made Next redraw the whole app on back.) */
const NAV=[{h:location.hash||'#home',y:0}];
addEventListener('scroll',()=>{const t=NAV[NAV.length-1];if(t)t.y=scrollY},{passive:true});
function navStep(){const h=location.hash||'#home',p=NAV[NAV.length-2];if(p&&p.h===h){NAV.pop();return p.y||null}
  NAV.push({h,y:0});if(NAV.length>50)NAV.shift();return null}
/* pages that draw after a server reply are short at first: try again for a moment, unless the reader scrolls meanwhile */
function navBack(y){let n=0,set=0;const go=()=>{if(set&&Math.abs(scrollY-set)>2)return;scrollTo(0,y);set=scrollY;if(set<y-2&&++n<8)setTimeout(go,150)};go()}
addEventListener('hashchange',()=>{const imm=document.body.classList.contains('immersive')||location.hash.startsWith('#reveal'),tab=navTab;navTab=0;
  const y=navStep(),go=()=>{route();if(y)navBack(y)};
  if(document.startViewTransition&&!RMQ.matches&&!imm&&!tab)document.startViewTransition(go);else go()});
/* phone keyboard: while a text field is focused the tab bar steps aside so the field sits right on the keyboard;
   when the keyboard closes everything returns and Safari is nudged to settle its viewport (no gap, no detached bar) */
const KB_SEL='input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]):not([type=range]),textarea';
const TOUCH=matchMedia('(pointer:coarse)'),HTML=document.documentElement;
const typing=()=>{const a=document.activeElement;return !!(a&&a.matches&&a.matches(KB_SEL))};
function kbOff(){if(!HTML.classList.contains('kb'))return;HTML.classList.remove('kb');requestAnimationFrame(()=>scrollTo(scrollX,scrollY))}
document.addEventListener('focusin',e=>{if(TOUCH.matches&&e.target.matches&&e.target.matches(KB_SEL))HTML.classList.add('kb')});
document.addEventListener('focusout',()=>setTimeout(()=>{if(!typing())kbOff()},120));
if(window.visualViewport){let full=visualViewport.height;visualViewport.addEventListener('resize',()=>{const h=visualViewport.height;
  if(!HTML.classList.contains('kb')&&!typing())full=Math.max(h,innerHeight*.9);
  if(h>=full-60&&HTML.classList.contains('kb')&&!typing())kbOff();
  else if(h>=full-60&&HTML.classList.contains('kb'))requestAnimationFrame(()=>scrollTo(scrollX,scrollY));
  /* the keyboard has just come up (or changed height: emoji, suggestions) while typing in a chat field: keep the field in view */
  else if(typing()&&document.activeElement.closest('.composer'))requestAnimationFrame(()=>scrollTo(0,document.body.scrollHeight))})}
/* Pull to refresh on home (DESIGN_SYSTEM §4F), phones only. The browser's own pull-to-refresh is switched off on home
   (html.ptr-on: overscroll-behavior-y) so only this one runs. It re-syncs the library and profile and checks for a newer
   version (offered with the usual «حدّث» toast), then redraws home in place: no page reload. */
{const TH=72,MAX=112;let y0=null,d=0,busy=0,el=null;
 const on=()=>matchMedia('(pointer:coarse)').matches&&!WIDE.matches&&route.cur==='home'&&!$('sheet').classList.contains('on');   /* a finger inside an open sheet (dragging a cover corner) is not a pull */
 const ring=()=>{if(!el){el=document.createElement('div');el.className='ptr';el.setAttribute('aria-hidden','true');el.innerHTML='<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11.5" pathLength="1"/></svg>';document.body.appendChild(el)}return el};
 /* the page follows the finger and the circle sits in the gap above the top bar (as in the approved image) */
 const pos=y=>{const V=$('view');V.style.transform=y?`translateY(${y}px)`:'';ring().style.transform=`translate(-50%,${Math.max(0,y/2-20)+(y?0:-60)}px)`};
 const hide=()=>{if(!el)return;el.classList.remove('drag','go','spin');$('view').classList.remove('ptr-drag');pos(0)};
 addEventListener('touchstart',e=>{y0=on()&&!busy&&scrollY<=0&&e.touches.length===1?e.touches[0].clientY:null;d=0},{passive:true});
 addEventListener('touchmove',e=>{if(y0==null)return;d=Math.max(0,(e.touches[0].clientY-y0)*.55);if(scrollY>0){y0=null;hide();return}
   const r=ring();r.classList.add('drag');$('view').classList.add('ptr-drag');r.style.setProperty('--p',Math.min(1,d/TH));r.classList.toggle('go',d>=TH);pos(Math.min(d,MAX))},{passive:true});
 addEventListener('touchend',async()=>{if(y0==null)return;y0=null;if(d<TH){hide();return}
   busy=1;const r=ring();r.classList.remove('drag','go');$('view').classList.remove('ptr-drag');r.classList.add('spin');pos(TH);
   try{await Promise.all([new Promise(r=>setTimeout(r,500)),ACC?(ACC.synced=false,syncIn()):null,ACC?loadProfile():null,window.BooksleCheckUpdate?window.BooksleCheckUpdate(false):null])}catch(e){}
   if(route.cur==='home')render(true);hide();busy=0},{passive:true})}
sideInit();route();
authBoot();
/* a library import left running carries on (see client/import.js) */
setTimeout(impResume,2500);addEventListener('bookly-auth',()=>setTimeout(impResume,1500));
/* the rest of the catalogue, once the first screen is up */
(window.requestIdleCallback||setTimeout)(()=>MORE.load(),{timeout:1500});
/* No flicker on redraw: right after launch the page redraws several times (saved copy, sign-in, library sync, profile).
   Each redraw used to swap every <img> for a new one, which blinks on iPhone. Now a redraw of #view keeps the images that
   are already loaded (same src) and only moves them into the new markup; everything else is new as before. */
{const V=document.getElementById('view'),D=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
 if(V&&D)Object.defineProperty(V,'innerHTML',{configurable:true,get(){return D.get.call(this)},set(html){
   const keep=new Map();this.querySelectorAll('img').forEach(i=>{if(i.complete&&i.naturalWidth){const k=i.getAttribute('src');if(!keep.has(k))keep.set(k,[]);keep.get(k).push(i)}});
   if(!keep.size){D.set.call(this,html);return}
   const t=document.createElement('template');D.set.call(t,html);
   t.content.querySelectorAll('img').forEach(n=>{const l=keep.get(n.getAttribute('src'));if(!l||!l.length)return;const o=l.shift();
     [...o.attributes].forEach(a=>{if(!n.hasAttribute(a.name))o.removeAttribute(a.name)});[...n.attributes].forEach(a=>{if(o.getAttribute(a.name)!==a.value)o.setAttribute(a.name,a.value)});n.replaceWith(o)});
   this.replaceChildren(t.content)}})}
/* Updates: after launch, on coming back to the app, and every 5 minutes while it's open, ask the server for the current
   page. If the app or the catalog changed: save the new page and reload, straight away right after launch or after
   30s away, otherwise offer a «حدّث» button. A session flag stops any reload loop. */
{const T0=Date.now(),sig=h=>{const a=h.match(/BOOKLY_V=(\{[^;<]*?\});/),c=h.match(/\/api\/catalog\?v=([\w-]+)/);return a&&c?a[1]+'|'+c[1]:''},CUR=sig(document.documentElement.innerHTML);
 let busy=0,hid=0,offered=0;
 const chk=async soon=>{if(busy||!CUR||!navigator.onLine)return;busy=1;try{const r=await fetch('/?u='+Date.now(),{cache:'no-store',credentials:'same-origin'});if(!r.ok)return;
   const n=sig(await r.clone().text());if(!n||n===CUR)return;
   let done;try{done=sessionStorage.getItem('bk-upd')===n}catch(e){}if(done)return;
   try{const c=await caches.open('booksle-v4-page');await c.put('/',r)}catch(e){}
   if(soon){try{sessionStorage.setItem('bk-upd',n)}catch(e){}location.reload();return}
   if(!offered){offered=1;toast('فيه نسخة أحدث من Booksle',{t:'حدّث',h:'#__reload'})}}catch(e){}finally{busy=0}};
 window.BooksleCheckUpdate=(soon=true)=>chk(soon);
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a[href="#__reload"]')){e.preventDefault();location.reload()}});
 setTimeout(()=>chk(Date.now()-T0<9000),1200);
 setInterval(()=>{if(!document.hidden)chk(false)},5*60e3);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();return}
   navigator.serviceWorker?.getRegistration().then(r=>r&&r.update()).catch(()=>{});chk(!!hid&&Date.now()-hid>30e3)})}
if('serviceWorker' in navigator){const swr=()=>navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(r=>{const urls=performance.getEntriesByType('resource').map(x=>x.name).concat([...document.images].map(i=>i.currentSrc||i.src));(r.active||r.waiting||r.installing)?.postMessage({type:'precache',urls})}).catch(()=>{});document.readyState==='complete'?setTimeout(swr,1500):addEventListener('load',swr)}
try{if(localStorage.getItem('bookly-moved')==='1'){localStorage.setItem('bookly-moved','2');setTimeout(()=>toast('انتقلنا لعنوان جديد ومكتبتك معك. لو مضيف الموقع لشاشة جوالك، أضفه من جديد.',{h:'#home',t:'تمام'}),1200)}}catch(e){}


}
