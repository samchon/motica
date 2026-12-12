import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";

/** Check named placement components using the drawing's squared-quaternion tolerance. */
export function validatePlacement(placement: IAutoMovieHumanBonePlacement): void {
  const p: IAutoMovieHumanBonePlacement["position"] = placement.position;
  const q: IAutoMovieHumanBonePlacement["rotation"] = placement.rotation;
  if (
    typeof p?.x !== "number" || typeof p?.y !== "number" || typeof p?.z !== "number" ||
    typeof q?.x !== "number" || typeof q?.y !== "number" ||
    typeof q?.z !== "number" || typeof q?.w !== "number" ||
    !(Math.abs(q.x ** 2 + q.y ** 2 + q.z ** 2 + q.w ** 2 - 1) <= 1e-6)
  )
    throw new Error(`Invalid or duplicate polygon placement: ${placement.bone}`);
}
