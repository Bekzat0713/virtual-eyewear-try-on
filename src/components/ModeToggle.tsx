import type { RenderMode } from "../store/useTryOnStore";

const OPTIONS: { value: RenderMode; label: string; hint: string }[] = [
  { value: "3d", label: "3D", hint: "Real model, turns with your head" },
  { value: "2d", label: "2D", hint: "Flat PNG overlay" },
];

/** Segmented control to switch the rendering pipeline. */
export function ModeToggle({
  mode,
  onChange,
}: {
  mode: RenderMode;
  onChange: (mode: RenderMode) => void;
}) {
  return (
    <div
      className="inline-flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/10"
      role="tablist"
      aria-label="Render mode"
    >
      {OPTIONS.map((opt) => {
        const active = opt.value === mode;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            title={opt.hint}
            onClick={() => onChange(opt.value)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              active
                ? "bg-white text-black shadow"
                : "text-white/60 hover:text-white/90"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
