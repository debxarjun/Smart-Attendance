"use client";

import { AttendanceTable } from "@/components/dashboard/attendance-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { AttendanceSyncNotice } from "@/components/dashboard/attendance-sync-notice";

export default function AttendancePage() {
  const { readyUsers, todayRecords } = useLiveAttendance();
  const present = todayRecords.filter((record) => record.status === "Present").length;
  const late = todayRecords.filter((record) => record.status === "Late").length;
  const absent = Math.max(readyUsers.length - todayRecords.length, 0);

  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Records</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Attendance records</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Review daily attendance with search, filters, date range selection, sorting, and export controls.
        </p>
      </section>

      <AttendanceSyncNotice />

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <Badge tone="success">Present</Badge>
            <p className="mt-4 text-3xl font-semibold">{present}</p>
            <p className="text-sm text-muted-foreground">Automatically recognized today</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <Badge tone="warning">Late</Badge>
            <p className="mt-4 text-3xl font-semibold">{late}</p>
            <p className="text-sm text-muted-foreground">After the configured 09:15 cutoff</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <Badge tone="danger">Absent</Badge>
            <p className="mt-4 text-3xl font-semibold">{absent}</p>
            <p className="text-sm text-muted-foreground">Pending review or excuse workflow</p>
          </CardContent>
        </Card>
      </section>

      <AttendanceTable />
    </div>
  );
}

