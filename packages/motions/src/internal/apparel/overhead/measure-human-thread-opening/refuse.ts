import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Report an unavailable opening at the supplied material pose. */
export function refuse(value: number | null, reason: string): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "opening",
    value,
    reason,
    fix: "supply one open material boundary cycle at the threading key",
  });
}
