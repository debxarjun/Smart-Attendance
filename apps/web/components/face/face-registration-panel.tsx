"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Camera, CheckCircle2, Loader2, ScanLine, UserPlus, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { REQUIRED_FACE_SAMPLES, useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { createUser, getFaceEnrollmentProgress, listUsers } from "@/lib/api";
import { absoluteApiUrl } from "@/lib/utils";

type Quality = {
  accepted: boolean;
  sharpness: number;
  brightness: number;
  reason: string;
};

type RegistrationForm = {
  name: string;
  externalId: string;
  department: string;
  email: string;
};

type AppSessionUser = {
  id?: string;
  accessToken?: string;
  role?: string;
  name?: string | null;
  email?: string | null;
  externalId?: string;
  department?: string;
};

type FaceSampleResult = {
  progress: number;
  ready: boolean;
  quality: Quality;
};

export function FaceRegistrationPanel() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const apiUserIdsRef = useRef<Record<string, string>>({});
  const [streaming, setStreaming] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [samples, setSamples] = useState(0);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [form, setForm] = useState<RegistrationForm>({
    name: "",
    externalId: "",
    department: "",
    email: ""
  });
  const { data: session } = useSession();
  const sessionUser = session?.user as AppSessionUser | undefined;
  const accessToken = sessionUser?.accessToken;
  const isAdmin = sessionUser?.role === "ADMIN";
  const { captureFaceSample } = useLiveAttendance();

  useEffect(() => {
    if (!sessionUser || isAdmin) return;
    setForm({
      name: sessionUser.name ?? "",
      externalId: sessionUser.externalId ?? "",
      department: sessionUser.department ?? "",
      email: sessionUser.email ?? ""
    });
  }, [sessionUser?.id, sessionUser?.name, sessionUser?.externalId, sessionUser?.department, sessionUser?.email, isAdmin]);

  useEffect(() => {
    if (!sessionUser?.id || !accessToken || isAdmin) return;
    let cancelled = false;
    void getFaceEnrollmentProgress(accessToken, sessionUser.id)
      .then((result) => {
        if (!cancelled) setSamples(Math.min(result.progress, REQUIRED_FACE_SAMPLES));
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load your face registration progress. Please refresh and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [sessionUser?.id, accessToken, isAdmin]);

  useEffect(() => () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStreaming(true);
      }
    } catch {
      toast.error("Camera access failed. Check browser permission and try again.");
    }
  }

  function stopCamera() {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreaming(false);
  }

  async function captureSample() {
    if (!videoRef.current || !canvasRef.current) return;
    if (!form.name.trim() || !form.externalId.trim() || !form.department.trim() || !form.email.trim()) {
      toast.error("Enter name, ID, department, and email before capturing.");
      return;
    }
    if (!accessToken) {
      toast.error("Sign in to Smart Attendance before registering a face.");
      return;
    }

    setCapturing(true);
    try {
      const canvas = canvasRef.current;
      if (!videoRef.current.videoWidth || !videoRef.current.videoHeight) {
        throw new Error("Waiting for a camera frame. Please keep the camera open and try again.");
      }
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

      const apiUserId = isAdmin
        ? await ensureApiUser(form, accessToken, apiUserIdsRef.current)
        : sessionUser?.id;
      if (!apiUserId) {
        throw new Error("Your Smart Attendance profile could not be loaded. Sign in again and retry.");
      }

      const result = await uploadSample(canvas, apiUserId, accessToken);
      setQuality(result.quality);
      if (!result.quality.accepted) {
        toast.error(result.quality.reason || "This frame did not pass the face quality check.");
        return;
      }

      captureFaceSample({ ...form, apiUserId });
      setSamples(Math.min(result.progress, REQUIRED_FACE_SAMPLES));
      if (result.ready) {
        toast.success(`${form.name} is ready for live recognition.`);
      } else {
        toast.success(`Face sample ${result.progress} of ${REQUIRED_FACE_SAMPLES} saved.`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this face sample. Please try again.");
    } finally {
      setCapturing(false);
    }
  }

  const progress = Math.round((samples / REQUIRED_FACE_SAMPLES) * 100);

  return (
    <div className="grid gap-5 xl:grid-cols-[430px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Face registration</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Register a person and capture 3 high-quality samples."
                : "Your account is connected automatically. Capture 3 clear samples to enable attendance recognition."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Full name</span>
              <Input value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} placeholder="Enter full name" disabled={!isAdmin} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Student or employee ID</span>
              <Input value={form.externalId} onChange={(event) => setForm((value) => ({ ...value, externalId: event.target.value }))} placeholder="Enter ID" disabled={!isAdmin} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Department</span>
              <Input value={form.department} onChange={(event) => setForm((value) => ({ ...value, department: event.target.value }))} placeholder="Enter department" disabled={!isAdmin} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Email</span>
              <Input value={form.email} onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))} type="email" placeholder="person@institution.edu" disabled={!isAdmin} />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {!streaming ? (
              <Button onClick={startCamera}>
                <Camera className="h-4 w-4" />
                Start camera
              </Button>
            ) : (
              <Button variant="outline" onClick={stopCamera}>
                <XCircle className="h-4 w-4" />
                Stop camera
              </Button>
            )}
            <Button variant="accent" onClick={captureSample} disabled={!streaming || capturing || samples >= REQUIRED_FACE_SAMPLES}>
              {capturing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              Capture sample
            </Button>
            {isAdmin && (
              <Button
                variant="outline"
                onClick={() => {
                  setSamples(0);
                  setQuality(null);
                  setForm({ name: "", externalId: "", department: "", email: "" });
                }}
              >
                <UserPlus className="h-4 w-4" />
                New profile
              </Button>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Registration progress</span>
              <span className="font-medium">{samples}/{REQUIRED_FACE_SAMPLES}</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5">
            {Array.from({ length: REQUIRED_FACE_SAMPLES }, (_, index) => (
              <span
                key={index}
                className={`h-2 rounded-full ${index < samples ? "bg-accent" : "bg-muted"}`}
                title={`Sample ${index + 1}`}
              />
            ))}
          </div>

          {quality && (
            <div className="rounded-lg border bg-muted/30 p-4 text-sm">
              <div className="mb-3 flex items-center gap-2 font-medium">
                {quality.accepted ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-red-500" />}
                {quality.reason}
              </div>
              <div className="grid grid-cols-2 gap-3 text-muted-foreground">
                <span>Sharpness: {quality.sharpness}</span>
                <span>Brightness: {quality.brightness}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="relative min-h-[420px] bg-slate-950 md:min-h-[540px] xl:min-h-[620px]">
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline />
          {!streaming && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-300">
              Camera preview will appear here
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-[10%] top-[10%] h-[72%] rounded-lg border border-teal-300/70" />
          <div className="pointer-events-none absolute left-8 top-8 rounded-md bg-black/55 px-3 py-2 text-xs text-white">
            Quality gate: one face, sharp frame, good light
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </Card>
    </div>
  );
}

async function uploadSample(canvas: HTMLCanvasElement, userId: string, token: string): Promise<FaceSampleResult> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Could not capture a camera frame. Try again.");
  const formData = new FormData();
  formData.append("image", blob, "sample.jpg");
  const response = await fetch(`${absoluteApiUrl("/api/faces/samples")}?user_id=${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || "Face sample upload failed. Try again.");
  }
  const payload = await response.json();
  return {
    progress: Number(payload.progress ?? 0),
    ready: Boolean(payload.ready),
    quality: {
      accepted: Boolean(payload.quality?.accepted),
      sharpness: Number(payload.quality?.sharpness ?? 0),
      brightness: Number(payload.quality?.brightness ?? 0),
      reason: String(payload.quality?.reason ?? "")
    }
  };
}

async function ensureApiUser(input: RegistrationForm, token: string, cache: Record<string, string>) {
  const externalId = input.externalId.trim();
  const cacheKey = externalId.toLowerCase();
  if (cache[cacheKey]) return cache[cacheKey];

  const users = await listUsers(token, externalId);
  const existing = users.find((user) => user.externalId.trim().toLowerCase() === cacheKey);
  if (existing) {
    cache[cacheKey] = existing.id;
    return existing.id;
  }

  try {
    const created = await createUser(
      {
        name: input.name.trim(),
        email: input.email.trim(),
        externalId,
        department: input.department.trim(),
        password: temporaryEnrollmentPassword(),
        role: "USER",
        title: "Registered user"
      },
      token
    );
    cache[cacheKey] = created.id;
    return created.id;
  } catch (error) {
    const retryUsers = await listUsers(token, externalId);
    const retryMatch = retryUsers.find((user) => user.externalId.trim().toLowerCase() === cacheKey);
    if (retryMatch) {
      cache[cacheKey] = retryMatch.id;
      return retryMatch.id;
    }
    throw error;
  }
}

function temporaryEnrollmentPassword() {
  return crypto.randomUUID();
}

