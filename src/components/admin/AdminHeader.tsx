import Image from 'next/image';
import Link from 'next/link';
import { LogoutButton } from '@/app/(admin)/[adminSlug]/LogoutButton';
import type { CurrentUser } from '@/lib/auth';
import { FileText, ChevronRight } from 'lucide-react';

interface AdminHeaderProps {
  adminSlug: string;
  user: CurrentUser;
  currentPageTitle?: string;
  backHref?: string;
}

export function AdminHeader({
  adminSlug,
  user,
  currentPageTitle,
  backHref,
}: AdminHeaderProps) {
  return (
    <header className="border-b border-[#E2E0EC] bg-[#FBFBFE] sticky top-0 z-30 shadow-2xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Sisi Kiri: Logo & Navigasi Breadcrumb */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link
              href={`/${adminSlug}`}
              className="flex items-center gap-2.5 transition-opacity hover:opacity-85 shrink-0"
            >
              <Image
                src="/logo-artphoria.jpg"
                alt="Logo Artphoria"
                width={36}
                height={36}
                className="h-9 w-9 object-contain rounded"
                priority
              />
              <span className="font-semibold text-sm tracking-tight text-[#0F1533] hidden sm:inline">
                Artphoria Admin
              </span>
            </Link>

            {currentPageTitle && (
              <div className="flex items-center gap-1.5 text-xs text-[#504E72] min-w-0">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#717295]" />
                {backHref ? (
                  <Link
                    href={backHref}
                    className="hover:text-[#0F1533] transition-colors truncate hidden md:inline"
                  >
                    Daftar Formulir
                  </Link>
                ) : (
                  <span className="truncate hidden md:inline">Daftar Formulir</span>
                )}
                {backHref && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#717295] hidden md:inline" />}
                <span className="font-medium text-[#0F1533] truncate">
                  {currentPageTitle}
                </span>
              </div>
            )}
          </div>

          {/* Sisi Kanan: Menu Cepat, Info Pengguna & Logout */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <Link
              href={`/${adminSlug}`}
              className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-[#504E72] hover:text-[#58428B] transition-colors px-2 py-1 rounded"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Semua Formulir</span>
            </Link>

            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold text-[#0F1533] leading-tight">
                {user.nama}
              </span>
              <span className="text-[10px] text-[#504E72] truncate max-w-[150px]">
                {user.email}
              </span>
            </div>

            <LogoutButton adminSlug={adminSlug} />
          </div>
        </div>
      </div>
    </header>
  );
}

