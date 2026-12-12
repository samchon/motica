import { fastenAffordance } from "../prepare-human-fasten-geometry/fastenAffordance";

/** Refuse a button opening the turning hand cannot pass. */
export function blocked(id: string, reason: string, filmTime?: number): ReturnType<typeof fastenAffordance> {
  return fastenAffordance(
    "fastener.opening",
    id,
    reason,
    "align the crossing angle, extend the slider or widen the aperture",
    filmTime,
  );
}
