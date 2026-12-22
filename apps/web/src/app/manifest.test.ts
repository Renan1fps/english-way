import { expect, test } from 'vitest';
import manifest from './manifest';

test('Deve descrever um app instalável chamado TeacherHub', () => {
  expect(manifest()).toMatchObject({
    name: 'TeacherHub',
    display: 'standalone',
    start_url: '/',
    theme_color: '#fafafa',
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192', src: '/icons/icon-192.png' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
    ]),
  });
});
