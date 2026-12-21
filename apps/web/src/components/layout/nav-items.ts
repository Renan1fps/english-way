import {
  BookOpenIcon,
  CalendarDaysIcon,
  FileTextIcon,
  HouseIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  alsoActiveOn?: string[];
};

export const TEACHER_NAV: NavItem[] = [
  {
    href: '/app',
    label: 'Agenda',
    icon: CalendarDaysIcon,
    alsoActiveOn: ['/app/agenda', '/app/aulas'],
  },
  { href: '/app/alunos', label: 'Alunos', icon: UsersIcon },
  { href: '/app/cobrancas', label: 'Cobranças', icon: WalletIcon },
  { href: '/app/materiais', label: 'Materiais', icon: FileTextIcon },
  { href: '/app/configuracoes', label: 'Configurações', icon: SettingsIcon },
];

export const STUDENT_NAV: NavItem[] = [
  { href: '/aluno', label: 'Início', icon: HouseIcon },
  { href: '/aluno/aulas', label: 'Aulas', icon: CalendarDaysIcon },
  { href: '/aluno/vocabulario', label: 'Vocabulário', icon: BookOpenIcon },
  { href: '/aluno/materiais', label: 'Materiais', icon: FileTextIcon },
  { href: '/aluno/pagamentos', label: 'Pagamentos', icon: WalletIcon },
];

// The home of an area is a prefix of every screen in it, so it only matches itself.
const AREA_HOMES = ['/app', '/aluno'];

export function isActiveNavItem(pathname: string, item: NavItem): boolean {
  const ownSection = AREA_HOMES.includes(item.href) ? [] : [item.href];
  const sections = [...ownSection, ...(item.alsoActiveOn ?? [])];
  return (
    pathname === item.href ||
    sections.some((section) => pathname === section || pathname.startsWith(`${section}/`))
  );
}
