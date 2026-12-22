import type { MetadataRoute } from 'next';
import { THEME_COLOR } from '@/lib/theme';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TeacherHub',
    short_name: 'TeacherHub',
    description: 'Agenda, aulas e cobranças para quem ensina e aprende inglês.',
    lang: 'pt-BR',
    id: '/',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: THEME_COLOR,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
