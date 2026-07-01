import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BBT Search",
  description: "Search quotes from The Big Bang Theory with bilingual subtitles."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
