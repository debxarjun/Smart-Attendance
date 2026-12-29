"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, ShieldCheck, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { signupWithPassword } from "@/lib/api";
import { isApiConfigured } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reason") === "attendance-session-expired") {
      setError("Your attendance session expired. Sign in again to load saved attendance records.");
    }
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isApiConfigured()) return;
    setLoading(true);
    setError("");
    const formData = new FormData(event.currentTarget);

    try {
      const email = String(formData.get("email") ?? "");
      const password = String(formData.get("password") ?? "");
      if (creatingAccount) {
        await signupWithPassword({
          name: String(formData.get("name") ?? "").trim(),
          externalId: String(formData.get("externalId") ?? "").trim(),
          department: String(formData.get("department") ?? "").trim(),
          email,
          password
        });
      }
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false
      });
      if (result?.error) {
        setError(
          creatingAccount
            ? "Your account was created, but sign-in did not finish. Sign in with the email and password you just entered."
            : "Sign-in failed. Check your email and password, then try again."
        );
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "";
      if (message.includes("Email or ID already exists")) {
        setError("An account with this email or ID already exists. Sign in with that account instead.");
      } else {
        setError("Could not reach Smart Attendance. Please try again in a moment.");
      }
    } finally {
      setLoading(false);
    }
  }

  const apiConfigured = isApiConfigured();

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
            <CardContent className="space-y-4 p-6">
              {!apiConfigured && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100" role="status">
                  <p className="font-semibold">Smart Attendance is starting</p>
                  <p className="mt-1">The recognition service is not ready yet. Please refresh this page in a moment.</p>
                </div>
              )}
              {error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive" role="alert">
                  {error}
                </div>
              )}
              <form onSubmit={onSubmit} className="space-y-4">
                {creatingAccount && (
                  <>
                    <label className="block space-y-2 text-sm font-medium">
                      <span>Full name</span>
                      <Input name="name" placeholder="Your name" required autoComplete="name" />
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block space-y-2 text-sm font-medium">
                        <span>Student or employee ID</span>
                        <Input name="externalId" placeholder="e.g. STU-2048" required />
                      </label>
                      <label className="block space-y-2 text-sm font-medium">
                        <span>Department</span>
                        <Input name="department" placeholder="e.g. Computer Science" required />
                      </label>
                    </div>
                  </>
                )}
                <label className="block space-y-2 text-sm font-medium">
                  <span>Email</span>
                  <Input name="email" type="email" placeholder="you@institution.edu" required autoComplete="email" />
                </label>
                <label className="block space-y-2 text-sm font-medium">
                  <span>Password</span>
                  <Input name="password" type="password" placeholder={creatingAccount ? "At least 8 characters" : "Enter your password"} required minLength={creatingAccount ? 8 : undefined} autoComplete={creatingAccount ? "new-password" : "current-password"} />
                </label>
                <Button className="w-full" type="submit" disabled={loading || !apiConfigured}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : creatingAccount ? <UserPlus className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                  {loading ? "Connecting..." : creatingAccount ? "Create account and continue" : "Sign in"}
                </Button>
              </form>
              <p className="text-center text-sm text-muted-foreground">
                {creatingAccount ? "Already have an account?" : "New to Smart Attendance?"}{" "}
                <button
                  type="button"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    setCreatingAccount((value) => !value);
                    setError("");
                  }}
                >
                  {creatingAccount ? "Sign in" : "Create your account"}
                </button>
              </p>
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


