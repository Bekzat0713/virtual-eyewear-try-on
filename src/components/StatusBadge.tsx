import type { ModelStatus } from "../hooks/useFaceLandmarker";
import type { CameraStatus } from "../hooks/useCamera";

const DOT: Record<string, string> = {
  loading: "bg-amber-400 animate-pulse",
  requesting: "bg-amber-400 animate-pulse",
  ready: "bg-emerald-400",
  streaming: "bg-emerald-400",
  idle: "bg-white/30",
  error: "bg-rose-500",
};

function Badge({ label, state, text }: { label: string; state: string; text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white/[0.04] px-3 py-1.5 ring-1 ring-white/10">
      <span className={`h-2 w-2 rounded-full ${DOT[state] ?? "bg-white/30"}`} />
      <span className="text-xs text-white/50">{label}</span>
      <span className="text-xs font-medium text-white/80">{text}</span>
    </div>
  );
}

const MODEL_TEXT: Record<ModelStatus, string> = {
  loading: "Loading…",
  ready: "Ready",
  error: "Error",
};

const CAMERA_TEXT: Record<CameraStatus, string> = {
  idle: "Off",
  requesting: "Requesting…",
  streaming: "Live",
  error: "Error",
};

export function StatusBadges({
  modelStatus,
  cameraStatus,
}: {
  modelStatus: ModelStatus;
  cameraStatus: CameraStatus;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge label="Model" state={modelStatus} text={MODEL_TEXT[modelStatus]} />
      <Badge label="Camera" state={cameraStatus} text={CAMERA_TEXT[cameraStatus]} />
    </div>
  );
}
