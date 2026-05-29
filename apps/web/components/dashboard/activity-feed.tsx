import { CheckCircle2, Clock3, QrCode, ShieldCheck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { activity } from "@/lib/mock-data";

const icons = [CheckCircle2, ShieldCheck, Clock3, QrCode];

export function ActivityFeed() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Live recognition, liveness, and backup events</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {activity.map((item, index) => {
          const Icon = icons[index % icons.length];
          return (
            <div key={`${item.name}-${item.time}`} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">{item.action}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.time}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {item.name} · {item.meta}
                </p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
