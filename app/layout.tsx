import type { Metadata } from 'next';
import './globals.css';
import SmoothScrollProvider from './components/SmoothScroll';
import ReduxProvider from './components/ReduxProvider';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://trackpulse.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'TrackPulse — YouTube Playlist Metadata Studio',
  description:
    'Extract YouTube playlist video titles, durations, and calculate total runtime at any playback speed. Export as JSON, TXT, or Markdown.',
  keywords: [
    'YouTube playlist duration calculator',
    'YouTube playlist length',
    'YouTube metadata extractor',
    'playlist runtime calculator',
    'export YouTube playlist JSON',
    'TrackPulse',
  ],
  authors: [{ name: 'Akarshan', url: 'https://www.akarshan.me' }],
  creator: 'Akarshan',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'TrackPulse — YouTube Playlist Metadata Studio',
    description:
      'Extract YouTube playlist video titles, durations, and calculate total runtime at any playback speed. Export as JSON, TXT, or Markdown.',
    url: SITE_URL,
    siteName: 'TrackPulse',
    type: 'website',
    images: [
      {
        url: '/icon/favicon.webp',
        alt: 'TrackPulse',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TrackPulse — YouTube Playlist Metadata Studio',
    description:
      'Extract YouTube playlist video titles, durations, and calculate total runtime at any playback speed.',
    images: ['/icon/favicon.webp'],
  },
  icons: {
    icon: '/icon/favicon.webp',
    shortcut: '/icon/favicon.webp',
    apple: '/icon/favicon.webp',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ReduxProvider>
          <SmoothScrollProvider>{children}</SmoothScrollProvider>
        </ReduxProvider>
      </body>
    </html>
  );
}
