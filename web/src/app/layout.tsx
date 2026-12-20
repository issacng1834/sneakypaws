import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SneakyPaws 鬼祟肉球',
  description: '復古掌機風多品種電子寵物遊戲',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-HK">
      <body className="min-h-screen bg-[#262320] text-[#203018] antialiased selection:bg-[#9ead7b]">
        {children}
      </body>
    </html>
  );
}
