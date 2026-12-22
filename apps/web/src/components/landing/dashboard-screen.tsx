import * as React from 'react';
import { CalendarDaysIcon, CheckIcon, PlusIcon } from 'lucide-react';
import { TEACHER_NAV } from '@/components/layout/nav-items';
import { Wordmark } from '@/components/layout/wordmark';
import { cn } from '@/lib/utils';
import { MockButton } from './cta';
import { LessonClock } from './lesson-clock';
import styles from './landing.module.css';

const TILE = 'min-w-0 rounded-card bg-white p-[1.125rem]';
const AVATAR = 'grid size-10 shrink-0 place-items-center rounded-pill bg-tint text-label';

const CONFIRMATIONS = [
  { student: 'Rafael Siqueira', when: 'Ontem, 10:00', check: 'done' },
  { student: 'Lívia Prado', when: 'Ontem, 14:00', check: 'done' },
  { student: 'João Pedro Antunes', when: 'Hoje, 09:00', check: 'checking' },
  { student: 'Camila Rocha', when: 'Hoje, 11:00', check: 'open' },
];

const WEEK = [
  { day: 'Seg', lessons: 4, today: true },
  { day: 'Ter', lessons: 3 },
  { day: 'Qua', lessons: 5 },
  { day: 'Qui', lessons: 3 },
  { day: 'Sex', lessons: 2 },
];
const BUSIEST_DAY = 5;

const UPCOMING = [
  { initials: 'JA', name: 'João Pedro Antunes', when: 'Hoje, 15:00', used: 6, total: 8 },
  { initials: 'RS', name: 'Rafael Siqueira', when: 'Quarta, 10:00', used: 4, total: 10 },
  { initials: 'BL', name: 'Beatriz Lemos', when: 'Quinta, 13:00', used: 9, total: 10 },
];

const order = (index: number, extra?: Record<string, number>) =>
  ({ '--d': index, ...extra }) as React.CSSProperties;

function Sidebar() {
  return (
    <div className="hidden flex-col gap-1 border-r px-3.5 py-5 lg:flex">
      <Wordmark className="px-2.5 pb-3.5" />
      <span className="mb-3 flex items-center gap-2.5 rounded-control border bg-white p-2.5 text-label">
        <PlusIcon className="size-[1.125rem]" />
        Nova aula
      </span>
      {TEACHER_NAV.map(({ href, label, icon: Icon }, index) => (
        <span
          key={href}
          className={cn(
            'flex items-center gap-2.5 rounded-control p-2.5 text-label text-gray-text',
            index === 0 && 'bg-blue-pale text-blue-hover',
          )}
        >
          <Icon className="size-[1.125rem]" />
          {label}
        </span>
      ))}
    </div>
  );
}

function ConfirmationsTile() {
  return (
    <div className={cn(TILE, 'lg:row-span-2')}>
      <p className="text-title">Aguardando confirmação</p>
      <ul className="mt-2.5">
        {CONFIRMATIONS.map(({ student, when, check }) => (
          <li key={student} data-check={check} className={cn(styles.task, 'flex gap-3 py-3')}>
            <span className={styles.box}>
              <CheckIcon className="size-3.5" />
            </span>
            <span className="text-label">
              <span className={styles.taskName}>{student}</span>
              <span className="block font-normal text-gray-text">{when}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LiveTile() {
  return (
    <div className={cn(TILE, 'flex flex-col bg-blue text-white')}>
      <p className="text-title">Em aula</p>
      <p className="text-label text-on-blue">Marina Duarte, B1</p>
      <LessonClock />
      <MockButton variant="inverse">Registrar aula</MockButton>
    </div>
  );
}

function WeekTile() {
  return (
    <div className={cn(TILE, 'max-lg:order-3 md:max-lg:col-span-2')}>
      <p className="text-title">Aulas da semana</p>
      <div className="mt-2.5 grid h-[150px] grid-cols-5 gap-2">
        {WEEK.map(({ day, lessons, today }, index) => (
          <div key={day} className="flex flex-col items-center justify-end text-label">
            <b>{lessons}</b>
            <span
              className={cn(styles.bar, today ? 'bg-blue' : 'bg-blue-soft')}
              style={order(index, { '--h': lessons / BUSIEST_DAY })}
            />
            <span className={today ? 'font-semibold' : 'text-gray-text'}>{day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function UpcomingTile() {
  return (
    <div className={cn(TILE, 'pb-6 md:col-span-2')}>
      <p className="mb-2.5 text-title">Próximas aulas</p>
      {UPCOMING.map(({ initials, name, when, used, total }, index) => (
        <div key={name} className="flex items-center gap-3 border-t py-2.5">
          <span className={cn(AVATAR, 'max-[359px]:hidden')}>{initials}</span>
          <span className="min-w-0 flex-1">
            <b className="block truncate">{name}</b>
            <span className="block text-label text-gray-text">{when}</span>
          </span>
          <span className="hidden h-1.5 w-12 shrink-0 overflow-hidden rounded-pill bg-hairline sm:block md:w-36 lg:w-14 xl:w-36">
            <span className={styles.fill} style={order(index, { '--p': used / total })} />
          </span>
          <span className="w-14 shrink-0 text-right text-label text-gray-text">
            {used} de {total}
          </span>
        </div>
      ))}
    </div>
  );
}

// The teacher's day on a desktop, cut off at the bottom edge of the panel. A picture of the
// product, so assistive technology gets one description instead of its parts.
export function DashboardScreen() {
  return (
    <div
      role="img"
      aria-label="Exemplo da tela do professor: aulas aguardando confirmação, a aula em andamento, as aulas da semana e as próximas aulas com os créditos usados."
      className={styles.dashboard}
    >
      <Sidebar />
      <div className="min-w-0 px-2.5 pt-3.5 md:px-[1.375rem] md:pt-[1.125rem]">
        <div className="flex items-center justify-between text-label text-gray-text">
          <span className="flex items-center gap-2">
            <CalendarDaysIcon className="size-[1.125rem]" />
            Segunda, 21 de dezembro
          </span>
          <span className={cn(AVATAR, 'text-black')}>BR</span>
        </div>
        <p className="mt-2.5 mb-[1.125rem] text-screen-title font-medium">
          <span className="text-gray-text">Boa tarde,</span> Bianca
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[1.25fr_.95fr_1.1fr]">
          <ConfirmationsTile />
          <LiveTile />
          <WeekTile />
          <UpcomingTile />
        </div>
      </div>
    </div>
  );
}
