import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Jiffy สรุปตามเขตดูแล / District',
  description: 'ระบบรายงานสรุปสาขา Jiffy แยกตามเขตดูแลและ District พร้อมแผนที่และระบบจัดการข้อมูลสาขา',
  icons: {
    icon: '/assets/favicon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
