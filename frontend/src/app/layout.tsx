import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/components/Toast";
import { Navbar } from "@/components/Navbar";
import { themeInitScript } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Service Request Management System",
  description: "Create, track and manage service requests.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen">
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
