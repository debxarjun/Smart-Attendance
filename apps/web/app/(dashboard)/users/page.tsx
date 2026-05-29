import { MoreHorizontal, ShieldCheck, UserPlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { records } from "@/lib/mock-data";

const users = [
  { name: "Aarav Mehta", id: "ENG-1024", email: "aarav@attendly.local", department: "Engineering", role: "User", samples: 24, status: "Active" },
  { name: "Mira Kapoor", id: "DES-441", email: "mira@attendly.local", department: "Design", role: "User", samples: 22, status: "Active" },
  { name: "Rohan Iyer", id: "OPS-090", email: "rohan@attendly.local", department: "Operations", role: "User", samples: 20, status: "Review" },
  { name: "Attendly Admin", id: "ADM-0001", email: "admin@attendly.local", department: "Operations", role: "Admin", samples: 0, status: "Active" }
];

export default function UsersPage() {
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
        <Button>
          <UserPlus className="h-4 w-4" />
          Add user
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Active users</p>
            <p className="mt-2 text-3xl font-semibold">1,248</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Face profiles ready</p>
            <p className="mt-2 text-3xl font-semibold">1,193</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Admin accounts</p>
            <p className="mt-2 text-3xl font-semibold">6</p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Directory</CardTitle>
            <CardDescription>Role-based access, departments, and recognition readiness</CardDescription>
          </div>
          <Input className="max-w-xs" placeholder="Search users" />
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
                {users.map((user) => (
                  <tr key={user.id} className="bg-card/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{user.id}</td>
                    <td className="px-4 py-3">{user.department}</td>
                    <td className="px-4 py-3">
                      <Badge tone={user.role === "Admin" ? "info" : "default"}>
                        {user.role === "Admin" && <ShieldCheck className="mr-1 h-3 w-3" />}
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{user.samples}/20+</td>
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
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Recent attendance sample: {records[0].name} matched at {records[0].time} with {Math.round(records[0].confidence * 100)}% confidence.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
