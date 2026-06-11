import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Receipt2Excel",
  description: "レシートをOCRしてExcelに変換するツール",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
