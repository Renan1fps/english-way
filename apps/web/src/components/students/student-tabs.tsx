'use client';

import * as React from 'react';
import { PolicyOverride } from '@/components/policy/policy-override';
import { EmptyState } from '@/components/states/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Student } from '@/lib/students';
import { LevelsPanel } from './levels-panel';
import { StudentSummary } from './student-summary';

type StudentTabsProps = { student: Student; timeZone: string };

export function StudentTabs({ student, timeZone }: StudentTabsProps) {
  const tabs: [string, React.ReactNode][] = [
    ['Resumo', <StudentSummary key="resumo" student={student} timeZone={timeZone} />],
    ['Aulas', <EmptyState key="aulas" message="As aulas deste aluno aparecem aqui." />],
    ['Contratos', <EmptyState key="contratos" message="Os contratos deste aluno aparecem aqui." />],
    [
      'Financeiro',
      <EmptyState key="financeiro" message="As cobranças deste aluno aparecem aqui." />,
    ],
    ['Materiais', <EmptyState key="materiais" message="Os materiais deste aluno aparecem aqui." />],
    ['Política', <PolicyOverride key="politica" studentId={student.id} />],
    ['Níveis', <LevelsPanel key="niveis" studentId={student.id} timeZone={timeZone} />],
  ];
  return (
    <Tabs defaultValue="Resumo">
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
