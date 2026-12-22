'use client';

import * as React from 'react';
import { prefersMotion } from './motion';

const START_SECONDS = 32 * 60 + 14;
const LESSON_SECONDS = 60 * 60;
const TICK_MS = 1000;

const pad = (value: number) => String(value).padStart(2, '0');

export function LessonClock() {
  const [seconds, setSeconds] = React.useState(START_SECONDS);
  React.useEffect(() => {
    if (!prefersMotion()) return;
    const timer = setInterval(() => setSeconds((now) => (now + 1) % LESSON_SECONDS), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="mt-auto mb-4 pt-6 text-heading">
      {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
    </p>
  );
}
