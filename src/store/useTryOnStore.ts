import { create } from "zustand";
import { DEFAULT_MODEL_ID, getModel } from "../lib/glassesModels";

/**
 * Global UI state for the try-on: which model is selected plus the live
 * fit adjustments. Kept tiny so controls stay decoupled from the render loop.
 */
export type RenderMode = "2d" | "3d";

export interface TryOnState {
  /** Rendering pipeline: flat PNG overlay (2d) or three.js model (3d). */
  mode: RenderMode;
  /** Currently selected glasses model id. */
  selectedModelId: string;
  /** Multiplier applied to the auto-computed glasses width. */
  scale: number;
  /** Horizontal nudge, in fractions of the eye distance. */
  offsetX: number;
  /** Vertical nudge, in fractions of the eye distance. */
  offsetY: number;
  setMode: (mode: RenderMode) => void;
  /** Switch model and snap all adjustments to that model's defaults. */
  selectModel: (id: string) => void;
  setScale: (v: number) => void;
  setOffsetX: (v: number) => void;
  setOffsetY: (v: number) => void;
  /** Reset adjustments to the selected model's defaults. */
  reset: () => void;
}

/** Adjustment values for a given model id. */
function defaultsFor(id: string) {
  const model = getModel(id);
  return {
    scale: model.defaultScale,
    offsetX: model.defaultHorizontalOffset,
    offsetY: model.defaultVerticalOffset,
  };
}

export const useTryOnStore = create<TryOnState>((set, get) => ({
  mode: "3d",
  selectedModelId: DEFAULT_MODEL_ID,
  ...defaultsFor(DEFAULT_MODEL_ID),
  setMode: (mode) => set({ mode }),
  selectModel: (id) => set({ selectedModelId: id, ...defaultsFor(id) }),
  setScale: (scale) => set({ scale }),
  setOffsetX: (offsetX) => set({ offsetX }),
  setOffsetY: (offsetY) => set({ offsetY }),
  reset: () => set({ ...defaultsFor(get().selectedModelId) }),
}));
