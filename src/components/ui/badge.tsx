import * as React from 'react';
import { cn } from '@/lib/utils';
import type { FormStatus } from '@/lib/types/form';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'draft' | 'published' | 'closed' | 'outline' | 'purple';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  let variantStyles = 'bg-[#F3E8FF] text-[#58428B] border border-[#E2E0EC]';

  if (variant === 'draft') {
    variantStyles = 'bg-amber-50 text-amber-700 border border-amber-200';
  } else if (variant === 'published') {
    variantStyles = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  } else if (variant === 'closed') {
    variantStyles = 'bg-slate-100 text-slate-600 border border-slate-200';
  } else if (variant === 'outline') {
    variantStyles = 'bg-transparent text-[#504E72] border border-[#E2E0EC]';
  } else if (variant === 'purple') {
    variantStyles = 'bg-[#58428B] text-[#FBFBFE] border border-[#58428B]';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide transition-colors',
        variantStyles,
        className
      )}
      {...props}
    />
  );
}

export function FormStatusBadge({ status }: { status: FormStatus }) {
  if (status === 'PUBLISHED') {
    return (
      <Badge variant="published">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Aktif (Published)
      </Badge>
    );
  }
  if (status === 'CLOSED') {
    return (
      <Badge variant="closed">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        Ditutup (Closed)
      </Badge>
    );
  }
  return (
    <Badge variant="draft">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Draf (Draft)
    </Badge>
  );
}

