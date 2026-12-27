/** A selectable pair of glasses plus its recommended fit defaults. */
export interface GlassesModel {
  id: string;
  name: string;
  image: string;
  defaultScale: number;
  defaultHorizontalOffset: number;
  defaultVerticalOffset: number;
}

export const glassesModels: GlassesModel[] = [
  // Note: aviator.png was removed — it is a ¾-angle product shot that cannot be
  // aligned onto a front-facing face. Add only straight-on, front-view frames.
  {
    id: "glass",
    name: "Classic Glasses",
    image: "/glasses/glass.png",
    defaultScale: 0.95,
    defaultHorizontalOffset: 0,
    defaultVerticalOffset: 0,
  },
  {
    id: "rayban",
    name: "Black Wayfarer",
    image: "/glasses/rayban.png",
    defaultScale: 0.92,
    defaultHorizontalOffset: 0,
    defaultVerticalOffset: 0.02,
  },
  {
    id: "vision",
    name: "Vision Frame",
    image: "/glasses/vision.png",
    defaultScale: 0.98,
    defaultHorizontalOffset: 0,
    defaultVerticalOffset: 0,
  },
];

export const DEFAULT_MODEL_ID = glassesModels[0].id;

export function getModel(id: string): GlassesModel {
  return glassesModels.find((m) => m.id === id) ?? glassesModels[0];
}
