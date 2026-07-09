"use client";

import { CalendarDays, Mail, Phone, UserRound } from "lucide-react";

import { AttendanceTrendChart } from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { initials } from "@/lib/utils";

const tone: Record<string, string> = {
  present: "bg-teal-500",
  late: "bg-amber-500",
  absent: "bg-red-500",
  empty: "bg-muted"
};

export default function ProfilePage() {
  const { users, attendance } = useLiveAttendance();
  const user = users[0];
  const userRecords = user ? attendance.filter((record) => record.userId === user.id) : [];
  const present = userRecords.filter((record) => record.status === "Present").length;
  const late = userRecords.filter((record) => record.status === "Late").length;
  const percentage = userRecords.length > 0 ? ((present + late) / userRecords.length) * 100 : 0;
  const calendar = buildCalendar(userRecords);

  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">User workspace</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Profile and attendance</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Personal attendance history, monthly statistics, contact details, and calendar view.
        </p>
      </section>

      <section className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card>
          <CardContent className="p-6">
            {user ? (
              <>
                <div className="mb-6 flex items-center gap-4">
                  <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary text-xl font-semibold text-primary-foreground">
                    {initials(user.name)}
                  </span>
                  <div>
                    <h2 className="text-xl font-semibold">{user.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {user.externalId} - {user.department}
                    </p>
                  </div>
                </div>
                <div className="space-y-3 text-sm">
                  <p className="flex items-center gap-3 text-muted-foreground">
                    <UserRound className="h-4 w-4" />
                    {user.title ?? "Registered user"}
                  </p>
                  <p className="flex items-center gap-3 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    {user.email}
                  </p>
                  <p className="flex items-center gap-3 text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    {user.phone ?? "No phone added"}
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Attendance</p>
                    <p className="mt-1 text-2xl font-semibold">{percentage.toFixed(1)}%</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Late days</p>
                    <p className="mt-1 text-2xl font-semibold">{late}</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
                No profile exists yet. Register a user and capture 3 face samples to populate this page.
              </p>
            )}
          </CardContent>
        </Card>

        <AttendanceTrendChart />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Monthly calendar</CardTitle>
            <CardDescription>Presence status for the current month</CardDescription>
          </div>
          <Badge tone="info">
            <CalendarDays className="mr-1 h-3.5 w-3.5" />
            {calendar.length} days
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {calendar.map((day) => (
              <div key={day.day} className="flex aspect-square min-h-16 flex-col justify-between rounded-lg border bg-muted/20 p-2">
                <span className="text-sm font-medium">{day.day}</span>
                <span className={`h-2 w-full rounded-full ${tone[day.status]}`} title={day.status} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function buildCalendar(records: { date: string; status: "Present" | "Late" }[]) {
  const now = new Date();
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const record = records.find((item) => item.date === key);
    return {
      day,
      status: record?.status === "Late" ? "late" : record?.status === "Present" ? "present" : "empty"
    };
  });
}
