'use client';

import * as React from 'react';
import { useReveal } from './motion';

export function Reveal(props: React.ComponentProps<'div'>) {
  const { ref, state } = useReveal<HTMLDivElement>();
  return <div ref={ref} data-reveal={state} {...props} />;
}
