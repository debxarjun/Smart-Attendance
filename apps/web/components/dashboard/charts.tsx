"use client";

import { Fragment } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLiveAttendance, type LiveAttendanceRecord } from "@/components/providers/live-attendance-provider";

const axisStyle = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const colors = ["#14b8a6", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

export function AttendanceTrendChart() {
  const { attendance } = useLiveAttendance();
  const attendanceTrend = buildTrend(attendance);

  return (
    <Card className="h-[360px]">
      <CardHeader>
        <div>
          <CardTitle>Attendance trend</CardTitle>
          <CardDescription>Daily present, late, and absent movement</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="h-[285px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={attendanceTrend}>
            <defs>
              <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.34} />
                <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
            <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={36} />
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--card))",
                color: "hsl(var(--foreground))"
              }}
            />
            <Area type="monotone" dataKey="present" stroke="#14b8a6" fill="url(#presentFill)" strokeWidth={2} />
            <Line type="monotone" dataKey="late" stroke="#f59e0b" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="absent" stroke="#ef4444" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function DepartmentPieChart() {
  const { attendance, users } = useLiveAttendance();
  const departmentMix = buildDepartmentMix(attendance, users.map((user) => user.department));

  return (
    <Card className="h-[360px]">
      <CardHeader>
        <div>
          <CardTitle>Department mix</CardTitle>
          <CardDescription>Recognized check-ins by department</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid h-[285px] grid-cols-1 gap-4 md:grid-cols-[1fr_0.9fr]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={departmentMix} innerRadius={58} outerRadius={92} paddingAngle={4} dataKey="value">
              {departmentMix.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--card))",
                color: "hsl(var(--foreground))"
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="flex flex-col justify-center gap-3">
          {departmentMix.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                {item.name}
              </span>
              <span className="font-medium">{item.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function WeeklyBarChart() {
  const { attendance } = useLiveAttendance();
  const attendanceTrend = buildTrend(attendance);

  return (
    <Card className="h-[340px]">
      <CardHeader>
        <div>
          <CardTitle>Weekly report</CardTitle>
          <CardDescription>Present and late arrivals grouped by day</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="h-[265px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={attendanceTrend.slice(-5)}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
            <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={36} />
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--card))",
                color: "hsl(var(--foreground))"
              }}
            />
            <Bar dataKey="present" fill="#14b8a6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="late" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function HeatmapPanel() {
  const { attendance } = useLiveAttendance();
  const heatmap = buildHeatmap(attendance);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Attendance heatmap</CardTitle>
          <CardDescription>Classroom-wise density across dayparts</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[80px_repeat(3,minmax(72px,1fr))] gap-2 text-sm">
          <span />
          {["Morning", "Noon", "Evening"].map((label) => (
            <span key={label} className="text-center text-xs text-muted-foreground">
              {label}
            </span>
          ))}
          {heatmap.map((row) => (
            <Fragment key={row.day}>
              <span key={`${row.day}-label`} className="flex items-center text-muted-foreground">
                {row.day}
              </span>
              {(["morning", "noon", "evening"] as const).map((slot) => (
                <span
                  key={`${row.day}-${slot}`}
                  className="flex h-11 items-center justify-center rounded-md text-xs font-medium text-teal-950"
                  style={{ background: `rgba(20, 184, 166, ${row[slot] / 120})` }}
                >
                  {row[slot]}%
                </span>
              ))}
            </Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function buildTrend(records: LiveAttendanceRecord[]) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const dayRecords = records.filter((record) => record.date === key);
    return {
      label: date.toLocaleDateString(undefined, { month: "short", day: "2-digit" }),
      present: dayRecords.filter((record) => record.status === "Present").length,
      late: dayRecords.filter((record) => record.status === "Late").length,
      absent: 0
    };
  });
}

function buildDepartmentMix(records: LiveAttendanceRecord[], departments: string[]) {
  const names = Array.from(new Set([...departments, ...records.map((record) => record.department)])).filter(Boolean);
  if (names.length === 0) {
    return [{ name: "No live data", value: 1, color: "#94a3b8" }];
  }
  return names.map((name, index) => ({
    name,
    value: records.filter((record) => record.department === name).length,
    color: colors[index % colors.length]
  }));
}

function buildHeatmap(records: LiveAttendanceRecord[]) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return days.map((day) => {
    const dayRecords = records.filter((record) => new Date(record.date).toLocaleDateString(undefined, { weekday: "short" }) === day);
    const total = Math.max(dayRecords.length, 1);
    return {
      day,
      morning: Math.round((dayRecords.filter((record) => Number(record.time.slice(0, 2)) < 12).length / total) * 100),
      noon: Math.round((dayRecords.filter((record) => Number(record.time.slice(0, 2)) >= 12 && Number(record.time.slice(0, 2)) < 17).length / total) * 100),
      evening: Math.round((dayRecords.filter((record) => Number(record.time.slice(0, 2)) >= 17).length / total) * 100)
    };
  });
}
