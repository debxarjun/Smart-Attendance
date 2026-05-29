import { RecognitionConsole } from "@/components/face/recognition-console";

export default function RecognitionPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Live camera</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Real-time face recognition</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Detect multiple faces, verify liveness, match confidence, and mark attendance once per session and day.
        </p>
      </section>
      <RecognitionConsole />
    </div>
  );
}
