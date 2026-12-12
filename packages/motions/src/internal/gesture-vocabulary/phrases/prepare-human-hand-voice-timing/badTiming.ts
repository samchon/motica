import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Diagnose a note's unusable authored contact times. */
export function badTiming(axis: string, value: number[], reason: string): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix: "give ordered times in passage seconds and match the timing to the instrument",
  });
}
