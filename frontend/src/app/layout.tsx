import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AuthShell } from "../components/auth-shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CRM Sales Management",
  description: "CRM sales management workspace",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="min-h-screen bg-slate-50"
              role="status"
            >
              <span className="sr-only">Loading workspace...</span>
            </div>
          }
        >
          <AuthShell>{children}</AuthShell>
        </Suspense>
      </body>
    </html>
  );
}
