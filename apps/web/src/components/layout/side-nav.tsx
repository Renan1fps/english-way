'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActiveNavItem, type NavItem } from './nav-items';
import { Wordmark } from './wordmark';

export function SideNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-y-0 left-0 hidden w-[200px] flex-col gap-5 overflow-y-auto border-r bg-white px-3.5 py-5 lg:flex"
    >
      <Wordmark className="px-2.5" />
      <ul className="grid gap-1">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActiveNavItem(pathname, item) ? 'page' : undefined}
              className="flex h-11 items-center gap-2.5 rounded-control px-2.5 text-label text-gray-text hover:bg-tint hover:text-black aria-[current=page]:bg-blue-pale aria-[current=page]:text-blue-hover"
            >
              <item.icon aria-hidden="true" className="size-5" />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
