import { useTryOnStore } from "../store/useTryOnStore";
import { Slider } from "./Slider";

/** Adjustment panel: fine-tune the fit of the glasses. */
export function Controls({ disabled }: { disabled: boolean }) {
  const { scale, offsetX, offsetY, setScale, setOffsetX, setOffsetY, reset } =
    useTryOnStore();

  return (
    <section
      className={`space-y-5 rounded-2xl bg-white/[0.03] p-5 ring-1 ring-white/10 transition-opacity ${
        disabled ? "pointer-events-none opacity-40" : "opacity-100"
      }`}
      aria-disabled={disabled}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide text-white/80">
          Fit & Adjust
        </h2>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg px-2.5 py-1 text-xs text-white/50 transition-colors hover:bg-white/5 hover:text-white/80"
        >
          Reset
        </button>
      </div>

      <Slider
        label="Scale"
        value={scale}
        min={0.5}
        max={2}
        step={0.01}
        onChange={setScale}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <Slider
        label="Horizontal offset"
        value={offsetX}
        min={-0.5}
        max={0.5}
        step={0.01}
        onChange={setOffsetX}
      />
      <Slider
        label="Vertical offset"
        value={offsetY}
        min={-0.5}
        max={0.5}
        step={0.01}
        onChange={setOffsetY}
      />
    </section>
  );
}
