'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { FormError } from '@/components/form/form-parts';
import { EmptyState } from '@/components/states/states';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDay, formatTime } from '@/lib/format';
import { studentPath, type Makeup, type MakeupSlot } from '@/lib/student';
import { BookingDialog } from './booking-dialog';
import { SlotPicker } from './slot-picker';
import { useSlots } from './use-slots';

type MakeupBookingProps = { studentId: string; timeZone: string; makeups: Makeup[] };

// Stays mounted when the last credit is used, so the confirmation remains on screen.
export function MakeupBooking({ studentId, timeZone, makeups }: MakeupBookingProps) {
  const [periodStart, setPeriodStart] = React.useState<string>();
  const [chosen, setChosen] = React.useState<MakeupSlot>();
  const router = useRouter();
  const path = { sid: studentId };
  const book = useMutation({
    mutationFn: ({ startsAt }: MakeupSlot) =>
      unwrap(
        api.POST('/student/enrollments/{sid}/makeups', {
          params: { path },
          body: { startsAt },
        }),
      ),
    // A refusal usually means the list is out of date, so both are read again.
    onSettled: () => {
      setChosen(undefined);
      router.refresh();
      return slots.refetch();
    },
  });
  const slots = useSlots({ studentId, timeZone, periodStart });
  const when = (startsAt: string) =>
    `${formatDay(startsAt, timeZone)} às ${formatTime(startsAt, timeZone)}`;
  return (
    <div className="grid gap-4">
      {book.data && (
        <Card role="status" className="items-start">
          <p className="text-title">Reposição marcada</p>
          <p className="first-letter:uppercase">{when(book.data.lesson.startsAt)}</p>
          <Link
            href={studentPath(studentId, '/aulas')}
            className="inline-flex min-h-11 items-center text-label text-primary underline-offset-4 hover:underline"
          >
            Ver nas suas aulas
          </Link>
        </Card>
      )}
      <FormError message={book.error ? errorMessage(book.error) : undefined} />
      {makeups.length === 0 && !book.data && (
        <EmptyState message="Quando você cancelar uma aula dentro do prazo, a reposição aparece aqui." />
      )}
      {makeups.length > 0 && (
        <>
          <OpenCredits makeups={makeups} timeZone={timeZone} />
          <SlotPicker
            slots={slots}
            timeZone={timeZone}
            period={{ start: slots.from, onChange: setPeriodStart, today: slots.today }}
            onChoose={(slot) => {
              book.reset();
              setChosen(slot);
            }}
          />
        </>
      )}
      <BookingDialog
        when={chosen && when(chosen.startsAt)}
        durationMin={chosen?.durationMin}
        isPending={book.isPending}
        onConfirm={() => chosen && book.mutate(chosen)}
        onClose={() => setChosen(undefined)}
      />
    </div>
  );
}

function OpenCredits({ makeups, timeZone }: { makeups: Makeup[]; timeZone: string }) {
  return (
    <section aria-labelledby="open-makeups" className="grid gap-2">
      <h2 id="open-makeups" className="text-title">
        {makeups.length === 1 ? '1 reposição em aberto' : `${makeups.length} reposições em aberto`}
      </h2>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {makeups.map((makeup) => (
            <li key={makeup.id} className="py-3">
              Vale até {formatDate(makeup.expiresAt, timeZone)}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
