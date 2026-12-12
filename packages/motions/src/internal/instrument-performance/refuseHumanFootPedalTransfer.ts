import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Diagnose an entry, plate or transfer pose the leg cannot use. */
export function refuseHumanFootPedalTransfer(
  reason: string,
  performer: string,
  filmTime: number,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    performer,
    kind: "reach",
    axis: "staging",
    value: "pedal transfer",
    reason,
    fix: "stage a flat foot by a reachable pedal and give the transfer room above the ground",
  }, filmTime);
}
