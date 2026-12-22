'use client';

import * as React from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { SearchIcon, UploadIcon } from 'lucide-react';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { STATUS_LABELS, type Student, type StudentStatus } from '@/lib/students';
import { useDebounced } from '@/lib/use-debounced';
import { NewStudentSheet } from './new-student-sheet';
import { StudentRow } from './student-row';

const SEARCH_DELAY_MS = 250;

type Filter = StudentStatus | 'all';

const FILTERS: [Filter, string][] = [
  ['all', 'Todos'],
  ...(Object.entries(STATUS_LABELS) as [StudentStatus, string][]),
];

export function StudentList() {
  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState<Filter>('all');
  const q = useDebounced(search.trim(), SEARCH_DELAY_MS);
  const query = {
    q: q || undefined,
    status: filter === 'all' ? undefined : filter,
  };
  const students = useQuery({
    queryKey: ['students', query],
    queryFn: () => unwrap(api.GET('/teacher/students', { params: { query } })),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="grid max-w-[720px] grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-screen-title">Alunos</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/app/alunos/importar">
              <UploadIcon aria-hidden="true" />
              Importar planilha
            </Link>
          </Button>
          <NewStudentSheet />
        </div>
      </div>
      <div className="relative">
        <SearchIcon
          aria-hidden="true"
          className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Buscar aluno por nome ou e-mail"
          placeholder="Buscar por nome ou e-mail"
          className="pl-11"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <StatusFilter value={filter} onChange={setFilter} />
      <StudentResults students={students} isFiltered={Boolean(q) || filter !== 'all'} />
    </div>
  );
}

type StatusFilterProps = { value: Filter; onChange: (value: Filter) => void };

function StatusFilter({ value, onChange }: StatusFilterProps) {
  return (
    <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-1.5">
      {FILTERS.map(([option, label]) => (
        <Button
          key={option}
          variant={option === value ? 'default' : 'outline'}
          size="sm"
          className="px-3.5"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

type ResultsProps = { students: UseQueryResult<Student[]>; isFiltered: boolean };

function StudentResults({ students, isFiltered }: ResultsProps) {
  if (students.isError) {
    return <LoadError error={students.error} onRetry={() => void students.refetch()} />;
  }
  if (!students.data) return <ListSkeleton label="Carregando alunos" />;
  if (students.data.length === 0) {
    return (
      <EmptyState
        message={
          isFiltered
            ? 'Nenhum aluno com essa busca ou situação.'
            : 'Seus alunos aparecem aqui. Cadastre o primeiro ou importe sua planilha.'
        }
      />
    );
  }
  return (
    <Card className="gap-0 py-0">
      <ul aria-label="Alunos" className="divide-y">
        {students.data.map((student) => (
          <StudentRow key={student.id} student={student} />
        ))}
      </ul>
    </Card>
  );
}
