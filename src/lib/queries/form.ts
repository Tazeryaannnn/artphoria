import { cacheLife, cacheTag } from 'next/cache';
import { db } from '@/lib/db';

/**
 * Mengambil data form publik beserta daftar pertanyaan berurutan dengan in-memory cache.
 * Menggunakan Cache Components directive 'use cache', cacheTag, dan cacheLife('hours').
 * Dibagikan antara generateMetadata dan FormContent di /f/[slug] untuk meminimalkan beban DB.
 */
export async function getCachedPublicForm(slug: string) {
  'use cache';
  cacheTag(`form-${slug}`);
  cacheLife('hours');

  return db.form.findUnique({
    where: { slug },
    include: {
      questions: {
        orderBy: { urutan: 'asc' },
      },
    },
  });
}

