import {
  BanIcon,
  CircleCheckIcon,
  ClockIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react';
import type { components } from '@/lib/api/schema';

export type Charge = components['schemas']['ChargeDto'];
export type ChargeStatus = Charge['status'];

export const CHARGE_STATUS: Record<ChargeStatus, { label: string; icon: LucideIcon }> = {
  pending: { label: 'Pendente', icon: ClockIcon },
  overdue: { label: 'Atrasada', icon: TriangleAlertIcon },
  paid: { label: 'Paga', icon: CircleCheckIcon },
  canceled: { label: 'Cancelada', icon: BanIcon },
};

// Why a platform charge has no payment link, and what the teacher can do about it.
export const GATEWAY_ERROR_MESSAGES: Record<NonNullable<Charge['gatewayError']>, string> = {
  PAYMENT_ACCOUNT_MISSING: 'o recebimento pela plataforma está desativado.',
  PAYER_EMAIL_MISSING: 'cadastre o e-mail do aluno.',
  PAYER_TAX_ID_MISSING: 'cadastre o CPF do aluno.',
  GATEWAY_UNAVAILABLE: 'o processador de pagamentos não respondeu.',
};
