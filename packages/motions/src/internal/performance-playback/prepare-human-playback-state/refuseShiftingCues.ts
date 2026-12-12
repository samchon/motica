import type { IGiven } from "../../performance-state/human-performance-entities/IGiven";
import { cued } from "../../performance-state/human-performance-entities/cued";
import { createHumanMotionAbort, type HumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/** Refusal when re-placed human actions change the cues they gave an entity. */
export function refuseShiftingCues(
  cues: readonly IGiven[],
): HumanMotionAbort {
  return createHumanMotionAbort({
    kind: "participant",
    axis: "cues",
    value: [...cued(cues)],
    reason:
      "the cues the people give change once the entities answer them, so an aid depends on its own effect",
    fix: "give the cue at a second that does not depend on the cued entity's answer",
  });
}
