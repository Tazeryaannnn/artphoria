'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { requireAdminSession } from '@/lib/auth';
import { checkPublicFormRateLimit } from '@/lib/rate-limit';
import {
  saveFormSchema,
  validateFormForPublish,
} from '@/lib/validations/form';
import type { SaveFormPayload } from '@/lib/types/form';
import type { ResponseWithAnswers } from '@/lib/analytics';
import { Prisma } from '@prisma/client';

export interface ActionResponse<T = unknown> {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
}

/**
 * 1. Admin: Buat Form Baru (DRAFT) dengan kode akses unik 4 digit angka
 */
export async function createFormAction(adminSlug: string): Promise<ActionResponse<{ formId: string }>> {
  try {
    await requireAdminSession(adminSlug);

    // Cari kode akses unik (4 digit angka, misal: 4892)
    let slug = Math.floor(1000 + Math.random() * 9000).toString();
    let attempts = 0;
    while (attempts < 20) {
      const exists = await db.form.findUnique({ where: { slug } });
      if (!exists) break;
      slug = Math.floor(1000 + Math.random() * 9000).toString();
      attempts++;
    }

    const form = await db.form.create({
      data: {
        slug,
        judul: 'Formulir Baru Tanpa Judul',
        deskripsi: 'Silakan sesuaikan deskripsi dan pertanyaan formulir ini.',
        status: 'DRAFT',
        thankYouMsg: 'Terima kasih, tanggapan Anda telah kami rekam.',
      },
    });

    revalidatePath(`/${adminSlug}`);

    return {
      success: true,
      data: { formId: form.id },
    };
  } catch (error) {
    console.error('Gagal membuat formulir baru:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat membuat formulir.',
    };
  }
}

/**
 * 2. Admin: Simpan / Perbarui Form & Seluruh Pertanyaan (Satu Transaksi)
 */
export async function updateFormAction(
  adminSlug: string,
  formId: string,
  payload: SaveFormPayload
): Promise<ActionResponse> {
  try {
    await requireAdminSession(adminSlug);

    // Validasi Zod
    const parsed = saveFormSchema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const firstError = Object.values(flat)[0]?.[0] || 'Data formulir tidak valid.';
      return {
        success: false,
        error: firstError,
      };
    }

    // Ambil data form saat ini
    const existingForm = await db.form.findUnique({
      where: { id: formId },
      include: { questions: true },
    });

    if (!existingForm) {
      return {
        success: false,
        error: 'Formulir tidak ditemukan.',
      };
    }

    const { slug: rawNewSlug, judul, deskripsi, thankYouMsg, status, questions } = parsed.data;
    const targetSlug = rawNewSlug?.trim() || existingForm.slug;

    // Jika kode akses diubah, pastikan belum dipakai oleh form lain
    if (targetSlug !== existingForm.slug) {
      const duplicateSlug = await db.form.findUnique({ where: { slug: targetSlug } });
      if (duplicateSlug) {
        return {
          success: false,
          error: `Kode akses "${targetSlug}" sudah dipakai oleh formulir lain. Harap gunakan kode lain.`,
        };
      }
    }

    // Jika hendak dipublikasikan (PUBLISHED), jalankan aturan verifikasi form
    if (status === 'PUBLISHED') {
      const publishCheck = validateFormForPublish(questions);
      if (!publishCheck.valid) {
        return {
          success: false,
          error: publishCheck.errors._general || 'Terdapat pertanyaan yang belum lengkap.',
          fieldErrors: publishCheck.errors,
        };
      }
    }

    // Jalankan seluruh penyimpanan dalam 1 transaksi database
    await db.$transaction(async (tx) => {
      // 1. Update metadata Form
      await tx.form.update({
        where: { id: formId },
        data: {
          slug: targetSlug,
          judul,
          deskripsi: deskripsi || null,
          thankYouMsg: thankYouMsg || 'Terima kasih, tanggapan Anda telah kami rekam.',
          status,
        },
      });

      // 2. Sinkronisasi Pertanyaan
      const existingQuestionIds = new Set(existingForm.questions.map((q) => q.id));
      const payloadQuestionIds = new Set<string>();

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const isExistingInDb = existingQuestionIds.has(q.id);

        if (isExistingInDb) {
          payloadQuestionIds.add(q.id);
          // Update pertanyaan lama (pertahankan ID agar relasi jawaban tidak terhapus)
          await tx.question.update({
            where: { id: q.id },
            data: {
              tipe: q.tipe,
              label: q.label,
              deskripsi: q.deskripsi || null,
              wajib: q.wajib,
              urutan: i,
              konfigurasi: (q.konfigurasi ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            },
          });
        } else {
          // Buat pertanyaan baru
          const created = await tx.question.create({
            data: {
              formId,
              tipe: q.tipe,
              label: q.label,
              deskripsi: q.deskripsi || null,
              wajib: q.wajib,
              urutan: i,
              konfigurasi: (q.konfigurasi ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            },
          });
          payloadQuestionIds.add(created.id);
        }
      }

      // Hapus pertanyaan yang dibuang dari builder
      const idsToDelete = existingForm.questions
        .map((q) => q.id)
        .filter((id) => !payloadQuestionIds.has(id));

      if (idsToDelete.length > 0) {
        await tx.question.deleteMany({
          where: {
            id: { in: idsToDelete },
            formId,
          },
        });
      }
    });

    // Invalidate cache paths & tags
    revalidatePath(`/${adminSlug}`);
    revalidatePath(`/${adminSlug}/forms/${formId}/edit`);
    revalidatePath(`/${adminSlug}/forms/${formId}/responses`);
    revalidatePath(`/f/${existingForm.slug}`);
    updateTag(`form-${existingForm.slug}`);

    if (targetSlug !== existingForm.slug) {
      revalidatePath(`/f/${targetSlug}`);
      updateTag(`form-${targetSlug}`);
    }

    return { success: true };
  } catch (error) {
    console.error('Gagal memperbarui formulir:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat menyimpan formulir.',
    };
  }
}

/**
 * 3. Admin: Duplikat Form
 */
export async function duplicateFormAction(
  adminSlug: string,
  formId: string
): Promise<ActionResponse<{ newFormId: string }>> {
  try {
    await requireAdminSession(adminSlug);

    const source = await db.form.findUnique({
      where: { id: formId },
      include: {
        questions: {
          orderBy: { urutan: 'asc' },
        },
      },
    });

    if (!source) {
      return { success: false, error: 'Formulir sumber tidak ditemukan.' };
    }

    // Cari kode akses unik (4 digit angka)
    let slug = Math.floor(1000 + Math.random() * 9000).toString();
    let attempts = 0;
    while (attempts < 20) {
      const exists = await db.form.findUnique({ where: { slug } });
      if (!exists) break;
      slug = Math.floor(1000 + Math.random() * 9000).toString();
      attempts++;
    }

    const newForm = await db.$transaction(async (tx) => {
      const createdForm = await tx.form.create({
        data: {
          slug,
          judul: `[Salinan] ${source.judul}`,
          deskripsi: source.deskripsi,
          status: 'DRAFT', // Duplikat selalu berstatus draf
          thankYouMsg: source.thankYouMsg,
        },
      });

      if (source.questions.length > 0) {
        await tx.question.createMany({
          data: source.questions.map((q) => ({
            formId: createdForm.id,
            tipe: q.tipe,
            label: q.label,
            deskripsi: q.deskripsi,
            wajib: q.wajib,
            urutan: q.urutan,
            konfigurasi: (q.konfigurasi ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          })),
        });
      }

      return createdForm;
    });

    revalidatePath(`/${adminSlug}`);

    return {
      success: true,
      data: { newFormId: newForm.id },
    };
  } catch (error) {
    console.error('Gagal menduplikasi formulir:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat menduplikasi formulir.',
    };
  }
}

/**
 * 4. Admin: Hapus Form
 */
export async function deleteFormAction(
  adminSlug: string,
  formId: string
): Promise<ActionResponse> {
  try {
    await requireAdminSession(adminSlug);

    const form = await db.form.findUnique({ where: { id: formId } });
    if (!form) {
      return { success: false, error: 'Formulir tidak ditemukan.' };
    }

    await db.form.delete({ where: { id: formId } });

    revalidatePath(`/${adminSlug}`);
    revalidatePath(`/f/${form.slug}`);
    updateTag(`form-${form.slug}`);

    return { success: true };
  } catch (error) {
    console.error('Gagal menghapus formulir:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat menghapus formulir.',
    };
  }
}

/**
 * 5. Admin: Hapus Tanggapan Individual
 */
export async function deleteResponseAction(
  adminSlug: string,
  formId: string,
  responseId: string
): Promise<ActionResponse> {
  try {
    await requireAdminSession(adminSlug);

    await db.response.delete({
      where: {
        id: responseId,
        formId,
      },
    });

    revalidatePath(`/${adminSlug}`);
    revalidatePath(`/${adminSlug}/forms/${formId}/responses`);

    return { success: true };
  } catch (error) {
    console.error('Gagal menghapus tanggapan:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat menghapus tanggapan.',
    };
  }
}

/**
 * 6. Publik: Submit Tanggapan Formulir (/f/[slug])
 * - Honeypot anti-spam
 * - Pembacaan IP klien server-side (cf-connecting-ip -> x-forwarded-for -> unknown)
 * - In-memory IP rate limiter
 * - Server-side validation terhadap schema & konfigurasi pertanyaan
 * - Single transaction Response + Answer
 * - Submit membaca DB secara langsung (uncached) untuk memastikan status form
 */
export async function submitPublicFormAction(
  slug: string,
  rawAnswers: Record<string, string | string[]>,
  honeypot?: string
): Promise<ActionResponse<{ thankYouMsg: string | null }>> {
  // 1. Anti-spam honeypot
  if (honeypot && honeypot.trim().length > 0) {
    return {
      success: false,
      error: 'Pengiriman formulir ditolak karena terindikasi aktivitas bot.',
    };
  }

  // 2. Baca IP klien dari header server-side
  const headerList = await headers();
  const cfIp = headerList.get('cf-connecting-ip')?.trim();
  const xff = headerList.get('x-forwarded-for')?.split(',')[0]?.trim();
  const clientIp = cfIp || xff || 'unknown';

  // In-memory Rate Limit per IP
  const rateLimit = checkPublicFormRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return {
      success: false,
      error: `Terlalu banyak pengiriman dalam waktu singkat. Harap tunggu ${rateLimit.remainingSeconds} detik sebelum mengirim kembali.`,
    };
  }

  try {
    // 3. Ambil data form dari database
    const form = await db.form.findUnique({
      where: { slug },
      include: {
        questions: {
          orderBy: { urutan: 'asc' },
        },
      },
    });

    if (!form || form.status !== 'PUBLISHED') {
      return {
        success: false,
        error: 'Formulir ini tidak ditemukan atau sedang tidak menerima tanggapan baru.',
      };
    }

    // 4. Validasi server-side untuk setiap pertanyaan
    const fieldErrors: Record<string, string> = {};
    const preparedAnswers: { questionId: string; value: string }[] = [];

    for (const q of form.questions) {
      const rawVal = rawAnswers[q.id];

      // Periksa field wajib
      const isEmpty =
        rawVal === undefined ||
        rawVal === null ||
        (typeof rawVal === 'string' && rawVal.trim().length === 0) ||
        (Array.isArray(rawVal) && rawVal.length === 0);

      if (q.wajib && isEmpty) {
        fieldErrors[q.id] = 'Pertanyaan ini wajib dijawab.';
        continue;
      }

      if (isEmpty) {
        continue; // Lewati pertanyaan opsional yang tidak diisi
      }

      // Validasi spesifik per tipe
      if (q.tipe === 'SHORT_TEXT') {
        const strVal = String(rawVal).trim();
        if (strVal.length > 500) {
          fieldErrors[q.id] = 'Jawaban teks singkat maksimal 500 karakter.';
        } else {
          preparedAnswers.push({ questionId: q.id, value: strVal });
        }
      } else if (q.tipe === 'PARAGRAPH') {
        const strVal = String(rawVal).trim();
        if (strVal.length > 5000) {
          fieldErrors[q.id] = 'Jawaban paragraf maksimal 5000 karakter.';
        } else {
          preparedAnswers.push({ questionId: q.id, value: strVal });
        }
      } else if (q.tipe === 'MULTIPLE_CHOICE' || q.tipe === 'DROPDOWN') {
        const strVal = String(rawVal).trim();
        const cfg = q.konfigurasi as { options?: string[] } | null;
        const validOptions = cfg?.options || [];
        if (!validOptions.includes(strVal)) {
          fieldErrors[q.id] = 'Pilihan yang Anda pilih tidak valid.';
        } else {
          preparedAnswers.push({ questionId: q.id, value: strVal });
        }
      } else if (q.tipe === 'CHECKBOX') {
        const arrVal = Array.isArray(rawVal) ? rawVal : [rawVal];
        const cfg = q.konfigurasi as { options?: string[] } | null;
        const validOptions = cfg?.options || [];

        const invalidOpts = arrVal.filter((opt) => !validOptions.includes(String(opt)));
        if (invalidOpts.length > 0) {
          fieldErrors[q.id] = 'Terdapat opsi yang tidak valid pada pilihan kotak centang.';
        } else {
          preparedAnswers.push({
            questionId: q.id,
            value: JSON.stringify(arrVal.map(String)),
          });
        }
      } else if (q.tipe === 'LINEAR_SCALE') {
        const numVal = parseInt(String(rawVal), 10);
        const cfg = q.konfigurasi as { min?: number; max?: number } | null;
        const min = cfg?.min ?? 1;
        const max = cfg?.max ?? 5;

        if (isNaN(numVal) || numVal < min || numVal > max) {
          fieldErrors[q.id] = `Nilai skala harus berada di antara ${min} dan ${max}.`;
        } else {
          preparedAnswers.push({ questionId: q.id, value: String(numVal) });
        }
      } else if (q.tipe === 'DATE') {
        const dateStr = String(rawVal).trim();
        // Cek format tanggal YYYY-MM-DD
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          fieldErrors[q.id] = 'Format tanggal tidak valid.';
        } else {
          preparedAnswers.push({ questionId: q.id, value: dateStr });
        }
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return {
        success: false,
        error: 'Harap periksa kembali isian formulir Anda.',
        fieldErrors,
      };
    }

    // 5. Simpan Response & Answers dalam 1 transaksi
    await db.$transaction(async (tx) => {
      const responseRecord = await tx.response.create({
        data: {
          formId: form.id,
        },
      });

      if (preparedAnswers.length > 0) {
        await tx.answer.createMany({
          data: preparedAnswers.map((a) => ({
            responseId: responseRecord.id,
            questionId: a.questionId,
            value: a.value,
          })),
        });
      }
    });

    // Catatan: revalidatePath(`/f/${slug}`) ditiadakan karena pengiriman tanggapan
    // tidak mengubah definisi formulir publik (judul, deskripsi, pertanyaan).

    return {
      success: true,
      data: { thankYouMsg: form.thankYouMsg },
    };
  } catch (error) {
    console.error('Gagal mengirim tanggapan formulir:', error);
    return {
      success: false,
      error: 'Terjadi kendala pada server saat menyimpan tanggapan Anda. Silakan coba sesaat lagi.',
    };
  }
}

/**
 * 7. Admin: Ambil Respons Individual dengan Paginasi & Pencarian Server-Side
 * - Membaca dengan skip & take (default 20 item per halaman)
 * - Mencegah pengiriman ribuan baris data sekaligus ke browser
 * - Dilindungi sesi admin terverifikasi
 */
export async function getPaginatedResponsesAction(
  adminSlug: string,
  formId: string,
  page: number = 1,
  pageSize: number = 20,
  search?: string
): Promise<
  ActionResponse<{
    items: ResponseWithAnswers[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }>
> {
  try {
    await requireAdminSession(adminSlug);

    const safePage = Math.max(1, page);
    const safePageSize = Math.max(1, Math.min(100, pageSize));
    const trimmedSearch = search?.trim();

    const whereClause: Prisma.ResponseWhereInput = {
      formId,
      ...(trimmedSearch
        ? {
            OR: [
              { id: { contains: trimmedSearch, mode: 'insensitive' } },
              {
                answers: {
                  some: {
                    value: { contains: trimmedSearch, mode: 'insensitive' },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [records, totalCount] = await Promise.all([
      db.response.findMany({
        where: whereClause,
        take: safePageSize,
        skip: (safePage - 1) * safePageSize,
        orderBy: { submittedAt: 'desc' },
        include: {
          answers: true,
        },
      }),
      db.response.count({
        where: whereClause,
      }),
    ]);

    const items: ResponseWithAnswers[] = records.map((r) => ({
      id: r.id,
      submittedAt: r.submittedAt,
      answers: r.answers.map((a) => ({
        id: a.id,
        questionId: a.questionId,
        value: a.value,
      })),
    }));

    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));

    return {
      success: true,
      data: {
        items,
        totalCount,
        page: safePage,
        pageSize: safePageSize,
        totalPages,
      },
    };
  } catch (error) {
    console.error('Gagal mengambil respons terpaginasi:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat memuat respons.',
    };
  }
}

/**
 * 8. Admin: Memuat Jawaban Teks Tambahan (Load More / Search Teks) per Pertanyaan
 * - Batasan default 50 item per batch
 * - Dilindungi sesi admin terverifikasi
 */
export async function loadMoreTextAnswersAction(
  adminSlug: string,
  formId: string,
  questionId: string,
  query?: string,
  skip: number = 0,
  take: number = 50
): Promise<
  ActionResponse<{
    answers: { id: string; responseId: string; value: string; submittedAt: Date }[];
    totalCount: number;
  }>
> {
  try {
    await requireAdminSession(adminSlug);

    const safeSkip = Math.max(0, skip);
    const safeTake = Math.max(1, Math.min(100, take));
    const trimmedQuery = query?.trim();

    const whereClause: Prisma.AnswerWhereInput = {
      questionId,
      question: {
        formId,
      },
      ...(trimmedQuery
        ? {
            value: { contains: trimmedQuery, mode: 'insensitive' },
          }
        : {}),
    };

    const [answers, totalCount] = await Promise.all([
      db.answer.findMany({
        where: whereClause,
        take: safeTake,
        skip: safeSkip,
        orderBy: {
          response: {
            submittedAt: 'desc',
          },
        },
        include: {
          response: {
            select: {
              submittedAt: true,
            },
          },
        },
      }),
      db.answer.count({
        where: whereClause,
      }),
    ]);

    const items = answers.map((a) => ({
      id: a.id,
      responseId: a.responseId,
      value: a.value,
      submittedAt: a.response.submittedAt,
    }));

    return {
      success: true,
      data: {
        answers: items,
        totalCount,
      },
    };
  } catch (error) {
    console.error('Gagal memuat jawaban teks tambahan:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Terjadi kendala saat memuat jawaban teks.',
    };
  }
}
