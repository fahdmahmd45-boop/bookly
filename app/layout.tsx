import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Thmanyah Sans, regular weight only (bundled and hashed by Next, not served under its own name)
const thm = localFont({ src: './fonts/thmanyahsans-Regular.woff2', weight: '400', style: 'normal', display: 'swap', variable: '--font-thm', fallback: ['Tahoma', 'sans-serif'] });

export const metadata: Metadata = {
  title: 'Bookly',
  description: 'اكتشف كتابك الجاي، ورتّب مكتبتك. كتب عربية وإنجليزية، وشريك قراءة يسألك قبل ما يرشّح.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Bookly', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f2' },
    { media: '(prefers-color-scheme: dark)', color: '#111113' }
  ]
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={thm.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('bookly-theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Aref+Ruqaa&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
