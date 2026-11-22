'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db';
import {
  validateAdminSlug,
  checkLoginRateLimit,
  recordLoginAttempt,
  createSession,
  setSessionCookie,
  destroySession,
} from '@/lib/auth';

const loginSchema = z.object({
  username: z.string().trim().min(1, { message: 'Username wajib diisi.' }),
  password: z.string().min(1, { message: 'Kata sandi wajib diisi.' }),
  adminSlug: z.string().min(1, { message: 'Slug admin tidak valid.' }),
});

export interface LoginActionResult {
  success: boolean;
  error?: string;
  fieldErrors?: {
    username?: string[];
    password?: string[];
  };
}

// Dummy hash untuk mencegah timing attack saat email tidak ditemukan
const DUMMY_HASH = '$2a$12$e80M56o4/kQ1E5.t47s1ge8nZk2Vb3A6QY7Yc6G6x7x8x9x0x1x2x';

/**
 * Server Action: Login Admin
 * - Validasi Zod
 * - Validasi ADMIN_PATH
 * - Rate limiting via database
 * - Mendukung login via username (misal: 'admin') atau email
 * - Pesan error umum (tidak membocorkan apakah akun terdaftar)
 * - Timing-safe password compare
 */
export async function loginAction(
  prevState: LoginActionResult | null,
  formData: FormData
): Promise<LoginActionResult> {
  const rawUsername = formData.get('username') || formData.get('email');
  const rawPassword = formData.get('password');
  const rawAdminSlug = formData.get('adminSlug');

  const parsed = loginSchema.safeParse({
    username: typeof rawUsername === 'string' ? rawUsername : '',
    password: typeof rawPassword === 'string' ? rawPassword : '',
    adminSlug: typeof rawAdminSlug === 'string' ? rawAdminSlug : '',
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      error: 'Harap periksa kembali isian formulir Anda.',
      fieldErrors: {
        username: flattened.username,
        password: flattened.password,
      },
    };
  }

  const { username, password, adminSlug } = parsed.data;

  // 1. Validasi kecocokan rute admin
  if (!validateAdminSlug(adminSlug)) {
    return {
      success: false,
      error: 'Akses rute admin tidak valid.',
    };
  }

  // 2. Periksa rate limit
  const rateLimit = await checkLoginRateLimit(username);
  if (!rateLimit.allowed) {
    return {
      success: false,
      error: `Terlalu banyak percobaan masuk yang gagal. Silakan tunggu sekitar ${rateLimit.remainingMinutes ?? 15} menit sebelum mencoba lagi.`,
    };
  }

  try {
    // 3. Cari user di database berdasarkan username (nama, email, atau alias email artphoria)
    const searchTarget = username.toLowerCase();
    const candidateEmail = searchTarget.includes('@') ? searchTarget : `${searchTarget}@artphoria.id`;

    const user = await db.user.findFirst({
      where: {
        OR: [
          { email: searchTarget },
          { email: candidateEmail },
          { nama: { equals: username, mode: 'insensitive' } },
        ],
      },
    });

    let passwordMatch = false;

    if (user) {
      passwordMatch = await bcrypt.compare(password, user.passwordHash);
    } else {
      // Jalankan perbandingan dummy agar waktu eksekusi tidak membocorkan keberadaan akun
      await bcrypt.compare(password, DUMMY_HASH);
    }

    if (!user || !passwordMatch) {
      await recordLoginAttempt(username, false);
      return {
        success: false,
        error: 'Username atau kata sandi yang Anda masukkan tidak sesuai.',
      };
    }

    // 4. Catat percobaan berhasil dan buat sesi
    await recordLoginAttempt(username, true);
    const { token, expiresAt } = await createSession(user.id);
    await setSessionCookie(token, expiresAt);

    return {
      success: true,
    };
  } catch (error) {
    console.error('Terjadi kesalahan saat memproses login:', error);
    return {
      success: false,
      error: 'Terjadi kendala pada server saat memverifikasi kredensial. Pastikan database telah siap.',
    };
  }
}

/**
 * Server Action: Logout Admin
 */
export async function logoutAction(adminSlug: string): Promise<void> {
  if (!validateAdminSlug(adminSlug)) {
    return;
  }

  await destroySession();
}

