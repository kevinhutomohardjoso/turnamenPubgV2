import Script from 'next/script';
import './globals.css';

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
    icon: [{ url: '/logo.png', type: 'image/png' }],
    shortcut: ['/logo.png'],
    apple: ['/logo.png'],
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

const tailwindConfigScript = `
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'accent-violet': 'var(--c-primary)',
        'on-accent-violet': 'var(--c-on-primary)',
        'cta-light': 'var(--c-cta-bg)',
        'on-cta-light': 'var(--c-cta-text)',
        'success': '#8EB69B',
        'on-success': '#051F20',
        'success-container': 'var(--c-emerald-bg)',
        'on-success-container': 'var(--c-emerald-text)',
        'danger': 'var(--c-text-muted)',
        'on-danger': 'var(--c-bg)',
        'danger-container': 'var(--c-surface)',
        'on-danger-container': 'var(--c-text)',
        'info-container': 'var(--c-surface-high)',
        'on-info-container': 'var(--c-text)',
        'tag-purple-container': 'var(--c-surface-high)',
        'on-tag-purple-container': 'var(--c-primary)',
        'neutral-badge': 'var(--c-surface-highest)',
        'on-neutral-badge': 'var(--c-text)',
        'light-primary': '#171717',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#262626',
        'light-on-primary-container': '#FAFAFA',
        'light-secondary': '#404040',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#E5E5E5',
        'light-on-secondary-container': '#171717',
        'light-tertiary': '#525252',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#D4D4D4',
        'light-on-tertiary-container': '#0A0A0A',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#FFFFFF',
        'light-on-background': '#0A0A0A',
        'light-surface': '#FFFFFF',
        'light-surface-dim': '#E5E5E5',
        'light-surface-bright': '#FFFFFF',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#FAFAFA',
        'light-surface-container': '#F5F5F5',
        'light-surface-container-high': '#E5E5E5',
        'light-surface-container-highest': '#D4D4D4',
        'light-on-surface': '#0A0A0A',
        'light-surface-variant': '#E5E5E5',
        'light-on-surface-variant': '#525252',
        'light-outline': '#737373',
        'light-outline-variant': '#D4D4D4',
        'light-inverse-surface': '#171717',
        'light-inverse-on-surface': '#FAFAFA',
        'light-inverse-primary': '#E5E5E5',
        'dark-primary': 'var(--c-primary)',
        'dark-on-primary': 'var(--c-on-primary)',
        'dark-primary-container': 'var(--c-surface-highest)',
        'dark-on-primary-container': 'var(--c-text)',
        'dark-secondary': 'var(--c-text-muted)',
        'dark-on-secondary': 'var(--c-bg)',
        'dark-secondary-container': 'var(--c-surface-high)',
        'dark-on-secondary-container': 'var(--c-text)',
        'dark-tertiary': 'var(--c-text-muted)',
        'dark-on-tertiary': 'var(--c-bg)',
        'dark-tertiary-container': 'var(--c-surface-highest)',
        'dark-on-tertiary-container': 'var(--c-text)',
        'dark-error': 'var(--c-text)',
        'dark-on-error': 'var(--c-bg)',
        'dark-error-container': 'var(--c-surface-high)',
        'dark-on-error-container': 'var(--c-text)',
        'dark-background': 'var(--c-bg)',
        'dark-on-background': 'var(--c-text)',
        'dark-surface': 'var(--c-bg)',
        'dark-surface-dim': 'var(--c-bg)',
        'dark-surface-bright': 'var(--c-surface-high)',
        'dark-surface-container-lowest': 'var(--c-bg)',
        'dark-surface-container-low': 'var(--c-bg-low)',
        'dark-surface-container': 'var(--c-surface)',
        'dark-surface-container-high': 'var(--c-surface-high)',
        'dark-surface-container-highest': 'var(--c-surface-highest)',
        'dark-on-surface': 'var(--c-text)',
        'dark-surface-variant': 'var(--c-surface-high)',
        'dark-on-surface-variant': 'var(--c-text-muted)',
        'dark-outline': 'var(--c-border-strong)',
        'dark-outline-variant': 'var(--c-border)',
        'dark-inverse-surface': 'var(--c-cta-bg)',
        'dark-inverse-on-surface': 'var(--c-cta-text)',
        'dark-inverse-primary': 'var(--c-surface)',
      },
      borderRadius: {
        'sm': '6px',
        'DEFAULT': '8px',
        'md': '10px',
        'lg': '12px',
        'xl': '16px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '20px',
        'section': '24px',
        'page-margin': '24px',
      },
      fontFamily: {
        'display': ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Helvetica Neue"', 'system-ui', 'sans-serif'],
        'headline': ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Helvetica Neue"', 'system-ui', 'sans-serif'],
        'title': ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Helvetica Neue"', 'system-ui', 'sans-serif'],
        'body': ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Helvetica Neue"', 'system-ui', 'sans-serif'],
        'label': ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Helvetica Neue"', 'system-ui', 'sans-serif'],
        'mono': ['"SF Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        'display-lg': ['36px', { lineHeight: '42px', letterSpacing: '-0.75px', fontWeight: '400' }],
        'display-lg-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.5px', fontWeight: '400' }],
        'headline-lg': ['28px', { lineHeight: '34px', letterSpacing: '-0.5px', fontWeight: '400' }],
        'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'title-lg': ['18px', { lineHeight: '24px', letterSpacing: '-0.15px', fontWeight: '400' }],
        'title-md': ['15px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '400' }],
        'label-sm': ['12px', { lineHeight: '14px', letterSpacing: '0.2px', fontWeight: '400' }],
        'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '400' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
`;

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('pubg-arena-theme')==='light'){document.documentElement.classList.add('theme-light');}}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
        <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries" />
        <script dangerouslySetInnerHTML={{ __html: tailwindConfigScript }} />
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
        <Script
          src="/portal-client.js?v=3"
          strategy="beforeInteractive"
        />
      </head>
      <body
        className="bg-dark-surface text-dark-on-surface font-body antialiased selection:bg-accent-violet selection:text-on-accent-violet"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
