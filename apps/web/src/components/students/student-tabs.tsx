'use client';

import * as React from 'react';
import { BillingPanel } from '@/components/charges/billing-panel';
import { ContractsPanel } from '@/components/contracts/contracts-panel';
import { MaterialsPanel } from '@/components/materials/materials-panel';
import { PolicyOverride } from '@/components/policy/policy-override';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Student } from '@/lib/students';
import { LessonsPanel } from './lessons-panel';
import { LevelsPanel } from './levels-panel';
import { StudentSummary } from './student-summary';

type StudentTabsProps = { student: Student; timeZone: string; initialTab?: string };

// A tab opened by a link can start outside the row, which scrolls sideways.
function reveal(tab: HTMLElement | null) {
  tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

export function StudentTabs({ student, timeZone, initialTab }: StudentTabsProps) {
  const tabs: [string, React.ReactNode][] = [
    ['Resumo', <StudentSummary key="resumo" student={student} timeZone={timeZone} />],
    ['Aulas', <LessonsPanel key="aulas" studentId={student.id} timeZone={timeZone} />],
    ['Contratos', <ContractsPanel key="contratos" studentId={student.id} timeZone={timeZone} />],
    ['Financeiro', <BillingPanel key="financeiro" studentId={student.id} timeZone={timeZone} />],
    ['Materiais', <MaterialsPanel key="materiais" studentId={student.id} timeZone={timeZone} />],
    ['Política', <PolicyOverride key="politica" studentId={student.id} />],
    ['Níveis', <LevelsPanel key="niveis" studentId={student.id} timeZone={timeZone} />],
  ];
  return (
    <Tabs defaultValue={initialTab ?? 'Resumo'}>
      <TabsList aria-label="Seções do perfil">
        {tabs.map(([name]) => (
          <TabsTrigger key={name} value={name} ref={name === initialTab ? reveal : undefined}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(([name, content]) => (
        <TabsContent key={name} value={name}>
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
