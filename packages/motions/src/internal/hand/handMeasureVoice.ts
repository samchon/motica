import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandVoiced,
} from "@automovie/interface";

import { measure as measureHumanHandVoiceMeasure } from "../gesture-vocabulary/phrases/measure-human-hand-voice/measure";

/**
 * Read how notes are played without playing them: each note's hand, digit and
 * site, its fret on a fingerboard, and the passage's seconds.
 */
export function handMeasureVoice(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IMeasureVoice,
): IAutoMovieResult<IAutoMovieMotionHumanHandVoiced, IAutoMovieMotionError, null> {
  const score: ReturnType<typeof measureHumanHandVoiceMeasure> = measureHumanHandVoiceMeasure(context, props);
  return score.success ? { ...score, value: score.value.result } : score;
}
