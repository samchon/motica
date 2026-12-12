import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** A prescribed hinge or a feint reach has no superposed strike delivery. */
export function trackingRefusal(path: "head strike" | "feint", filmTime: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis: "tracking",
    value: "corrected",
    feasible: { kind: "alternatives", values: ["live", "launch"] },
    reason: `the ${path} requires a change to the committed line, and only a limb delivery can add delayed corrections`,
    fix: "choose live or launch tracking for this path",
  }, filmTime);
}
