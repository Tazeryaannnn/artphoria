'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { logoutAction } from '@/lib/actions/auth';
import { Button } from '@/components/ui/button';

export function LogoutButton({ adminSlug }: { adminSlug: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction(adminSlug);
      router.push(`/${adminSlug}/login`);
      router.refresh();
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleLogout}
      disabled={isPending}
      className="text-xs border-[#E2E0EC] text-[#504E72] hover:text-[#0F1533] hover:bg-[#F3E8FF]/50 cursor-pointer"
    >
      {isPending ? 'Keluar...' : 'Keluar (Logout)'}
    </Button>
  );
}

