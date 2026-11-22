import { PrismaClient, QuestionType, Prisma } from '@prisma/client';

interface OptionsConfig {
  options: string[];
}

async function main(): Promise<void> {
  // 1. Keamanan: Larang eksekusi di environment production
  if (process.env.NODE_ENV === 'production') {
    console.error('Peringatan Keamanan: Skrip seed-demo ditolak pada environment production.');
    process.exit(1);
  }

  const prisma = new PrismaClient();

  try {
    const demoSlug = 'demo-artphoria-2026';

    // 2. Cegah duplikasi data bila sudah pernah dijalankan
    const existing = await prisma.form.findUnique({
      where: { slug: demoSlug },
    });

    if (existing) {
      console.log(`Formulir demo dengan slug "${demoSlug}" sudah ada di database. Melewati proses seed.`);
      return;
    }

    console.log('Memulai proses seeding formulir demo dan tanggapan simulasi...');

    // 3. Buat Formulir Demo (PUBLISHED)
    const demoForm = await prisma.form.create({
      data: {
        slug: demoSlug,
        judul: 'Pendaftaran Peserta & Survei Pengunjung Artphoria 2026',
        deskripsi:
          'Selamat datang di formulir pendaftaran festival seni kontemporer Artphoria "Echoes of the Mind". Silakan isi data diri Anda untuk konfirmasi kehadiran dan preferensi sesi pameran.',
        status: 'PUBLISHED',
        thankYouMsg:
          'Terima kasih telah mendaftar! Konfirmasi pendaftaran dan e-ticket telah kami kirimkan ke email Anda. Sampai jumpa di Artphoria 2026!',
      },
    });

    // 4. Buat 8 Pertanyaan Mencakup Seluruh Tipe
    const questionsData = [
      {
        tipe: QuestionType.SHORT_TEXT,
        label: 'Nama Lengkap',
        deskripsi: 'Sesuai dengan kartu identitas (KTP/Kartu Pelajar)',
        wajib: true,
        urutan: 0,
        konfigurasi: null,
      },
      {
        tipe: QuestionType.SHORT_TEXT,
        label: 'Alamat Email Aktif',
        deskripsi: 'Tiket masuk elektronik akan dikirimkan ke alamat email ini',
        wajib: true,
        urutan: 1,
        konfigurasi: null,
      },
      {
        tipe: QuestionType.MULTIPLE_CHOICE,
        label: 'Kategori Peserta',
        deskripsi: 'Pilih kategori yang paling menggambarkan profil Anda saat ini',
        wajib: true,
        urutan: 2,
        konfigurasi: {
          options: [
            'Mahasiswa Seni / Desain',
            'Pelajar SMA / Sederajat',
            'Seniman / Kreator Independen',
            'Masyarakat Umum',
          ],
        },
      },
      {
        tipe: QuestionType.CHECKBOX,
        label: 'Zona Pameran yang Paling Ingin Anda Kunjungi',
        deskripsi: 'Boleh memilih lebih dari satu zona favorit Anda',
        wajib: false,
        urutan: 3,
        konfigurasi: {
          options: [
            'Digital Art & Immersive Projection',
            'Motion Graphics & 3D Animation',
            'Soundscape & Interactive Audio',
            'Contemporary Painting & Sculpture',
            'Curatorial Talk & Workshop',
          ],
        },
      },
      {
        tipe: QuestionType.DROPDOWN,
        label: 'Pilihan Sesi Kunjungan',
        deskripsi: 'Kapasitas ruangan dibatasi 150 orang per sesi untuk kenyamanan',
        wajib: true,
        urutan: 4,
        konfigurasi: {
          options: [
            'Sesi Pagi (09.00 - 12.00 WIB)',
            'Sesi Siang (13.00 - 16.00 WIB)',
            'Sesi Malam (18.30 - 21.30 WIB)',
          ],
        },
      },
      {
        tipe: QuestionType.LINEAR_SCALE,
        label: 'Seberapa antusias Anda menghadiri Artphoria Festival tahun ini?',
        deskripsi: 'Nilai dari skala 1 (Biasa Saja) hingga 5 (Sangat Antusias)',
        wajib: true,
        urutan: 5,
        konfigurasi: {
          min: 1,
          max: 5,
          minLabel: 'Biasa Saja',
          maxLabel: 'Sangat Antusias',
        },
      },
      {
        tipe: QuestionType.DATE,
        label: 'Perkiraan Tanggal Kedatangan',
        deskripsi: 'Pameran berlangsung dari 15 Nov s.d. 30 Nov 2026',
        wajib: false,
        urutan: 6,
        konfigurasi: null,
      },
      {
        tipe: QuestionType.PARAGRAPH,
        label: 'Harapan atau Pertanyaan untuk Penyelenggara',
        deskripsi: 'Tuliskan masukan atau ekspektasi Anda terhadap karya seni yang dipamerkan',
        wajib: false,
        urutan: 7,
        konfigurasi: null,
      },
    ];

    const createdQuestions = [];
    for (const q of questionsData) {
      const record = await prisma.question.create({
        data: {
          formId: demoForm.id,
          tipe: q.tipe,
          label: q.label,
          deskripsi: q.deskripsi,
          wajib: q.wajib,
          urutan: q.urutan,
          konfigurasi: (q.konfigurasi ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        },
      });
      createdQuestions.push(record);
    }

    console.log(`Berhasil membuat ${createdQuestions.length} pertanyaan.`);

    // 5. Generate ~80 Respons Acak yang Tersebar dalam 30 Hari Terakhir
    const sampleNames = [
      'Aditya Pratama', 'Bintang Ramadhan', 'Citra Lestari', 'Dian Anggraini', 'Eko Prasetyo',
      'Farhan Alamsyah', 'Gita Gutawa', 'Hadi Kurniawan', 'Indah Permatasari', 'Joko Susilo',
      'Kevin Sanjaya', 'Laras Setyawati', 'Muhammad Rizky', 'Nadia Safitri', 'Oki Setiana',
      'Putri Ayu', 'Rian Hidayat', 'Siti Nurhaliza', 'Taufik Hidayat', 'Utari Dewi',
      'Vina Panduwinata', 'Wahyu Setiawan', 'Yuni Shara', 'Zainal Abidin', 'Alifia Zahra',
      'Bayu Skak', 'Chandra Wijaya', 'Dimas Anggara', 'Elvira Devinamira', 'Fikri Haikal',
    ];

    const sampleComments = [
      'Sangat tidak sabar melihat instalasi seni interaktifnya!',
      'Mohon sediakan area istirahat yang cukup untuk pengunjung lansia.',
      'Keren sekali konsep Echoes of the Mind, semoga sukses acaranya!',
      'Apakah ada katalog fisik yang bisa dibeli saat pameran?',
      'Semoga soundscape audionya tidak terlalu bising di lorong galeri.',
      'Tertarik sekali dengan kuratorial karya mahasiswa seni rupa.',
      'Acara tahun lalu luar biasa, tahun ini pasti lebih megah!',
    ];

    const totalSimulated = 80;
    const now = Date.now();

    for (let i = 0; i < totalSimulated; i++) {
      // Sebar tanggal respons acak mundur 0 - 29 hari
      const daysAgo = Math.floor(Math.random() * 30);
      const randomHours = Math.floor(Math.random() * 24);
      const randomMinutes = Math.floor(Math.random() * 60);

      const submissionDate = new Date(
        now - daysAgo * 24 * 60 * 60 * 1000 + randomHours * 3600 * 1000 + randomMinutes * 60 * 1000
      );

      const name = sampleNames[i % sampleNames.length] + (i >= sampleNames.length ? ` ${i + 1}` : '');
      const email = `peserta${i + 1}@artphoria.example.com`;

      const responseRecord = await prisma.response.create({
        data: {
          formId: demoForm.id,
          submittedAt: submissionDate,
        },
      });

      const answersToCreate = [];

      // Q0: Nama Lengkap
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[0].id,
        value: name,
      });

      // Q1: Email
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[1].id,
        value: email,
      });

      // Q2: Kategori
      const kategoriOpts = (createdQuestions[2].konfigurasi as unknown as OptionsConfig).options;
      const chosenKategori = kategoriOpts[Math.floor(Math.random() * kategoriOpts.length)];
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[2].id,
        value: chosenKategori,
      });

      // Q3: Checkbox Zona Pameran (1 - 3 opsi acak)
      const zonaOpts = (createdQuestions[3].konfigurasi as unknown as OptionsConfig).options;
      const numChosen = 1 + Math.floor(Math.random() * 3);
      const chosenZonas = [...zonaOpts].sort(() => 0.5 - Math.random()).slice(0, numChosen);
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[3].id,
        value: JSON.stringify(chosenZonas),
      });

      // Q4: Dropdown Sesi
      const sesiOpts = (createdQuestions[4].konfigurasi as unknown as OptionsConfig).options;
      const chosenSesi = sesiOpts[Math.floor(Math.random() * sesiOpts.length)];
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[4].id,
        value: chosenSesi,
      });

      // Q5: Skala Linear (skor 3, 4, 5 lebih sering muncul)
      const scaleWeights = [1, 2, 3, 3, 4, 4, 4, 5, 5, 5, 5];
      const chosenScale = scaleWeights[Math.floor(Math.random() * scaleWeights.length)];
      answersToCreate.push({
        responseId: responseRecord.id,
        questionId: createdQuestions[5].id,
        value: String(chosenScale),
      });

      // Q7: Tanggal (opsional, 80% responden mengisi)
      if (Math.random() > 0.2) {
        const arrivalDay = 15 + Math.floor(Math.random() * 15);
        answersToCreate.push({
          responseId: responseRecord.id,
          questionId: createdQuestions[6].id,
          value: `2026-11-${String(arrivalDay).padStart(2, '0')}`,
        });
      }

      // Q8: Paragraf (opsional, 50% responden mengisi)
      if (Math.random() > 0.5) {
        const comment = sampleComments[Math.floor(Math.random() * sampleComments.length)];
        answersToCreate.push({
          responseId: responseRecord.id,
          questionId: createdQuestions[7].id,
          value: comment,
        });
      }

      await prisma.answer.createMany({
        data: answersToCreate,
      });
    }

    console.log(`Sukses melakukan seed 1 formulir demo dan ${totalSimulated} tanggapan.`);
    console.log(`Tautan publik demo: /f/${demoSlug}`);
  } catch (error) {
    console.error('Terjadi kesalahan saat seeding formulir demo:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
