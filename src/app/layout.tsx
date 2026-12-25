import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 视频提示词生成器",
  description:
    "通过引导式多轮对话，帮助你生成专业的视频拍摄提示词。支持产品图片上传、时间轴分段、声音设计等功能。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
