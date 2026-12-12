import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Report which crossing participant is absent. */
export function missingHumanFrameBeyond(
  axis: "obstacle" | "landing",
  subject: string,
): IHumanMotionAbortProps {
  return {
    kind: "participant",
    axis,
    value: subject,
    feasible: null,
    reason: `the performance has no prop named ${subject}`,
    fix: "name a staged crossing prop",
  };
}
