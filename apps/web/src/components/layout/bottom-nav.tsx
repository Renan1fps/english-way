'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isActiveNavItem, type NavItem } from './nav-items';

type BottomNavProps = { items: NavItem[]; className?: string };

// Items take the width of their label plus a share of what is left, so that five of them,
// "Configurações" included, fit a narrow phone. Below 360px the spacing tightens to fit 320px.
export function BottomNav({ items, className }: BottomNavProps) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      data-bottom-nav
      className={cn(
        'fixed inset-x-1 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-[616px] rounded-pill border bg-white p-1 shadow-float min-[360px]:inset-x-2 min-[360px]:p-1.5',
        className,
      )}
    >
      <ul className="flex">
        {items.map((item) => (
          <li key={item.href} className="flex-auto">
            <Link
              href={item.href}
              aria-current={isActiveNavItem(pathname, item) ? 'page' : undefined}
              className="flex min-h-12 min-w-11 flex-col items-center justify-center gap-0.5 rounded-pill px-0.5 text-nav min-[360px]:px-1 text-gray-text aria-[current=page]:bg-blue-pale aria-[current=page]:text-blue-hover"
            >
              <item.icon aria-hidden="true" className="size-5" />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
