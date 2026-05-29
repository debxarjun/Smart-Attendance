"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  Camera,
  Download,
  LayoutDashboard,
  ScanFace,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound
} from "lucide-react";

import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Recognition", href: "/recognition", icon: ScanFace },
  { label: "Registration", href: "/registration", icon: Camera },
  { label: "Attendance", href: "/attendance", icon: CalendarDays },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Reports", href: "/reports", icon: Download },
  { label: "Users", href: "/users", icon: UsersRound }
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r bg-background/80 px-4 py-5 backdrop-blur-xl lg:block">
        <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-semibold uppercase text-muted-foreground">Attendly</span>
            <span className="text-lg font-semibold">Smart Attendance</span>
          </span>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground",
                  active && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-5 left-4 right-4 rounded-lg border bg-card/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium">Vision engine</span>
            <Badge tone="success">Online</Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <span>Threshold</span>
            <span className="text-right text-foreground">78%</span>
            <span>Liveness</span>
            <span className="text-right text-foreground">Blink</span>
          </div>
        </div>
      </aside>

      <main className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b bg-background/78 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 md:px-6">
            <div className="flex items-center gap-2 lg:hidden">
              <ShieldCheck className="h-5 w-5" />
              <span className="font-semibold">Attendly</span>
            </div>
            <div className="relative ml-auto hidden w-full max-w-md md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search users, IDs, departments" />
            </div>
            <Button variant="outline" size="icon" title="Activity monitor">
              <Activity className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" title="Notifications">
              <Bell className="h-4 w-4" />
            </Button>
            <ThemeToggle />
            <Link href="/profile" className="flex h-10 w-10 items-center justify-center rounded-md bg-muted" title="Profile">
              <UserRound className="h-4 w-4" />
            </Link>
            <Button variant="ghost" size="icon" title="Settings">
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <div className="px-4 py-6 md:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
