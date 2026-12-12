import type {
  IAutoMovieMotionFrameTargetRoot,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStageProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanDominance,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
} from "../../../authoring/index";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/** Stage a held prop's cue as a movement of the gripping arm. */
export function stagePropCue(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp.ICue>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { approach, hand, hold, pose, prop, recover }: IAutoMovieMotionHumanStageProp.ICue =
    context.params;
  if (context.entry.holds[hand] !== prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "hand",
      value: hand,
      reason: "the named hand does not hold the cue prop at entry",
      fix: "enter after taking the prop in the named hand",
    }, context.offset);
  if (context.entry.holds[AutoMovieMotionHumanDominance.other(hand)] === prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "hand",
      value: hand,
      reason: "a prop cue keeps one grip, but both hands hold this prop",
      fix: "enter the cue with only the named hand holding the prop",
    }, context.offset);
  for (const axis of ["approach", "hold", "recover"] as const) {
    const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, context.params[axis], {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!duration.success) return duration;
  }
  type Phase = "approach" | "accent" | "restore";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase>> =
    AutoMovieMotionHumanPhases.sequenceResult<Phase>(context, {
      phases: [
        {
          name: "approach",
          length: approach,
          fixed: true,
          event: false,
        },
        {
          name: "accent",
          length: hold,
          fixed: true,
        },
        {
          name: "restore",
          length: recover,
          fixed: true,
        },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end"> = clock.value;
  const frame: IAutoMovieMotionFrameTargetRoot = { type: "root" };
  const origin: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(
    context,
    { target: { type: "root", entity: prop }, in: frame },
  )(0);
  if (!origin.success) return withContactWarnings(origin, clock);
  const entry: IAutoMovieRigidTransform = origin.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const display: ReturnType<typeof AutoMovieMotionHumanCustody.move> = AutoMovieMotionHumanCustody.move(
    AutoMovieMotionHumanAuthoring.over(context, [base]),
    {
      phases,
      frame,
      prop,
      lead: hand,
      path: [
        { time: "start", pose: entry },
        { time: "accent", pose },
        { time: "restore", pose },
        { time: "end", pose: entry },
      ],
      recourse: [],
    },
  );
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...clock, value: base },
    parts: [withContactWarnings(display, origin)],
    overlay: true,
    decisive: "accent",
  });
}
