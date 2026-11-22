import { Suspense } from 'react';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { verifyAdminRouteAndSession } from '@/lib/auth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { LoginForm } from './LoginForm';

interface LoginPageProps {
  params: Promise<{
    adminSlug: string;
  }>;
}

async function LoginContent({ paramsPromise }: { paramsPromise: Promise<{ adminSlug: string }> }) {
  const { adminSlug } = await paramsPromise;

  // 1. Validasi ADMIN_PATH dan cek sesi
  const existingSession = await verifyAdminRouteAndSession(adminSlug);

  // Jika sudah terautentikasi, alihkan ke dashboard admin
  if (existingSession) {
    redirect(`/${adminSlug}`);
  }

  return (
    <div className="w-full max-w-md mx-auto px-4 py-12 sm:py-20">
      <Card className="border-[#E2E0EC] shadow-sm bg-[#F6F5FA]">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex items-center justify-center">
            <Image
              src="/logo-artphoria.jpg"
              alt="Logo Artphoria"
              width={48}
              height={48}
              className="h-12 w-12 object-contain rounded"
              priority
            />
          </div>
          <CardTitle className="text-xl font-semibold text-[#0F1533]">
            Portal Administrasi Artphoria
          </CardTitle>
          <CardDescription className="text-xs text-[#504E72] mt-1">
            Masuk untuk mengelola formulir, data pendaftaran, dan konfigurasi acara.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm adminSlug={adminSlug} />
        </CardContent>
      </Card>
      <div className="text-center mt-6 text-[11px] text-[#504E72]">
        <p>Akses khusus panitia pelaksana Artphoria &middot; Echoes of the Mind</p>
      </div>
    </div>
  );
}

export default function LoginPage({ params }: LoginPageProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FBFBFE]">
      <Suspense
        fallback={
          <div className="w-full max-w-md mx-auto p-8 text-center text-xs text-[#504E72]">
            <div className="animate-pulse flex flex-col items-center gap-3">
              <div className="h-10 w-10 bg-[#E2E0EC] rounded" />
              <div className="h-4 w-48 bg-[#E2E0EC] rounded" />
              <div className="h-3 w-32 bg-[#E2E0EC] rounded" />
            </div>
          </div>
        }
      >
        <LoginContent paramsPromise={params} />
      </Suspense>
    </div>
  );
}

