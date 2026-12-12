import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type { IAutoMovieMotionHumanPreparedCurve } from "@automovie/interface";

import { prepareRelateHumanRotation } from "../action-preparation/prepareRelateHumanRotation";
import { type IHumanKeyTrack } from "./IHumanKeyTrack";
import { polynomialThroughReads } from "./polynomialThroughReads";
import type { IKey } from "./prepare-human-curve/IKey";
import type { ISegment } from "./prepare-human-curve/ISegment";
import { prepareHumanKeyReader } from "./prepareHumanKeyReader";

/**
 * Prepare one channel's stop, pass and velocity keys as polynomial segments.
 *
 * Engine key rules determine tangents. A mixed-degree result pads shorter
 * segments to the highest degree, rotation segments use a relative rotation
 * vector, and a single held key has degree zero.
 *
 * @param channel The scalar, vector or rotation keys.
 * @param rootStops Allow the closed-form encoding for absolute root stops.
 * @param read The admitted reader for authored keys, otherwise bind generated keys here.
 */
export function prepareHumanCurve(
  channel: IHumanKeyTrack,
  rootStops: boolean = false,
  read: (t: number) => readonly number[] = generatedReader(channel),
): IAutoMovieMotionHumanPreparedCurve {
  const keys: readonly IKey[] = channel.keys;
  const times: number[] = keys.map(({ time }: IKey): number => time);
  const width: 1 | 3 | 4 =
    channel.type === "scalar" ? 1 : channel.type === "vector" ? 3 : 4;
  if (
    rootStops && channel.type === "vector" && times.length > 1 &&
    channel.keys.every(({ type }): boolean => type === "stop")
  ) {
    const coefficients: number[] = channel.keys.slice(1).flatMap(
      (to: AutoMovieEngineMotionKeyCurve.IVectorKey, i: number): readonly number[] => {
        const from: AutoMovieEngineMotionKeyCurve.IVectorKey = channel.keys[i]!;
        const duration: number = to.time - from.time;
        // Use the engine's minimum-jerk polynomial (Flash and Hogan 1985).
        // Fitting absolute samples can change the moving terms after a constant
        // offset, which loses the exact shared-displacement proof.
        return (["x", "y", "z"] as const).flatMap((axis): readonly number[] => {
          const start: number = from.value[axis];
          const cubicScale: number =
            (to.value[axis] - start) / duration / duration / duration;
          return [
            start, 0, 0, 10 * cubicScale, -15 * cubicScale / duration,
            6 * cubicScale / duration / duration,
          ];
        });
      },
    );
    return { times, width: 3, degree: 5, coefficients, minimumJerk: true };
  }
  const values: number = width === 4 ? 3 : width;
  const segments: readonly ISegment[] =
    keys.length === 1
      ? [{ start: keys[0]!.time, span: 0, degree: 0 }]
      : keys.slice(1).map(
          (next: IKey, i: number): ISegment => ({
            start: keys[i]!.time,
            span: next.time - keys[i]!.time,
            degree: keys[i]!.type === "stop" && next.type === "stop" ? 5 : 3,
          }),
        );
  const degree: 0 | 3 | 5 =
    keys.length === 1
      ? 0
      : segments.some((segment: ISegment): boolean => segment.degree === 5)
        ? 5
        : 3;
  const origins: number[] = [];
  const coefficients: number[] = [];
  for (const { start, span, degree: own } of segments) {
    const origin: readonly number[] = read(start);
    if (width === 4) origins.push(...origin);
    const relate: (value: readonly number[]) => readonly number[] =
      width === 4
        ? prepareRelateHumanRotation(origin)
        : (value: readonly number[]): readonly number[] => value;
    const reads: (readonly number[])[] = [];
    for (let x: number = 0; x <= own; ++x)
      reads.push(relate(read(start + (own === 0 ? 0 : (x * span) / own))));
    for (let v: number = 0; v < values; ++v) {
      const component: number = v;
      const polynomial: number[] = polynomialThroughReads(
        reads.map((value: readonly number[]): number => value[component]!),
        span,
      );
      for (let p: number = 0; p <= degree; ++p)
        coefficients.push(polynomial[p] ?? 0);
    }
  }
  return {
    times,
    width,
    degree,
    coefficients,
    ...(width === 4 ? { origins } : {}),
  };
}

/** Authored channels supply their admitted reader. Internally generated keys
 * must already be a valid channel on the law's own clock. */
function generatedReader(channel: IHumanKeyTrack): (t: number) => readonly number[] {
  const prepared: ReturnType<typeof prepareHumanKeyReader> = prepareHumanKeyReader(channel);
  if (!prepared.success)
    throw new Error(`Invalid generated ${channel.type} curve: ${prepared.errors[0]!.reason}`);
  return prepared.value;
}
