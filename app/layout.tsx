import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#08101E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Spark Haus — Personal Learning & Productivity Workspace',
  description:
    'Personal learning and productivity workspace for organizing activities, courses, projects, tasks, and cloud-synced notes.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Spark Haus',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Spark Haus — Personal Learning & Productivity Workspace',
    description:
      'One workspace for all learning activities, courses, projects, weekly planning, and notes.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Spark Haus',
    description:
      'Personal learning and productivity workspace for organizing activities, courses, projects, tasks, and notes.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
