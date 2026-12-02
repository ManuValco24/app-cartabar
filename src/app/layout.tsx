import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Source_Sans_3, Young_Serif } from 'next/font/google';

import { DevBanner } from '@/components/dev-banner';
import { ShellGate } from '@/components/shell-gate';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { siteUrl } from '@/lib/seo';
import { site } from '@/lib/site';

import './globals.css';

export const dynamic = 'force-dynamic';

// Every page's <title> is `<its metadata.title> · <site name>`; canonical URLs and social images resolve on siteUrl().
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await siteUrl()),
    title: { default: site.name, template: `%s · ${site.name}` },
    description: site.description,
    // the logo, else the name's initials on the brand colour (src/app/site-icon.svg): every site has an icon
    icons: { icon: site.logo || '/site-icon.svg' },
  };
}

// Fonts (design.md §1): `const heading = <Face>({ subsets: ['latin'], variable: '--font-heading' })` from
// `next/font/google` (and `--font-body`), then both `.variable` classes in the <html> className below.
const heading = Young_Serif({ subsets: ['latin'], weight: '400', variable: '--font-heading', display: 'swap' });
const body = Source_Sans_3({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const fonts = `${heading.variable} ${body.variable}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html className={fonts} lang="es">
      <body className="flex min-h-dvh flex-col bg-sand font-sans text-ink antialiased">
        <ShellGate>
          <SiteHeader />
        </ShellGate>
        <div className="flex-1">{children}</div>
        <ShellGate>
          <SiteFooter />
        </ShellGate>
        <DevBanner />
      </body>
    </html>
  );
}
