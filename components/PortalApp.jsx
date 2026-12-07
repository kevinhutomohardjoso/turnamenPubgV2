'use client';

import React, { useEffect } from 'react';
import Script from 'next/script';
import { PORTAL_BODY_HTML } from '@/lib/portalHtml';

const StaticPortalShell = React.memo(function StaticPortalShell() {
  return (
    <div
      id="portal-root"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: PORTAL_BODY_HTML }}
    />
  );
});

export default function PortalApp() {
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.bootPortalApp === 'function') {
      window.bootPortalApp();
    }
  }, []);

  return (
    <>
      <StaticPortalShell />
      <Script src="/portal-client.js" strategy="afterInteractive" />
    </>
  );
}
