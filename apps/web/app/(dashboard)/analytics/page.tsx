import { AttendanceTrendChart, DepartmentPieChart, HeatmapPanel, WeeklyBarChart } from "@/components/dashboard/charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const insights = [
  "Engineering check-ins are strongest between 08:45 and 09:05.",
  "Operations has a repeat late-arrival cluster on Fridays.",
  "Design attendance improves by 6.4% when QR backup is enabled.",
  "Camera B has lower confidence variance after lighting calibration."
];

export default function AnalyticsPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Analytics</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Attendance intelligence</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Daily, weekly, and monthly attendance trends with AI-ready operational insights.
        </p>
      </section>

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
