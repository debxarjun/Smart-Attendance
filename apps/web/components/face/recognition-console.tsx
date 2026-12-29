"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Camera, CameraOff, CheckCircle2, Frown, Meh, Pause, Play, ScanFace, ShieldAlert, Smile } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { absoluteApiUrl, isApiConfigured } from "@/lib/utils";

type Detection = {
  name: string;
  id: string;
  department: string;
  matchScore: number;
  emotion: Emotion;
  emotionConfidence: number;
  liveness: boolean;
  blinkCount: number;
  marked: boolean;
  duplicate: boolean;
  message: string;
};

type Emotion = "Happy" | "Neutral" | "Sad" | "Unclear";
type RecognitionOutcome = { detection: Detection | null; message: string };

const emotionMeta = {
  Happy: {
    icon: Smile,
    badgeTone: "success" as const,
    panel: "border-emerald-400/40 bg-emerald-500/12 text-emerald-50"
  },
  Neutral: {
    icon: Meh,
    badgeTone: "info" as const,
    panel: "border-indigo-400/40 bg-indigo-500/12 text-indigo-50"
  },
  Sad: {
    icon: Frown,
    badgeTone: "warning" as const,
    panel: "border-amber-400/40 bg-amber-500/12 text-amber-50"
  },
  Unclear: {
    icon: Meh,
    badgeTone: "default" as const,
    panel: "border-slate-400/40 bg-slate-500/12 text-slate-50"
  }
};

export function RecognitionConsole() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionId = useRef(crypto.randomUUID());
  const [streaming, setStreaming] = useState(false);
  const [running, setRunning] = useState(false);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [statusMessage, setStatusMessage] = useState("Start the camera, then run recognition.");
  const [sessionExpired, setSessionExpired] = useState(false);
  const recognizingRef = useRef(false);
  const { data: session } = useSession();
  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  useEffect(() => () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startCamera() {
    try {
      sessionId.current = crypto.randomUUID();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640, max: 640 }, height: { ideal: 480, max: 480 }, facingMode: "user" },
        audio: false
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStreaming(true);
        setStatusMessage("Camera is ready. Run recognition to check for an enrolled face.");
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
    setRunning(false);
    setDetection(null);
    setStatusMessage("Camera stopped.");
  }

  const recognize = useCallback(async () => {
    if (recognizingRef.current || !videoRef.current || !canvasRef.current) return;
    if (!isApiConfigured() || !accessToken) {
      setRunning(false);
      setStatusMessage("Sign in to Smart Attendance to start face recognition.");
      return;
    }

    recognizingRef.current = true;
    try {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!video.videoWidth || !video.videoHeight) {
        setStatusMessage("Waiting for the camera image...");
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);

      const outcome = await recognizeWithApi(canvas, accessToken, sessionId.current);
      if (!outcome.detection) {
        setDetection(null);
        setStatusMessage(outcome.message || "No enrolled face matched this frame. Check enrollment, lighting, and camera position.");
        return;
      }

      const result = outcome.detection;
      setDetection(result);
      setStatusMessage(result.message);
      if (result.marked) {
        window.dispatchEvent(new Event("attendly:attendance-updated"));
        toast.success(`${result.name} marked present`);
      } else if (result.duplicate) {
        toast.info("Attendance was already recorded today.");
      }
    } catch (error) {
      setRunning(false);
      const status = error && typeof error === "object" && "status" in error ? Number(error.status) : undefined;
      if (status === 401) {
        setSessionExpired(true);
        setStatusMessage("Your attendance API session expired. Sign in again to continue recognition.");
        toast.error("Your session expired. Sign in again to continue.");
      } else {
        setStatusMessage("The attendance API could not process this frame. Check API health and try again.");
        toast.error("Recognition request failed. Check the API connection.");
      }
    } finally {
      recognizingRef.current = false;
    }
  }, [accessToken]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      void recognize();
    }, 600);
    return () => window.clearInterval(timer);
  }, [running, recognize]);

  return (
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.7fr)_430px]">
      <Card className="overflow-hidden">
        <div className="relative min-h-[430px] bg-slate-950 md:min-h-[560px] xl:min-h-[640px]">
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline />
          {!streaming && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-300">
              Start camera to open the recognition stream
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-[10%] top-[10%] h-[72%] rounded-lg border-2 border-teal-300 shadow-glow" />
          <div className="pointer-events-none absolute inset-x-[18%] top-[18%] h-[54%] rounded-lg border border-white/35" />
          <div className="pointer-events-none absolute inset-x-10 top-1/2 h-px bg-teal-300/80 shadow-[0_0_18px_rgba(45,212,191,0.9)]" />
          <div className="absolute left-5 top-5 flex flex-wrap gap-2">
            <Badge tone={running ? "success" : "default"}>{running ? "Scanning" : "Standby"}</Badge>
            <Badge tone="info">Face matching</Badge>
            <Badge tone="warning">Live blink check</Badge>
          </div>
          {detection && <EmotionOverlay detection={detection} />}
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recognition console</CardTitle>
              <CardDescription>One attendance record per person per day, after face match and a live blink</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {!streaming ? (
                <Button onClick={startCamera}>
                  <Camera className="h-4 w-4" />
                  Start camera
                </Button>
              ) : (
                <Button variant="outline" onClick={stopCamera}>
                  <CameraOff className="h-4 w-4" />
                  Stop camera
                </Button>
              )}
              <Button
                variant={running ? "secondary" : "accent"}
                onClick={() => setRunning((value) => !value)}
                disabled={!streaming || !accessToken || !isApiConfigured()}
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Pause" : "Run recognition"}
              </Button>
            </div>

            {(!isApiConfigured() || !accessToken) && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm" role="status">
                {!isApiConfigured()
                  ? "The recognition service is not ready yet. Please try again in a moment."
                  : "Sign in to Smart Attendance to use face recognition."}{" "}
                {!accessToken && <Link className="font-semibold underline underline-offset-4" href="/login">Sign in</Link>}
              </div>
            )}
            {sessionExpired && (
              <div className="flex flex-col gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between" role="alert">
                <span>Your attendance API session expired. Sign in again to continue recognition and reload saved records.</span>
                <Button size="sm" onClick={() => void signOut({ redirectTo: "/login?reason=attendance-session-expired" })}>
                  Sign in again
                </Button>
              </div>
            )}
            <p className="text-sm text-muted-foreground" aria-live="polite">{statusMessage}</p>

            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <ScanFace className="h-4 w-4" />
                Current detection
              </div>
              {detection ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{detection.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {detection.id} - {detection.department}
                      </p>
                    </div>
                    <Badge tone={!detection.liveness || detection.duplicate ? "warning" : "success"}>
                      {!detection.liveness ? "Verifying" : detection.duplicate ? "Duplicate" : "Marked"}
                    </Badge>
                  </div>
                  <div className="grid gap-3 text-sm sm:grid-cols-3">
                    <span className="rounded-md bg-background/70 p-3">Match score {Math.round(detection.matchScore * 100)}%</span>
                    <span className="rounded-md bg-background/70 p-3">
                      Blink {detection.blinkCount}/1 · {detection.liveness ? "Passed" : "Needed"}
                    </span>
                    <span className="rounded-md bg-background/70 p-3">
                      Expression {detection.emotion} {Math.round(detection.emotionConfidence * 100)}%
                    </span>
                  </div>
                  <EmotionSummary detection={detection} />
                  <p className="text-sm text-muted-foreground">{detection.message}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">No face match has been returned yet. Register 3 clear samples first, then return here to scan.</p>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/registration">Register your face</Link>
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-3 p-5 text-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Duplicate prevention uses a daily unique attendance key.
            </div>
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              Blink check looks for a live eye-close/open movement before marking attendance. It helps reject a still photo, but is not a guarantee against every spoof.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EmotionOverlay({ detection }: { detection: Detection }) {
  const meta = emotionMeta[detection.emotion];
  const Icon = meta.icon;

  return (
    <div className={`absolute bottom-5 left-5 rounded-lg border px-4 py-3 backdrop-blur-md ${meta.panel}`}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-white/15">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs uppercase text-white/65">Facial expression estimate</p>
          <p className="text-lg font-semibold">
            {detection.emotion} - {Math.round(detection.emotionConfidence * 100)}%
          </p>
        </div>
      </div>
    </div>
  );
}

function EmotionSummary({ detection }: { detection: Detection }) {
  const meta = emotionMeta[detection.emotion];
  const Icon = meta.icon;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
      <span className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        Facial expression estimate
      </span>
      <Badge tone={meta.badgeTone}>
        {detection.emotion} - {Math.round(detection.emotionConfidence * 100)}%
      </Badge>
    </div>
  );
}

function toEmotion(value: unknown): Emotion {
  return value === "Happy" || value === "Neutral" || value === "Sad" || value === "Unclear" ? value : "Unclear";
}

async function recognizeWithApi(canvas: HTMLCanvasElement, token: string, sessionId: string): Promise<RecognitionOutcome> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) return { detection: null, message: "Could not prepare a camera frame. Restart the camera and try again." };
  const formData = new FormData();
  formData.append("image", blob, "frame.jpg");
  const response = await fetch(`${absoluteApiUrl("/api/recognition/identify")}?session_id=${sessionId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });
  if (!response.ok) {
    const error = new Error(`Recognition API returned ${response.status}`) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  const payload = await response.json();
  const result = payload.detections?.[0];
  if (!result?.name) {
    const engineMessage = payload.engine === "opencv-fallback"
      ? "Face matching is unavailable on the API server. The server needs its face-recognition model installed and redeployed."
      : "No registered face matched this frame. Check that three clear samples are registered, then improve lighting and face the camera directly.";
    return { detection: null, message: String(result?.message ?? engineMessage) };
  }
  return { detection: {
    name: String(result.name),
    id: String(result.external_id ?? ""),
    department: String(result.department ?? ""),
    matchScore: Number(result.confidence),
    emotion: toEmotion(result.emotion),
    emotionConfidence: Number(result.emotion_confidence ?? 0),
    liveness: Boolean(result.liveness_pass),
    blinkCount: Number(result.blink_count ?? 0),
    marked: Boolean(result.marked),
    duplicate: Boolean(result.duplicate),
    message: String(result.message ?? "")
  }, message: String(result.message ?? "") };
}


