import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

async function main(): Promise<void> {
  const email = process.env.ADMIN_INITIAL_EMAIL?.trim();
  const rawPassword = process.env.ADMIN_INITIAL_PASSWORD;
  const name = process.env.ADMIN_INITIAL_NAME?.trim() || 'Admin Artphoria';

  if (!email || !rawPassword) {
    console.error(
      'Gagal menjalankan seed: ADMIN_INITIAL_EMAIL dan ADMIN_INITIAL_PASSWORD wajib diisi di environment.'
    );
    process.exit(1);
  }

  const prisma = new PrismaClient();

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
    });

    const passwordHash = await bcrypt.hash(rawPassword, 12);

    if (existing) {
      await prisma.user.update({
        where: { email },
        data: {
          nama: name,
          passwordHash,
        },
      });
      console.log(`Akun admin (${email}) berhasil diperbarui.`);
    } else {
      await prisma.user.create({
        data: {
          email,
          nama: name,
          passwordHash,
        },
      });
      console.log(`Akun admin (${email}) berhasil dibuat.`);
    }
  } catch (error) {
    console.error('Terjadi kesalahan saat melakukan seeding admin:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void main();

