import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SneakyPaws 鬼祟肉球',
  description: '日系動畫風全螢幕 3D 貓咪育成遊戲',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-HK">
      <body className="h-[100dvh] w-screen overflow-hidden bg-[#f6f0e6] text-[#3b332d] antialiased selection:bg-[#f6b89e]">
        {children}
      </body>
    </html>
  );
}
