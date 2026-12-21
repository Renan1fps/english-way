import { expect, test } from 'vitest';
import manifest from './manifest';

test('Deve descrever um app instalável chamado TeacherHub', () => {
  expect(manifest()).toMatchObject({
    name: 'TeacherHub',
    display: 'standalone',
    start_url: '/',
    theme_color: '#fafafa',
    icons: [{ src: '/icon.svg' }],
  });
});
