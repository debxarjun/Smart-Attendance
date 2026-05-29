import { CalendarDays, Mail, Phone, UserRound } from "lucide-react";

import { AttendanceTrendChart } from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { userCalendar } from "@/lib/mock-data";

const tone: Record<string, string> = {
  present: "bg-teal-500",
  late: "bg-amber-500",
  absent: "bg-red-500"
};

export default function ProfilePage() {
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
            <div className="mb-6 flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary text-xl font-semibold text-primary-foreground">
                AM
              </span>
              <div>
                <h2 className="text-xl font-semibold">Aarav Mehta</h2>
                <p className="text-sm text-muted-foreground">ENG-1024 · Engineering</p>
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-3 text-muted-foreground">
                <UserRound className="h-4 w-4" />
                Senior Software Engineer
              </p>
              <p className="flex items-center gap-3 text-muted-foreground">
                <Mail className="h-4 w-4" />
                aarav@attendly.local
              </p>
              <p className="flex items-center gap-3 text-muted-foreground">
                <Phone className="h-4 w-4" />
                +91 90000 01024
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">Attendance</p>
                <p className="mt-1 text-2xl font-semibold">94.2%</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">Late days</p>
                <p className="mt-1 text-2xl font-semibold">3</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <AttendanceTrendChart />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Monthly calendar</CardTitle>
            <CardDescription>Presence status for May 2026</CardDescription>
          </div>
          <Badge tone="info">
            <CalendarDays className="mr-1 h-3.5 w-3.5" />
            31 days
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {userCalendar.map((day) => (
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
