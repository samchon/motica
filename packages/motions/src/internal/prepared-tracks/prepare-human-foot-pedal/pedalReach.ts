import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Diagnose a pedal placement the requested rocker cannot follow. */
export function pedalReach(site: string, reason: string): IHumanMotionAbortProps {
  return {
    kind: "reach",
    axis: "target",
    value: site,
    reason,
    fix: "stage the ball on the released plate and place the heel or ankle within reach of the stroke",
  };
}
