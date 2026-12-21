import type { MetadataRoute } from 'next';
import { THEME_COLOR } from '@/lib/theme';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TeacherHub',
    short_name: 'TeacherHub',
    description: 'Agenda, aulas e cobranças para quem ensina e aprende inglês.',
    lang: 'pt-BR',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: THEME_COLOR,
    // Placeholder: the PNG and maskable icons come with the service worker.
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
