'use client';

import * as React from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { acceptInstallOffer, getInstallOffer, subscribeToInstallOffer } from '@/lib/pwa';

export const DISMISSED_KEY = 'teacherhub:install-hint-dismissed';

const IOS_PATTERN = /iphone|ipad|ipod/i;

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const stop = subscribeToInstallOffer(listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
}

function dismiss(): void {
  localStorage.setItem(DISMISSED_KEY, '1');
  listeners.forEach((listener) => listener());
}

// Which way this browser installs, if it does and the app is not installed already.
function installMode(): 'prompt' | 'ios' | null {
  const isInstalled = window.matchMedia?.('(display-mode: standalone)').matches;
  if (isInstalled || localStorage.getItem(DISMISSED_KEY)) return null;
  if (getInstallOffer()) return 'prompt';
  return IOS_PATTERN.test(navigator.userAgent) ? 'ios' : null;
}

export function InstallHint() {
  const mode = React.useSyncExternalStore(subscribe, installMode, () => null);
  if (!mode) return null;
  return (
    <Card role="region" aria-labelledby="instalar">
      <div className="flex items-start justify-between gap-3">
        <h2 id="instalar" className="text-title">
          Deixe a área do aluno à mão
        </h2>
        <Button variant="ghost" size="icon" aria-label="Fechar a dica" onClick={dismiss}>
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      {mode === 'ios' ? (
        <p>
          No Safari, toque em <strong>Compartilhar</strong> e depois em{' '}
          <strong>Adicionar à Tela de Início</strong>.
        </p>
      ) : (
        <>
          <p>Instale o TeacherHub no seu celular e abra direto da tela inicial.</p>
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => void acceptInstallOffer()}
          >
            Instalar aplicativo
          </Button>
        </>
      )}
    </Card>
  );
}
