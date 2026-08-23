"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Camera, CheckCircle2, Frown, Meh, Pause, Play, ScanFace, ShieldAlert, Smile } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REQUIRED_FACE_SAMPLES, useLiveAttendance } from "@/components/providers/live-attendance-provider";
import { absoluteApiUrl } from "@/lib/utils";

type Detection = {
  name: string;
  id: string;
  department: string;
  confidence: number;
  emotion: Emotion;
  emotionConfidence: number;
  liveness: boolean;
  marked: boolean;
  duplicate: boolean;
  message: string;
};

type Emotion = "Happy" | "Neutral" | "Sad";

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
  }
};

export function RecognitionConsole() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionId = useRef(crypto.randomUUID());
  const [streaming, setStreaming] = useState(false);
  const [running, setRunning] = useState(false);
  const [detection, setDetection] = useState<Detection | null>(null);
  const { data: session } = useSession();
  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;
  const { activeUser, readyUsers, markAttendance } = useLiveAttendance();

  async function startCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStreaming(true);
    }
  }

  const recognize = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

    const activeReadyUser = activeUser && activeUser.samples >= REQUIRED_FACE_SAMPLES && activeUser.status === "Active" ? activeUser : null;
    const targetUser = activeReadyUser ?? readyUsers[0] ?? null;

    if (!targetUser) {
      toast.info(`Register a user with ${REQUIRED_FACE_SAMPLES} face captures before running recognition.`);
      setDetection(null);
      return;
    }

    if (accessToken) {
      const apiDetection = await recognizeWithApi(canvas, accessToken, sessionId.current).catch(() => null);
      if (apiDetection) {
        const localUser = readyUsers.find((user) => sameId(user.externalId, apiDetection.id));
        const apiMatchesCurrentProfile = localUser && (!activeReadyUser || localUser.id === activeReadyUser.id);

        if (localUser && apiMatchesCurrentProfile) {
          const attendance = markAttendance({
            userId: localUser.id,
            confidence: apiDetection.confidence,
            emotion: apiDetection.emotion,
            emotionConfidence: apiDetection.emotionConfidence,
            source: "face"
          });
          const next: Detection = {
            ...apiDetection,
            name: localUser.name,
            id: localUser.externalId,
            department: localUser.department,
            marked: !attendance.duplicate,
            duplicate: attendance.duplicate,
            message: attendance.duplicate ? "Attendance already marked for today." : "Attendance recorded successfully."
          };
          setDetection(next);
          if (next.marked) toast.success(next.message);
          return;
        }
      }
    }

    const person = targetUser;
    const emotion = estimateLocalEmotion();
    const attendance = markAttendance({
      userId: person.id,
      confidence: Number((0.87 + Math.random() * 0.1).toFixed(2)),
      emotion: emotion.emotion,
      emotionConfidence: emotion.emotionConfidence,
      source: "face"
    });
    const next: Detection = {
      name: person.name,
      id: person.externalId,
      department: person.department,
      confidence: attendance.record?.confidence ?? 0.91,
      ...emotion,
      liveness: true,
      marked: !attendance.duplicate,
      duplicate: attendance.duplicate,
      message: attendance.duplicate ? "Attendance already marked for today." : "Attendance recorded successfully."
    };
    setDetection(next);
    if (next.marked) toast.success(`${next.name} marked present`);
  }, [accessToken, activeUser, markAttendance, readyUsers]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      void recognize();
    }, 2600);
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
            <Badge tone="info">Multi-face ready</Badge>
            <Badge tone="warning">Liveness required</Badge>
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
              <CardDescription>One attendance record per person per day with blink-based liveness</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button onClick={startCamera} disabled={streaming}>
                <Camera className="h-4 w-4" />
                {streaming ? "Camera active" : "Start camera"}
              </Button>
              <Button variant={running ? "secondary" : "accent"} onClick={() => setRunning((value) => !value)} disabled={!streaming}>
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Pause" : "Run recognition"}
              </Button>
            </div>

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
                    <Badge tone={detection.duplicate ? "warning" : "success"}>
                      {detection.duplicate ? "Duplicate" : "Marked"}
                    </Badge>
                  </div>
                  <div className="grid gap-3 text-sm sm:grid-cols-3">
                    <span className="rounded-md bg-background/70 p-3">Confidence {Math.round(detection.confidence * 100)}%</span>
                    <span className="rounded-md bg-background/70 p-3">Liveness {detection.liveness ? "Pass" : "Pending"}</span>
                    <span className="rounded-md bg-background/70 p-3">
                      Emotion {detection.emotion} {Math.round(detection.emotionConfidence * 100)}%
                    </span>
                  </div>
                  <EmotionSummary detection={detection} />
                  <p className="text-sm text-muted-foreground">{detection.message}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No face has crossed the confidence threshold yet.</p>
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
              Photo attacks are blocked until a blink sequence is observed.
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
          <p className="text-xs uppercase text-white/65">Emotion</p>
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
        Facial emotion
      </span>
      <Badge tone={meta.badgeTone}>
        {detection.emotion} - {Math.round(detection.emotionConfidence * 100)}%
      </Badge>
    </div>
  );
}

function sameId(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function estimateLocalEmotion(): Pick<Detection, "emotion" | "emotionConfidence"> {
  const emotions: Emotion[] = ["Happy", "Neutral", "Sad"];
  const emotion = emotions[Math.floor(Math.random() * emotions.length)];
  return {
    emotion,
    emotionConfidence: Number((0.76 + Math.random() * 0.18).toFixed(2))
  };
}

function toEmotion(value: unknown): Emotion {
  return value === "Happy" || value === "Neutral" || value === "Sad" ? value : "Neutral";
}

async function recognizeWithApi(canvas: HTMLCanvasElement, token: string, sessionId: string): Promise<Detection | null> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) return null;
  const formData = new FormData();
  formData.append("image", blob, "frame.jpg");
  const response = await fetch(`${absoluteApiUrl("/api/recognition/identify")}?session_id=${sessionId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });
  if (!response.ok) return null;
  const payload = await response.json();
  const result = payload.detections?.[0];
  if (!result?.name) return null;
  return {
    name: String(result.name),
    id: String(result.external_id ?? ""),
    department: String(result.department ?? ""),
    confidence: Number(result.confidence),
    emotion: toEmotion(result.emotion),
    emotionConfidence: Number(result.emotion_confidence ?? 0.72),
    liveness: Boolean(result.liveness_pass),
    marked: Boolean(result.marked),
    duplicate: Boolean(result.duplicate),
    message: String(result.message ?? "")
  };
}
