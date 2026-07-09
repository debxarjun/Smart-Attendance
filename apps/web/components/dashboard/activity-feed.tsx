import { CheckCircle2, Clock3, QrCode, ShieldCheck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { relativeTime, useLiveAttendance } from "@/components/providers/live-attendance-provider";

const icons = [CheckCircle2, ShieldCheck, Clock3, QrCode];

export function ActivityFeed() {
  const { activities } = useLiveAttendance();

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Live recognition, liveness, and backup events</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {activities.slice(0, 8).map((item, index) => {
          const Icon = icons[index % icons.length];
          return (
            <div key={item.id} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">{item.action}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(item.createdAt)}</span>
                </div>
                <p className="text-sm text-muted-foreground">{item.name} - {item.meta}</p>
              </div>
            </div>
          );
        })}
        {activities.length === 0 && (
          <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
            Live activity will appear after user registration, face capture, and recognition events.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
