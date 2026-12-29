import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TrackPulse — YouTube Playlist Metadata Studio',
    short_name: 'TrackPulse',
    description:
      'Extract YouTube playlist video titles, durations, and calculate total runtime at any playback speed. Export as JSON, TXT, or Markdown.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      {
        src: '/icon/favicon.webp',
        sizes: 'any',
        type: 'image/webp',
      },
    ],
  };
}
