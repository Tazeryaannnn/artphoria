import { Suspense } from 'react';
import { redirect, notFound } from 'next/navigation';
import { verifyAdminRouteAndSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { FormBuilder } from '@/components/admin/FormBuilder';
import { Skeleton } from '@/components/ui/skeleton';
import type { BuilderQuestion, QuestionKonfigurasi } from '@/lib/types/form';

interface BuilderPageProps {
  params: Promise<{
    adminSlug: string;
    id: string;
  }>;
}

async function BuilderContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ adminSlug: string; id: string }>;
}) {
  const { adminSlug, id } = await paramsPromise;

  // 1. Verifikasi rute admin dan sesi
  const authSession = await verifyAdminRouteAndSession(adminSlug);
  if (!authSession) {
    redirect(`/${adminSlug}/login`);
  }

  // 2. Ambil data formulir dari database
  const form = await db.form.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { urutan: 'asc' },
      },
      _count: {
        select: { responses: true },
      },
    },
  });

  if (!form) {
    notFound();
  }

  // Transformasi questions untuk builder
  const initialQuestions: BuilderQuestion[] = form.questions.map((q) => ({
    id: q.id,
    tipe: q.tipe,
    label: q.label,
    deskripsi: q.deskripsi || '',
    wajib: q.wajib,
    urutan: q.urutan,
    konfigurasi: q.konfigurasi as QuestionKonfigurasi,
  }));

  return (
    <>
      <AdminHeader
        adminSlug={adminSlug}
        user={authSession.user}
        currentPageTitle={form.judul}
        backHref={`/${adminSlug}`}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 w-full">
        <FormBuilder
          adminSlug={adminSlug}
          formId={form.id}
          initialSlug={form.slug}
          initialJudul={form.judul}
          initialDeskripsi={form.deskripsi}
          initialThankYouMsg={form.thankYouMsg}
          initialStatus={form.status}
          initialQuestions={initialQuestions}
          responseCount={form._count.responses}
        />
      </main>
    </>
  );
}

function BuilderSkeleton() {
  return (
    <div className="min-h-screen bg-[#FBFBFE]">
      <div className="h-16 border-b border-[#E2E0EC] bg-[#FBFBFE]" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-10 w-96" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
          <div className="lg:col-span-5 space-y-4">
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FormBuilderPage({ params }: BuilderPageProps) {
  return (
    <div className="min-h-screen bg-[#FBFBFE] flex flex-col">
      <Suspense fallback={<BuilderSkeleton />}>
        <BuilderContent paramsPromise={params} />
      </Suspense>
    </div>
  );
}

