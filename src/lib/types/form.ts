import type { FormStatus, QuestionType } from '@prisma/client';

export type { FormStatus, QuestionType };

/**
 * Konfigurasi JSON untuk pertanyaan pilihan (MULTIPLE_CHOICE, CHECKBOX, DROPDOWN).
 */
export interface ChoiceKonfigurasi {
  options: string[];
}

/**
 * Konfigurasi JSON untuk skala linear (LINEAR_SCALE).
 */
export interface LinearScaleKonfigurasi {
  min: number; // 0 atau 1 (default: 1)
  max: number; // 2 sampai 10 (default: 5)
  minLabel?: string;
  maxLabel?: string;
}

/**
 * Gabungan tipe konfigurasi untuk Question.konfigurasi
 */
export type QuestionKonfigurasi = ChoiceKonfigurasi | LinearScaleKonfigurasi | Record<string, unknown> | null;

/**
 * Representasi Question di editor builder
 */
export interface BuilderQuestion {
  id: string; // Bisa cuid yang sudah ada, atau temp-id di client (misal: "temp-xxx")
  tipe: QuestionType;
  label: string;
  deskripsi: string;
  wajib: boolean;
  urutan: number;
  konfigurasi?: QuestionKonfigurasi;
  isNew?: boolean;
}

/**
 * Payload simpan form dari builder
 */
export interface SaveFormPayload {
  slug?: string;
  judul: string;
  deskripsi?: string | null;
  thankYouMsg?: string | null;
  status: FormStatus;
  questions: BuilderQuestion[];
}

/**
 * Ringkasan Form untuk tabel / kartu di Dashboard Admin
 */
export interface AdminFormListItem {
  id: string;
  slug: string;
  judul: string;
  deskripsi: string | null;
  status: FormStatus;
  createdAt: Date;
  updatedAt: Date;
  questionCount: number;
  responseCount: number;
  lastResponseAt: Date | null;
}

/**
 * Detail Form untuk halaman respons
 */
export interface FormDetailWithQuestions {
  id: string;
  slug: string;
  judul: string;
  deskripsi: string | null;
  status: FormStatus;
  thankYouMsg: string | null;
  createdAt: Date;
  updatedAt: Date;
  questions: {
    id: string;
    formId: string;
    tipe: QuestionType;
    label: string;
    deskripsi: string | null;
    wajib: boolean;
    urutan: number;
    konfigurasi: QuestionKonfigurasi;
  }[];
  _count?: {
    responses: number;
  };
}
