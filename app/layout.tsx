import type { Metadata, Viewport } from 'next';
import { EN_READY } from '@/lib/i18n';
import localFont from 'next/font/local';
import './globals.css';
import { moveScript } from '@/lib/move';

// Thmanyah Sans, regular weight only (bundled and hashed by Next, not served under its own name)
const thm = localFont({ src: './fonts/thmanyahsans-Regular.woff2', weight: '400', style: 'normal', display: 'swap', variable: '--font-thm', fallback: ['Tahoma', 'sans-serif'] });

export const metadata: Metadata = {
  title: 'Booksle',
  description: 'اكتشف كتابك الجاي، وقيّم الكتب اللي قريتها وشارك تقييمك، ورتّب مكتبتك. كتب عربية وإنجليزية، وشريك قراءة يسألك قبل ما يرشّح.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Booksle', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg?v=2', apple: '/apple-icon.png?v=2' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#111113'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={thm.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: moveScript }} />
        <script dangerouslySetInnerHTML={{ __html: "try{var EN_READY="+(EN_READY?"true":"false")+";if(EN_READY&&localStorage.getItem('bookly-ui-lang')==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr'}}catch(e){}try{var ac=localStorage.getItem('bookly-accent');if(ac&&ac!=='coral'&&/^(blue|green|violet|amber)$/.test(ac))document.documentElement.setAttribute('data-acc',ac)}catch(e){}try{if(localStorage.getItem('bookly-side')==='c')document.documentElement.setAttribute('data-side','c')}catch(e){}try{var t=localStorage.getItem('bookly-theme');if(t!=='auto')document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){document.documentElement.setAttribute('data-theme','dark')}" }} />
        <link rel="preconnect" href="https://zreeujxmqdlelgqjgzhu.supabase.co" />
        <link rel="preconnect" href="https://zreeujxmqdlelgqjgzhu.supabase.co" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
