import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SneakyPaws 鬼祟肉球',
  description: '2D 動畫風治癒系貓咪養成與家居盲盒佈置',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-HK">
      <body className="h-[100dvh] w-screen overflow-hidden bg-[#fbf3e4] text-[#3b332d] antialiased selection:bg-[#f6b89e]">
        {children}
      </body>
    </html>
  );
}
