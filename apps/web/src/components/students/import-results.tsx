import * as React from 'react';
import Link from 'next/link';
import { CircleCheckIcon, CircleMinusIcon, OctagonXIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { components } from '@/lib/api/schema';

export type ImportResult = components['schemas']['ImportResultDto'];
type ImportRow = components['schemas']['ImportRowDto'];

const STATUS = {
  created: { label: 'Criado', icon: CircleCheckIcon, tone: 'text-primary' },
  skipped: { label: 'Ignorado', icon: CircleMinusIcon, tone: 'text-muted-foreground' },
  failed: { label: 'Falhou', icon: OctagonXIcon, tone: 'text-destructive' },
};

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

export function importSummary({ created, skipped, failed }: ImportResult): string {
  return [
    count(created, 'criado', 'criados'),
    count(skipped, 'ignorado', 'ignorados'),
    count(failed, 'com erro', 'com erro'),
  ].join(', ');
}

export function ImportResults({ result }: { result: ImportResult }) {
  return (
    <section aria-labelledby="resultado" className="grid grid-cols-1 gap-3">
      <h2 id="resultado" className="text-title">
        Resultado
      </h2>
      <p role="status">{importSummary(result)}.</p>
      {result.rows.length > 0 && (
        <Card className="px-0 py-1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Linha</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.map((row) => (
                <ResultRow key={row.row} {...row} />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}

function ResultRow({ row, status, studentId, errors }: ImportRow) {
  const { label, icon: Icon, tone } = STATUS[status];
  return (
    <TableRow>
      <TableCell>{row}</TableCell>
      <TableCell>
        <span className="flex items-center gap-1.5">
          <Icon aria-hidden="true" className={`size-4 ${tone}`} />
          {label}
        </span>
      </TableCell>
      <TableCell className="min-w-32 whitespace-normal">
        {studentId ? (
          <Link
            href={`/app/alunos/${studentId}`}
            className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
          >
            Ver aluno
          </Link>
        ) : (
          errors?.join('. ')
        )}
      </TableCell>
    </TableRow>
  );
}
