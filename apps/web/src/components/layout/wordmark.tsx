import { cn } from '@/lib/utils';

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('block text-title', className)}>teacherhub</span>;
}
