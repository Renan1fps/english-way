'use client';

import * as React from 'react';
import { prefersMotion, useReveal } from './motion';
import styles from './landing.module.css';

// The panel is flat once its top reaches this share of the window height, and starts tilting
// back over the next share below it.
const FLAT_AT = 0.12;
const TILT_RANGE = 0.75;

/** Writes `--tilt`, from 1 (below the fold) to 0 (flat), as the panel scrolls in. */
function useScrollTilt(ref: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const element = ref.current;
    if (!element || !prefersMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      const offset = element.getBoundingClientRect().top - height * FLAT_AT;
      const tilt = Math.max(0, Math.min(1, offset / (height * TILT_RANGE)));
      element.style.setProperty('--tilt', tilt.toFixed(3));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [ref]);
}

export function TiltingPanel(props: React.ComponentProps<'section'>) {
  const { ref, state } = useReveal<HTMLElement>();
  useScrollTilt(ref);
  return (
    <section
      ref={ref}
      data-reveal={state}
      data-surface="blue"
      className={styles.panel}
      {...props}
    />
  );
}
