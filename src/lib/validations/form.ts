import { z } from 'zod';
import crypto from 'node:crypto';
import type { BuilderQuestion } from '@/lib/types/form';

/**
 * Menghasilkan slug acak 12 karakter: huruf kecil dan angka saja.
 * Menggunakan crypto.randomBytes agar terjamin aman dan merata.
 */
export function generateRandomSlug(length = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

export const questionTypeEnum = z.enum([
  'SHORT_TEXT',
  'PARAGRAPH',
  'MULTIPLE_CHOICE',
  'CHECKBOX',
  'DROPDOWN',
  'DATE',
  'LINEAR_SCALE',
]);

export const formStatusEnum = z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']);

export const choiceKonfigurasiSchema = z.object({
  options: z.array(z.string().trim()).min(2, {
    message: 'Pertanyaan pilihan wajib memiliki minimal 2 opsi jawaban.',
  }),
});

export const linearScaleKonfigurasiSchema = z.object({
  min: z.number().int().min(0).max(1).default(1),
  max: z.number().int().min(2).max(10).default(5),
  minLabel: z.string().trim().optional(),
  maxLabel: z.string().trim().optional(),
}).refine((data) => data.max > data.min, {
  message: 'Nilai maksimum skala harus lebih besar daripada nilai minimum.',
  path: ['max'],
});

export const builderQuestionSchema = z.object({
  id: z.string(),
  tipe: questionTypeEnum,
  label: z.string().trim().min(1, { message: 'Label pertanyaan tidak boleh kosong.' }),
  deskripsi: z.string().trim().optional().default(''),
  wajib: z.boolean().default(false),
  urutan: z.number().int().default(0),
  konfigurasi: z.any().optional(),
  isNew: z.boolean().optional(),
});

export const saveFormSchema = z.object({
  slug: z.string().trim().min(3, { message: 'Kode akses minimal 3 karakter.' }).max(64).optional(),
  judul: z.string().trim().min(1, { message: 'Judul formulir tidak boleh kosong.' }).max(200, { message: 'Judul maksimal 200 karakter.' }),
  deskripsi: z.string().trim().max(2000, { message: 'Deskripsi maksimal 2000 karakter.' }).nullable().optional(),
  thankYouMsg: z.string().trim().max(1000, { message: 'Pesan terima kasih maksimal 1000 karakter.' }).nullable().optional(),
  status: formStatusEnum,
  questions: z.array(builderQuestionSchema),
});

/**
 * Validasi spesifik saat form hendak diubah menjadi PUBLISHED:
 * 1. Minimal 1 pertanyaan.
 * 2. Seluruh pertanyaan memiliki label tidak kosong.
 * 3. Pertanyaan pilihan (MULTIPLE_CHOICE, CHECKBOX, DROPDOWN) memiliki minimal 2 opsi valid.
 * 4. Skala linear memiliki konfigurasi min < max.
 */
export function validateFormForPublish(questions: BuilderQuestion[]): {
  valid: boolean;
  errors: Record<string, string>; // questionId -> errorMessage atau general
} {
  const errors: Record<string, string> = {};

  if (!questions || questions.length === 0) {
    errors._general = 'Formulir wajib memiliki minimal 1 pertanyaan sebelum dapat dipublikasikan.';
    return { valid: false, errors };
  }

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const qId = q.id || `q-${idx}`;

    if (!q.label || q.label.trim().length === 0) {
      errors[qId] = `Pertanyaan #${idx + 1} belum memiliki label/pertanyaan.`;
      continue;
    }

    if (
      q.tipe === 'MULTIPLE_CHOICE' ||
      q.tipe === 'CHECKBOX' ||
      q.tipe === 'DROPDOWN'
    ) {
      const cfg = q.konfigurasi as { options?: string[] } | null;
      const validOptions = (cfg?.options || []).map((o) => o.trim()).filter((o) => o.length > 0);
      if (validOptions.length < 2) {
        errors[qId] = `Pertanyaan #${idx + 1} (${q.tipe}) wajib memiliki minimal 2 pilihan jawaban yang tidak kosong.`;
      }
    } else if (q.tipe === 'LINEAR_SCALE') {
      const cfg = q.konfigurasi as { min?: number; max?: number } | null;
      const min = cfg?.min ?? 1;
      const max = cfg?.max ?? 5;
      if (min < 0 || min > 1 || max < 2 || max > 10 || max <= min) {
        errors[qId] = `Pertanyaan #${idx + 1} memiliki konfigurasi skala yang tidak valid (min: 0/1, max: 2-10).`;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

