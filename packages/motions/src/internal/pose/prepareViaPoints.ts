import {
  AutoMovieEngineMotionKeyChannels,
  AutoMovieEngineMotionKeyCurve,
  type IAutoMovieEngineMotionKeyChannelScalar,
} from "@automovie/engine";

import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { admitHumanKeyCurve } from "../prepared-tracks/admitHumanKeyCurve";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IViaPoints } from "./IViaPoints";

/**
 * Prepare coordinate curves through timed keys.
 *
 * Consecutive stops use quintic minimum jerk. Segments with pass keys use
 * modified Akima tangents limited to the Fritsch-Carlson (1980) region.
 * Each coordinate stays between the segment's endpoints.
 */
export function prepareViaPoints(
  times: readonly number[],
  coordinates: readonly (readonly number[])[],
  types: readonly ("stop" | "pass")[],
  context?: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
): IAutoMovieResult<IViaPoints, IAutoMovieMotionError, null> {
  type Interpolation = IAutoMovieEngineMotionKeyChannelScalar["interpolation"];
  const interpolation: Interpolation = types.map(
    (type: "stop" | "pass"): Interpolation[number] => ({ type }),
  );
  const channels: IAutoMovieEngineMotionKeyChannelScalar[] = (
    coordinates[0] ?? []
  ).map(
    (_: number, c: number): IAutoMovieEngineMotionKeyChannelScalar => ({
      type: "scalar",
      values: coordinates.map((row: readonly number[]): number => row[c]!),
      interpolation,
    }),
  );
  type Prepared = AutoMovieEngineMotionKeyChannels.IPrepared<IAutoMovieEngineMotionKeyChannelScalar[]>;
  const result: ReturnType<typeof admitHumanKeyCurve<Prepared>> = admitHumanKeyCurve(
    AutoMovieEngineMotionKeyChannels.prepare({ times, channels, peak: false }), context,
  );
  if (!result.success) return result;
  const prepared: Prepared = result.value;
  const curves: readonly AutoMovieEngineMotionKeyCurve.IPrepared[] =
    prepared.channels;
  interface IValueSelection {
    readonly channel: number;
    readonly demand: "value";
  }
  const reader: ReturnType<typeof admitHumanKeyCurve<IViaPoints["at"]>> = admitHumanKeyCurve(
    prepared.prepareRead(curves.map(
      (_: AutoMovieEngineMotionKeyCurve.IPrepared, channel: number): IValueSelection =>
        ({ channel, demand: "value" }),
    )), context,
  );
  if (!reader.success) return withContactWarnings(reader, result);
  return withContactWarnings({ ...reader, value: { at: reader.value, curves } }, result);
}
