import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanAerial } from "../../airborne/AutoMovieMotionHumanAerial";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanFlight,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";

/**
 * Stage free-fall, canopy inflation and descent to the touchdown instant.
 */
export function aerialCanopyDescent(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanAerial.ICanopyDescent>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const entry: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["airborne"]);
  if (!entry.success) return entry;
  const { canopy, keys }: AutoMovieMotionHumanAerial.ICanopyDescent = context.params;
  const descent: ReturnType<typeof AutoMovieMotionHumanFlight.prepareFall> = AutoMovieMotionHumanFlight.prepareFall(context, context.params);
  if (!descent.success) {
    const base: IAutoMovieMotionHumanPreparedPart | null = descent.value;
    if (base === null) return { ...descent, value: null };
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"descent">> =
      AutoMovieMotionHumanPhases.sequenceResult<"descent">(context, {
      phases: [{
        name: "descent", length: Math.max(0, ...base.tracks.map(({ end }: IAutoMovieMotionHumanPreparedTrack): number => end)), fixed: true, event: false,
      }],
      });
    if (!clock.success)
      return { ...descent, value: null, errors: [...descent.errors, ...clock.errors] };
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: clock.value, base: descent, parts: [],
    });
  }
  const { measure, inflatedDuration, place }: IAutoMovieMotionHumanFlight.IPreparedFall = descent.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"freeFall" | "deploy" | "full">> =
    AutoMovieMotionHumanPhases.sequenceResult<"freeFall" | "deploy" | "full">(context, {
      phases: [
        { name: "freeFall", length: measure.open, fixed: true, event: false },
        {
          name: "deploy",
          length: canopy.inflation,
          fixed: true,
          event: false,
        },
        {
          name: "full",
          length: inflatedDuration,
          fixed: true,
          event: false,
        },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, entry, descent);
  const phases: IAutoMovieMotionHumanPhases<AutoMovieMotionHumanAerial.CanopyInstant | "freeFall"> =
    clock.value;
  const placed: ReturnType<typeof place> = place({ phases, open: "deploy", end: "end", keys });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: placed,
    parts: [],
    decisive: "touchdown",
  }), entry, descent, clock);
}
