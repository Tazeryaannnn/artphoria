import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0 sampai 100
  indicatorColor?: string;
}

export function Progress({
  value,
  className,
  indicatorColor = 'bg-[#58428B]',
  ...props
}: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value || 0));

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-[#E2E0EC]', className)}
      {...props}
    >
      <div
        className={cn('h-full transition-all duration-300 ease-in-out', indicatorColor)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

