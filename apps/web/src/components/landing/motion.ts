'use client';

import * as React from 'react';

/** `static` is the finished scene: the server render, and everyone who asked for less motion. */
export type RevealState = 'static' | 'waiting' | 'in';

const VISIBLE_SHARE = 0.15;

export function prefersMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false;
}

/** Tells when a scene scrolls into view, so it plays once. */
export function useReveal<Element extends HTMLElement>() {
  const ref = React.useRef<Element>(null);
  const [state, setState] = React.useState<RevealState>('static');
  React.useEffect(() => {
    const element = ref.current;
    if (!element || !prefersMotion() || !('IntersectionObserver' in window)) return;
    // The observer reports once as soon as it starts, which is what hides a scene below the fold.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return setState('waiting');
        setState('in');
        observer.disconnect();
      },
      { threshold: VISIBLE_SHARE },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, state };
}
