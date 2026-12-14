import { Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://turnamen-pubg-v2.vercel.app');

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Rekap Turnamen PUBG Mobile — VINNART x JBR Squad',
  description:
    'Pantau klasemen tim, riwayat ronde (WWCD), matrix kalender, dan daftar roster resmi turnamen secara real-time.',
  icons: {
    icon: [{ url: '/logo-v2.png', type: 'image/png', sizes: '512x512' }],
    shortcut: ['/logo-v2.png'],
    apple: [{ url: '/logo-v2.png', sizes: '512x512' }],
  },
  openGraph: {
    title: 'Rekap Turnamen PUBG Mobile — VINNART x JBR Squad',
    description:
      'Pantau klasemen tim, riwayat ronde (WWCD), matrix kalender, dan daftar roster resmi turnamen secara real-time.',
    url: '/',
    siteName: 'VINNART x JBR Squad',
    locale: 'id_ID',
    type: 'website',
    images: [
      {
        url: '/og-card-v2.png',
        secureUrl: `${siteUrl}/og-card-v2.png`,
        type: 'image/png',
        width: 1200,
        height: 630,
        alt: 'Rekap Turnamen PUBG Mobile — VINNART x JBR Squad',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Rekap Turnamen PUBG Mobile — VINNART x JBR Squad',
    description:
      'Pantau klasemen tim, riwayat ronde (WWCD), matrix kalender, dan daftar roster resmi turnamen secara real-time.',
    images: ['/og-card-v2.png'],
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-theme="amoled" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('pubg_theme');var v=(t==='light'||t==='dark'||t==='amoled')?t:'amoled';document.documentElement.setAttribute('data-theme',v);}catch(e){document.documentElement.setAttribute('data-theme','amoled');}})();`,
          }}
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"
          strategy="beforeInteractive"
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"
          strategy="beforeInteractive"
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"
          strategy="beforeInteractive"
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"
          strategy="beforeInteractive"
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
