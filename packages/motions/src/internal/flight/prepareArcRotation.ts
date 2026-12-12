import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import type { HumanFittedKeyProbe } from "../prepared-tracks/HumanFittedKeyProbe";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";

/** Refine the inherited attitude against the rotation the root track displays. */
export function prepareArcRotation(
  start: number,
  end: number,
  heading: IAutoMovieQuaternion,
  beneath: (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>,
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
): IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedCurve | null> {
  // At the end the arc stops writing. Use its side of any change there.
  const insideEnd: number =
    end === Infinity
      ? Number.MAX_VALUE
      : AutoMovieEngineMath.adjacentFloat64(end, false);
  function at(t: number): IAutoMovieResult<IAutoMovieQuaternion, IAutoMovieMotionError, null> {
    if (t === start) return { success: true, value: heading };
    const pose: ReturnType<typeof beneath> = beneath(t === end ? insideEnd : t);
    return pose.success ? { ...pose, value: humanPostureHeading(pose.value) } : pose;
  }
  const bound: number =
    (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180;
  // A short turn can lie between the arc's initial quarter points.
  const instants: number[] = [start, end];
  for (const part of parts)
    for (const track of part.tracks) {
      if (
        track.type !== "root" &&
        !(track.type === "posture" && track.channels.includes("root"))
      )
        continue;
      const first: number = Math.max(start, track.start);
      const last: number = Math.min(end, track.end);
      if (first >= last) continue;
      if (first > start) instants.push(first);
      if (last < end) instants.push(last);
      for (const curve of [
        track.type === "root" ? track.rotation : undefined,
        track.weight,
        track.mask,
      ])
        for (const time of curve?.times ?? [])
          if (first < time && time < last) instants.push(time);
    }
  instants.sort((a: number, b: number): number => a - b);
  let rotation!: IAutoMovieMotionHumanPreparedCurve;
  const fitted: ReturnType<typeof placeHumanFittedKeys<IAutoMovieQuaternion>> = placeHumanFittedKeys({
    type: "checked",
    fitResult: at,
    times: instants.filter(
      (time: number, i: number): boolean => time !== instants[i - 1],
    ),
    error: (keys: readonly IAutoMovieQuaternion[], times: readonly number[]): HumanFittedKeyProbe<IAutoMovieQuaternion> => {
      rotation = prepareHumanCurve({
        type: "rotation",
        keys: times.map(
          (time: number, i: number): AutoMovieEngineMotionKeyCurve.IRotationKey =>
            ({ type: i === 0 || i === times.length - 1 ? "stop" : "pass", time, value: keys[i]! }),
        ),
      });
      const read: (t: number) => IAutoMovieQuaternion =
        prepareReadPreparedRotation(rotation);
      return (t: number): ReturnType<HumanFittedKeyProbe<IAutoMovieQuaternion>> => {
        const actual: ReturnType<typeof at> = at(t);
        if (!actual.success) return actual;
        const key: IAutoMovieQuaternion = actual.value;
        const error: number = AutoMovieEngineQuaternion.angle(read(t), key) / bound;
        return { ...actual, value: error <= 1 ? error : {
          error,
          fit: (): ReturnType<typeof at> => ({ success: true, value: key }),
        } };
      };
    },
  });
  if (!fitted.success && fitted.value === null) return { ...fitted, value: null };
  return { ...fitted, value: rotation };
}
