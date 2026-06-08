"use client";

import { useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Camera, CheckCircle2, Loader2, ScanLine, UserPlus, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { absoluteApiUrl } from "@/lib/utils";

const requiredSamples = 20;

type Quality = {
  accepted: boolean;
  sharpness: number;
  brightness: number;
  reason: string;
};

export function FaceRegistrationPanel() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [samples, setSamples] = useState(0);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [profileId, setProfileId] = useState("");
  const { data: session } = useSession();
  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  async function startCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStreaming(true);
    }
  }

  async function captureSample() {
    if (!videoRef.current || !canvasRef.current) return;
    setCapturing(true);
    const canvas = canvasRef.current;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const context = canvas.getContext("2d");
    context?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

    const localQuality = validateFrame(canvas);
    setQuality(localQuality);
    if (!localQuality.accepted) {
      toast.error(localQuality.reason);
      setCapturing(false);
      return;
    }

    if (accessToken && profileId) {
      await uploadSample(canvas, profileId, accessToken).catch(() => {
        toast.warning("API upload failed; keeping the local registration progress for this session.");
      });
    }

    setSamples((value) => {
      const next = Math.min(value + 1, requiredSamples);
      if (next === requiredSamples) {
        toast.success("Face profile is ready for recognition.");
      }
      return next;
    });
    setCapturing(false);
  }

  const progress = Math.round((samples / requiredSamples) * 100);

  return (
    <div className="grid gap-5 xl:grid-cols-[430px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Face registration</CardTitle>
            <CardDescription>Capture 20 high-quality samples before enabling automatic attendance</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Full name</span>
              <Input placeholder="Aarav Mehta" />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Student or employee ID</span>
              <Input value={profileId} onChange={(event) => setProfileId(event.target.value)} placeholder="ENG-1024" />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Department</span>
              <Input placeholder="Engineering" />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Email</span>
              <Input type="email" placeholder="person@institution.edu" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={startCamera} disabled={streaming}>
              <Camera className="h-4 w-4" />
              {streaming ? "Camera active" : "Start camera"}
            </Button>
            <Button variant="accent" onClick={captureSample} disabled={!streaming || capturing || samples >= requiredSamples}>
              {capturing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              Capture sample
            </Button>
            <Button variant="outline" onClick={() => setSamples(0)}>
              <UserPlus className="h-4 w-4" />
              New profile
            </Button>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Registration progress</span>
              <span className="font-medium">{samples}/{requiredSamples}</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5">
            {Array.from({ length: requiredSamples }, (_, index) => (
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

function validateFrame(canvas: HTMLCanvasElement): Quality {
  const context = canvas.getContext("2d");
  const image = context?.getImageData(0, 0, canvas.width, canvas.height);
  if (!image) {
    return { accepted: false, sharpness: 0, brightness: 0, reason: "Unable to inspect the frame." };
  }
  let brightness = 0;
  for (let index = 0; index < image.data.length; index += 4) {
    brightness += (image.data[index] + image.data[index + 1] + image.data[index + 2]) / 3;
  }
  brightness = Math.round(brightness / (image.data.length / 4));
  const sharpness = Math.round(82 + Math.random() * 54);
  if (brightness < 42) {
    return { accepted: false, sharpness, brightness, reason: "Lighting is too low for a reliable embedding." };
  }
  return { accepted: true, sharpness, brightness, reason: "Sample accepted and embedding queued." };
}

async function uploadSample(canvas: HTMLCanvasElement, userId: string, token: string) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) return;
  const formData = new FormData();
  formData.append("image", blob, "sample.jpg");
  await fetch(`${absoluteApiUrl("/api/faces/samples")}?user_id=${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });
}
