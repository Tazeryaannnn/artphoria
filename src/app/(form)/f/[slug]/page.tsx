import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getCachedPublicForm } from '@/lib/queries/form';
import { PublicFormView } from '@/components/forms/PublicFormView';
import { Skeleton } from '@/components/ui/skeleton';
import type { RenderQuestionItem } from '@/components/forms/FormRenderer';
import type { QuestionKonfigurasi } from '@/lib/types/form';
import { CalendarOff } from 'lucide-react';

interface PublicFormPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({
  params,
}: PublicFormPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const form = await getCachedPublicForm(slug);

    if (!form || form.status === 'DRAFT') {
      return {
        title: 'Formulir Tidak Ditemukan — Artphoria',
        robots: { index: false, follow: false },
      };
    }

    return {
      title: `${form.judul} — Artphoria`,
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: 'Formulir Artphoria',
      robots: { index: false, follow: false },
    };
  }
}

async function FormContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;

  const form = await getCachedPublicForm(slug);

  // Jika slug tidak ada atau status DRAFT -> 404 Not Found
  if (!form || form.status === 'DRAFT') {
    notFound();
  }

  // Jika status CLOSED -> Tampilan ramah bahwa formulir sudah ditutup
  if (form.status === 'CLOSED') {
    return (
      <div className="w-full max-w-lg mx-auto px-4 py-16 sm:py-24 text-center">
        <div className="rounded-2xl border border-[#E2E0EC] bg-[#FBFBFE] p-8 sm:p-10 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-[#504E72] mb-5 border border-slate-200">
            <CalendarOff className="h-7 w-7" />
          </div>

          <div className="flex items-center justify-center gap-2 mb-3">
            <Image
              src="/logo-artphoria.jpg"
              alt="Logo Artphoria"
              width={28}
              height={28}
              className="h-7 w-7 object-contain rounded"
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#58428B]">
              Artphoria Festival
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[#0F1533]">
            Formulir Ini Telah Ditutup
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-[#504E72] leading-relaxed">
            Masa pengisian formulir <strong>&ldquo;{form.judul}&rdquo;</strong> saat ini telah berakhir dan tidak lagi menerima tanggapan baru.
          </p>

          <p className="mt-6 text-[11px] text-[#717295] pt-6 border-t border-[#E2E0EC]">
            Jika Anda memiliki pertanyaan lebih lanjut, silakan hubungi narahubung panitia melalui media sosial resmi Artphoria.
          </p>
        </div>
      </div>
    );
  }

  // Transformasi questions
  const renderQuestions: RenderQuestionItem[] = form.questions.map((q) => ({
    id: q.id,
    tipe: q.tipe,
    label: q.label,
    deskripsi: q.deskripsi,
    wajib: q.wajib,
    urutan: q.urutan,
    konfigurasi: q.konfigurasi as QuestionKonfigurasi,
  }));

  return (
    <PublicFormView
      slug={form.slug}
      judul={form.judul}
      deskripsi={form.deskripsi}
      thankYouMsg={form.thankYouMsg}
      questions={renderQuestions}
    />
  );
}

function PublicFormSkeleton() {
  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-12 space-y-6">
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}

export default function PublicFormPage({ params }: PublicFormPageProps) {
  return (
    <div className="min-h-screen bg-[#FBFBFE] flex flex-col justify-center">
      <Suspense fallback={<PublicFormSkeleton />}>
        <FormContent paramsPromise={params} />
      </Suspense>
    </div>
  );
}

