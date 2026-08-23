"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { Camera, Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      callbackUrl: "/dashboard"
    });
    setLoading(false);
  }

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_0.95fr]">
      <section className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm uppercase text-muted-foreground">Attendly</p>
              <h1 className="text-2xl font-semibold">Sign in to attendance ops</h1>
            </div>
          </div>

          <Card>
            <CardContent className="p-6">
              <form onSubmit={onSubmit} className="space-y-4">
                <label className="block space-y-2 text-sm font-medium">
                  <span>Email</span>
                  <Input name="email" type="email" placeholder="you@institution.edu" required />
                </label>
                <label className="block space-y-2 text-sm font-medium">
                  <span>Password</span>
                  <Input name="password" type="password" placeholder="Enter your password" required />
                </label>
                <Button className="w-full" type="submit" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  Continue
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>
      <section className="relative hidden overflow-hidden border-l bg-primary text-primary-foreground lg:block">
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(20,184,166,0.32),transparent_45%),radial-gradient(circle_at_80%_20%,rgba(245,158,11,0.28),transparent_26rem)]" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <div className="flex items-center gap-2 text-sm text-primary-foreground/70">
            <Camera className="h-4 w-4" />
            Real-time liveness and recognition
          </div>
          <div className="max-w-xl">
            <p className="mb-5 text-5xl font-semibold leading-tight">Attendance that records itself when people arrive.</p>
            <p className="text-lg text-primary-foreground/72">
              Register trusted face embeddings once, then let cameras, confidence thresholds, and duplicate protection do the work.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
