'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createFormAction } from '@/lib/actions/forms';
import { FormListTable } from '@/components/admin/FormListTable';
import type { AdminFormListItem } from '@/lib/types/form';
import {
  FileText,
  CheckCircle2,
  Users,
  CalendarDays,
  TrendingUp,
} from 'lucide-react';

interface AdminDashboardClientProps {
  adminSlug: string;
  forms: AdminFormListItem[];
  totalForms: number;
  publishedForms: number;
  totalResponses: number;
  responsesLast7Days: number;
  avgResponsesPerForm: number;
}

export function AdminDashboardClient({
  adminSlug,
  forms,
  totalForms,
  publishedForms,
  totalResponses,
  responsesLast7Days,
  avgResponsesPerForm,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [isCreating, setIsCreating] = React.useState(false);

  const handleCreateNewForm = async () => {
    setIsCreating(true);
    try {
      const res = await createFormAction(adminSlug);
      if (res.success && res.data?.formId) {
        router.push(`/${adminSlug}/forms/${res.data.formId}/edit`);
      } else {
        alert(res.error || 'Gagal membuat formulir baru.');
        setIsCreating(false);
      }
    } catch {
      alert('Terjadi kesalahan saat membuat formulir.');
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* 1. Total Form */}
        <div className="rounded-xl border border-[#E2E0EC] bg-[#F6F5FA] p-4.5 transition-all shadow-2xs hover:border-[#58428B]/30">
          <div className="flex items-center justify-between text-[#504E72] mb-2">
            <span className="text-xs font-semibold">Total Formulir</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3E8FF] text-[#58428B]">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-[#0F1533]">
            {totalForms}
          </div>
          <p className="mt-1 text-[11px] text-[#504E72]">
            Semua draf, aktif, &amp; ditutup
          </p>
        </div>

        {/* 2. Form Aktif */}
        <div className="rounded-xl border border-[#E2E0EC] bg-[#F6F5FA] p-4.5 transition-all shadow-2xs hover:border-[#58428B]/30">
          <div className="flex items-center justify-between text-[#504E72] mb-2">
            <span className="text-xs font-semibold">Formulir Aktif</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-700">
            {publishedForms}
          </div>
          <p className="mt-1 text-[11px] text-[#504E72]">
            Menerima tanggapan publik
          </p>
        </div>

        {/* 3. Total Respons */}
        <div className="rounded-xl border border-[#E2E0EC] bg-[#F6F5FA] p-4.5 transition-all shadow-2xs hover:border-[#58428B]/30">
          <div className="flex items-center justify-between text-[#504E72] mb-2">
            <span className="text-xs font-semibold">Total Respons</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3E8FF] text-[#58428B]">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-[#58428B]">
            {totalResponses}
          </div>
          <p className="mt-1 text-[11px] text-[#504E72]">
            Akumulasi seluruh formulir
          </p>
        </div>

        {/* 4. Respons 7 Hari Terakhir */}
        <div className="rounded-xl border border-[#E2E0EC] bg-[#F6F5FA] p-4.5 transition-all shadow-2xs hover:border-[#58428B]/30">
          <div className="flex items-center justify-between text-[#504E72] mb-2">
            <span className="text-xs font-semibold">7 Hari Terakhir</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-[#0F1533]">
            {responsesLast7Days}
          </div>
          <p className="mt-1 text-[11px] text-[#504E72]">
            Aktivitas sepekan terakhir
          </p>
        </div>

        {/* 5. Rata-rata Respons per Form */}
        <div className="rounded-xl border border-[#E2E0EC] bg-[#F6F5FA] p-4.5 transition-all shadow-2xs hover:border-[#58428B]/30 col-span-2 sm:col-span-1 lg:col-span-1">
          <div className="flex items-center justify-between text-[#504E72] mb-2">
            <span className="text-xs font-semibold">Rata-rata / Form</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-[#0F1533]">
            {avgResponsesPerForm}
          </div>
          <p className="mt-1 text-[11px] text-[#504E72]">
            Rata-rata keterisian form
          </p>
        </div>
      </div>

      {/* Bagian Daftar Formulir */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F1533]">
              Daftar Formulir Artphoria
            </h2>
            <p className="text-xs text-[#504E72]">
              Kelola pertanyaan, status publikasi, dan analisis data respons setiap formulir.
            </p>
          </div>
        </div>

        <FormListTable
          adminSlug={adminSlug}
          initialForms={forms}
          onCreateNewForm={handleCreateNewForm}
          isCreating={isCreating}
        />
      </section>
    </div>
  );
}

