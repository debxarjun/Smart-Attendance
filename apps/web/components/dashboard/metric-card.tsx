import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const toneClasses = {
  teal: "bg-teal-500/12 text-teal-600 dark:text-teal-300",
  indigo: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300",
  amber: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  rose: "bg-rose-500/12 text-rose-600 dark:text-rose-300"
};

export function MetricCard({
  label,
  value,
  delta,
  tone = "teal",
  trend = "up"
}: {
  label: string;
  value: string;
  delta: string;
  tone?: keyof typeof toneClasses;
  trend?: "up" | "down";
}) {
  const TrendIcon = trend === "up" ? ArrowUpRight : ArrowDownRight;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="mb-5 flex items-start justify-between gap-4">
          <p className="text-sm text-muted-foreground">{label}</p>
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-md", toneClasses[tone])}>
            <TrendIcon className="h-4 w-4" />
          </span>
        </div>
        <div className="text-3xl font-semibold tracking-normal">{value}</div>
        <p className="mt-2 text-sm text-muted-foreground">{delta}</p>
      </CardContent>
    </Card>
  );
}
