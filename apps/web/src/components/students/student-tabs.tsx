'use client';

import * as React from 'react';
import { ContractsPanel } from '@/components/contracts/contracts-panel';
import { PolicyOverride } from '@/components/policy/policy-override';
import { EmptyState } from '@/components/states/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Student } from '@/lib/students';
import { LessonsPanel } from './lessons-panel';
import { LevelsPanel } from './levels-panel';
import { StudentSummary } from './student-summary';

type StudentTabsProps = { student: Student; timeZone: string; initialTab?: string };

export function StudentTabs({ student, timeZone, initialTab }: StudentTabsProps) {
  const tabs: [string, React.ReactNode][] = [
    ['Resumo', <StudentSummary key="resumo" student={student} timeZone={timeZone} />],
    ['Aulas', <LessonsPanel key="aulas" studentId={student.id} timeZone={timeZone} />],
    ['Contratos', <ContractsPanel key="contratos" studentId={student.id} timeZone={timeZone} />],
    [
      'Financeiro',
      <EmptyState key="financeiro" message="As cobranças deste aluno aparecem aqui." />,
    ],
    ['Materiais', <EmptyState key="materiais" message="Os materiais deste aluno aparecem aqui." />],
    ['Política', <PolicyOverride key="politica" studentId={student.id} />],
    ['Níveis', <LevelsPanel key="niveis" studentId={student.id} timeZone={timeZone} />],
  ];
  return (
    <Tabs defaultValue={initialTab ?? 'Resumo'}>
      <TabsList aria-label="Seções do perfil">
        {tabs.map(([name]) => (
          <TabsTrigger key={name} value={name}>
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
