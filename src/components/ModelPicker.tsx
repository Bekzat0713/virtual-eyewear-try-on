import { glassesModels } from "../lib/glassesModels";
import type { GlassesSprite } from "../lib/glassesImageCache";
import type { SpriteStatus } from "../hooks/useGlassesSprites";

interface ModelPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  sprites: Record<string, GlassesSprite | undefined>;
  statuses: Record<string, SpriteStatus>;
}

/** Grid of selectable glasses models with transparent preview thumbnails. */
export function ModelPicker({
  selectedId,
  onSelect,
  sprites,
  statuses,
}: ModelPickerProps) {
  return (
    <section className="space-y-3 rounded-2xl bg-white/[0.03] p-5 ring-1 ring-white/10">
      <h2 className="text-sm font-semibold tracking-wide text-white/80">
        Choose your frames
      </h2>

      <div className="grid grid-cols-2 gap-3">
        {glassesModels.map((model) => {
          const active = model.id === selectedId;
          const status = statuses[model.id] ?? "loading";
          const sprite = sprites[model.id];

          return (
            <button
              key={model.id}
              type="button"
              onClick={() => onSelect(model.id)}
              aria-pressed={active}
              className={`group flex flex-col items-center gap-2 rounded-xl p-3 ring-1 transition-all ${
                active
                  ? "bg-white/10 ring-white/40 shadow-lg shadow-black/30"
                  : "bg-white/[0.02] ring-white/10 hover:bg-white/[0.06] hover:ring-white/20"
              }`}
            >
              <div className="grid h-16 w-full place-items-center">
                {status === "ready" && sprite ? (
                  <img
                    src={sprite.dataUrl}
                    alt={model.name}
                    className="max-h-14 w-auto object-contain transition-transform group-hover:scale-105"
                  />
                ) : status === "error" ? (
                  <span className="text-xs text-rose-400">Failed</span>
                ) : (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white/70" />
                )}
              </div>
              <span
                className={`text-xs font-medium transition-colors ${
                  active ? "text-white" : "text-white/60 group-hover:text-white/80"
                }`}
              >
                {model.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
