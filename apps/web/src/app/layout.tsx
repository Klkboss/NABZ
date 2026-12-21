import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { PreferencesProvider } from "@/components/preferences";
import { AssessmentProvider } from "@/components/assessment/assessment-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "NABZ | Team Nova",
  description: "A voice-first healthcare assistance research prototype for underserved communities in India.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <PreferencesProvider>
          <AppShell><AssessmentProvider>{children}</AssessmentProvider></AppShell>
        </PreferencesProvider>
      </body>
    </html>
  );
}
