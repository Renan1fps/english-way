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
import { studentPath } from '@/lib/student';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  alsoActiveOn?: string[];
  // The home of an area is a prefix of every screen in it, so it only matches itself.
  isAreaHome?: boolean;
};

export const TEACHER_NAV: NavItem[] = [
  {
    href: '/app',
    label: 'Agenda',
    icon: CalendarDaysIcon,
    alsoActiveOn: ['/app/agenda', '/app/aulas'],
    isAreaHome: true,
  },
  { href: '/app/alunos', label: 'Alunos', icon: UsersIcon },
  { href: '/app/cobrancas', label: 'Cobranças', icon: WalletIcon },
  { href: '/app/materiais', label: 'Materiais', icon: FileTextIcon },
  {
    href: '/app/configuracoes',
    label: 'Configurações',
    icon: SettingsIcon,
    alsoActiveOn: ['/app/assinatura'],
  },
];

export function studentNav(studentId: string): NavItem[] {
  const to = (page: string) => studentPath(studentId, page);
  return [
    { href: to(''), label: 'Início', icon: HouseIcon, isAreaHome: true },
    {
      href: to('/aulas'),
      label: 'Aulas',
      icon: CalendarDaysIcon,
      alsoActiveOn: [to('/reposicoes')],
    },
    { href: to('/vocabulario'), label: 'Vocabulário', icon: BookOpenIcon },
    { href: to('/materiais'), label: 'Materiais', icon: FileTextIcon },
    { href: to('/pagamentos'), label: 'Pagamentos', icon: WalletIcon },
  ];
}

export function isActiveNavItem(pathname: string, item: NavItem): boolean {
  const ownSection = item.isAreaHome ? [] : [item.href];
  const sections = [...ownSection, ...(item.alsoActiveOn ?? [])];
  return (
    pathname === item.href ||
    sections.some((section) => pathname === section || pathname.startsWith(`${section}/`))
  );
}
