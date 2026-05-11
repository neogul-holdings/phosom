import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";
import { AuthInitializer } from "@/providers/AuthInitializer";
import { QueryProvider } from "@/providers/QueryProvider";
import GoogleTagManager from "@/components/analytics/GoogleTagManager";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "포솜",
  description: "나만의 프레임을 만들어보세요!",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <QueryProvider>
          <GoogleTagManager />
          <AuthInitializer>{children}</AuthInitializer>
          <Toaster position="top-center" richColors />
        </QueryProvider>
      </body>
    </html>
  );
}
