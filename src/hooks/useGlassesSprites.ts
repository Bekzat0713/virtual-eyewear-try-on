import { useEffect, useState } from "react";
import { glassesModels } from "../lib/glassesModels";
import { loadGlassesSprite, type GlassesSprite } from "../lib/glassesImageCache";

export type SpriteStatus = "loading" | "ready" | "error";

interface UseGlassesSpritesResult {
  sprites: Record<string, GlassesSprite | undefined>;
  statuses: Record<string, SpriteStatus>;
}

/**
 * Preloads every glasses model once and tracks per-model load status.
 * Loading is deduped in the cache, so calling this from multiple components
 * is safe and never re-fetches.
 */
export function useGlassesSprites(): UseGlassesSpritesResult {
  const [sprites, setSprites] = useState<
    Record<string, GlassesSprite | undefined>
  >({});
  const [statuses, setStatuses] = useState<Record<string, SpriteStatus>>(() =>
    Object.fromEntries(glassesModels.map((m) => [m.id, "loading" as const]))
  );

  useEffect(() => {
    let cancelled = false;

    glassesModels.forEach((model) => {
      loadGlassesSprite(model.image)
        .then((sprite) => {
          if (cancelled) return;
          setSprites((prev) => ({ ...prev, [model.id]: sprite }));
          setStatuses((prev) => ({ ...prev, [model.id]: "ready" }));
        })
        .catch(() => {
          if (cancelled) return;
          setStatuses((prev) => ({ ...prev, [model.id]: "error" }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return { sprites, statuses };
}
