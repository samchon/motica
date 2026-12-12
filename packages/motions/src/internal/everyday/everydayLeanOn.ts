import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import type { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import type { LeanOnInstant } from "./LeanOnInstant";
import { leanOnSole } from "./leanOnSole";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/**
 * Leans on a wall, counter or rail before returning to the entry stance.
 */
export function everydayLeanOn(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanEveryday.ILeanOn>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { effector, target, angle, approach, hold, recovery }: AutoMovieMotionHumanEveryday.ILeanOn =
    context.params;
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  if (effector.type === "forearm") {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: effector.side, axis: "effector.side" });
    if (!free.success) return free;
  }
  for (const [axis, value, unit] of [["angle", angle, "degrees"], ["approach", approach, "s"], ["hold", hold, "s"], ["recovery", recovery, "s"]] as const) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, open: "minimum",
    });
    if (!admitted.success) return admitted;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<LeanOnInstant>> = AutoMovieMotionHumanPhases.sequenceResult<LeanOnInstant>(context, {
      phases: [
        {
          name: "approach",
          length: approach,
          fixed: true,
          event: false,
        },
        {
          name: "contact",
          length: hold,
          fixed: true,
          still: true,
        },
        {
          name: "release",
          length: recovery,
          fixed: true,
        },
      ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<LeanOnInstant> = clock.value;
  const left: ReturnType<typeof leanOnSole> = leanOnSole(context, "left");
  const right: ReturnType<typeof leanOnSole> = leanOnSole(context, "right");
  if (!left.success || !right.success) return withContactWarnings({
    success: false,
    value: null,
    errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
  }, clock, left, right);
  const stood: IAutoMovieMotionHumanExerciseKey.IKey =
    AutoMovieMotionHumanTrunk.pitchKey(context);
  const leaned: IAutoMovieMotionHumanExerciseKey.IKey =
    AutoMovieMotionHumanTrunk.pitchKey(context, {
      direction: effector.type === "back" ? "backward" : "forward",
      degrees: angle,
    });
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
        phases,
        contacts: [
          left.value,
          right.value,
          { effector, target, start: "contact", end: "release" },
        ],
        keys: [
          { time: "start", posture: stood, stop: true },
          { time: "contact", posture: leaned, stop: true },
          { time: "release", posture: leaned, stop: true },
          { time: "end", posture: stood, stop: true },
        ],
        balance: "static",
        ends: "standing",
      }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
        decisive: "contact",
        interrupts: defineHumanCuts({
          rows: [
            {
              target: "stand",
              window: { start: 1, end: 1 },
              keep: ["stanceFoot"],
              blend: "deliberate",
            },
          ],
        }),
      });
    },
  ), clock, left, right);
}
