import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ClassLens — 학생이 무엇을 이해했는지 확인하세요", template: "%s · ClassLens" },
  description:
    "학생의 서술형 답변에서 이해의 증거를 찾아 교사의 수업 조정과 재평가로 연결하는 AI 형성평가 도구. Don't assume they understand. See what they understand.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2f5bd3",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
