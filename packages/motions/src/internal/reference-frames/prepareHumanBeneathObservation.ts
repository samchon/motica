import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { orderHumanTracks } from "../part-composition/orderHumanTracks";
import type { IHumanBeneathInput } from "./IHumanBeneathInput";
import { humanBeneathPosed } from "./humanBeneathPosed";
import { prepareHumanFrame } from "./prepareHumanFrame";

/**
 * Measure the lower tracks at an action second, including delayed frame inputs.
 *
 * A failed sample leaves no posture to fit against. Read independent inputs in
 * track order, but never evaluate tracks with an incomplete set of frames.
 */
export function prepareHumanBeneathObservation(
  context: IAutoMovieMotionHumanActionContext,
  end: number = Infinity,
  channels?: readonly AutoMovieMotionHumanChannel[],
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  type Observation = IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;
  const under: IAutoMovieMotionHumanPosture = humanBeneathPosed(
    context.entry.pose,
    context.entry.posture,
  );
  const beneath: readonly IAutoMovieMotionHumanPreparedPart[] =
    context.beneath ?? [];
  if (beneath.length === 0) {
    const entry: Observation = { success: true, value: under };
    return (): Observation => entry;
  }
  const joined: IAutoMovieMotionHumanPreparedPart = joinHumanParts(beneath);
  const motion: IAutoMovieMotionHumanPrepared = {
    ...joined,
    tracks: orderHumanTracks(joined.tracks, joined.inputs),
    end,
    interrupts: {},
  };
  const frames: readonly IHumanBeneathInput[] = joined.inputs.map(
    (input: IAutoMovieMotionHumanPreparedInput): IHumanBeneathInput => ({
      sample: prepareHumanFrame(context, input.target)().sample,
      delay: input.delay ?? 0,
    }),
  );
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
  if (frames.length === 0)
    return (t: number): Observation => ({
      success: true,
      value: read(t, [], channels, under),
    });
  return (t: number): Observation => {
    const samples: IAutoMovieMotionFrameSample[] = [];
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    for (const frame of frames) {
      const sample: ReturnType<IHumanBeneathInput["sample"]> =
        frame.sample(t - frame.delay);
      if (sample.warnings !== undefined) warnings.push(...sample.warnings);
      if (sample.success) samples.push(sample.value);
      else errors.push(...sample.errors);
    }
    const notes: Pick<Observation, "warnings"> = warnings.length ? { warnings } : {};
    return errors.length
      ? { success: false, value: null, errors, ...notes }
      : { success: true, value: read(t, samples, channels, under), ...notes };
  };
}
