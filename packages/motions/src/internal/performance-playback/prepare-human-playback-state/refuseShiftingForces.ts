import type { IAutoMovieMotionHumanSustainedForce } from "@automovie/interface";
import { createHumanMotionAbort, type HumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";


/** Refusal when re-placed human actions change the forces they exert on performers. */
export function refuseShiftingForces(
  given: readonly IAutoMovieMotionHumanSustainedForce[],
): HumanMotionAbort {
  return createHumanMotionAbort({
    kind: "participant",
    axis: "forces",
    value: given
      .map((f: IAutoMovieMotionHumanSustainedForce): string => f.subject)
      .filter(
        (subject: string, i: number, all: readonly string[]): boolean =>
          all.indexOf(subject) === i,
      ),
    reason:
      "the forces the people exert change once their subjects answer them, so a pull depends on its own effect",
    fix: "exert the force over a window and at a value that do not depend on the subject's answer",
  });
}
