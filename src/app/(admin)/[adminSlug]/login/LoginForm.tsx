'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loginAction } from '@/lib/actions/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function LoginForm({ adminSlug }: { adminSlug: string }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(loginAction, null);

  useEffect(() => {
    if (state?.success) {
      router.push(`/${adminSlug}`);
      router.refresh();
    }
  }, [state, adminSlug, router]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="adminSlug" value={adminSlug} />

      {state?.error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {state.error}
        </div>
      )}

      <div>
        <Label htmlFor="username" requiredIndicator>
          Username Administrator
        </Label>
        <Input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          placeholder="Contoh: admin"
          required
          autoFocus
          error={!!state?.fieldErrors?.username}
        />
        {state?.fieldErrors?.username && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.username[0]}</p>
        )}
      </div>

      <div>
        <Label htmlFor="password" requiredIndicator>
          Kata Sandi
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          error={!!state?.fieldErrors?.password}
        />
        {state?.fieldErrors?.password && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.password[0]}</p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="w-full h-10 mt-2 bg-[#58428B] hover:bg-[#483572] text-[#FBFBFE] font-medium text-xs transition-colors"
      >
        {isPending ? 'Memverifikasi...' : 'Masuk ke Dasbor'}
      </Button>
    </form>
  );
}

