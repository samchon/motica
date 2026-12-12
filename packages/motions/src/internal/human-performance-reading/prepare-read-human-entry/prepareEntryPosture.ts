import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { AutoMovieMotionHumanEvaluator } from "../../../perform/AutoMovieMotionHumanEvaluator";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import { orderHumanTracks } from "../../part-composition/orderHumanTracks";
import { prepareReadHumanEntryPosture } from "../../part-composition/prepareReadHumanEntryPosture";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import { BREATH } from "./BREATH";

/**
 * The posture an action goes on with, its goals included, under the person's
 * layers but the breath; none for an action without a posture of its own.
 */
export function prepareEntryPosture(
  person: IAutoMovieMotionHumanSegment.IPerson,
  previous: IAutoMovieMotionHumanSegment,
): (t: number) => IAutoMovieMotionHumanPosture | undefined {
  const track: IAutoMovieMotionHumanPreparedPosture | undefined =
    previous.motion.tracks.find(
      (
        each: IAutoMovieMotionHumanPreparedTrack,
      ): each is IAutoMovieMotionHumanPreparedPosture =>
        each.type === "posture",
    );
  if (track === undefined) return (): undefined => undefined;
  const readPosture: ReturnType<typeof prepareReadHumanEntryPosture> =
    prepareReadHumanEntryPosture(person.performer.body, previous, track);
  const layers: readonly IAutoMovieMotionHumanSegment.ILayered[] =
    person.layers.filter(
      ({ layer }: IAutoMovieMotionHumanSegment.ILayered): boolean =>
        layer.name !== BREATH,
    );
  if (layers.length === 0) return readPosture;
  // The layers are laid over the posture itself, whose goals stay open.
  const joined: IAutoMovieMotionHumanPreparedPart = joinHumanParts(
    layers.map(
      ({
        part,
      }: IAutoMovieMotionHumanSegment.ILayered): IAutoMovieMotionHumanPreparedPart =>
        part,
    ),
  );
  const lay: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareSample> =
    AutoMovieMotionHumanEvaluator.prepareSample(
      person.performer.body,
      {
        ...joined,
        end: Infinity,
        interrupts: {},
        tracks: orderHumanTracks(joined.tracks, joined.inputs),
      },
      false,
    );
  const { context }: IAutoMovieMotionHumanSegment = previous;
  const inputs: readonly ReturnType<typeof prepareHumanFrame>[] =
    joined.inputs.map(
      (
        input: IAutoMovieMotionHumanPreparedInput,
      ): ReturnType<typeof prepareHumanFrame> =>
        prepareHumanFrame(context, input.target, input.delay),
    );
  return (t: number): IAutoMovieMotionHumanPosture => {
    const read: IAutoMovieMotionHumanPosture = readPosture(t);
    function before(): IAutoMovieMotionHumanPosture {
      return read;
    }
    const samples: IAutoMovieMotionFrameSample[] = [];
    for (const frame of inputs) {
      const reader: ReturnType<typeof frame> = frame(before);
      const sample: ReturnType<typeof reader.sample> = reader.sample(t - context.offset);
      for (const warning of sample.warnings ?? []) context.notice?.(warning);
      if (sample.success) samples.push(sample.value);
      else for (const finding of sample.errors) context.notice?.(finding);
    }
    if (samples.length !== inputs.length) return read;
    return {
      ...lay(
        t,
        samples,
        undefined,
        read,
      ).posture,
      limbs: read.limbs,
    };
  };
}
