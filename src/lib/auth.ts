import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';

export const SESSION_COOKIE_NAME = 'artphoria_admin_session';
export const SESSION_MAX_AGE_DAYS = 7;
const MAX_FAILED_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MINUTES = 15;

/**
 * Mengambil slug path admin dari variabel environment ADMIN_PATH.
 */
export function getAdminPath(): string {
  return process.env.ADMIN_PATH?.trim() || '';
}

/**
 * Validasi apakah slug URL cocok dengan ADMIN_PATH secara timing-safe.
 */
export function validateAdminSlug(slug: string): boolean {
  const adminPath = getAdminPath();
  if (!adminPath || !slug) return false;

  const slugBuffer = Buffer.from(slug);
  const adminBuffer = Buffer.from(adminPath);

  if (slugBuffer.length !== adminBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(slugBuffer, adminBuffer);
}

/**
 * Menghasilkan hash SHA-256 dari token sesi acak untuk disimpan di database.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Menghasilkan token sesi acak berkekuatan kriptografi tinggi (32 bytes / 64 hex chars).
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Membuat sesi baru di database dan mengembalikan token mentah beserta waktu kedaluwarsa.
 */
export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

/**
 * Menetapkan token sesi ke cookie HttpOnly yang aman.
 */
export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

/**
 * Menghapus token sesi dari database dan cookie peramban saat logout.
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const tokenHash = hashToken(token);
    try {
      await db.session.deleteMany({
        where: { tokenHash },
      });
    } catch {
      // Abaikan jika database belum siap / sesi sudah terhapus
    }
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface CurrentUser {
  id: string;
  email: string;
  nama: string;
}

export interface AuthSession {
  user: CurrentUser;
  session: {
    id: string;
    expiresAt: Date;
  };
}

/**
 * Membaca cookie sesi saat ini dan memvalidasi ke database.
 */
export async function getCurrentSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const tokenHash = hashToken(token);

  try {
    const session = await db.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            nama: true,
          },
        },
      },
    });

    if (!session) return null;

    if (session.expiresAt < new Date()) {
      await db.session.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    return {
      user: session.user,
      session: {
        id: session.id,
        expiresAt: session.expiresAt,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Validasi terpusat rute admin:
 * 1. Memeriksa kecocokan slug dengan ADMIN_PATH. Jika salah, langsung melempar notFound().
 * 2. Mengembalikan session admin (jika ada).
 */
export async function verifyAdminRouteAndSession(adminSlug: string): Promise<AuthSession | null> {
  if (!validateAdminSlug(adminSlug)) {
    notFound();
  }

  return await getCurrentSession();
}

/**
 * Memeriksa batasan percobaan login (Rate Limiting) berbasis tabel LoginAttempt.
 */
export async function checkLoginRateLimit(identifier: string): Promise<{ allowed: boolean; remainingMinutes?: number }> {
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MINUTES * 60 * 1000);

  try {
    const failedAttempts = await db.loginAttempt.count({
      where: {
        identifier,
        success: false,
        attemptedAt: {
          gte: windowStart,
        },
      },
    });

    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      return {
        allowed: false,
        remainingMinutes: RATE_LIMIT_WINDOW_MINUTES,
      };
    }

    return { allowed: true };
  } catch {
    // Jika database belum di-migrasi atau koneksi gagal, izinkan agar tidak deadlock
    return { allowed: true };
  }
}

/**
 * Mencatat hasil percobaan login ke tabel LoginAttempt.
 */
export async function recordLoginAttempt(
  identifier: string,
  success: boolean,
  ipAddress?: string
): Promise<void> {
  try {
    await db.loginAttempt.create({
      data: {
        identifier,
        success,
        ipAddress,
      },
    });
  } catch {
    // Abaikan jika database belum siap
  }
}

/**
 * Memverifikasi slug admin dan sesi aktif untuk Server Action atau Route Handler.
 * Melempar error jika slug tidak cocok atau sesi tidak valid.
 */
export async function requireAdminSession(adminSlug: string): Promise<AuthSession> {
  if (!validateAdminSlug(adminSlug)) {
    throw new Error('Akses rute admin tidak valid.');
  }

  const session = await getCurrentSession();
  if (!session) {
    throw new Error('Sesi administrator tidak valid atau telah kedaluwarsa.');
  }

  return session;
}


