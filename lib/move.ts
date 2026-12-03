// Moving readers to a new address without losing anything.
// A reader's library, settings and sign-in live in their browser under the site's address, and a browser never shares
// them with another address. So on an old address this script (first thing in <head>) packs every `bookly-*` key
// (plus the remembered sign-in kept in the httpOnly cookie), and sends the reader to the new address with the pack in
// the URL fragment, which browsers never send to any server. On the new address the same script unpacks it before
// the app or the auth client start (they wait on window.__mvp), only fills keys the new address doesn't have yet,
// and removes the pack from the address bar at once. Deep links keep their path and #route.
// To move again later (a bought domain), add the current address to MOVE_FROM and set MOVE_TO.

const TO = process.env.MOVE_TO || 'https://booksle.vercel.app';
const FROM = (process.env.MOVE_FROM || 'readbookly.vercel.app').split(',').map((s) => s.trim()).filter(Boolean);

export const moveScript = `(function(){var TO=${JSON.stringify(TO)},FROM=${JSON.stringify(FROM)},P='bookly-';
function b64u(s){return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')}
function unb64u(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return atob(s)}
function bin(ab){var u=new Uint8Array(ab),s='';for(var i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return s}
if(FROM.indexOf(location.hostname)>=0){
  window.__BOOKLY_MOVING=1;document.documentElement.style.visibility='hidden';
  var d={l:{},s:{}},n=0,sent=0;
  [['l',localStorage],['s',sessionStorage]].forEach(function(x){try{for(var i=0;i<x[1].length;i++){var k=x[1].key(i);if(k&&k.indexOf(P)===0&&k!==P+'moved'){d[x[0]][k]=x[1].getItem(k);n++}}}catch(e){}});
  var go=function(){if(sent)return;sent=1;var rest=location.pathname+location.search,h=location.hash.length>1?'&h='+encodeURIComponent(location.hash.slice(1)):'';
    if(!n&&!d.r)return location.replace(TO+rest+location.hash);
    var j=JSON.stringify(d),plain=function(){location.replace(TO+rest+'#__mv=j'+b64u(unescape(encodeURIComponent(j)))+h)};
    if(!window.CompressionStream)return plain();
    try{new Response(new Blob([j]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(function(ab){location.replace(TO+rest+'#__mv=z'+b64u(bin(ab))+h)},plain)}catch(e){plain()}};
  var auth=d.l[P+'auth']||d.s[P+'auth'];
  if(!auth&&d.l[P+'remember']!=='0'){setTimeout(go,4000);
    fetch('/api/session',{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"restore"}'}).then(function(r){return r.json()}).then(function(x){if(x&&x.session&&x.session.refresh_token)d.r=x.session}).catch(function(){}).then(go)}
  else go();
  return}
var hs=location.hash;if(hs.indexOf('#__mv=')!==0)return;
var q=hs.slice(6),a=q.indexOf('&h='),p=a<0?q:q.slice(0,a),back=a<0?'':decodeURIComponent(q.slice(a+3));
try{history.replaceState(null,'',location.pathname+location.search+(back?'#'+back:''))}catch(e){location.hash=back}
window.__mvp=new Promise(function(res){
  var apply=function(j){try{var d=JSON.parse(j),c=0;[['l',localStorage],['s',sessionStorage]].forEach(function(x){var o=d[x[0]]||{};for(var k in o){if(k.indexOf(P)===0&&x[1].getItem(k)===null){x[1].setItem(k,o[k]);c++}}});
    if(d.r&&!localStorage.getItem(P+'auth')&&!sessionStorage.getItem(P+'auth'))window.__mvSession=d.r;
    if(c||d.r)localStorage.setItem(P+'moved','1');
    var t=localStorage.getItem(P+'theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}res()};
  try{if(p.charAt(0)==='z'){var raw=unb64u(p.slice(1)),u=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i);
      new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text().then(apply,function(){res()})}
    else apply(decodeURIComponent(escape(unb64u(p.slice(1)))))}catch(e){res()}});
})();`;
