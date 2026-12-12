import { fastenAffordance } from "../prepare-human-fasten-geometry/fastenAffordance";

/** Refuse a button the turning hand has no staged faces to grip. */
export function buttonAffordance(value: unknown, reason: string, filmTime?: number): ReturnType<typeof fastenAffordance> {
  return fastenAffordance(
    "fastener.button",
    value,
    reason,
    "stage opposite faces on a hinged box carried by the slider",
    filmTime,
  );
}
