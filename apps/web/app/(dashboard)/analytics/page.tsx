"use client";

import { AttendanceTrendChart, DepartmentPieChart, HeatmapPanel, WeeklyBarChart } from "@/components/dashboard/charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { AttendanceSyncNotice } from "@/components/dashboard/attendance-sync-notice";

export default function AnalyticsPage() {
  const { users, attendance, todayRecords, attendanceSyncStatus } = useLiveAttendance();
  const late = attendance.filter((record) => record.status === "Late").length;
  const topDepartment = mostCommon(attendance.map((record) => record.department));
  const topEmotion = mostCommon(attendance.map((record) => record.emotion).filter(Boolean) as string[]);
  const insights =
    attendanceSyncStatus
      ? ["Attendance data is unavailable until the API session is restored. Sign in again to refresh analytics."]
      : attendance.length > 0
      ? [
          `${todayRecords.length} attendance record(s) were captured today.`,
          `${late} late arrival(s) have been detected from live recognition.`,
          topDepartment ? `${topDepartment} has the highest recognized attendance volume.` : "Department trend will appear after recognition.",
          topEmotion ? `${topEmotion} is the most common detected facial emotion.` : "Emotion trend will appear after recognition."
        ]
      : [`${users.length} user profile(s) registered. Run recognition to generate attendance insights.`];

  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Analytics</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Attendance intelligence</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Daily, weekly, and monthly attendance trends with AI-ready operational insights.
        </p>
      </section>

      <AttendanceSyncNotice />

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
        <AttendanceTrendChart />
        <DepartmentPieChart />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
        <WeeklyBarChart />
        <HeatmapPanel />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>AI-generated attendance insights</CardTitle>
            <CardDescription>Signals prepared for email reports and admin review</CardDescription>
          </div>
          <Badge tone="info">Preview</Badge>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {insights.map((insight) => (
            <div key={insight} className="rounded-lg border bg-muted/30 p-4 text-sm">
              {insight}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function mostCommon(values: string[]) {
  const counts = values.reduce<Record<string, number>>((acc, value) => {
    acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}

