import type {
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type {
  AutoMovieMotionHumanLocomotion,
} from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { TRAVEL_STAND_AT_END } from "./TRAVEL_STAND_AT_END";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { stepShuffleResult } from "../step/stepShuffleResult";

/** Move the leading foot sideways and recover the other into stance. */
export function prepareHumanSideShuffle(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.ISideShuffle>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const based: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!based.success) return based;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const { travel, leadSeconds, followSeconds, hold }: AutoMovieMotionHumanLocomotion.ISideShuffle =
    context.params;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "lead" | "follow" | "hold" | "end">, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lead", length: leadSeconds, fixed: true, event: false },
      { name: "follow", length: followSeconds, fixed: true },
      { name: "hold", length: hold ?? 0, fixed: true, event: false },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, based, planted);
  const phases: typeof clock.value = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: TRAVEL_STAND_AT_END,
    decisive: "step1",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      stepShuffleResult(context, {
        phases,
        travel,
        start: "start",
        end: "follow",
        follow: { type: "step", start: "follow", end: "hold" },
      }),
    ],
  }), based, planted, clock);
}
