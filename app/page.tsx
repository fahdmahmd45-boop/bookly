import Script from 'next/script';
import { getCatalog } from '@/lib/catalog';
import { shell } from '@/lib/shell';
import AuthBridge from '@/components/AuthBridge';
import assets from '@/lib/assets.json';

export const revalidate = 300;

// Escape characters that would break out of an inline <script>.
const safe = (s: string) => s.replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));

export default async function Home() {
  const { source, ...data } = await getCatalog();
  return (
    <>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: shell }} />
      <script dangerouslySetInnerHTML={{ __html: `window.BOOKLY_DATA=${safe(JSON.stringify(data))};window.BOOKLY_SOURCE=${JSON.stringify(source)};window.BOOKLY_V=${JSON.stringify(assets)};` }} />
      <AuthBridge />
      <Script src={`/app.js?v=${assets.app}`} strategy="afterInteractive" />
    </>
  );
}
