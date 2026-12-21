'use client';

import * as React from 'react';
import { CircleCheckIcon, InfoIcon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const TOKEN_STYLE = {
  '--normal-bg': 'var(--color-popover)',
  '--normal-text': 'var(--color-popover-foreground)',
  '--normal-border': 'var(--color-border)',
  '--border-radius': 'var(--radius-card)',
  fontFamily: 'var(--font-sans)',
} as React.CSSProperties;

// At the top, so a toast never covers the floating navigation. Light theme only in the MVP.
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-center"
      containerAriaLabel="Notificações"
      icons={{
        success: <CircleCheckIcon className="size-5 text-primary" />,
        info: <InfoIcon className="size-5" />,
        warning: <TriangleAlertIcon className="size-5" />,
        error: <OctagonXIcon className="size-5 text-destructive" />,
      }}
      toastOptions={{ classNames: { toast: '!shadow-float' } }}
      style={TOKEN_STYLE}
      {...props}
    />
  );
}

export { Toaster };
