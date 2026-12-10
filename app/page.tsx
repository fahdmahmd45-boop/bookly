import { catalogJSON } from '@/lib/catalog';
import { shell, homeFirst, homeFirstEn, tabsEn } from '@/lib/shell';
import AuthBridge from '@/components/AuthBridge';
import assets from '@/lib/assets.json';
import { EN_READY } from '@/lib/i18n';

export const revalidate = 60;   // cheap: the catalogue under it is cached until the database's stamp changes

// The catalog is not inlined: it comes from /api/catalog?v=<hash> (preloaded in parallel with the page and cached
// until the catalog changes). The loader below starts app.js once the catalog is in, and retries if the network drops.
export default async function Home() {
  const { v, source } = await catalogJSON();
  const url = `/api/catalog?v=${v}`;
  const app = `/app.js?v=${assets.app}`;
  const appEn = `/app.en.js?v=${(assets as Record<string, string>)['app.en']}`;
  const boot = `window.BOOKLY_EN=${EN_READY};window.BOOKLY_SOURCE=${JSON.stringify(source)};window.BOOKLY_MORE=${JSON.stringify(url + '&part=more')};window.BOOKLY_V=${JSON.stringify(assets)};
(function(){var n=0;function go(){fetch(${JSON.stringify(url)}).then(function(r){if(!r.ok)throw r.status;return r.json()}).then(function(d){window.BOOKLY_DATA=d;var s=document.createElement('script');var en=false;try{en=window.BOOKLY_EN&&localStorage.getItem('bookly-ui-lang')==='en'}catch(e){}s.src=en?${JSON.stringify(appEn)}:${JSON.stringify(app)};document.body.appendChild(s)}).catch(function(){n++;if(n<6)setTimeout(go,Math.min(8000,700*n));else{var e=document.getElementById('view');if(e)e.innerHTML='<div class="empty"><b>ما قدرنا نحمّل الكتب</b><span>تأكد من الاتصال وحدّث الصفحة.</span></div>'}})}if(window.__BOOKLY_MOVING)return;(window.__mvp||Promise.resolve()).then(go)})();`;
  return (
    <>
      <link rel="preload" href={url} as="fetch" crossOrigin="anonymous" />
      {/* app.js downloads alongside the catalogue instead of only after it arrives; the loader still runs it after */}
      {EN_READY ? (
        <script dangerouslySetInnerHTML={{ __html: `(function(){var l=document.createElement('link');l.rel='preload';l.as='script';l.href=document.documentElement.lang==='en'?${JSON.stringify(appEn)}:${JSON.stringify(app)};document.head.appendChild(l)})();` }} />
      ) : (
        <link rel="preload" href={app} as="script" />
      )}
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: shell }} />
      {/* home only: draw its top right away (see homeFirst); any other page waits for app.js as before */}
      <script dangerouslySetInnerHTML={{ __html: `(function(){var en=document.documentElement.lang==='en';if(en){var T=${JSON.stringify(tabsEn)},n=document.querySelector('.tabbar');if(n){n.setAttribute('aria-label',T.nav);n.querySelectorAll('a[data-v]').forEach(function(a){var t=[].slice.call(a.childNodes).filter(function(x){return x.nodeType===3&&x.textContent.trim()})[0];if(t&&T[a.getAttribute('data-v')])t.textContent=T[a.getAttribute('data-v')]})}}var h=location.hash;if(h&&h!=='#home')return;var v=document.getElementById('view');if(v&&!v.firstChild)v.innerHTML=en?${JSON.stringify(homeFirstEn)}:${JSON.stringify(homeFirst)}})();` }} />
      <script dangerouslySetInnerHTML={{ __html: boot }} />
      <AuthBridge />
    </>
  );
}
