import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanChestTrap,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare the planted trunk contact and the ball's deflection together. */
export function prepareChestTrap(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanChestTrap>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanChestTrap = context.params;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  for (const axis of ["impact", "recovery"] as const) {
    const timing: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, p[axis], {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!timing.success) return timing;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"prepare" | "trap", "relax">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: p.impact, fixed: true },
      { name: "trap", length: p.recovery, fixed: true },
    ],
    names: { end: "relax" },
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const effector: { readonly type: "chest" } = { type: "chest" };
  const trunk: ReturnType<typeof AutoMovieMotionHumanTrunk.lean> =
    AutoMovieMotionHumanTrunk.lean(AutoMovieMotionHumanAuthoring.over(context, [base]), {
      phases, start: "start", end: "end", rise: p.impact, fall: p.recovery,
      within: [{
        effector,
        target: {
          type: "world",
          transform: { position: p.point, rotation: AutoMovieEngineQuaternion.identity() },
        },
      }],
    });
  const ball: ReturnType<typeof AutoMovieMotionHumanCustody.strike> | undefined = trunk.success
    ? AutoMovieMotionHumanCustody.strike(AutoMovieMotionHumanAuthoring.over(context, [base, trunk.value]), {
        phases, prop: p.ball, effector, time: "trap", aim: { type: "deflect", restitution: 0 }, contact: "sphere",
      })
    : undefined;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base, parts: ball === undefined ? [trunk] : [trunk, ball],
    family: "chestTrap", decisive: "trap",
    interrupts: defineHumanCuts({
      rows: [{ target: "stand", window: "fromRelax", blend: "deliberate" }],
    }),
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
