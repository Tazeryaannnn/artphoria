import type { QuestionType, QuestionKonfigurasi } from '@/lib/types/form';

export interface ResponseWithAnswers {
  id: string;
  submittedAt: Date;
  answers: {
    id: string;
    questionId: string;
    value: string;
  }[];
}

export interface QuestionAnalyticsItem {
  id: string;
  tipe: QuestionType;
  label: string;
  deskripsi: string | null;
  urutan: number;
  wajib: boolean;
  konfigurasi: QuestionKonfigurasi;
  totalAnswered: number;
  percentageAnswered: number;
  // Untuk pilihan ganda, dropdown, checkbox
  optionsBreakdown?: {
    option: string;
    count: number;
    percentage: number;
  }[];
  // Untuk linear scale
  scaleStats?: {
    min: number;
    max: number;
    minLabel?: string;
    maxLabel?: string;
    average: number;
    median: number;
    distribution: {
      value: number;
      count: number;
      percentage: number;
    }[];
  };
  // Untuk date
  dateBreakdown?: {
    date: string;
    count: number;
  }[];
  // Untuk text & paragraph
  textAnswers?: {
    id: string;
    responseId: string;
    value: string;
    submittedAt: Date;
  }[];
}

export interface SummaryKPIs {
  totalResponses: number;
  responsesToday: number;
  responsesLast7Days: number;
  dailyAverage: number;
  busiestDay: {
    dateStr: string;
    formatted: string;
    count: number;
  } | null;
  lastResponseAt: Date | null;
  completionRate: number; // Persentase rata-rata pertanyaan terjawab (0-100)
}

export interface DailyTrendItem {
  dateStr: string; // YYYY-MM-DD
  displayLabel: string; // Misal: "12 Nov"
  count: number;
}

export interface HourlyDistributionItem {
  hour: number; // 0 - 23
  label: string; // "00:00", "01:00", dst.
  count: number;
}

export interface ResponsesAnalyticsData {
  summaryKPIs: SummaryKPIs;
  dailyTrend14: DailyTrendItem[];
  dailyTrend30: DailyTrendItem[];
  hourlyDistribution: HourlyDistributionItem[];
  questionsAnalytics: QuestionAnalyticsItem[];
  totalResponses: number;
}

export interface PaginatedResponsesData {
  items: ResponseWithAnswers[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Format tanggal dalam zona waktu Asia/Jakarta (WIB)
 */
export function getJakartaDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateStr: string; // YYYY-MM-DD
} {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const partMap: Record<string, string> = {};
  for (const p of parts) {
    partMap[p.type] = p.value;
  }

  const year = parseInt(partMap.year, 10);
  const month = parseInt(partMap.month, 10);
  const day = parseInt(partMap.day, 10);
  const hour = parseInt(partMap.hour, 10);
  const minute = parseInt(partMap.minute, 10);

  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return { year, month, day, hour, minute, dateStr };
}

/**
 * Format string tanggal lengkap WIB (misal: "15 Nov 2026, 14:30 WIB")
 */
export function formatJakartaDateTime(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date) + ' WIB';
}

/**
 * Menghitung tanggal batas 7 hari yang lalu
 */
export function getSevenDaysAgoCutoff(): Date {
  return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
}

/**
 * Menghitung KPI Ringkasan dari daftar respons
 */
export function calculateSummaryKPIs(
  responses: ResponseWithAnswers[],
  totalQuestions: number,
  now: Date = new Date()
): SummaryKPIs {
  const totalResponses = responses.length;
  if (totalResponses === 0) {
    return {
      totalResponses: 0,
      responsesToday: 0,
      responsesLast7Days: 0,
      dailyAverage: 0,
      busiestDay: null,
      lastResponseAt: null,
      completionRate: 0,
    };
  }

  const nowJakarta = getJakartaDateParts(now);
  const todayStr = nowJakarta.dateStr;

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  let responsesToday = 0;
  let responsesLast7Days = 0;
  const dayCountMap = new Map<string, { count: number; date: Date }>();
  let totalAnswerCountAcrossResponses = 0;

  let latestDate: Date | null = null;

  for (const resp of responses) {
    const respDate = new Date(resp.submittedAt);
    if (!latestDate || respDate > latestDate) {
      latestDate = respDate;
    }

    const { dateStr } = getJakartaDateParts(respDate);

    if (dateStr === todayStr) {
      responsesToday++;
    }

    if (respDate >= sevenDaysAgo) {
      responsesLast7Days++;
    }

    const currentDay = dayCountMap.get(dateStr) || { count: 0, date: respDate };
    currentDay.count++;
    dayCountMap.set(dateStr, currentDay);

    // Hitung jawaban valid (tidak kosong)
    const validAnswers = resp.answers.filter((a) => a.value && a.value.trim().length > 0);
    totalAnswerCountAcrossResponses += validAnswers.length;
  }

  // Hari tersibuk
  let busiestDay: SummaryKPIs['busiestDay'] = null;
  let maxCount = 0;

  for (const [dateStr, val] of dayCountMap.entries()) {
    if (val.count > maxCount) {
      maxCount = val.count;
      const formatted = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(val.date);

      busiestDay = {
        dateStr,
        formatted,
        count: val.count,
      };
    }
  }

  // Rata-rata per hari (berdasarkan 7 hari terakhir atau total hari unik bila > 0)
  const uniqueDaysCount = Math.max(1, dayCountMap.size);
  const dailyAverage = Math.round((totalResponses / uniqueDaysCount) * 10) / 10;

  // Tingkat kelengkapan
  const completionRate =
    totalQuestions > 0 && totalResponses > 0
      ? Math.min(100, Math.round((totalAnswerCountAcrossResponses / (totalResponses * totalQuestions)) * 100))
      : 0;

  return {
    totalResponses,
    responsesToday,
    responsesLast7Days,
    dailyAverage,
    busiestDay,
    lastResponseAt: latestDate,
    completionRate,
  };
}

/**
 * Menghitung Tren Harian (14 atau 30 hari ke belakang)
 */
export function calculateDailyTrend(
  responses: ResponseWithAnswers[],
  days: 14 | 30 = 14,
  now: Date = new Date()
): DailyTrendItem[] {
  const result: DailyTrendItem[] = [];
  const countsMap = new Map<string, number>();

  for (const resp of responses) {
    const { dateStr } = getJakartaDateParts(new Date(resp.submittedAt));
    countsMap.set(dateStr, (countsMap.get(dateStr) || 0) + 1);
  }

  // Bangun rentang mundur dari hari ini
  for (let i = days - 1; i >= 0; i--) {
    const targetDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const { dateStr } = getJakartaDateParts(targetDate);

    const displayLabel = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
    }).format(targetDate);

    result.push({
      dateStr,
      displayLabel,
      count: countsMap.get(dateStr) || 0,
    });
  }

  return result;
}

/**
 * Menghitung Distribusi Jam (00 - 23 WIB)
 */
export function calculateHourlyDistribution(
  responses: ResponseWithAnswers[]
): HourlyDistributionItem[] {
  const counts = new Array<number>(24).fill(0);

  for (const resp of responses) {
    const { hour } = getJakartaDateParts(new Date(resp.submittedAt));
    if (hour >= 0 && hour < 24) {
      counts[hour]++;
    }
  }

  return counts.map((count, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    count,
  }));
}

/**
 * Menghitung Analisis per Pertanyaan
 */
export function calculateQuestionsAnalytics(
  questions: {
    id: string;
    tipe: QuestionType;
    label: string;
    deskripsi: string | null;
    urutan: number;
    wajib: boolean;
    konfigurasi: QuestionKonfigurasi;
  }[],
  responses: ResponseWithAnswers[],
  maxTextAnswers?: number
): QuestionAnalyticsItem[] {
  const totalResponses = responses.length;

  return questions.map((q) => {
    // Kumpulkan seluruh jawaban untuk pertanyaan ini
    const answersForQ: {
      id: string;
      responseId: string;
      value: string;
      submittedAt: Date;
    }[] = [];

    for (const resp of responses) {
      const match = resp.answers.find((a) => a.questionId === q.id);
      if (match && match.value && match.value.trim().length > 0) {
        answersForQ.push({
          id: match.id,
          responseId: resp.id,
          value: match.value.trim(),
          submittedAt: resp.submittedAt,
        });
      }
    }

    const totalAnswered = answersForQ.length;
    const percentageAnswered =
      totalResponses > 0 ? Math.round((totalAnswered / totalResponses) * 100) : 0;

    const baseResult: QuestionAnalyticsItem = {
      id: q.id,
      tipe: q.tipe,
      label: q.label,
      deskripsi: q.deskripsi,
      urutan: q.urutan,
      wajib: q.wajib,
      konfigurasi: q.konfigurasi,
      totalAnswered,
      percentageAnswered,
    };

    // 1. Pilihan Ganda & Dropdown
    if (q.tipe === 'MULTIPLE_CHOICE' || q.tipe === 'DROPDOWN') {
      const cfg = q.konfigurasi as { options?: string[] } | null;
      const options = cfg?.options || [];
      const countMap = new Map<string, number>();

      for (const opt of options) {
        countMap.set(opt, 0);
      }

      for (const a of answersForQ) {
        countMap.set(a.value, (countMap.get(a.value) || 0) + 1);
      }

      baseResult.optionsBreakdown = Array.from(countMap.entries()).map(([option, count]) => ({
        option,
        count,
        percentage: totalAnswered > 0 ? Math.round((count / totalAnswered) * 100) : 0,
      }));
    }

    // 2. Kotak Centang (Checkbox)
    else if (q.tipe === 'CHECKBOX') {
      const cfg = q.konfigurasi as { options?: string[] } | null;
      const options = cfg?.options || [];
      const countMap = new Map<string, number>();

      for (const opt of options) {
        countMap.set(opt, 0);
      }

      for (const a of answersForQ) {
        try {
          // Checkbox disimpan sebagai JSON array string
          const parsed = JSON.parse(a.value);
          if (Array.isArray(parsed)) {
            for (const val of parsed) {
              const strVal = String(val).trim();
              countMap.set(strVal, (countMap.get(strVal) || 0) + 1);
            }
          } else {
            countMap.set(a.value, (countMap.get(a.value) || 0) + 1);
          }
        } catch {
          countMap.set(a.value, (countMap.get(a.value) || 0) + 1);
        }
      }

      baseResult.optionsBreakdown = Array.from(countMap.entries()).map(([option, count]) => ({
        option,
        count,
        // Persentase terhadap total responden yang menjawab pertanyaan ini
        percentage: totalAnswered > 0 ? Math.round((count / totalAnswered) * 100) : 0,
      }));
    }

    // 3. Skala Linear
    else if (q.tipe === 'LINEAR_SCALE') {
      const cfg = q.konfigurasi as {
        min?: number;
        max?: number;
        minLabel?: string;
        maxLabel?: string;
      } | null;

      const min = cfg?.min ?? 1;
      const max = cfg?.max ?? 5;
      const distMap = new Map<number, number>();

      for (let s = min; s <= max; s++) {
        distMap.set(s, 0);
      }

      const numericValues: number[] = [];

      for (const a of answersForQ) {
        const num = parseInt(a.value, 10);
        if (!isNaN(num) && num >= min && num <= max) {
          numericValues.push(num);
          distMap.set(num, (distMap.get(num) || 0) + 1);
        }
      }

      let average = 0;
      let median = 0;

      if (numericValues.length > 0) {
        const sum = numericValues.reduce((acc, curr) => acc + curr, 0);
        average = Math.round((sum / numericValues.length) * 10) / 10;

        numericValues.sort((a, b) => a - b);
        const mid = Math.floor(numericValues.length / 2);
        median =
          numericValues.length % 2 !== 0
            ? numericValues[mid]
            : Math.round(((numericValues[mid - 1] + numericValues[mid]) / 2) * 10) / 10;
      }

      baseResult.scaleStats = {
        min,
        max,
        minLabel: cfg?.minLabel,
        maxLabel: cfg?.maxLabel,
        average,
        median,
        distribution: Array.from(distMap.entries()).map(([value, count]) => ({
          value,
          count,
          percentage: totalAnswered > 0 ? Math.round((count / totalAnswered) * 100) : 0,
        })),
      };
    }

    // 4. Tanggal
    else if (q.tipe === 'DATE') {
      const dateMap = new Map<string, number>();
      for (const a of answersForQ) {
        dateMap.set(a.value, (dateMap.get(a.value) || 0) + 1);
      }

      baseResult.dateBreakdown = Array.from(dateMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, count]) => ({ date, count }));
    }

    // 5. Teks & Paragraf (dibatasi oleh maxTextAnswers jika diberikan)
    else {
      // Urutkan jawaban terbaru terlebih dahulu
      const sorted = answersForQ.sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
      baseResult.textAnswers =
        typeof maxTextAnswers === 'number' && maxTextAnswers > 0
          ? sorted.slice(0, maxTextAnswers)
          : sorted;
    }

    return baseResult;
  });
}
