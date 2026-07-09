"use client";

import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { AttendanceTable } from "@/components/dashboard/attendance-table";
import { AttendanceTrendChart, DepartmentPieChart } from "@/components/dashboard/charts";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Button } from "@/components/ui/button";
import { useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { Download, Plus, ScanFace } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { users, readyUsers, todayRecords } = useLiveAttendance();
  const late = todayRecords.filter((record) => record.status === "Late").length;
  const attendancePercentage = readyUsers.length > 0 ? (todayRecords.length / readyUsers.length) * 100 : 0;
  const absent = Math.max(readyUsers.length - todayRecords.length, 0);
  const stats = [
    { label: "Registered users", value: String(users.length), delta: `${readyUsers.length} ready for recognition`, tone: "teal" },
    { label: "Today's attendance", value: String(todayRecords.length), delta: `${attendancePercentage.toFixed(1)}% checked in`, tone: "indigo" },
    { label: "Late arrivals", value: String(late), delta: "Calculated from 09:15 cutoff", tone: "amber" },
    { label: "Absent users", value: String(absent), delta: "Ready users not marked today", tone: "rose" }
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-medium uppercase text-muted-foreground">Command center</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-normal md:text-4xl">Live attendance dashboard</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Monitor recognition events, attendance coverage, late arrivals, and department movement in real time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/reports">
              <Download className="h-4 w-4" />
              Export
            </Link>
          </Button>
          <Button asChild variant="accent">
            <Link href="/recognition">
              <ScanFace className="h-4 w-4" />
              Open recognition
            </Link>
          </Button>
          <Button asChild>
            <Link href="/registration">
              <Plus className="h-4 w-4" />
              Register face
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((item, index) => (
          <MetricCard
            key={item.label}
            label={item.label}
            value={item.value}
            delta={item.delta}
            tone={item.tone as "teal" | "indigo" | "amber" | "rose"}
            trend={index === 2 || index === 3 ? "down" : "up"}
          />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
        <AttendanceTrendChart />
        <DepartmentPieChart />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <AttendanceTable />
        <ActivityFeed />
      </section>
    </div>
  );
}
