import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyAdminRouteAndSession } from '@/lib/auth';
import { getJakartaDateParts, formatJakartaDateTime } from '@/lib/analytics';

interface RouteContext {
  params: Promise<{
    adminSlug: string;
    id: string;
  }>;
}

/**
 * Sanitasi sel CSV untuk mencegah CSV / Formula Injection:
 * Jika sel dimulai dengan =, +, -, @, \t, atau \r, tambahkan tanda kutip tunggal di awal.
 * Gandakan tanda kutip ganda dan bungkus nilai dalam tanda kutip.
 */
function sanitizeCsvCell(val: string | null | undefined): string {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();

  // Proteksi formula injection
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  if (dangerousPrefixes.some((prefix) => str.startsWith(prefix))) {
    str = `'` + str;
  }

  // Escape double quotes RFC 4180
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(request: Request, context: RouteContext) {
  const { adminSlug, id: formId } = await context.params;

  // 1. Verifikasi Admin Path dan Sesi Aktif
  const session = await verifyAdminRouteAndSession(adminSlug);
  if (!session) {
    return new NextResponse('Akses tidak diizinkan.', { status: 401 });
  }

  // 2. Ambil data Form, Pertanyaan, dan seluruh Respons
  const form = await db.form.findUnique({
    where: { id: formId },
    include: {
      questions: {
        orderBy: { urutan: 'asc' },
      },
      responses: {
        orderBy: { submittedAt: 'asc' },
        include: {
          answers: true,
        },
      },
    },
  });

  if (!form) {
    return new NextResponse('Formulir tidak ditemukan.', { status: 404 });
  }

  // 3. Bangun Header Baris CSV
  const headerCols: string[] = [
    sanitizeCsvCell('No'),
    sanitizeCsvCell('ID Respons'),
    sanitizeCsvCell('Waktu Pengiriman (WIB)'),
  ];

  for (const q of form.questions) {
    headerCols.push(sanitizeCsvCell(q.label));
  }

  const csvRows: string[] = [headerCols.join(',')];

  // 4. Bangun Baris Data per Respons
  form.responses.forEach((resp, idx) => {
    const rowCols: string[] = [];
    rowCols.push(sanitizeCsvCell(String(idx + 1)));
    rowCols.push(sanitizeCsvCell(resp.id));
    rowCols.push(sanitizeCsvCell(formatJakartaDateTime(resp.submittedAt)));

    const answerMap = new Map<string, string>();
    for (const a of resp.answers) {
      answerMap.set(a.questionId, a.value);
    }

    for (const q of form.questions) {
      const rawVal = answerMap.get(q.id);
      if (!rawVal) {
        rowCols.push('""');
        continue;
      }

      if (q.tipe === 'CHECKBOX') {
        try {
          const parsed = JSON.parse(rawVal);
          if (Array.isArray(parsed)) {
            rowCols.push(sanitizeCsvCell(parsed.join('; ')));
          } else {
            rowCols.push(sanitizeCsvCell(rawVal));
          }
        } catch {
          rowCols.push(sanitizeCsvCell(rawVal));
        }
      } else {
        rowCols.push(sanitizeCsvCell(rawVal));
      }
    }

    csvRows.push(rowCols.join(','));
  });

  // 5. Tambahkan UTF-8 Byte Order Mark (\uFEFF) agar dibuka sempurna di Microsoft Excel
  const csvContent = '\uFEFF' + csvRows.join('\r\n');

  const { dateStr } = getJakartaDateParts(new Date());
  const filename = `tanggapan-${form.slug}-${dateStr}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

