"use client";

import { signOut } from "next-auth/react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { Button } from "@/components/ui/button";

export function AttendanceSyncNotice() {
  const { attendanceSyncStatus, retryAttendanceSync } = useLiveAttendance();
  if (!attendanceSyncStatus) return null;

  const expired = attendanceSyncStatus === "session-expired";

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          {expired
            ? "Your attendance API session expired. Records remain in the database; sign in again to load them."
            : "Attendance data could not be refreshed. Your current view may be out of date."}
        </p>
      </div>
      {expired ? (
        <Button size="sm" onClick={() => void signOut({ redirectTo: "/login?reason=attendance-session-expired" })}>
          Sign in again
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={retryAttendanceSync}>
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      )}
    </div>
  );
}

