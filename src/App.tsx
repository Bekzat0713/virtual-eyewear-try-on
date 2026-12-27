import { useCamera } from "./hooks/useCamera";
import { useFaceLandmarker } from "./hooks/useFaceLandmarker";
import { useGlassesSprites } from "./hooks/useGlassesSprites";
import { useTryOnStore } from "./store/useTryOnStore";
import { TryOnStage } from "./components/TryOnStage";
import { Controls } from "./components/Controls";
import { ModelPicker } from "./components/ModelPicker";
import { ModeToggle } from "./components/ModeToggle";
import { StatusBadges } from "./components/StatusBadge";
import { PrivacyNotice } from "./components/PrivacyNotice";

export default function App() {
  const camera = useCamera();
  const model = useFaceLandmarker();
  const { sprites, statuses } = useGlassesSprites();

  const selectedModelId = useTryOnStore((s) => s.selectedModelId);
  const selectModel = useTryOnStore((s) => s.selectModel);
  const mode = useTryOnStore((s) => s.mode);
  const setMode = useTryOnStore((s) => s.setMode);

  const isStreaming = camera.status === "streaming";
  const canStart = model.status === "ready" && !isStreaming;

  const selectedSprite = sprites[selectedModelId] ?? null;
  const spriteError = statuses[selectedModelId] === "error";

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col px-5 py-8 sm:px-8">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/40">
            Virtual Try-On
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Find your frames
          </h1>
        </div>
        <StatusBadges modelStatus={model.status} cameraStatus={camera.status} />
      </header>

      <main className="grid flex-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <TryOnStage
            videoRef={camera.videoRef}
            landmarker={model.landmarker}
            active={isStreaming}
            mode={mode}
            selectedModelId={selectedModelId}
            sprite={selectedSprite}
            spriteError={spriteError}
          />

          <div className="flex flex-wrap items-center gap-3">
            <ModeToggle mode={mode} onChange={setMode} />

            {!isStreaming ? (
              <button
                type="button"
                onClick={camera.start}
                disabled={!canStart}
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-lg shadow-white/10 transition-all hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/40 disabled:shadow-none"
              >
                {model.status === "loading" ? "Loading model…" : "Start Camera"}
              </button>
            ) : (
              <button
                type="button"
                onClick={camera.stop}
                className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 transition-all hover:bg-white/15 active:scale-[0.98]"
              >
                Stop Camera
              </button>
            )}

            {(camera.error || model.error) && (
              <span className="text-sm text-rose-400">
                {camera.error ?? model.error}
              </span>
            )}
          </div>

          {/* On mobile the picker sits under the video; on desktop it moves
              into the sidebar (see below) via order utilities. */}
          <div className="lg:hidden">
            <ModelPicker
              selectedId={selectedModelId}
              onSelect={selectModel}
              sprites={sprites}
              statuses={statuses}
            />
          </div>
        </div>

        <aside className="space-y-4">
          <Controls disabled={!isStreaming} />
          <div className="hidden lg:block">
            <ModelPicker
              selectedId={selectedModelId}
              onSelect={selectModel}
              sprites={sprites}
              statuses={statuses}
            />
          </div>
          <PrivacyNotice />
        </aside>
      </main>

      <footer className="mt-10 text-center text-xs text-white/30">
        Built with React, MediaPipe Face Landmarker, three.js & a local canvas
        overlay.
      </footer>
    </div>
  );
}
