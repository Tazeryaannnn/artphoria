'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, X } from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  isDestructive = false,
  isLoading = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open && !isLoading) {
        onOpenChange(false);
      }
    };
    if (open) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isLoading, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0F1533]/50 backdrop-blur-xs transition-opacity"
        onClick={() => {
          if (!isLoading) onOpenChange(false);
        }}
      />

      {/* Dialog card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="relative z-50 w-full max-w-md rounded-2xl border border-[#E2E0EC] bg-[#FBFBFE] p-6 shadow-xl transition-all"
      >
        <div className="flex items-start gap-4">
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              isDestructive
                ? 'bg-red-50 text-red-600 border border-red-200'
                : 'bg-[#F3E8FF] text-[#58428B] border border-[#E2E0EC]'
            )}
          >
            {isDestructive ? (
              <Trash2 className="h-5 w-5" />
            ) : (
              <AlertCircle className="h-5 w-5" />
            )}
          </div>
          <div className="flex-1 pr-6">
            <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#0F1533]">
              {title}
            </h3>
            <p id="confirm-dialog-desc" className="mt-1.5 text-xs text-[#504E72] leading-relaxed">
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="absolute top-4 right-4 rounded-lg p-1 text-[#504E72] hover:bg-[#F6F5FA] hover:text-[#0F1533] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="text-xs h-9 px-4 border-[#E2E0EC] text-[#504E72] hover:bg-[#F6F5FA]"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={cn(
              'text-xs h-9 px-4 font-medium transition-colors cursor-pointer',
              isDestructive
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#58428B] hover:bg-[#483572] text-[#FBFBFE]'
            )}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

