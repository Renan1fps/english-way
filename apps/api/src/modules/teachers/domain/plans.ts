/** The three plans a teacher may subscribe to, and what each one allows. */
export const PLAN_IDS = ['inicio', 'profissional', 'sem_limite'] as const;

export type PlanId = (typeof PLAN_IDS)[number];

/** What only some plans include. Agenda, lesson log, student area and policies are in all. */
export const PLAN_FEATURES = ['charges', 'calendar', 'materials', 'csv_import'] as const;

export type PlanFeature = (typeof PLAN_FEATURES)[number];

export type Plan = {
  id: PlanId;
  name: string;
  /** Monthly, in BRL cents. */
  priceCents: number;
  /** Active students; null is unlimited. */
  studentLimit: number | null;
  features: readonly PlanFeature[];
};

export const PLANS: readonly Plan[] = [
  { id: 'inicio', name: 'Início', priceCents: 2990, studentLimit: 5, features: [] },
  {
    id: 'profissional',
    name: 'Profissional',
    priceCents: 4990,
    studentLimit: 30,
    features: PLAN_FEATURES,
  },
  {
    id: 'sem_limite',
    name: 'Sem limite',
    priceCents: 8990,
    studentLimit: null,
    features: PLAN_FEATURES,
  },
];

export function findPlan(id: string): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}
