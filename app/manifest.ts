import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Spark Haus',
    short_name: 'Spark Haus',
    description:
      'Personal learning and productivity workspace for organizing activities, courses, projects, tasks, and notes.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#08101E',
    theme_color: '#08101E',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
