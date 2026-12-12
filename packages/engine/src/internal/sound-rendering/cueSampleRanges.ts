import {
  type IAutoMovieConstraintError,
  IAutoMovieProductionSoundCue,
  IAutoMovieProductionSoundPlan,
  type IAutoMovieResult,
} from "@automovie/interface";

import type { ICueSampleRangesIntervalResult } from "./ICueSampleRangesIntervalResult";
import type { IRenderProductionSoundCueSampleRanges } from "./IRenderProductionSoundCueSampleRanges";
import type { ISoundSampleClock } from "./prepareSoundSampleClock";
import { productionSoundFinding } from "./productionSoundFinding";

/**
 * Place one cue on the sample clock, or refuse it by name.
 *
 * `sourceDurationFrames` is the complete asset on the frame clock: the ceiling
 * the trim must fit inside and nothing else. The builder refuses the same
 * contradictions when it lowers the edit, and the mix refuses them again here
 * because the plan is a public input and a cue that reads outside its source or
 * its film has no sample to mix.
 *
 * @param plan The sound plan, which gives the film length and sample rate.
 * @param cue The cue to place.
 * @param index The cue's position in the authored plan.
 * @param sampleAtFrame The prepared conversion to the presentation clock.
 * @returns The cue's presentation span and source trim in samples.
 * Reports a cue whose span is empty or reads outside its source or the film.
 */
export function cueSampleRanges(
  plan: IAutoMovieProductionSoundPlan,
  cue: IAutoMovieProductionSoundCue,
  index: number,
  sampleAtFrame: ISoundSampleClock["at"],
): IAutoMovieResult<IRenderProductionSoundCueSampleRanges, IAutoMovieConstraintError, null> {
  if (
    ![cue.sourceDurationFrames, cue.sourceOffsetFrame, cue.durationFrames, cue.startFrame].every(Number.isSafeInteger) ||
    cue.sourceDurationFrames <= 0 ||
    cue.sourceOffsetFrame < 0 ||
    cue.durationFrames <= 0 ||
    cue.startFrame < 0 ||
    cue.sourceOffsetFrame + cue.durationFrames > cue.sourceDurationFrames ||
    cue.startFrame + cue.durationFrames > plan.totalFrames
  )
    return {
      success: false,
      value: null,
      errors: [productionSoundFinding(
        "temporal", `$input.plan.cues[${index}]`, cue,
        "A positive whole-frame span inside the source and the film.",
        `Production sound cue "${cue.id}" must play a positive whole-frame span inside its ${cue.sourceDurationFrames}-frame source and the ${plan.totalFrames}-frame film, but reads ${cue.durationFrames} frames from source frame ${cue.sourceOffsetFrame} at film frame ${cue.startFrame}.`,
        "Place and trim the cue within its source and the film.",
      )],
    };
  function interval(startFrame: number): ICueSampleRangesIntervalResult {
    return {
      start: sampleAtFrame(startFrame),
      end: sampleAtFrame(startFrame + cue.durationFrames),
    };
  }
  return {
    success: true,
    value: {
      presentation: interval(cue.startFrame),
      source: interval(cue.sourceOffsetFrame),
    },
  };
}
