import { Calendar, FileSpreadsheet, FileText, Mail, MessageSquareText } from "lucide-react";

import { AttendanceTable } from "@/components/dashboard/attendance-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ReportsPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Exports</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Professional reports</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Generate PDF, Excel, and CSV attendance reports with institution branding and summary metrics.
        </p>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Report builder</CardTitle>
            <CardDescription>Choose a range, audience, department, and delivery channel</CardDescription>
          </div>
          <Badge tone="success">Ready</Badge>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="space-y-2 text-sm font-medium">
            <span>Date range</span>
            <Input defaultValue="2026-05-01 to 2026-05-29" />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Department</span>
            <select className="focus-ring h-10 w-full rounded-md border bg-background/70 px-3 text-sm">
              <option>All departments</option>
              <option>Engineering</option>
              <option>Design</option>
              <option>Operations</option>
              <option>Sales</option>
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Institution logo</span>
            <Input type="file" />
          </label>
          <div className="flex items-end gap-2">
            <Button variant="outline" title="Export PDF">
              <FileText className="h-4 w-4" />
              PDF
            </Button>
            <Button variant="outline" title="Export Excel">
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <Calendar className="mb-4 h-5 w-5 text-teal-500" />
            <h2 className="font-semibold">Scheduled reports</h2>
            <p className="mt-2 text-sm text-muted-foreground">Daily, weekly, and monthly summaries for administrators.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <Mail className="mb-4 h-5 w-5 text-indigo-500" />
            <h2 className="font-semibold">Email delivery</h2>
            <p className="mt-2 text-sm text-muted-foreground">Send branded PDFs to department heads and operations teams.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <MessageSquareText className="mb-4 h-5 w-5 text-amber-500" />
            <h2 className="font-semibold">SMS notifications</h2>
            <p className="mt-2 text-sm text-muted-foreground">Trigger absence and late-arrival alerts through SMS integrations.</p>
          </CardContent>
        </Card>
      </section>

      <AttendanceTable />
    </div>
  );
}
