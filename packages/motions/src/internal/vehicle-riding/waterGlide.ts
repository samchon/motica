import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
} from "../../authoring/index";
import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { approachClock } from "./approachClock";
import { gripPair } from "./gripPair";

/** Use the same deck law for the three supplied sources of pull. */
export function waterGlide(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IWaterGlide>,
  cue: "boomHeld" | "barHeld" | "towHeld",
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { approach, duration, feet, grips, pull, crouch }: AutoMovieMotionHumanVehicleRiding.IWaterGlide = context.params;
  for (const side of ["left", "right"] as const) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: `grips.${side}` });
    if (!free.success) return free;
  }
  const clock: ReturnType<typeof approachClock<typeof cue>> = approachClock(context, approach, duration, cue);
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanBase.glide> = AutoMovieMotionHumanBase.glide(context, {
    phases,
    on: { type: "deck", feet, pull },
    ...(crouch === undefined ? {} : { crouch }),
  });
  if (!prepared.success) return withContactWarnings(prepared.value === null
    ? { ...prepared, value: null }
    : AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: { end: prepared.value.end, events: () => [] }, base: prepared, parts: [],
      }), clock);
  const base: typeof prepared.value = prepared.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: prepared,
    parts: gripPair(
      AutoMovieMotionHumanAuthoring.over(context, [base]),
      phases,
      grips,
      cue,
      base,
    ),
    decisive: cue,
  }), clock);
}
