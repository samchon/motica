import type { IHumanMotionFinding } from "../../human-refusal-diagnostics/IHumanMotionFinding";

/** Preserve the authored field and original fitting finding across wardrobe stages. */
export function wardrobeFinding(axis: string, value: unknown, reason: string): IHumanMotionFinding {
  return {
    kind: axis === "opening" ? "affordance" : axis === "reach" ? "reach" : axis === "base" ? "base" : "parameter",
    axis,
    value,
    feasible: null,
    reason,
    fix: "use a correctly sized stage wearable with reachable contacts for this body",
  };
}
