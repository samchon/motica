import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Diagnose the first hold or ramp with an unusable window. */
export function refuseHumanFootPedalPress(
  index: number,
  value: number[],
  filmTime?: number,
  performer?: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    performer: performer ?? "",
    kind: "parameter",
    axis: `presses[${index}]`,
    value,
    reason: "pedal holds must leave room to press and release within the action",
    fix: "order disjoint attack and release ramps and choose a share from zero to one",
  }, filmTime);
}
