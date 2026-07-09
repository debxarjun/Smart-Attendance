import type { Metadata } from "next";
import { Toaster } from "sonner";

import { LiveAttendanceProvider } from "@/components/providers/live-attendance-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Attendly | Smart Attendance",
  description: "Commercial-grade smart attendance with real-time face recognition and liveness detection."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <SessionProvider>
            <LiveAttendanceProvider>{children}</LiveAttendanceProvider>
          </SessionProvider>
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
