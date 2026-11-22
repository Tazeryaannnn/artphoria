import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin Artphoria — Manajemen Festival',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFE] text-[#0F1533]">
      {children}
    </div>
  );
}

