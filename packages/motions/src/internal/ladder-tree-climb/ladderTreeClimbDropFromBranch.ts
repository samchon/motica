import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanLadderTreeClimb } from "../../climbing/AutoMovieMotionHumanLadderTreeClimb";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Release a branch hang and descend to the floor on a vertical wire route.
 */
export function ladderTreeClimbDropFromBranch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLadderTreeClimb.IBranchDrop>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entry: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!entry.success) return entry;
  const { holdSeconds, dropSeconds, landingRootHeight }: AutoMovieMotionHumanLadderTreeClimb.IBranchDrop =
    context.params;
  const root: IAutoMovieVector3 =
    context.entry.pose.root?.translation ?? context.entry.posture.root;
  for (const [axis, value, minimum, unit] of [
    ["holdSeconds", holdSeconds, 0, "s"],
    ["dropSeconds", dropSeconds, 0, "s"],
    ["entry.root.y", root.y, landingRootHeight, "m"],
  ] as const) {
    const result: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: null, unit,
      ...(axis === "holdSeconds" ? {} : { open: "minimum" }),
    });
    if (!result.success) return humanValidationFailure(context, result.errors, 0, root);
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"hold" | "drop">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "hold", length: holdSeconds, fixed: true, event: false },
        { name: "drop", length: dropSeconds, fixed: true, event: false },
      ],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.fly(context, {
      phases,
      route: [root, { ...root, y: landingRootHeight }],
      start: "drop",
      end: "end",
      land: true,
    }),
    parts: [],
    decisive: "release",
  }), clock);
}
