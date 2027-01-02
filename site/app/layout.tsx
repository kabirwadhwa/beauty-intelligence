import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Footer } from '@/components/footer';
import { RevealObserver } from '@/components/reveal';
import { BRAND } from '@/lib/brand';
import './globals.css';

export const metadata: Metadata = {
  title: { default: `${BRAND}: know which customer to contact next`, template: `%s | ${BRAND}` },
  description: 'Customer intelligence for beauty retailers. It reads tills and loyalty cards, ranks who is due back and builds the contact list.',
  robots: { index: false, follow: false }, // remove when the site goes live
};
export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ground focus:p-3">Skip to content</a>
        {children}
        <Footer />
        <RevealObserver />
      </body>
    </html>
  );
}
