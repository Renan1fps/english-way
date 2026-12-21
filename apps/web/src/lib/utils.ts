import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge must know the DESIGN.md scales, or it reads `text-label` as a color
// and drops the real text color next to it.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['hero', 'heading', 'screen-title', 'title', 'body', 'label', 'nav'],
      radius: ['control', 'card', 'panel', 'pill'],
      shadow: ['float'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
