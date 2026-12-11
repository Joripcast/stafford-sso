import type { Metadata } from 'next';
import { Figtree, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const figtree = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-figtree',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-mono',
});

export const metadata: Metadata = {
  title: 'Stafford — Unified SSO & Role Directory | PT Global Service Indonesia',
  description:
    'Single Token Access For Fleet Operations & Role Directory (RAHMA, PRESTON, DERBY)',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${figtree.variable} ${ibmPlexMono.variable}`}>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
