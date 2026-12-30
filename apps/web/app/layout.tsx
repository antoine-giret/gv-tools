import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import { headers } from 'next/headers';
import { Suspense } from 'react';

import './globals.css';

import { Splash } from './layout/splash';
import { Wrapper } from './layout/wrapper';
import Loading from './loading';
import { ServiceWorkerRegister } from './service-worker-register';
import { isNativeApp } from './utils/native-app';
import { getPageTitle, SITE_DESCRIPTION, SITE_NAME } from './utils/site';

const barlow = Barlow({
  variable: '--font-barlow',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

const barlowCondensed = Barlow_Condensed({
  variable: '--font-barlow-condensed',
  subsets: ['latin'],
  weight: ['500', '600', '800'],
});

const siteUrl = process.env.NEXT_PUBLIC_FRONTEND_URL ?? '';

export const metadata: Metadata = {
  // The previews of the links need the full address of their image
  metadataBase: URL.canParse(siteUrl) ? new URL(siteUrl) : undefined,
  applicationName: SITE_NAME,
  title: { default: SITE_NAME, template: getPageTitle('%s') },
  description: SITE_DESCRIPTION,
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'fr_FR' },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: SITE_NAME,
  },
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6f3' },
    { media: '(prefers-color-scheme: dark)', color: '#17211c' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nativeApp = isNativeApp((await headers()).get('user-agent') ?? '');

  return (
    // The font variables are on html, where Tailwind reads them
    <html
      suppressHydrationWarning
      className={`${barlow.variable} ${barlowCondensed.variable}`}
      lang="fr"
    >
      <body className="antialiased">
        <ServiceWorkerRegister />
        {/* Outside the boundary: its animation goes on while the page arrives */}
        {nativeApp ? <Splash /> : null}
        <Suspense fallback={<Loading />}>
          <Wrapper nativeApp={nativeApp}>{children}</Wrapper>
        </Suspense>
        <SpeedInsights />
      </body>
    </html>
  );
}
