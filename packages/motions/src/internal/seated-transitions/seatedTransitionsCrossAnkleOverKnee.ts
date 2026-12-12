import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrossAnkleOverKnee,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
} from "../../authoring/index";
import { ANKLE_CROSS_ACCEPTS } from "./ANKLE_CROSS_ACCEPTS";
import { ANKLE_CROSS_CUTS } from "./ANKLE_CROSS_CUTS";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Rest one ankle across the other knee and return it to the floor.
 */
export function seatedTransitionsCrossAnkleOverKnee(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossAnkleOverKnee>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    context.params.side,
  );
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const hold = admitHumanNumericRange("seconds", context.params.hold ?? 1, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!hold.success) return hold;
  const travel: IAutoMovieMotionHumanPhases.Length = {
    type: "action-tempo",
    seconds: 0.85,
  };
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "lift" | "ankleContact" | "ankleRelease" | "footDown" | "end"
  >, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lift", length: travel, fixed: true, event: false },
        { name: "ankleContact", length: hold.value, fixed: true, event: false },
        { name: "ankleRelease", length: travel, fixed: true, event: false },
        { name: "footDown", length: 0, event: false },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, hold);
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "lift" | "ankleContact" | "ankleRelease" | "footDown" | "end"
  > = clock.value;
  const crossed: ReturnType<typeof AutoMovieMotionHumanReach.leg> = AutoMovieMotionHumanReach.leg(context, {
        phases,
        type: "ankleCross",
        side,
        target: { type: "segment", link: `${other}UpperLeg`, share: 1 },
        contact: "ankleContact",
        release: "ankleRelease",
        back: "footDown",
  });
  if (!crossed.success) return withContactWarnings(crossed, hold, clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [crossed.value],
    family: "crossAnkleOverKnee",
    decisive: "ankleContact",
    accepts: ANKLE_CROSS_ACCEPTS,
    interrupts: ANKLE_CROSS_CUTS,
  }), hold, clock, crossed);
}
