import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPresentHand,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { INWARD } from "./present-hand/INWARD";
import { PALM_DOWN } from "./present-hand/PALM_DOWN";

/**
 * The hand's reach to the presented place, its hold and its return.
 */
export function presentHand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPresentHand>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanPresentHand = context.params;
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", params.hold, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!hold.success) return humanValidationFailure(context, hold.errors);
  const side: AutoMovieHumanSide = params.side ?? "left";
  const measure: IAutoMovieMotionHumanBody["measure"] = context.body.measure;
  // In the entry's root frame: +X the performer's left, +Y up, +Z ahead; the
  // root stands at the pelvis, so the place's height is taken from it.
  const presented: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side, surface: "palm" },
    target: {
      type: "offset",
      of: { type: "root" },
      transform: {
        position: {
          x: (side === "left" ? 1 : -1) * INWARD * measure.shoulderHalfWidth,
          y:
            measure.shoulderHeight -
            measure.upperArm -
            context.entry.posture.root.y,
          z: measure.forearm + measure.hand / 2,
        },
        rotation: PALM_DOWN,
      },
    },
    align: "frame",
    track: "frozen",
  };
  const reach: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target: presented.target,
    effector: presented.effector,
  })(0);
  if (!reach.success) return reach;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach: reach.value.travel },
          event: false,
        },
        { name: "ready", length: hold.value, fixed: true },
        { name: "relax", length: { type: "transport", reach: reach.value.travel } },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, reach);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "presentHand",
    interrupts: {},
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side,
        stages: [
          { type: "goal", goal: presented, start: "ready", end: "relax" },
        ],
        back: "end",
        elbow: { type: "preset", preset: "hang" },
        recourse: [],
      }),
    ],
    decisive: "ready",
  }), reach, timed);
}
