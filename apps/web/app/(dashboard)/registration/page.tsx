import { FaceRegistrationPanel } from "@/components/face/face-registration-panel";

export default function RegistrationPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <section>
        <p className="text-sm font-medium uppercase text-muted-foreground">Enrollment</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-normal">Register a face profile</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Add a person, validate camera quality, capture multiple samples, and store embeddings for recognition.
        </p>
      </section>
      <FaceRegistrationPanel />
    </div>
  );
}
