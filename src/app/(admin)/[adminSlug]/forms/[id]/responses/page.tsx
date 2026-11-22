import { Suspense } from 'react';
import { redirect, notFound } from 'next/navigation';
import { verifyAdminRouteAndSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { ResponsesDashboardClient } from '@/components/admin/ResponsesDashboardClient';
import { Skeleton } from '@/components/ui/skeleton';
import type { FormDetailWithQuestions, QuestionKonfigurasi } from '@/lib/types/form';
import {
  calculateSummaryKPIs,
  calculateDailyTrend,
  calculateHourlyDistribution,
  calculateQuestionsAnalytics,
  type ResponseWithAnswers,
  type ResponsesAnalyticsData,
  type PaginatedResponsesData,
} from '@/lib/analytics';

interface ResponsesPageProps {
  params: Promise<{
    adminSlug: string;
    id: string;
  }>;
}

async function ResponsesContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ adminSlug: string; id: string }>;
}) {
  const { adminSlug, id } = await paramsPromise;

  // 1. Verifikasi rute admin dan sesi aktif
  const authSession = await verifyAdminRouteAndSession(adminSlug);
  if (!authSession) {
    redirect(`/${adminSlug}/login`);
  }

  // 2. Query Form dan Pertanyaan
  const formRecord = await db.form.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { urutan: 'asc' },
      },
    },
  });

  if (!formRecord) {
    notFound();
  }

  // 3. Query seluruh data respons di sisi server untuk kalkulasi analitik murni
  const allResponses = await db.response.findMany({
    where: { formId: id },
    select: {
      id: true,
      submittedAt: true,
      answers: {
        select: {
          id: true,
          questionId: true,
          value: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
  });

  const totalResponses = allResponses.length;

  const formDetail: FormDetailWithQuestions = {
    id: formRecord.id,
    slug: formRecord.slug,
    judul: formRecord.judul,
    deskripsi: formRecord.deskripsi,
    status: formRecord.status,
    thankYouMsg: formRecord.thankYouMsg,
    createdAt: formRecord.createdAt,
    updatedAt: formRecord.updatedAt,
    questions: formRecord.questions.map((q) => ({
      id: q.id,
      formId: q.formId,
      tipe: q.tipe,
      label: q.label,
      deskripsi: q.deskripsi,
      wajib: q.wajib,
      urutan: q.urutan,
      konfigurasi: q.konfigurasi as QuestionKonfigurasi,
    })),
  };

  // 4. Kalkulasi analitik di server (CPU server melakukan agregasi cepat tanpa serialisasi ribuan objek ke RSC payload)
  const summaryKPIs = calculateSummaryKPIs(allResponses, formRecord.questions.length);
  const dailyTrend14 = calculateDailyTrend(allResponses, 14);
  const dailyTrend30 = calculateDailyTrend(allResponses, 30);
  const hourlyDistribution = calculateHourlyDistribution(allResponses);

  // Batasi hanya 50 jawaban teks awal per pertanyaan agar payload HTML/JSON tetap ramping
  const questionsAnalytics = calculateQuestionsAnalytics(
    formRecord.questions.map((q) => ({
      id: q.id,
      tipe: q.tipe,
      label: q.label,
      deskripsi: q.deskripsi,
      urutan: q.urutan,
      wajib: q.wajib,
      konfigurasi: q.konfigurasi as QuestionKonfigurasi,
    })),
    allResponses,
    50
  );

  const analyticsData: ResponsesAnalyticsData = {
    summaryKPIs,
    dailyTrend14,
    dailyTrend30,
    hourlyDistribution,
    questionsAnalytics,
    totalResponses,
  };

  // 5. Kirimkan hanya 20 respons individual pertama ke browser (paginasi server-side)
  const initialIndividualItems: ResponseWithAnswers[] = allResponses.slice(0, 20).map((r) => ({
    id: r.id,
    submittedAt: r.submittedAt,
    answers: r.answers.map((a) => ({
      id: a.id,
      questionId: a.questionId,
      value: a.value,
    })),
  }));

  const initialIndividualResponses: PaginatedResponsesData = {
    items: initialIndividualItems,
    totalCount: totalResponses,
    page: 1,
    pageSize: 20,
    totalPages: Math.max(1, Math.ceil(totalResponses / 20)),
  };

  return (
    <>
      <AdminHeader
        adminSlug={adminSlug}
        user={authSession.user}
        currentPageTitle={`Respons: ${formRecord.judul}`}
        backHref={`/${adminSlug}`}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 w-full">
        <ResponsesDashboardClient
          adminSlug={adminSlug}
          form={formDetail}
          analytics={analyticsData}
          initialIndividualResponses={initialIndividualResponses}
        />
      </main>
    </>
  );
}

function ResponsesSkeleton() {
  return (
    <div className="min-h-screen bg-[#FBFBFE]">
      <div className="h-16 border-b border-[#E2E0EC] bg-[#FBFBFE]" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-8 w-72" />
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function ResponsesPage({ params }: ResponsesPageProps) {
  return (
    <div className="min-h-screen bg-[#FBFBFE] flex flex-col">
      <Suspense fallback={<ResponsesSkeleton />}>
        <ResponsesContent paramsPromise={params} />
      </Suspense>
    </div>
  );
}
