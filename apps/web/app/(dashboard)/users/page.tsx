"use client";

import { MoreHorizontal, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { REQUIRED_FACE_SAMPLES, useLiveAttendance } from "@/components/providers/live-attendance-provider";

export default function UsersPage() {
  const [query, setQuery] = useState("");
  const { users, readyUsers, attendance } = useLiveAttendance();
  const adminCount = users.filter((user) => user.role === "Admin").length;
  const filtered = useMemo(() => {
    const term = query.toLowerCase();
    return users.filter((user) => [user.name, user.externalId, user.email, user.department, user.status].join(" ").toLowerCase().includes(term));
  }, [query, users]);
  const latest = attendance[0];

  return (
    <div className="space-y-6 animate-fade-up">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-medium uppercase text-muted-foreground">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-normal">User management</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Manage users, roles, departments, face enrollment progress, and account status.
          </p>
        </div>
        <Button asChild>
          <Link href="/registration">
            <UserPlus className="h-4 w-4" />
            Add user
          </Link>
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Active users</p>
            <p className="mt-2 text-3xl font-semibold">{users.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Face profiles ready</p>
            <p className="mt-2 text-3xl font-semibold">{readyUsers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Admin accounts</p>
            <p className="mt-2 text-3xl font-semibold">{adminCount}</p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Directory</CardTitle>
            <CardDescription>Role-based access, departments, and recognition readiness</CardDescription>
          </div>
          <Input value={query} onChange={(event) => setQuery(event.target.value)} className="max-w-xs" placeholder="Search users" />
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Face samples</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((user) => (
                  <tr key={user.id} className="bg-card/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{user.externalId}</td>
                    <td className="px-4 py-3">{user.department}</td>
                    <td className="px-4 py-3">
                      <Badge tone={user.role === "Admin" ? "info" : "default"}>
                        {user.role === "Admin" && <ShieldCheck className="mr-1 h-3 w-3" />}
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{user.samples}/{REQUIRED_FACE_SAMPLES}</td>
                    <td className="px-4 py-3">
                      <Badge tone={user.status === "Active" ? "success" : "warning"}>{user.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="icon" title={`Manage ${user.name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr className="bg-card/30">
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      No users yet. Add a person from face registration and capture 3 samples.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {latest ? (
            <p className="mt-4 text-xs text-muted-foreground">
              Recent attendance sample: {latest.name} matched at {latest.time} with {Math.round(latest.confidence * 100)}% confidence.
            </p>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">Recent attendance samples will appear after live recognition runs.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
