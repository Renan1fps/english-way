'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { EmptyState, ListSkeleton, LoadError } from '@/components/states/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { unwrap } from '@/lib/api/errors';
import {
  COLLECTION_LABELS,
  CONTRACT_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  priceLabel,
  slotLabel,
  type Contract,
} from '@/lib/contracts';
import { shortDate, today } from '@/lib/time';
import { ContractWizard } from './contract-wizard';
import { CreditsLedger } from './credits-ledger';
import { PackDialog } from './pack-dialog';
import { PauseDialog } from './pause-dialog';

type ContractsPanelProps = { studentId: string; timeZone: string };

export function ContractsPanel({ studentId, timeZone }: ContractsPanelProps) {
  const currentDay = today(timeZone);
  const contracts = useQuery({
    queryKey: ['contracts', studentId],
    queryFn: () =>
      unwrap(api.GET('/teacher/students/{id}/contracts', { params: { path: { id: studentId } } })),
  });
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid gap-3">
        <NewContractSheet studentId={studentId} currentDay={currentDay} />
        {contracts.isError && (
          <LoadError error={contracts.error} onRetry={() => void contracts.refetch()} />
        )}
        {contracts.isPending && <ListSkeleton label="Carregando contratos" />}
        {contracts.data?.length === 0 && (
          <EmptyState message="Os contratos deste aluno aparecem aqui. Crie um para definir preço, horários e cobrança." />
        )}
        {contracts.data?.map((contract) => (
          <ContractCard key={contract.id} contract={contract} currentDay={currentDay} />
        ))}
      </div>
      <CreditsLedger
        studentId={studentId}
        timeZone={timeZone}
        hasPack={contracts.data?.some((contract) => contract.type === 'pack') ?? false}
      />
    </div>
  );
}

function NewContractSheet({ studentId, currentDay }: { studentId: string; currentDay: string }) {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="justify-self-start">
          <PlusIcon aria-hidden="true" />
          Novo contrato
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Novo contrato</SheetTitle>
          <SheetDescription>Você confere tudo antes de criar.</SheetDescription>
        </SheetHeader>
        <ContractWizard
          studentId={studentId}
          startsOn={currentDay}
          onCreated={() => setIsOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function ContractCard({ contract, currentDay }: { contract: Contract; currentDay: string }) {
  const { type, status, priceCents, lessonsPerPack, slots, billingDay, endsOn } = contract;
  const isActive = status === 'active';
  const billing = [
    billingDay && `Vence no dia ${billingDay}`,
    COLLECTION_LABELS[contract.collectionMode],
  ];
  return (
    <Card role="group" aria-label={CONTRACT_TYPE_LABELS[type]}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-title">{CONTRACT_TYPE_LABELS[type]}</h3>
        <Badge variant={isActive ? 'accent' : 'outline'}>{CONTRACT_STATUS_LABELS[status]}</Badge>
      </div>
      <p className="font-medium">{priceLabel(type, priceCents, lessonsPerPack)}</p>
      <div className="grid gap-1 text-label text-muted-foreground">
        {slots && <p>{slots.map(slotLabel).join(', ')}</p>}
        <p>{billing.filter(Boolean).join(' · ')}</p>
        <p>
          De {shortDate(contract.startsOn)}
          {endsOn ? ` até ${shortDate(endsOn)}` : ', sem data de fim'}
        </p>
      </div>
      {isActive && (
        <div className="flex flex-wrap gap-2">
          {type === 'pack' && <PackDialog contract={contract} currentDay={currentDay} />}
          <PauseDialog contract={contract} currentDay={currentDay} />
        </div>
      )}
    </Card>
  );
}
