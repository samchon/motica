import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Diagnose a missing or incompatible drive. */
export function plateRefusal(axis: string, value: string, fix: string, filmTime: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason: "the pedal needs a fixed plate with one independently driven coordinate",
    fix,
  }, filmTime);
}
